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

from app.core.cn_time import CN_TZ

logger = logging.getLogger(__name__)

REPORT_SOURCES = {
    "transfer": "wechat_transfer",
    "group": "wechat_group_digest",
}
DEDUP_PREFIX = "personal:wechat"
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


def score_group_candidate(candidate: dict[str, Any], group_name: str = "") -> float:
    """给一条群消息打价值分；0 分及以下视为不值得推送（纯函数，便于单测）。"""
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
        if not any(term in text for term in _MENTION_ME):
            return 0.0
    if len(compact) < 15 and not any(term in text for term in _MENTION_ME):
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

    if any(term in text for term in _MENTION_ME):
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


def rank_group_items(groups_payload: dict[str, Any], *, top_n: int = TOP_GROUP_ITEMS) -> list[dict[str, Any]]:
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
            score = score_group_candidate(candidate, group_name)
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
    date_label: str, groups_payload: dict[str, Any] | None, *, demo: bool = False
) -> str:
    """拼个人微信群聊精选（纯函数）。"""
    data = groups_payload if isinstance(groups_payload, dict) else {}
    total_groups = int(data.get("totalGroups") or 0)
    covered_groups = int(data.get("coveredGroups") or total_groups)
    active_groups = int(data.get("activeGroups") or 0)
    total_messages = int(data.get("totalMessages") or 0)
    items = rank_group_items(data)
    title = f"【个人微信群聊精选 · {date_label}{'（验收样例）' if demo else ''}】"
    lines: list[str] = [title]
    lines.append(
        f"李总，今天覆盖 {total_groups} 个群（本地消息库有记录 {covered_groups} 个、活跃 {active_groups} 个），"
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


# ===== 推送 =====


async def _push_kind(
    *,
    kind: str,
    label: str,
    text: str,
    user_ids: list[str],
    redis: Any,
    demo: bool,
    metadata_extra: dict[str, Any],
) -> dict[str, Any]:
    from .master_notify import notify_master

    source = REPORT_SOURCES[kind]
    dedup_key = f"{DEDUP_PREFIX}:{kind}:sent:{label}"
    if not demo and redis is not None:
        try:
            claimed = await redis.set(dedup_key, "1", nx=True, ex=DEDUP_TTL_SECONDS)
        except Exception as exc:  # noqa: BLE001
            logger.warning("[personal_wechat] 去重键读写失败(照常推送): %s", exc)
            claimed = True
        if not claimed:
            return {"done": True, "skipped": "already_sent", "pushed": 0, "suppressed": 0, "failed": 0}
    pushed = suppressed = failed = 0
    for user_id in user_ids:
        try:
            result = await notify_master(
                user_id=user_id,
                text=text,
                source=source,
                metadata={
                    "personalReport": True,
                    "reportKind": kind,
                    "reportDate": label,
                    "demo": bool(demo),
                    **metadata_extra,
                },
            )
            if result.get("imSuppressed"):
                suppressed += 1
            elif int(result.get("imPushOk") or 0) > 0:
                pushed += 1
            else:
                failed += 1
        except Exception as exc:  # noqa: BLE001
            failed += 1
            logger.warning("[personal_wechat] %s 推给 %s 失败: %s", kind, user_id, exc)
    if not demo and pushed == 0 and failed > 0 and redis is not None:
        try:
            await redis.delete(dedup_key)
        except Exception as exc:  # noqa: BLE001
            logger.warning("[personal_wechat] 释放去重键失败: %s", exc)
    done = (pushed + suppressed) > 0 or failed == 0
    return {
        "done": done,
        "pushed": pushed,
        "suppressed": suppressed,
        "failed": failed,
        "users": len(user_ids),
    }


async def push_daily_personal_reports(
    date_label: str | None = None,
    *,
    demo: bool = False,
    kinds: tuple[str, ...] = ("transfer", "group"),
) -> dict[str, Any]:
    """导出一次数据，分别推「个人微信转账日报」和「个人微信群聊精选」。"""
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
        )
    if "group" in kinds:
        text = format_group_digest(label, data.get("groups"), demo=demo)
        reports["group"] = await _push_kind(
            kind="group",
            label=label,
            text=text,
            user_ids=user_ids,
            redis=redis,
            demo=demo,
            metadata_extra={"selected": len(rank_group_items(data.get("groups") or {}))},
        )
    ok = all(r.get("done") for r in reports.values()) if reports else True
    return {"ok": ok, "date": label, "reports": reports}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
