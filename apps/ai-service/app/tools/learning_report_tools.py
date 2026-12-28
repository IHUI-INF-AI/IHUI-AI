# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""学情报告与家长进度 Agent 工具。

只读当前登录用户自己的批改记录聚合结果，复用既有 `/api/ai-marking/report`
与 `/api/ai-marking/analysis` 端点，由服务端 buildMarkingInsight 统一计算，
工具层不重复算分、不读他人数据、不写任何状态。
"""
from __future__ import annotations

from typing import Any

from .api_ops_common import api_request

_TOOL_REPORT = "generate_learning_report"
_TOOL_PROGRESS = "get_parent_progress"


def _days_of(arguments: dict[str, Any], default: int) -> tuple[int | None, str | None]:
    raw = arguments.get("days", default)
    if isinstance(raw, bool) or not isinstance(raw, (int, str)):
        return None, "days 必须为 1-3650 的整数"
    try:
        days = int(raw)
    except (TypeError, ValueError):
        return None, "days 必须为 1-3650 的整数"
    if days < 1 or days > 3650:
        return None, "days 必须为 1-3650 的整数"
    return days, None


def _uid(arguments: dict[str, Any]) -> str:
    return str(arguments.get("__user_id") or "").strip()


def _weak_labels(weak_points: Any) -> list[str]:
    out: list[str] = []
    if isinstance(weak_points, list):
        for item in weak_points:
            if isinstance(item, dict):
                label = str(item.get("errorType") or item.get("type") or "").strip()
                if not label:
                    continue
                advice = str(item.get("advice") or "").strip()
                out.append(f"{label}：{advice}" if advice else label)
            elif isinstance(item, str) and item.strip():
                out.append(item.strip())
    return out


async def generate_learning_report(arguments: dict[str, Any]) -> dict[str, Any]:
    """按最近 days 天批改记录生成学情报告正文与薄弱点列表。"""
    if not isinstance(arguments, dict):
        return {"tool": _TOOL_REPORT, "ok": False, "errorCode": "INVALID_ARGS", "message": "arguments 必须为 dict"}
    user_id = _uid(arguments)
    if not user_id:
        return {"tool": _TOOL_REPORT, "ok": False, "errorCode": "MISSING_USER", "message": "缺少当前用户身份"}
    days, err = _days_of(arguments, 30)
    if err or days is None:
        return {"tool": _TOOL_REPORT, "ok": False, "errorCode": "INVALID_DAYS", "message": err or "days 非法"}
    result = await api_request(
        "GET", "/api/ai-marking/report", tool=_TOOL_REPORT, user_id=user_id, params={"days": days}
    )
    if not result.get("ok"):
        return {
            "tool": _TOOL_REPORT,
            "ok": False,
            "errorCode": str(result.get("errorCode") or "REPORT_FAILED"),
            "message": str(result.get("message") or "学情报告生成失败"),
        }
    total = result.get("totalCount")
    total_count = total if isinstance(total, int) else 0
    avg_rate = result.get("avgRate")
    weak_points = _weak_labels(result.get("weakPoints"))
    lines = [f"近 {days} 天学习报告"]
    if total_count <= 0:
        lines.append("这段时间还没有批改记录，暂时无法生成统计。")
    else:
        lines.append(f"共批改 {total_count} 次，平均得分率 {avg_rate}%")
        for item in result.get("highlights") or []:
            lines.append(f"- {item}")
        subjects = result.get("subjects") or []
        if isinstance(subjects, list) and subjects:
            lines.append("各科情况：")
            for subject in subjects:
                if isinstance(subject, dict) and subject.get("subject"):
                    lines.append(
                        f"- {subject['subject']}：{subject.get('count', 0)} 次，平均得分率 {subject.get('avgRate', 0)}%，错题 {subject.get('wrongCount', 0)} 道"
                    )
        if weak_points:
            lines.append("薄弱点：")
            for point in weak_points:
                lines.append(f"- {point}")
        for item in result.get("suggestions") or []:
            lines.append(f"建议：{item}")
    return {
        "tool": _TOOL_REPORT,
        "ok": True,
        "days": days,
        "totalCount": total_count,
        "report": "\n".join(lines),
        "weakPoints": weak_points,
    }


async def get_parent_progress(arguments: dict[str, Any]) -> dict[str, Any]:
    """返回当前账号最近 days 天学习完成度（0-1，按平均得分率折算）与下一步建议。"""
    if not isinstance(arguments, dict):
        return {"tool": _TOOL_PROGRESS, "ok": False, "errorCode": "INVALID_ARGS", "message": "arguments 必须为 dict"}
    user_id = _uid(arguments)
    if not user_id:
        return {"tool": _TOOL_PROGRESS, "ok": False, "errorCode": "MISSING_USER", "message": "缺少当前用户身份"}
    days, err = _days_of(arguments, 7)
    if err or days is None:
        return {"tool": _TOOL_PROGRESS, "ok": False, "errorCode": "INVALID_DAYS", "message": err or "days 非法"}
    result = await api_request(
        "GET", "/api/ai-marking/analysis", tool=_TOOL_PROGRESS, user_id=user_id, params={"days": days}
    )
    if not result.get("ok"):
        return {
            "tool": _TOOL_PROGRESS,
            "ok": False,
            "errorCode": str(result.get("errorCode") or "PROGRESS_FAILED"),
            "message": str(result.get("message") or "学习进度读取失败"),
        }
    total = result.get("totalCount")
    total_count = total if isinstance(total, int) else 0
    raw_rate = result.get("avgRate")
    avg_rate = float(raw_rate) if isinstance(raw_rate, (int, float)) and not isinstance(raw_rate, bool) else 0.0
    progress = round(max(0.0, min(1.0, avg_rate / 100.0)), 4) if total_count > 0 else 0.0
    suggestions = result.get("suggestions") or []
    next_step = str(suggestions[0]) if isinstance(suggestions, list) and suggestions else "继续保持当前学习节奏"
    return {
        "tool": _TOOL_PROGRESS,
        "ok": True,
        "days": days,
        "totalCount": total_count,
        "avgRate": avg_rate,
        "progress": progress,
        "next": next_step,
    }