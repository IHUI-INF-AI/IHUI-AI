# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管派活收口后的「交付对账」（A 层，2026-12-27）。

背景：后台派发 `async: true` 跑完只在 `ops.py::_notify_background_done` 写回
「做完了 + 摘要」，没有任何一環按用户原话逐条核对。这里补上：

1. `judge_dispatch_acceptance` —— 失败/取消/无结果确定性判 `unmet`/`unverified`
   （不调模型）；成功有结果时调一次无工具的总管模型，只让它按原话逐条对账，
   输出 JSON `{verdict, checklist, summary, next}`。
2. `render_acceptance_block` —— 把对账回执渲染成用户看的中文短块。
3. `acceptance_metadata` —— 写进 `agent_runs.metadata.acceptance` 的 JSON 形状。

边界：对账是**判断**不是重跑——不自动重派、不改需求、不写记忆；模型/网络任何
异常全部吞掉（返回 None），绝不拖垮主写回与事件循环。
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
from datetime import UTC, datetime
from typing import Any

logger = logging.getLogger(__name__)

#: 四种判定 → 中文标签（唯一真相源；master.md 与前端/测试都按这四个词）。
VERDICT_LABELS: dict[str, str] = {
    "met": "达成",
    "partial": "部分达成",
    "unmet": "未达成",
    "unverified": "无法验证",
}
_VERDICT_LABELS = VERDICT_LABELS
_ITEM_STATUS = {"met", "missing", "unclear"}
_CHECKLIST_LIMIT = 12
#: 对账模型单次调用上限（秒）：对账是附赠能力，宁可没有也不能拖住写回。
JUDGE_TIMEOUT_S = 25.0
#: 交给对账模型的执行结果最长字符数。
_OUTPUT_LIMIT = 6000
_GOAL_LIMIT = 800


def _now_iso() -> str:
    return datetime.now(UTC).isoformat()


def _short(value: Any, limit: int) -> str:
    text = " ".join(str(value or "").split())
    if len(text) <= limit:
        return text
    return text[: max(1, limit - 1)] + "…"


def _receipt(
    verdict: str,
    *,
    goal: str,
    checklist: list[dict[str, str]] | None = None,
    summary: str = "",
    next_step: str = "",
) -> dict[str, Any]:
    if verdict not in VERDICT_LABELS:
        verdict = "unverified"
    return {
        "verdict": verdict,
        "verdictLabel": VERDICT_LABELS[verdict],
        "goal": goal,
        "checklist": checklist or [],
        "summary": summary,
        "next": next_step,
        "judgedAt": _now_iso(),
        "source": "async_writeback",
    }


def _normalize_checklist(raw: Any) -> list[dict[str, str]]:
    if not isinstance(raw, list):
        return []
    items: list[dict[str, str]] = []
    for entry in raw[:_CHECKLIST_LIMIT]:
        if isinstance(entry, dict):
            item = _short(entry.get("item") or entry.get("requirement") or "", 120)
            note = _short(entry.get("note") or entry.get("evidence") or "", 200)
            status = str(entry.get("status") or "").strip().lower()
        else:
            item, note, status = _short(entry, 120), "", ""
        if not item:
            continue
        if status not in _ITEM_STATUS:
            status = "unclear"
        items.append({"item": item, "status": status, "note": note})
    return items


def parse_acceptance_reply(text: str) -> dict[str, Any] | None:
    """解析对账模型回复 → `{verdict, verdictLabel, checklist, summary, next}`。

    - 容忍 ```json 围栏与前后闲聊（截取第一个 `{` 到最后一个 `}`）；
    - 不是 JSON / 不是对象 → None（调用方不附对账块，照常写回主文案）；
    - JSON 合法但 verdict 非法 → 回退 `unverified`，保留 checklist/summary 供人复核。
    """
    raw = str(text or "").strip()
    if not raw:
        return None
    candidate = raw
    fenced = re.search(r"```(?:json)?\s*(.*?)```", raw, re.S | re.I)
    if fenced and fenced.group(1).strip():
        candidate = fenced.group(1).strip()
    if not candidate.startswith("{"):
        start = candidate.find("{")
        end = candidate.rfind("}")
        if start == -1 or end <= start:
            return None
        candidate = candidate[start : end + 1]
    try:
        data = json.loads(candidate)
    except Exception:  # noqa: BLE001 -- 模型偶发输出非 JSON 属预期内的失败
        return None
    if not isinstance(data, dict):
        return None
    verdict = str(data.get("verdict") or "").strip().lower()
    if verdict not in VERDICT_LABELS:
        verdict = "unverified"
    return {
        "verdict": verdict,
        "verdictLabel": VERDICT_LABELS[verdict],
        "checklist": _normalize_checklist(data.get("checklist")),
        "summary": _short(data.get("summary") or "", 300),
        "next": _short(data.get("next") or data.get("nextStep") or "", 300),
    }


def _build_judge_prompt(*, goal: str, label: str, output: str) -> str:
    return (
        "你是总管。你刚把一件事安排出去，执行方交回了结果。请严格按用户原始要求逐条对账。\n"
        "只输出一个 JSON 对象，不要输出任何解释文字，不要用 markdown 标题。\n\n"
        f"用户原始要求 / 目标：\n{_short(goal or label or '那件事', _GOAL_LIMIT)}\n\n"
        f"执行方交回的结果：\n{_short(output, _OUTPUT_LIMIT)}\n\n"
        "输出 JSON 结构（字段名逐字照抄）：\n"
        '{"verdict":"met|partial|unmet|unverified",'
        '"checklist":[{"item":"要求点","status":"met|missing|unclear","note":"证据或缺口"}],'
        '"summary":"一句话结论","next":"还缺什么、建议怎么补；达成了就留空"}\n\n'
        "判定口径：\n"
        "- met：用户要求的每一件事都有明确结果且与要求一致；\n"
        "- partial：做了一部分，还有明确缺口；\n"
        "- unmet：没做成，或结果与要求不符；\n"
        "- unverified：结果里看不出是否满足，缺少证据；\n"
        "checklist 按用户原话逐条列，每条 status 取 met/missing/unclear；"
        "不确定就选 unverified 或 partial，不许替执行方说好话。"
    )


async def _ask_judge_model(
    user_id: str, *, goal: str, label: str, output: str
) -> dict[str, Any] | None:
    # 懒加载：master_chat 在模块级 import 了很多 services，这里放到函数内避免循环依赖。
    from app.api.v1.master_chat import (  # noqa: PLC0415
        _call_master_once,
        _master_model_for,
        _master_system_prompt,
    )

    # 与正常总管对话同一条档位解析：explicit=None ⇒ 用户档位 → MASTER_CHAT_MODEL
    # → 默认主链模型（DeepSeek V4.1 Flash），_call_master_once 内再补健康熔断降级链。
    # 不能传裸 "auto"：resolve_master_model 把任何非空 explicit 原样当模型名，
    # "auto" 会被网关当 auto 池路由（实测 25s 内轮询多个 404/502 候选导致对账超时）。
    model = await _master_model_for(user_id, None)
    if not model:
        model = await _master_model_for(user_id, "auto")
    system_prompt = await _master_system_prompt("总管", user_id, "交付对账")
    data = await _call_master_once(
        user_id=user_id,
        session_prefix="master-acceptance",
        model=model,
        prompt=_build_judge_prompt(goal=goal, label=label, output=output),
        system_prompt=system_prompt,
        allowed_tools=[],
        max_iterations=1,
        strict_tool_use=False,
    )
    text = str(data.get("final_response") or "").strip()
    return parse_acceptance_reply(text)


async def judge_dispatch_acceptance(
    *,
    user_id: str,
    goal: str,
    label: str,
    outcome: Any,
    failure: BaseException | None,
) -> dict[str, Any] | None:
    """后台派发收口后按用户原话逐条对账；拿不到就返回 None（不拖垮写回）。"""
    shown_goal = _short(goal or label or "刚才那件事", _GOAL_LIMIT)
    if failure is not None:
        message = getattr(failure, "message", None) or str(failure)
        return _receipt(
            "unmet",
            goal=shown_goal,
            summary=f"任务没跑成：{_short(message, 200)}",
            next_step="可以让我换个做法重试，或换一个更合适的智能体，也可以改要求再做。",
        )
    data = outcome if isinstance(outcome, dict) else {}
    status = str(data.get("runStatus") or data.get("status") or "")
    output = str(data.get("output") or "").strip()
    if status in ("canceled", "cancelled"):
        return _receipt(
            "unmet",
            goal=shown_goal,
            summary="任务被停掉了，没有交付结果。",
            next_step="要接着做就说一声，我重新安排。",
        )
    if not output:
        if status in ("failed", ""):
            reason = (
                data.get("errorMessage")
                or data.get("error")
                or ("没有返回原因" if status == "failed" else "没有回执")
            )
            return _receipt(
                "unmet",
                goal=shown_goal,
                summary=f"任务没跑成：{_short(reason, 200)}",
                next_step="可以让我换个做法重试，或换一个更合适的智能体，也可以改要求再做。",
            )
        return _receipt(
            "unverified",
            goal=shown_goal,
            summary="回执说做完了，但没有交回任何结果，没法核对。",
            next_step="让执行方补交结果，或者我重跑一次。",
        )
    try:
        judged = await asyncio.wait_for(
            _ask_judge_model(user_id, goal=shown_goal, label=label, output=output),
            timeout=JUDGE_TIMEOUT_S,
        )
    except Exception as error:  # noqa: BLE001 -- 对账是附赠，任何失败都不影响主写回
        # 带类型名：TimeoutError 的 str 是空串，只打 str(error) 会留下一条「失败: 」查不出原因。
        logger.warning("[master-acceptance] 对账模型调用失败: %s: %s", type(error).__name__, error)
        return None
    if not isinstance(judged, dict):
        return None
    return {
        **judged,
        "goal": shown_goal,
        "judgedAt": _now_iso(),
        "source": "async_writeback",
    }


def render_acceptance_block(receipt: Any) -> str:
    """把对账回执渲染成用户看的中文短块；空/非 dict → 空串。"""
    if not isinstance(receipt, dict):
        return ""
    verdict = str(receipt.get("verdict") or "")
    label = str(receipt.get("verdictLabel") or VERDICT_LABELS.get(verdict) or "无法验证")
    lines = [f"【交付对账】{label}（按你原话对账）"]
    checklist = receipt.get("checklist") or []
    if isinstance(checklist, list):
        for entry in checklist:
            if not isinstance(entry, dict):
                continue
            item = str(entry.get("item") or "").strip()
            if not item:
                continue
            mark = "✅" if entry.get("status") == "met" else "⚠️"
            note = str(entry.get("note") or "").strip()
            lines.append(f"{mark} {item}" + (f"：{note}" if note else ""))
    summary = str(receipt.get("summary") or "").strip()
    if summary:
        lines.append(f"结论：{summary}")
    next_step = str(receipt.get("next") or "").strip()
    if next_step:
        lines.append(f"下一步：{next_step}")
    return "\n".join(lines)


def acceptance_metadata(receipt: Any) -> dict[str, Any]:
    """写进 `agent_runs.metadata.acceptance` 的 JSON 形状；没有回执时给 unverified 占位。"""
    if isinstance(receipt, dict) and receipt.get("verdict") in VERDICT_LABELS:
        return dict(receipt)
    return {
        "verdict": "unverified",
        "verdictLabel": VERDICT_LABELS["unverified"],
        "goal": "",
        "checklist": [],
        "summary": "对账没有取到结果",
        "next": "",
        "judgedAt": _now_iso(),
        "source": "async_writeback",
    }
