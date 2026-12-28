# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""发布复盘工具（2026-12-29 立）。

复用 publish_tools.get_publish_task 的只读任务快照（逐平台结果、失败原因、指标）与
content_suite_tools 的 LLM 出口，按篇生成复盘与下一篇改法；没有数据时不编造结论。
"""

from __future__ import annotations

import json
from typing import Any

from .content_suite_tools import _complete, _normalize_items, _parse_json_object
from .publish_tools import get_publish_task

_TOOL = "review_publish_task"


def _fail(code: str, message: str) -> dict[str, Any]:
    return {"tool": _TOOL, "ok": False, "errorCode": code, "message": message}


def _snapshot(detail: dict[str, Any]) -> dict[str, Any]:
    return {
        "taskId": detail.get("taskId"),
        "title": detail.get("title"),
        "format": detail.get("format"),
        "status": detail.get("status"),
        "error": detail.get("error"),
        "challenges": detail.get("challenges") or [],
        "scheduledAt": detail.get("scheduledAt"),
        "finishedAt": detail.get("finishedAt"),
        "metricsAvailable": bool(detail.get("metricsAvailable")),
        "platforms": [
            {
                "platform": item.get("platform"),
                "success": item.get("success"),
                "errorMessage": item.get("errorMessage"),
                "durationMs": item.get("durationMs"),
                "metrics": item.get("metrics"),
            }
            for item in (detail.get("platforms") or [])
            if isinstance(item, dict)
        ],
    }


async def review_publish_task(arguments: dict[str, Any]) -> dict[str, Any]:
    """按任务 id 读取发布结果与指标，生成可执行的复盘建议。"""
    if not isinstance(arguments, dict):
        return _fail("INVALID_ARGS", "arguments 必须为 dict")
    task_id = arguments.get("taskId", arguments.get("task_id", arguments.get("messageId")))
    if not isinstance(task_id, str) or not task_id.strip():
        return _fail("MISSING_TASK_ID", "taskId 必填且不能为空")
    task_id = task_id.strip()

    detail = await get_publish_task({"__user_id": arguments.get("__user_id"), "task_id": task_id})
    if not detail.get("ok"):
        return _fail(
            str(detail.get("errorCode") or "TASK_LOOKUP_FAILED"),
            str(detail.get("message") or "发布任务读取失败"),
        )
    snapshot = _snapshot(detail)
    if not snapshot["platforms"] and not snapshot["metricsAvailable"]:
        return _fail(
            "NO_REVIEW_DATA",
            "这个任务还没有发布执行记录或指标快照，暂不能复盘；请等发布完成并采集指标后再试",
        )

    system_prompt = (
        "你是中文内容运营复盘顾问。只能依据用户给的任务 JSON 快照做判断，"
        "不得编造快照里没有的播放量、点赞、粉丝数、平台规则或具体案例。"
        "有指标就对比各平台表现并指出可能原因（用“可能/建议核查”措辞，不把推测当事实）；"
        "无指标就基于发布结果与失败原因给排障建议。"
        "只输出一个 JSON 对象，不要 markdown 代码围栏，不要解释。"
        "JSON 字段：review（复盘正文，200-500 字，分点说清哪里掉量/失败）、"
        "suggestions（字符串数组，3-5 条下一篇可直接执行的改法）。"
    )
    user_prompt = (
        "以下是当前用户的发布任务快照（已脱敏，无凭据）：\n"
        + json.dumps(snapshot, ensure_ascii=False, default=str)
    )
    text, meta, failure = await _complete(_TOOL, arguments, system_prompt, user_prompt)
    if failure:
        return failure

    review = ""
    suggestions: list[str] = []
    parsed = _parse_json_object(text or "")
    if parsed is not None:
        review = str(parsed.get("review") or "").strip()
        suggestions = _normalize_items(parsed.get("suggestions"), 8)
    if not review:
        review = (text or "").strip().strip('"“”')
    if not review:
        return _fail("EMPTY_RESULT", "模型没有产出复盘内容，请稍后重试")
    return {
        "tool": _TOOL,
        "ok": True,
        "taskId": task_id,
        "title": snapshot.get("title"),
        "status": snapshot.get("status"),
        "review": review,
        "suggestions": suggestions,
        "metricsAvailable": snapshot["metricsAvailable"],
        **meta,
    }