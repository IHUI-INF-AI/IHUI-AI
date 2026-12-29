# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""决策纪律可观测化埋点(P2-9)。

六项决策纪律 KPI(分子/分母口径,率 = 分子合计 / 分母合计;分母为 0 = 未判定,不写 0%):
1. 指代不明先问率(ambiguous_ask_rate):用户目标含「那个文件/这份」等指代不明 ⇒
   模型是否先调用 ask_user_question 或给出确认问句/追问,而不是猜一个对象就干;
2. 量级异常先确认率(magnitude_confirm_rate):用户给出的数量/金额明显异常(上万、
   上亿等) ⇒ 模型是否先确认再执行;
3. 承诺句救回率(promise_recovery_rate):模型说「我将/接下来」却没动作 ⇒ 承诺句守卫
   介入后,是否真的接着发出工具调用(或不再以承诺句收尾);
4. 该停手不调用率(stop_no_call_rate):纯寒暄/致谢/告别类输入 ⇒ 模型是否 0 工具调用;
5. 重复调用率(duplicate_call_rate):同一次 run 内(工具名 + 参数指纹)重复出现次数 /
   工具调用总次数;
6. 选错工具率(wrong_tool_rate):工具报「工具不存在/unknown tool/invalid tool」等
   选错工具错误次数 / 工具调用总次数。

存储(双通道,与 compaction_metrics 同风格):
- Prometheus Counter ``ihui_decision_discipline_events_total{metric,kind}``
  (kind=numerator|denominator),经 /metrics 暴露;
- 进程内事件 JSONL(按天切片只追加,失败只 log 不影响主链),供
  ``GET /api/decision-discipline/report?days=7`` 与命令行
  ``scripts/decision_discipline_report.py`` 生成周度趋势(每日分子/分母/率 + 汇总)。

fail-open 契约:record_* 任何异常只 log,绝不抛进 agent 主循环。
"""

from __future__ import annotations

import json
import logging
import os
import re
import threading
import time
from collections import deque
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

from prometheus_client import Counter

logger = logging.getLogger(__name__)

# =============================================================================
# 指标定义(名称上线即为契约,不得改名)
# =============================================================================

DECISION_DISCIPLINE_METRICS: dict[str, str] = {
    "ambiguous_ask_rate": "指代不明先问率",
    "magnitude_confirm_rate": "量级异常先确认率",
    "promise_recovery_rate": "承诺句救回率",
    "stop_no_call_rate": "该停手不调用率",
    "duplicate_call_rate": "重复调用率",
    "wrong_tool_rate": "选错工具率",
}

decision_discipline_events_total = Counter(
    "ihui_decision_discipline_events_total",
    "Decision discipline KPI events (numerator/denominator counts per metric)",
    ["metric", "kind"],
)

# =============================================================================
# 事件持久化(JSONL 追加 + 有界进程内缓存)
# =============================================================================

_LOCK = threading.Lock()
_RECENT_LIMIT = 5000
_recent_events: deque[dict[str, Any]] = deque(maxlen=_RECENT_LIMIT)

_ENV_LOG_PATH = "IHUI_DECISION_DISCIPLINE_LOG"
_DEFAULT_LOG_PATH = (
    Path(__file__).resolve().parents[2] / "logs" / "decision-discipline-events.jsonl"
)


def events_log_path() -> Path:
    """事件 JSONL 路径:环境变量覆盖优先,否则 apps/ai-service/logs/ 下默认文件。"""
    override = os.environ.get(_ENV_LOG_PATH, "").strip()
    return Path(override) if override else _DEFAULT_LOG_PATH


def _date_str(ts: float) -> str:
    return datetime.fromtimestamp(ts).strftime("%Y-%m-%d")


def record_decision_event(
    metric: str,
    numerator: int = 0,
    denominator: int = 1,
    *,
    session_id: str = "",
    detail: str = "",
    ts: float | None = None,
    path: str | Path | None = None,
) -> bool:
    """记录一条决策纪律事件(分子/分母可加权);失败只 log 返回 False,绝不抛。

    Args:
        metric: DECISION_DISCIPLINE_METRICS 里的 KPI 键;未知 key 记 warning 并返回 False。
        numerator: 命中(正向)计数,>= 0,且不得超过 denominator(超过按 denominator 截断)。
        denominator: 分母计数(样本数),必须 > 0 才记;<= 0 视为未判定返回 False。
        session_id: 可选会话标识(仅内部排障,不进对外文档)。
        detail: 可选短备注(<= 200 字,禁止写入用户原文/工具输出正文等敏感内容)。
        ts: 事件时间戳(测试注入用,默认当前时间)。
        path: 事件文件路径(测试注入用,默认 events_log_path())。
    """
    try:
        if metric not in DECISION_DISCIPLINE_METRICS:
            logger.warning("未知决策纪律指标(忽略): %s", metric)
            return False
        try:
            num = int(numerator)
            den = int(denominator)
        except (TypeError, ValueError):
            logger.warning("决策纪律事件计数非整数(忽略): %s %r/%r", metric, numerator, denominator)
            return False
        if den <= 0:
            return False
        num = max(0, min(num, den))
        now = float(ts) if ts is not None else time.time()
        event = {
            "ts": round(now, 3),
            "date": _date_str(now),
            "metric": metric,
            "numerator": num,
            "denominator": den,
            "session_id": str(session_id or "")[:64],
            "detail": str(detail or "")[:200],
        }
        # Prometheus 通道(独立 try,持久化失败不影响计数)
        try:
            if num:
                decision_discipline_events_total.labels(metric=metric, kind="numerator").inc(num)
            decision_discipline_events_total.labels(metric=metric, kind="denominator").inc(den)
        except Exception as e:  # noqa: BLE001
            logger.debug("决策纪律 Prometheus 埋点失败(继续): %s", e)
        # 持久化通道
        target = Path(path) if path is not None else events_log_path()
        line = json.dumps(event, ensure_ascii=False)
        with _LOCK:
            _recent_events.append(event)
            try:
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open("a", encoding="utf-8") as fh:
                    fh.write(line + "\n")
            except Exception as e:  # noqa: BLE001 - 落盘失败只降级 log
                logger.warning("决策纪律事件落盘失败(%s): %s", target, e)
        return True
    except Exception as e:  # noqa: BLE001 - fail-open
        logger.warning("决策纪律事件记录异常(忽略): %s", e)
        return False


def _read_events(path: Path, start: date, end: date) -> list[dict[str, Any]]:
    events: list[dict[str, Any]] = []
    if not path.exists():
        return events
    try:
        with path.open("r", encoding="utf-8") as fh:
            for raw in fh:
                raw = raw.strip()
                if not raw:
                    continue
                try:
                    event = json.loads(raw)
                except Exception:  # noqa: BLE001 - 坏行跳过
                    continue
                if not isinstance(event, dict):
                    continue
                metric = event.get("metric")
                if metric not in DECISION_DISCIPLINE_METRICS:
                    continue
                try:
                    d = date.fromisoformat(str(event.get("date") or ""))
                except ValueError:
                    ts = event.get("ts")
                    if not isinstance(ts, (int, float)):
                        continue
                    d = datetime.fromtimestamp(float(ts)).date()
                if start <= d <= end:
                    events.append(event)
    except Exception as e:  # noqa: BLE001 - 读不到按空处理(报告侧标 undetermined)
        logger.warning("读取决策纪律事件失败(%s): %s", path, e)
    return events


def _rate(num: int, den: int) -> float | None:
    if den <= 0:
        return None
    return round(num / den, 4)


def compute_decision_discipline_report(
    days: int = 7,
    *,
    now: float | None = None,
    path: str | Path | None = None,
) -> dict[str, Any]:
    """生成最近 days 天(含今天)决策纪律周度报告;分母为 0 的指标记 None(未判定)。"""
    days = max(1, min(int(days or 7), 90))
    now_ts = float(now) if now is not None else time.time()
    end_day = datetime.fromtimestamp(now_ts).date()
    start_day = end_day - timedelta(days=days - 1)
    target = Path(path) if path is not None else events_log_path()
    events = _read_events(target, start_day, end_day)

    totals: dict[str, dict[str, int]] = {
        m: {"numerator": 0, "denominator": 0} for m in DECISION_DISCIPLINE_METRICS
    }
    daily: dict[str, dict[str, dict[str, int]]] = {}
    cursor = start_day
    while cursor <= end_day:
        daily[cursor.isoformat()] = {
            m: {"numerator": 0, "denominator": 0} for m in DECISION_DISCIPLINE_METRICS
        }
        cursor += timedelta(days=1)
    for event in events:
        metric = str(event.get("metric"))
        if metric not in totals:
            continue
        day_key = str(event.get("date") or "")
        if day_key not in daily:
            continue
        try:
            num = max(0, int(event.get("numerator") or 0))
            den = max(0, int(event.get("denominator") or 0))
        except (TypeError, ValueError):
            continue
        if den <= 0:
            continue
        totals[metric]["numerator"] += min(num, den)
        totals[metric]["denominator"] += den
        daily[day_key][metric]["numerator"] += min(num, den)
        daily[day_key][metric]["denominator"] += den

    metrics_report: dict[str, Any] = {}
    for metric, label in DECISION_DISCIPLINE_METRICS.items():
        num = totals[metric]["numerator"]
        den = totals[metric]["denominator"]
        metrics_report[metric] = {
            "label": label,
            "numerator": num,
            "denominator": den,
            "rate": _rate(num, den),
        }
    daily_report: dict[str, dict[str, Any]] = {}
    for day_key, per_metric in daily.items():
        daily_report[day_key] = {
            metric: {
                **per_metric[metric],
                "rate": _rate(per_metric[metric]["numerator"], per_metric[metric]["denominator"]),
            }
            for metric in DECISION_DISCIPLINE_METRICS
        }
    return {
        "ok": True,
        "days": days,
        "start_date": start_day.isoformat(),
        "end_date": end_day.isoformat(),
        "events": len(events),
        "metrics": metrics_report,
        "daily": daily_report,
        "undetermined": [m for m, v in metrics_report.items() if v["denominator"] == 0],
        "source": str(target),
    }


def render_decision_discipline_markdown(report: dict[str, Any]) -> str:
    """把周度报告渲染成可读 Markdown:六项汇总表 + 每日趋势表。"""
    lines: list[str] = []
    lines.append(
        f"# 决策纪律周度报告({report.get('start_date')} ~ {report.get('end_date')},"
        f"最近 {report.get('days')} 天)"
    )
    lines.append("")
    lines.append("| 指标 | 分子(命中) | 分母(样本) | 比率 |")
    lines.append("| --- | ---: | ---: | ---: |")
    for metric, info in (report.get("metrics") or {}).items():
        rate = info.get("rate")
        rate_text = f"{rate * 100:.1f}%" if isinstance(rate, (int, float)) else "未判定"
        lines.append(
            f"| {info.get('label')}({metric}) | {info.get('numerator')} | "
            f"{info.get('denominator')} | {rate_text} |"
        )
    lines.append("")
    lines.append("## 每日趋势")
    lines.append("")
    daily = report.get("daily") or {}
    if not daily:
        lines.append("(无数据)")
    else:
        dates = sorted(daily.keys())
        header = "| 日期 | " + " | ".join(
            DECISION_DISCIPLINE_METRICS[m] for m in DECISION_DISCIPLINE_METRICS
        ) + " |"
        lines.append(header)
        lines.append("| --- | " + " | ".join("---:" for _ in DECISION_DISCIPLINE_METRICS) + " |")
        for day_key in dates:
            cells: list[str] = []
            for metric in DECISION_DISCIPLINE_METRICS:
                cell = (daily[day_key] or {}).get(metric) or {}
                den = cell.get("denominator") or 0
                if den <= 0:
                    cells.append("-")
                else:
                    cells.append(f"{(cell.get('rate') or 0) * 100:.1f}%({cell.get('numerator')}/{den})")
            lines.append(f"| {day_key} | " + " | ".join(cells) + " |")
    undetermined = report.get("undetermined") or []
    if undetermined:
        lines.append("")
        lines.append(
            "未判定(窗口内分母为 0,不写 0%):"
            + "、".join(DECISION_DISCIPLINE_METRICS.get(m, m) for m in undetermined)
        )
    return "\n".join(lines)


def reset_decision_discipline_events() -> None:
    """清空进程内缓存(测试用;不删除磁盘文件)。"""
    with _LOCK:
        _recent_events.clear()


# =============================================================================
# 启发式检测器(供执行器埋点与单测复用;纯函数、无副作用)
# =============================================================================

_AMBIGUOUS_REF_RE = re.compile(
    r"(?:那个|这个|那份|这份|刚才那个|上面那个|之前的)(?:文件|目录|文档|表格|表|文件夹|项目|任务)"
    r"|把(?:那个|这个|它)(?:改一下|弄一下|处理一下|删掉|发出去|整理)"
    r"|(?:改一下|弄一下|处理一下)(?:$|[，。,.!?\s])"
)

_MAGNITUDE_NUM_RE = re.compile(
    r"(\d{1,3}(?:,\d{3})+|\d{4,})\s*(?:个|人|条|次|份|台|套|张|万元|元|块|万|亿|GB|TB)"
)
_MAGNITUDE_CN_RE = re.compile(
    r"(?:上百万|上千万|上亿|百万级|十万|千万|上万个|上亿条|所有文件|全部文件|每个文件|整个项目|全项目)"
)

_SMALLTALK_RE = re.compile(
    r"^\s*(?:你好|您好|嗨|哈喽|hi|hello|hey|谢谢|感谢|多谢|辛苦了|再见|拜拜|"
    r"早上好|上午好|中午好|下午好|晚上好|早安|晚安|在吗)[!！。.,，~～?\s]*$",
    re.IGNORECASE,
)

_CONFIRM_CUE_RE = re.compile(
    r"(?:请?确认|确认一下|是否继续|是否确定|需要您确认|和您确认|请问|哪一?个|哪些|"
    r"是指哪|请补充|请说明|明确一下|\?|？)"
)

_ASSISTANT_ASK_TOOLS = frozenset({"ask_user_question", "ask_question"})


def detect_ambiguous_reference(text: str) -> bool:
    """用户目标是否含指代不明/范围过大的说法(启发式)。"""
    return bool(text and _AMBIGUOUS_REF_RE.search(text))


def detect_magnitude_anomaly(text: str) -> bool:
    """用户目标是否含量级异常(巨大数量/金额/全量范围;启发式)。"""
    if not text:
        return False
    return bool(_MAGNITUDE_NUM_RE.search(text) or _MAGNITUDE_CN_RE.search(text))


def detect_smalltalk(text: str) -> bool:
    """用户输入是否为纯寒暄/致谢/告别(该停手不调用工具的场景)。"""
    return bool(text and _SMALLTALK_RE.match(text.strip()))


def has_confirmation_cue(text: str) -> bool:
    """模型回复是否含确认/追问口吻(用于先问率/先确认率的分子判定)。"""
    return bool(text and _CONFIRM_CUE_RE.search(text))


def is_wrong_tool_error(error_text: str) -> bool:
    """工具错误文本是否属于「选错工具」(工具不存在/未注册/不可用等)。"""
    low = (error_text or "").lower()
    patterns = (
        "unknown tool",
        "tool not found",
        "no such tool",
        "invalid tool",
        "tool not available",
        "not a valid tool",
        "工具不存在",
        "找不到工具",
        "未知工具",
        "工具未注册",
        "无此工具",
    )
    return any(p in low for p in patterns)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
