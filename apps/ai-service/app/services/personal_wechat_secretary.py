# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管私人秘书 · 个人微信每日汇报（2026-12-21 立）。

数据源：本机已登录个人微信的本地消息库（只读，经 `deploy/wechat-db-sidecar/fetch_personal.py`
调用 `wechatauto.WeChatDB`，不发言、不点界面、不碰支付动作）。

两项每日汇报：
1. 转账日报：统计当天收到的微信转账（含已收款/待收款/已过期）和发出的转账；
2. 群聊精选：扫描全部有消息的群，过滤广告/红包/接龙/重复刷屏，按价值分挑出重点信息。

均通过 `master_notify.notify_master` 推送微信，沿用总管汇报分类开关与免打扰设置；
Redis 按天去重，失败释放去重键可重试。排序完全本地规则化，不调用付费大模型。
"""
from __future__ import annotations

import asyncio
import difflib
import html
import json
import logging
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

from app.core.cn_time import CN_TZ
from app.core.config import settings

logger = logging.getLogger(__name__)

REPORT_SOURCES = {
    "transfer": "wechat_transfer",
    "group": "wechat_group_digest",
}
DEDUP_PREFIX = "personal:wechat"
PERSONAL_WECHAT_PREF_GROUP = "personal_wechat"
UPLOADED_REPORT_KEY_PREFIX = "report:"
DEDUP_TTL_SECONDS = 7 * 86400
DEFAULT_REPORT_TIME = "21:00"
EXPORT_TIMEOUT_SECONDS = 240
TOP_GROUP_ITEMS = 8
MAX_ITEMS_PER_GROUP = 2
MAX_MESSAGE_CHARS = 140

_PREF_CACHE: dict[str, Any] = {"at": 0.0, "value": DEFAULT_REPORT_TIME}
_PREF_CACHE_SECONDS = 60.0


class PersonalWechatUnavailable(RuntimeError):
    """本机个人微信数据源不可用（未配置/导出器失败）；必须显式报错，不伪造空报告。"""


def _repo_root() -> Path:
    # apps/ai-service/app/services/personal_wechat_secretary.py → 仓库根
    return Path(__file__).resolve().parents[4]


def _default_db_dir() -> Path:
    return Path(os.environ.get("PERSONAL_WECHAT_DB_DIR") or "") if os.environ.get(
        "PERSONAL_WECHAT_DB_DIR"
    ) else Path.home() / "Documents" / "xwechat_files"


def _resolve_account(db_dir: Path) -> str:
    configured = (
        os.environ.get("PERSONAL_WECHAT_DB_ACCOUNT")
        or os.environ.get("BRIDGE_DB_ACCOUNT")
        or ""
    ).strip()
    if configured:
        return configured
    try:
        candidates = [
            p.name
            for p in db_dir.iterdir()
            if p.is_dir() and (p / "db_storage" / "message").exists()
        ]
    except OSError:
        candidates = []
    if not candidates:
        return ""
    if len(candidates) == 1:
        return candidates[0]
    candidates.sort(key=lambda name: (db_dir / name).stat().st_mtime, reverse=True)
    return candidates[0]


def resolve_data_source() -> dict[str, Any]:
    """解析导出器解释器、脚本与微信数据目录；供状态查询与执行共用。"""
    root = _repo_root()
    script = Path(
        os.environ.get("PERSONAL_WECHAT_SCRIPT")
        or str(root / "deploy" / "wechat-db-sidecar" / "fetch_personal.py")
    )
    python_candidates = [
        os.environ.get("PERSONAL_WECHAT_PYTHON") or "",
        str(root / "data" / "wechat-bridge" / "venv" / "Scripts" / "python.exe"),
        sys.executable,
    ]
    python = next((p for p in python_candidates if p and Path(p).exists()), "")
    db_dir = Path(os.environ.get("BRIDGE_DB_DIR") or str(_default_db_dir()))
    account = _resolve_account(db_dir)
    enabled = os.environ.get("PERSONAL_WECHAT_DISABLED", "0").lower() not in ("1", "true", "on")
    configured = bool(
        enabled
        and script.exists()
        and python
        and account
        and (db_dir / account / "db_storage").exists()
    )
    reason = ""
    if not enabled:
        reason = "disabled_by_env"
    elif not script.exists():
        reason = f"脚本不存在: {script}"
    elif not python:
        reason = "找不到微信桥 Python 解释器"
    elif not account or not (db_dir / account / "db_storage").exists():
        reason = f"找不到个人微信数据目录: {db_dir}"
    return {
        "configured": configured,
        "reason": reason,
        "script": str(script),
        "python": python,
        "dbDir": str(db_dir),
        "account": account,
    }


def is_personal_wechat_configured() -> bool:
    return bool(resolve_data_source().get("configured"))


async def _run_exporter(kind: str, date_label: str) -> dict[str, Any]:
    source = resolve_data_source()
    if not source["configured"]:
        raise PersonalWechatUnavailable(source.get("reason") or "个人微信数据源未配置")
    env = os.environ.copy()
    env["BRIDGE_DB_DIR"] = source["dbDir"]
    env["BRIDGE_DB_ACCOUNT"] = source["account"]
    env.setdefault("PYTHONIOENCODING", "utf-8")
    cmd = [
        source["python"],
        source["script"],
        "--kind",
        kind,
        "--date",
        date_label,
    ]
    creationflags = 0x08000000 if os.name == "nt" else 0  # CREATE_NO_WINDOW：零弹窗铁律
    try:
        proc = await asyncio.to_thread(
            subprocess.run,
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            cwd=str(_repo_root()),
            env=env,
            timeout=EXPORT_TIMEOUT_SECONDS,
            creationflags=creationflags,
        )
    except subprocess.TimeoutExpired as exc:
        raise PersonalWechatUnavailable(f"个人微信导出超时（>{EXPORT_TIMEOUT_SECONDS}s）") from exc
    except Exception as exc:  # noqa: BLE001
        raise PersonalWechatUnavailable(f"个人微信导出启动失败: {exc}") from exc

    stdout = (proc.stdout or "").strip()
    payload: dict[str, Any] | None = None
    for line in reversed(stdout.splitlines()):
        line = line.strip()
        if line.startswith("{") and line.endswith("}"):
            try:
                payload = json.loads(line)
                break
            except ValueError:
                continue
    if payload is None:
        err_tail = (proc.stderr or "").strip()[-300:]
        raise PersonalWechatUnavailable(
            f"个人微信导出器没有返回 JSON（exit={proc.returncode}）{('：' + err_tail) if err_tail else ''}"
        )
    if proc.returncode != 0 or not payload.get("ok"):
        raise PersonalWechatUnavailable(str(payload.get("reason") or f"导出失败 exit={proc.returncode}"))
    return payload


async def fetch_daily_data(date_label: str) -> dict[str, Any]:
    """一次导出当天转账统计 + 群聊候选消息。"""
    return await _run_exporter("daily", date_label)


# ===== 金额与格式化 =====


def _decimal(value: Any) -> Decimal:
    try:
        return Decimal(str(value or "0"))
    except (InvalidOperation, ValueError):
        return Decimal("0")


def format_money(value: Any) -> str:
    return f"¥{_decimal(value):,.2f}"


def _clock(ts: int) -> str:
    if not ts:
        return ""
    return datetime.fromtimestamp(int(ts), CN_TZ).strftime("%H:%M")


def _clip(text: Any, limit: int) -> str:
    value = " ".join(str(text or "").split())
    if len(value) > limit:
        return value[: limit - 1] + "…"
    return value


_TEXT_HEADERS = (
    "【个人微信转账日报",
    "【个人微信群聊精选",
)


def format_transfer_report(
    date_label: str, transfers: dict[str, Any] | None, *, demo: bool = False
) -> str:
    """拼个人微信转账日报（纯函数）。"""
    data = transfers if isinstance(transfers, dict) else {}
    inbound = [x for x in data.get("inbound") or [] if isinstance(x, dict)]
    outbound = [x for x in data.get("outbound") or [] if isinstance(x, dict)]
    in_totals = data.get("inboundTotals") if isinstance(data.get("inboundTotals"), dict) else {}
    out_totals = data.get("outboundTotals") if isinstance(data.get("outboundTotals"), dict) else {}
    title = f"【个人微信转账日报 · {date_label}{'（验收样例）' if demo else ''}】"
    lines: list[str] = [title]

    pending = [x for x in inbound if x.get("status") == "pending"]
    pending_total = sum((_decimal(x.get("amount")) for x in pending), Decimal("0"))
    if pending:
        lines.append(
            f"⚠️ 有 {len(pending)} 笔转账待确认收款，共 {format_money(pending_total)}，请及时在微信里确认。"
        )

    in_count = int(in_totals.get("count") or len(inbound))
    if in_count:
        accepted_count = int(in_totals.get("acceptedCount") or 0)
        pending_count = int(in_totals.get("pendingCount") or 0)
        lines.append(
            f"今日收到转账 {in_count} 笔，共 {format_money(in_totals.get('total'))}"
            f"（已收款 {accepted_count} 笔 {format_money(in_totals.get('acceptedTotal'))}；"
            f"待收款 {pending_count} 笔 {format_money(in_totals.get('pendingTotal'))}）"
        )
        for item in inbound[:10]:
            status = str(item.get("status") or "")
            status_text = {
                "accepted": "已收款",
                "pending": "待收款",
                "expired": "已过期/已退回",
            }.get(status, status or "状态未知")
            memo = _clip(item.get("memo"), 24)
            suffix = f"（备注：{memo}）" if memo else ""
            lines.append(
                f"• {_clock(int(item.get('time') or 0))} {_clip(item.get('counterparty'), 24)} "
                f"{format_money(item.get('amount'))} · {status_text}{suffix}"
            )
        if len(inbound) > 10:
            lines.append(f"• 另有 {len(inbound) - 10} 笔，已合并进合计。")
    else:
        lines.append("今日没有收到转账。")

    out_count = int(out_totals.get("count") or len(outbound))
    if out_count:
        lines.append(
            f"今日发出转账 {out_count} 笔，共 {format_money(out_totals.get('total'))}"
            f"（对方已收款 {int(out_totals.get('acceptedCount') or 0)} 笔）。"
        )
        for item in outbound[:5]:
            memo = _clip(item.get("memo"), 24)
            suffix = f"（备注：{memo}）" if memo else ""
            lines.append(
                f"• {_clock(int(item.get('time') or 0))} {_clip(item.get('counterparty'), 24)} "
                f"{format_money(item.get('amount'))}{suffix}"
            )
        if len(outbound) > 5:
            lines.append(f"• 另有 {len(outbound) - 5} 笔，已合并进合计。")
    elif in_count:
        lines.append("今日没有发出转账。")

    lines.append("")
    lines.append(
        "统计范围：本机个人微信本地消息库（只读），严格按「转账发起时间（东八区）」归属到当天；"
        "之后几天新发起的转账不会算进来。不含红包、银行卡/支付宝等没有微信转账消息的收支。"
    )
    return "\n".join(lines)[:3900]


# ===== 群聊精选：规则打分（零付费、可解释、不编造） =====

_SPAM_STRONG = (
    "mp://",
    "领券",
    "优惠券",
    "红包合集",
    "先领",
    "淘宝闪购",
    "京东外卖",
    "滴滴出行",
    "正价冲",
    "充值有吗",
    "代充",
    "售群",
    "高价收",
    "收赠金",
    "官key",
    "出俩",
    "低价出",
    "大量出",
    "出售",
    "收购",
    "特惠",
    "原价",
    "团购",
    "砍价",
    "助力",
    "返利",
    "佣金",
    "刷单",
    "兼职",
    "日结",
    "招商加盟",
    "招代理",
    "免费对接",
    "互换",
    "加我",
    "私聊我",
    "扫码领取",
    "点击领取",
    "手搓",
    "包过",
)
_SPAM_WEAK = (
    "优惠",
    "红包",
    "福利",
    "特价",
    "门票",
    "客房",
    "原价",
    "现价",
    "限时",
    "折扣",
    "充值",
    "收",
    "出",
    "合作",
    "对接",
)
_NOISE_EXACT = {
    "好的",
    "哈哈",
    "笑死",
    "正常操作",
    "还能",
    "可以",
    "收到",
    "谢谢",
    "哈哈哈哈",
    "好",
    "嗯",
    "行",
}
_NOISE_CONTAINS = (
    "当前微信版本不支持展示该内容",
    "请升级至最新版本",
)
_CHATTER_HINTS = ("笑死", "我都怀疑", "哈哈哈哈", "感觉", "降智", "差了啊", "无语", "离谱")
_SPAM_REGEX = re.compile(r"(更\s*\d+\s*单|更\d+\.\d+|第[一二三四五六七八九十\d]+季|特别篇|综艺|电视剧)")
_AI_TERMS = (
    "ai",
    "gpt",
    "claude",
    "gemini",
    "deepseek",
    "kimi",
    "qwen",
    "千问",
    "豆包",
    "sora",
    "seedance",
    "即梦",
    "cursor",
    "antigravity",
    "codex",
    "openai",
    "anthropic",
    "llm",
    "智能体",
    "agent",
    "mcp",
    "大模型",
    "模型",
    "提示词",
    "知识库",
    "数字人",
    "视频生成",
    "图像生成",
    "工作流",
)
_HIGH_VALUE = (
    "开源",
    "发布",
    "上线",
    "融资",
    "收购",
    "政策",
    "监管",
    "新规",
    "白皮书",
    "报告",
    "论文",
    "突破",
    "预测",
    "趋势",
    "教程",
    "实测",
    "评测",
    "对比",
    "指南",
    "踩坑",
    "免费额度",
    "免费api",
    "额度",
    "工具",
    "插件",
    "效率",
    "自动化",
    "变现",
    "商机",
    "招聘",
    "内推",
    "报名",
    "会议",
    "直播",
    "分享会",
    "课程",
    "本地部署",
    "编程",
    "代码",
    "教程",
    "十倍加速",
    "加速",
)
_ACTION_TERMS = (
    "截止",
    "报名",
    "会议",
    "直播",
    "电话",
    "地址",
    "付款",
    "确认",
    "提交",
    "领取",
    "明天",
    "今晚",
    "周末",
)
_MENTION_ME = ("@李总", "@李春川", "李总")
_EMOJI_RE = re.compile(r"\[[^\]]{1,8}\]")
_URL_RE = re.compile(r"https?://\S+")
_PUNCT_RE = re.compile(r"[\s\W_]+", re.UNICODE)


def _normalize_text(text: str) -> str:
    return _PUNCT_RE.sub("", _URL_RE.sub("", text).lower())


def _is_spam(text: str) -> bool:
    low = text.lower()
    if _SPAM_REGEX.search(text):
        return True
    if any(word in low for word in _SPAM_STRONG):
        return True
    weak_hits = sum(1 for word in _SPAM_WEAK if word in low)
    if "红包" in low or "优惠" in low:
        return True
    if weak_hits >= 3 and len(text) < 140:
        return True
    if len(re.findall(r"👉|🧧|💰", text)) >= 2:
        return True
    return False


def score_group_candidate(
    candidate: dict[str, Any],
    group_name: str = "",
    *,
    mention_names: tuple[str, ...] | None = None,
) -> float:
    """给一条群消息打价值分；0 分及以下视为不值得推送（纯函数，便于单测）。"""
    mention_terms = _MENTION_ME if mention_names is None else tuple(
        term for term in mention_names if term
    )
    text = str(candidate.get("text") or "").strip()
    if not text:
        return 0.0
    if any(noise in text for noise in _NOISE_CONTAINS):
        return 0.0
    low = text.lower()
    if _is_spam(text):
        return 0.0
    compact = _normalize_text(text)
    if not compact or compact in _NOISE_EXACT or len(compact) < 4:
        if not any(term in text for term in mention_terms):
            return 0.0
    if len(compact) < 15 and not any(term in text for term in mention_terms):
        if not any(term in low for term in _AI_TERMS) and not any(
            term in low for term in _HIGH_VALUE
        ):
            return 0.0

    score = 0.0
    length = len(text)
    if length >= 15:
        score += 1.0
    if length >= 35:
        score += 1.5
    if length >= 80:
        score += 1.0

    kind = str(candidate.get("kind") or "text")
    url = html.unescape(str(candidate.get("url") or ""))
    if kind == "link" and url:
        score += 2.5
        if "mp.weixin.qq.com" in url:
            score += 1.0
    elif kind == "card":
        score += 0.5

    ai_hits = {term for term in _AI_TERMS if term in low}
    score += min(len(ai_hits), 4) * 1.8
    high_hits = {term for term in _HIGH_VALUE if term in low}
    score += min(len(high_hits), 4) * 2.5
    action_hits = {term for term in _ACTION_TERMS if term in low}
    score += min(len(action_hits), 2) * 1.5

    if any(term in text for term in mention_terms):
        score += 12.0
    if "@所有人" in text or "@all" in low:
        score += 4.0
    if any(term in text for term in ("请问", "求助", "谁有", "有没有")):
        score += 0.8
    if (
        kind == "text"
        and not url
        and score < 12.0
        and any(hint in text for hint in _CHATTER_HINTS)
    ):
        score -= 5.0

    emoji_count = len(_EMOJI_RE.findall(text))
    if emoji_count >= 8:
        score -= 2.5
    if text.count("！") >= 4 or text.count("!") >= 4:
        score -= 1.5
    if len(set(compact)) <= 2:
        score -= 3.0
    # 群名里带「卖家/资源/对接」等交易属性的群，正文含交易词时再压一档，防广告换皮。
    if any(tag in group_name for tag in ("卖家", "买卖", "交易", "资源对接")) and any(
        tag in low for tag in ("出", "收", "充", "价", "key", "号")
    ):
        score -= 4.0
    return score


def _is_similar_text(a: str, b: str) -> bool:
    if not a or not b:
        return False
    if a == b or difflib.SequenceMatcher(None, a, b).ratio() >= 0.62:
        return True
    # 标题类长文：不同公众号改写同一热点时前缀常不同，用双字切片重合率兜底去重。
    if len(a) < 6 or len(b) < 6:
        return False
    ga = {a[i : i + 2] for i in range(len(a) - 1)}
    gb = {b[i : i + 2] for i in range(len(b) - 1)}
    common = len(ga & gb)
    return common >= 5 and common / min(len(ga), len(gb)) >= 0.45


def _dedupe_title(text: str, kind: str) -> str:
    raw = _normalize_text(text)
    if kind in ("link", "card"):
        for sep in ("—", "-", "|", "：", ":"):
            if sep in text:
                head = _normalize_text(text.split(sep, 1)[0])
                if len(head) >= 6:
                    return head
    return raw[:80]


def rank_group_items(
    groups_payload: dict[str, Any],
    *,
    top_n: int = TOP_GROUP_ITEMS,
    mention_names: tuple[str, ...] | None = None,
) -> list[dict[str, Any]]:
    """汇总全部群候选，跨群去重并按价值分排序，返回最多 top_n 条。"""
    raw_items: list[dict[str, Any]] = []
    seen_exact: set[str] = set()
    for group in groups_payload.get("items") or []:
        if not isinstance(group, dict):
            continue
        group_name = str(group.get("name") or "").strip() or "未命名群"
        for candidate in group.get("candidates") or []:
            if not isinstance(candidate, dict):
                continue
            text = str(candidate.get("text") or "").strip()
            if not text:
                continue
            score = score_group_candidate(candidate, group_name, mention_names=mention_names)
            if score < 6.0:
                continue
            url = html.unescape(str(candidate.get("url") or "")).strip()
            norm = _normalize_text(text)
            dedup_key = url.split("#")[0] if url else norm[:80]
            if not dedup_key or dedup_key in seen_exact:
                continue
            seen_exact.add(dedup_key)
            raw_items.append(
                {
                    "group": group_name,
                    "sender": str(candidate.get("sender") or "群友"),
                    "text": text,
                    "kind": str(candidate.get("kind") or "text"),
                    "url": url,
                    "time": int(candidate.get("time") or 0),
                    "score": round(score, 2),
                }
            )
    raw_items.sort(key=lambda item: (-float(item["score"]), -int(item["time"])))
    selected: list[dict[str, Any]] = []
    per_group: dict[str, int] = {}
    for item in raw_items:
        if len(selected) >= top_n:
            break
        if per_group.get(item["group"], 0) >= MAX_ITEMS_PER_GROUP:
            continue
        signature = _dedupe_title(str(item["text"]), str(item.get("kind") or "text"))
        duplicate = False
        for kept in selected:
            kept_sig = _dedupe_title(str(kept["text"]), str(kept.get("kind") or "text"))
            if _is_similar_text(signature, kept_sig):
                duplicate = True
                break
        if duplicate:
            continue
        selected.append(item)
        per_group[item["group"]] = per_group.get(item["group"], 0) + 1
    return selected


def format_group_digest(
    date_label: str,
    groups_payload: dict[str, Any] | None,
    *,
    demo: bool = False,
    owner_name: str | None = "李总",
    mention_names: tuple[str, ...] | None = None,
) -> str:
    """拼个人微信群聊精选（纯函数）。"""
    data = groups_payload if isinstance(groups_payload, dict) else {}
    total_groups = int(data.get("totalGroups") or 0)
    covered_groups = int(data.get("coveredGroups") or total_groups)
    active_groups = int(data.get("activeGroups") or 0)
    total_messages = int(data.get("totalMessages") or 0)
    items = rank_group_items(data, mention_names=mention_names)
    title = f"【个人微信群聊精选 · {date_label}{'（验收样例）' if demo else ''}】"
    lines: list[str] = [title]
    prefix = f"{_clip(owner_name, 20)}，" if owner_name else ""
    lines.append(
        f"{prefix}今天覆盖 {total_groups} 个群（本地消息库有记录 {covered_groups} 个、活跃 {active_groups} 个），"
        f"共 {total_messages} 条消息，筛出 {len(items)} 条重点："
    )
    if items:
        for index, item in enumerate(items, start=1):
            text = _clip(item["text"], MAX_MESSAGE_CHARS)
            url = str(item.get("url") or "")
            link_suffix = ""
            if url and len(url) <= 140:
                link_suffix = f"\n   链接：{url}"
            elif url:
                link_suffix = "\n   （原文链接较长，请在原群查看）"
            lines.append(
                f"{index}. 【{_clip(item['group'], 24)}】{_clip(item['sender'], 18)} "
                f"{_clock(int(item.get('time') or 0))}：{text}{link_suffix}"
            )
    else:
        lines.append("今天群里没有筛出值得打扰您的重点信息。")

    activity = []
    for group in (data.get("items") or [])[:5]:
        if not isinstance(group, dict):
            continue
        count = int(group.get("total") or 0)
        if count > 0:
            activity.append(f"{_clip(group.get('name'), 18)}（{count}条）")
    if activity:
        lines.append("")
        lines.append("群活跃 TOP5：" + "、".join(activity))
    lines.append("")
    lines.append(
        "说明：只读本机个人微信本地消息库；已过滤广告、红包、接龙、重复刷屏和纯表情，"
        "不含图片/语音/视频内容；链接内容请自行核实。"
    )
    return "\n".join(lines)[:3900]


# ===== 偏好：个人微信日报时间 =====


async def resolve_personal_report_time() -> str:
    """读取绑定总管用户的「个人微信日报时间」；取最早时间，默认 21:00。"""
    cached_at = float(_PREF_CACHE.get("at") or 0)
    if time.monotonic() - cached_at < _PREF_CACHE_SECONDS:
        return str(_PREF_CACHE.get("value") or DEFAULT_REPORT_TIME)
    value = DEFAULT_REPORT_TIME
    try:
        from .master_notify import list_bound_user_ids
        from .master_reporting import read_prefs

        user_ids = await list_bound_user_ids()
        times: list[str] = []
        for user_id in user_ids:
            prefs = await read_prefs(user_id)
            raw = prefs.get("personalWechatTime")
            if isinstance(raw, str) and re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", raw):
                times.append(raw)
        if times:
            value = min(times)
    except Exception as exc:  # noqa: BLE001 -- 读偏好失败回落默认时间
        logger.debug("[personal_wechat] 读取个人微信日报时间失败: %s", exc)
    _PREF_CACHE["at"] = time.monotonic()
    _PREF_CACHE["value"] = value
    return value


def clear_pref_cache() -> None:
    _PREF_CACHE["at"] = 0.0


# ===== 汇总卡片图（随文字日报先发到微信） =====


def _card_amount(value: Any) -> str:
    dec = _decimal(value)
    if dec < 0:
        dec = Decimal("0")
    ceiling = Decimal("999999999999.99")
    if dec > ceiling:
        dec = ceiling
    try:
        return f"{dec:.2f}"
    except (ValueError, InvalidOperation):
        return "0.00"


def _sum_card_amount(items: list[dict[str, Any]], predicate: Any | None = None) -> Decimal:
    total = Decimal("0")
    for item in items:
        if predicate is not None and not predicate(item):
            continue
        total += max(Decimal("0"), _decimal(item.get("amount")))
    return total


def _transfer_card_params(transfers: Any) -> dict[str, Any]:
    data = transfers if isinstance(transfers, dict) else {}
    inbound = [item for item in data.get("inbound") or [] if isinstance(item, dict)]
    outbound = [item for item in data.get("outbound") or [] if isinstance(item, dict)]
    in_totals = data.get("inboundTotals") if isinstance(data.get("inboundTotals"), dict) else {}
    out_totals = data.get("outboundTotals") if isinstance(data.get("outboundTotals"), dict) else {}

    in_count = int(in_totals.get("count") if in_totals.get("count") is not None else len(inbound))
    in_total = in_totals.get("total")
    if in_total is None:
        in_total = _sum_card_amount(inbound)
    in_accepted = [
        item for item in inbound if str(item.get("status") or "") == "accepted"
    ]
    in_pending = [item for item in inbound if str(item.get("status") or "") == "pending"]
    in_accepted_count = int(
        in_totals.get("acceptedCount")
        if in_totals.get("acceptedCount") is not None
        else len(in_accepted)
    )
    in_pending_count = int(
        in_totals.get("pendingCount")
        if in_totals.get("pendingCount") is not None
        else len(in_pending)
    )
    in_accepted_total = in_totals.get("acceptedTotal")
    if in_accepted_total is None:
        in_accepted_total = _sum_card_amount(in_accepted)
    in_pending_total = in_totals.get("pendingTotal")
    if in_pending_total is None:
        in_pending_total = _sum_card_amount(in_pending)

    out_count = int(out_totals.get("count") if out_totals.get("count") is not None else len(outbound))
    out_total = out_totals.get("total")
    if out_total is None:
        out_total = _sum_card_amount(outbound)
    out_accepted = [item for item in outbound if str(item.get("status") or "") == "accepted"]
    out_accepted_count = int(
        out_totals.get("acceptedCount")
        if out_totals.get("acceptedCount") is not None
        else len(out_accepted)
    )
    return {
        "inCount": max(0, in_count),
        "inTotal": _card_amount(in_total),
        "inAcceptedCount": max(0, in_accepted_count),
        "inAcceptedTotal": _card_amount(in_accepted_total),
        "inPendingCount": max(0, in_pending_count),
        "inPendingTotal": _card_amount(in_pending_total),
        "outCount": max(0, out_count),
        "outTotal": _card_amount(out_total),
        "outAcceptedCount": max(0, out_accepted_count),
    }


def build_personal_card_url(
    kind: str,
    date_label: str,
    data: dict[str, Any] | None,
    *,
    demo: bool = False,
    selected_count: int | None = None,
) -> str:
    """生成汇总卡片 PNG 的 API 地址；只带汇总数字，不带姓名/交易对手。"""
    base = str(settings.api_service_url or "").rstrip("/")
    if not base or kind not in REPORT_SOURCES:
        return ""
    payload = data if isinstance(data, dict) else {}
    params: dict[str, Any] = {
        "kind": kind,
        "date": date_label,
        "demo": 1 if demo else 0,
        "theme": "light",
    }
    if kind == "transfer":
        params.update(_transfer_card_params(payload.get("transfers")))
    else:
        groups = payload.get("groups") if isinstance(payload.get("groups"), dict) else {}
        total_groups = int(groups.get("totalGroups") or 0)
        selected = (
            int(selected_count)
            if selected_count is not None
            else len(rank_group_items(groups))
        )
        params.update(
            {
                "groups": max(0, total_groups),
                "covered": max(0, int(groups.get("coveredGroups") or total_groups)),
                "active": max(0, int(groups.get("activeGroups") or 0)),
                "messages": max(0, int(groups.get("totalMessages") or 0)),
                "selected": max(0, selected),
            }
        )
    return f"{base}/api/wechat-hub/personal-secretary/card.png?{urlencode(params)}"


def _card_images(
    kind: str,
    date_label: str,
    data: dict[str, Any] | None,
    *,
    demo: bool,
    selected_count: int | None = None,
) -> list[str]:
    url = build_personal_card_url(
        kind, date_label, data, demo=demo, selected_count=selected_count
    )
    return [url] if url else []


# ===== 推送 =====


def personal_dedup_key(user_id: str, kind: str, label: str) -> str:
    """按用户隔离的按天去重键；不同用户同一天推送互不影响。"""
    return f"{DEDUP_PREFIX}:{user_id}:{kind}:sent:{label}"


async def _push_kind(
    *,
    kind: str,
    label: str,
    text: str,
    user_ids: list[str],
    redis: Any,
    demo: bool,
    metadata_extra: dict[str, Any],
    images: list[str] | None = None,
) -> dict[str, Any]:
    from .master_notify import notify_master

    source = REPORT_SOURCES[kind]
    pushed = suppressed = failed = skipped = 0
    details: list[dict[str, Any]] = []
    for user_id in user_ids:
        dedup_key = personal_dedup_key(user_id, kind, label)
        if not demo and redis is not None:
            try:
                claimed = await redis.set(dedup_key, "1", nx=True, ex=DEDUP_TTL_SECONDS)
            except Exception as exc:  # noqa: BLE001
                logger.warning("[personal_wechat] 去重键读写失败(照常推送): %s", exc)
                claimed = True
            if not claimed:
                skipped += 1
                details.append({"user": user_id, "state": "already_sent"})
                continue
        try:
            notify_kwargs: dict[str, Any] = {
                "user_id": user_id,
                "text": text,
                "source": source,
                "metadata": {
                    "personalReport": True,
                    "reportKind": kind,
                    "reportDate": label,
                    "demo": bool(demo),
                    **metadata_extra,
                },
            }
            if images:
                notify_kwargs["images"] = images
            result = await notify_master(**notify_kwargs)
            if result.get("imSuppressed"):
                suppressed += 1
                details.append({"user": user_id, "state": "suppressed"})
            elif int(result.get("imPushOk") or 0) > 0:
                pushed += 1
                details.append({"user": user_id, "state": "pushed"})
            else:
                failed += 1
                details.append({"user": user_id, "state": "failed"})
                if not demo and redis is not None:
                    try:
                        await redis.delete(dedup_key)
                    except Exception as exc:  # noqa: BLE001
                        logger.warning("[personal_wechat] 释放去重键失败: %s", exc)
        except Exception as exc:  # noqa: BLE001
            failed += 1
            details.append({"user": user_id, "state": "failed", "error": str(exc)[:120]})
            logger.warning("[personal_wechat] %s 推给 %s 失败: %s", kind, user_id, exc)
            if not demo and redis is not None:
                try:
                    await redis.delete(dedup_key)
                except Exception as exc2:  # noqa: BLE001
                    logger.warning("[personal_wechat] 释放去重键失败: %s", exc2)
    total = len(user_ids)
    done = failed == 0 and (pushed + suppressed + skipped) == total
    payload: dict[str, Any] = {
        "done": done,
        "pushed": pushed,
        "suppressed": suppressed,
        "failed": failed,
        "users": total,
        "details": details,
    }
    if skipped:
        payload["skippedCount"] = skipped
        if skipped == total:
            payload["skipped"] = "already_sent"
    return payload


async def push_daily_personal_reports(
    date_label: str | None = None,
    *,
    demo: bool = False,
    kinds: tuple[str, ...] = ("transfer", "group"),
) -> dict[str, Any]:
    """导出本机数据，分别推「个人微信转账日报」和「个人微信群聊精选」。"""
    from .master_notify import _redis_client, list_bound_user_ids

    now = datetime.now(CN_TZ)
    label = date_label or now.strftime("%Y-%m-%d")
    if not is_personal_wechat_configured():
        reason = resolve_data_source().get("reason") or "not_configured"
        return {"ok": True, "skipped": reason, "date": label, "reports": {}}
    user_ids = await list_bound_user_ids()
    if not user_ids:
        return {"ok": True, "skipped": "no_bound_users", "date": label, "reports": {}}

    try:
        data = await fetch_daily_data(label)
    except PersonalWechatUnavailable as exc:
        logger.warning("[personal_wechat] 导出失败 date=%s: %s", label, exc)
        return {"ok": False, "date": label, "error": str(exc), "reports": {}}

    redis = _redis_client()
    reports: dict[str, Any] = {}
    if "transfer" in kinds:
        text = format_transfer_report(label, data.get("transfers"), demo=demo)
        reports["transfer"] = await _push_kind(
            kind="transfer",
            label=label,
            text=text,
            user_ids=user_ids,
            redis=redis,
            demo=demo,
            metadata_extra={"inboundCount": (data.get("transfers") or {}).get("inboundTotals", {}).get("count", 0)},
            images=_card_images("transfer", label, data, demo=demo),
        )
    if "group" in kinds:
        group_data = data.get("groups") or {}
        group_selected = len(rank_group_items(group_data))
        text = format_group_digest(label, group_data, demo=demo)
        reports["group"] = await _push_kind(
            kind="group",
            label=label,
            text=text,
            user_ids=user_ids,
            redis=redis,
            demo=demo,
            metadata_extra={"selected": group_selected},
            images=_card_images("group", label, data, demo=demo, selected_count=group_selected),
        )
    ok = all(r.get("done") for r in reports.values()) if reports else True
    return {"ok": ok, "date": label, "reports": reports}


# ===== 平台用户上传摘要（多用户按各自汇报时间推送） =====


def _time_reached(target_time: str, now: datetime) -> bool:
    """当前东八区时间是否已到 HH:mm；脏值回落 21:00。"""
    try:
        hour_raw, minute_raw = str(target_time).split(":")
        target_minutes = int(hour_raw) * 60 + int(minute_raw)
        if not (0 <= target_minutes < 24 * 60):
            raise ValueError
    except (ValueError, TypeError):
        target_minutes = 21 * 60
    current_minutes = now.hour * 60 + now.minute
    return current_minutes >= target_minutes


async def fetch_uploaded_reports(label: str) -> list[dict[str, Any]]:
    """读取平台用户上传到 user_preferences 的当天摘要（API 与 ai-service 共用契约）。"""
    from .memory_service import _get_pool  # 延迟导入，避免模块级成环

    pool = await _get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT user_id::text AS user_id, value FROM user_preferences
               WHERE "group" = $1 AND key = $2""",
            PERSONAL_WECHAT_PREF_GROUP,
            f"{UPLOADED_REPORT_KEY_PREFIX}{label}",
        )
    results: list[dict[str, Any]] = []
    for row in rows:
        raw = row["value"]
        try:
            parsed = raw if isinstance(raw, dict) else json.loads(raw) if isinstance(raw, str) else None
        except ValueError:
            continue
        if not isinstance(parsed, dict):
            continue
        data = parsed.get("data")
        if not isinstance(data, dict):
            continue
        results.append({"user_id": str(row["user_id"]), "report": parsed, "data": data})
    return results


async def push_uploaded_personal_reports(
    label: str,
    *,
    now: datetime | None = None,
    kinds: tuple[str, ...] = ("transfer", "group"),
) -> dict[str, Any]:
    """按每个用户自己的汇报设置时间与开关，推送其上传的当天个人微信摘要。"""
    from .master_notify import _bound_chats, _redis_client
    from .master_reporting import read_prefs

    now_cn = now.astimezone(CN_TZ) if now is not None and now.tzinfo else (
        (now.replace(tzinfo=CN_TZ) if now is not None else datetime.now(CN_TZ))
    )
    rows = await fetch_uploaded_reports(label)
    if not rows:
        return {"ok": True, "date": label, "skipped": "no_uploaded_reports", "users": {}}

    redis = _redis_client()
    summary: dict[str, Any] = {
        "ok": True,
        "date": label,
        "uploaded": len(rows),
        "pushed": 0,
        "failed": 0,
        "skippedUsers": 0,
        "users": {},
    }
    for row in rows:
        user_id = row["user_id"]
        report = row["report"]
        data = row["data"]
        try:
            prefs = await read_prefs(user_id)
        except Exception as exc:  # noqa: BLE001
            logger.warning("[personal_wechat] 读取用户汇报设置失败 %s: %s", user_id, exc)
            prefs = {}
        target_time = str(prefs.get("personalWechatTime") or DEFAULT_REPORT_TIME)
        if not _time_reached(target_time, now_cn):
            summary["users"][user_id] = {"skipped": "not_due", "pushTime": target_time}
            summary["skippedUsers"] += 1
            continue
        categories = prefs.get("categories") if isinstance(prefs.get("categories"), dict) else {}
        enabled_kinds = [
            kind
            for kind in kinds
            if (kind == "transfer" and categories.get("wechatTransfer", True) is not False)
            or (kind == "group" and categories.get("wechatGroupDigest", True) is not False)
        ]
        if not enabled_kinds:
            summary["users"][user_id] = {"skipped": "categories_disabled"}
            summary["skippedUsers"] += 1
            continue
        try:
            bound_chats = await _bound_chats(user_id)
        except Exception as exc:  # noqa: BLE001
            logger.warning("[personal_wechat] 读取用户微信绑定失败 %s: %s", user_id, exc)
            bound_chats = []
        if not bound_chats:
            summary["users"][user_id] = {"skipped": "no_wechat_binding"}
            summary["skippedUsers"] += 1
            continue

        owner_name = str(report.get("ownerName") or data.get("ownerName") or "").strip()[:24]
        mention_names = (
            tuple(dict.fromkeys(term for term in (owner_name, f"@{owner_name}") if term))
            if owner_name
            else ()
        )
        user_result: dict[str, Any] = {}
        if "transfer" in enabled_kinds:
            transfer_text = format_transfer_report(label, data.get("transfers"), demo=False)
            user_result["transfer"] = await _push_kind(
                kind="transfer",
                label=label,
                text=transfer_text,
                user_ids=[user_id],
                redis=redis,
                demo=False,
                metadata_extra={
                    "uploaded": True,
                    "inboundCount": (data.get("transfers") or {}).get("inboundTotals", {}).get("count", 0),
                },
                images=_card_images("transfer", label, data, demo=False),
            )
        if "group" in enabled_kinds:
            group_payload = data.get("groups") or {}
            group_selected = len(rank_group_items(group_payload, mention_names=mention_names))
            group_text = format_group_digest(
                label,
                group_payload,
                demo=False,
                owner_name=owner_name or "",
                mention_names=mention_names,
            )
            user_result["group"] = await _push_kind(
                kind="group",
                label=label,
                text=group_text,
                user_ids=[user_id],
                redis=redis,
                demo=False,
                metadata_extra={
                    "uploaded": True,
                    "selected": group_selected,
                },
                images=_card_images(
                    "group", label, data, demo=False, selected_count=group_selected
                ),
            )
        summary["users"][user_id] = user_result
        for item in user_result.values():
            summary["pushed"] += int(item.get("pushed") or 0)
            summary["failed"] += int(item.get("failed") or 0)
            summary["ok"] = bool(summary["ok"]) and bool(item.get("done"))
    return summary
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
