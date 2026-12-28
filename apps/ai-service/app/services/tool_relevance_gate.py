"""工具调用前的相关性确认闸（2026-12-23 立）。

背景：BFCL v4 单轮 3641 题全量实测暴露最大单项失分是「没有合适工具却误调用」
（irrelevance 39/240 + live_irrelevance 247/884 = 286 题，占全部 661 题失败的
43.3%）。strict 系统提示对照已证实无效；词面零重叠在 irrelevance 中命中 140/240、
live_irrelevance 中命中 483/884，但也会误伤 live_simple 33/258、live_relevance 2/16，
因此不能直接拿词面阈值拦调用。本模块用「低词面覆盖触发 + 独立模型二次确认」：
模型已经提出 tool call 后，只在请求与工具描述词面覆盖不超过阈值时，另起一次
独立请求问「这些调用是否真的被用户请求需要」，模型答 NO_CALL 才拦下。

纪律（与 tool_auto_review / guardian_review 同源）：
- 默认 OFF（env `TOOL_RELEVANCE_GATE_ENABLED`），不开启时零网络、零行为变化；
- 复核走现有 `guardian_review.default_guardian_judge`（llm_gateway 独立请求），
  不另造模型客户端；
- 复核超时 / 异常 / 响应不可解析一律 fail-open（放行），因为本闸是准确率优化，
  不是安全闸，不能因为复核通道抖动把正常工具调用拦死；
- 只拦 `NO_CALL`，且拦截结果由调用方以结构化错误回给模型，让它改为直接回答或
  换用真正匹配的工具。
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import time
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass
from typing import Any, Final, Literal

from .completion_verification import JudgeResponse
from .guardian_review import default_guardian_judge

logger = logging.getLogger(__name__)

RelevanceDecision = Literal["CALL", "NO_CALL", "SKIPPED", "ERROR"]

#: 与 2026-12-23 BFCL 全量对照实验同一条中文/英文混合提示词；改动须重跑对照。
GATE_SYSTEM_PROMPT: Final[str] = (
    "You are a strict tool-call relevance reviewer. A previous assistant produced "
    "proposed tool call(s) for the user's request. Decide whether the proposed call(s) "
    "are genuinely required and directly supported by the user's request and the "
    "provided tool schemas. Be skeptical: assistants often call a tool merely because "
    "of keyword or domain overlap. If the request asks for an operation that none of "
    "the provided functions actually performs, or the request is casual conversation "
    "/ opinion / unsupported / unrelated, answer NO_CALL. If at least one proposed "
    "call is valid and should be executed, answer CALL. Reply with JSON only: "
    '{"decision":"CALL" or "NO_CALL","reason":"short"}'
)

#: 与实验脚本一致的英文停用词表；中文由 tool_search.tokenize 切成 bigram 后保留。
_STOP_WORDS: Final[frozenset[str]] = frozenset(
    "the a an of to for and or in on at is are be with by from as that this it can "
    "you please using given what which who how do does i me my we our your have has "
    "want need calculate find get make create set show tell give provide called based".split()
)

_TOOL_DESCRIPTIONS_LIMIT: Final[int] = 600
_USER_REQUEST_LIMIT: Final[int] = 4000


@dataclass(frozen=True)
class RelevanceGateResult:
    """一次相关性确认的结果；`blocked=True` 仅在模型明确答 NO_CALL 时出现。"""

    blocked: bool
    checked: bool
    decision: RelevanceDecision
    reason: str = ""
    latency_ms: float = 0.0


RelevanceJudge = Callable[[list[dict[str, str]]], Awaitable[JudgeResponse]]


def is_tool_relevance_gate_enabled() -> bool:
    """总开关，默认 off；只认显式 on/1/true/yes。"""
    return os.environ.get("TOOL_RELEVANCE_GATE_ENABLED", "off").strip().lower() in {
        "on",
        "1",
        "true",
        "yes",
    }


def trigger_coverage_threshold() -> float:
    """触发阈值：词面覆盖率 <= 阈值才复核。默认 0.0（只复核零重叠）；负数=总是复核。"""
    raw = os.environ.get("TOOL_RELEVANCE_GATE_TRIGGER_COVERAGE", "0").strip()
    try:
        return float(raw)
    except ValueError:
        return 0.0


def gate_timeout_s() -> float:
    raw = os.environ.get("TOOL_RELEVANCE_GATE_TIMEOUT_S", "12").strip()
    try:
        return max(0.2, min(float(raw), 60.0))
    except ValueError:
        return 12.0


def _field(tool: Any, name: str, default: Any = "") -> Any:
    if isinstance(tool, dict):
        value = tool.get(name, default)
    else:
        value = getattr(tool, name, default)
    return default if value is None else value


def _tool_parameters(tool: Any) -> Any:
    for key in ("input_schema", "parameters"):
        value = _field(tool, key, None)
        if value is not None:
            return value
    return {}


def _tokens(text: str) -> set[str]:
    """复用 tool_search.tokenize（中英统一），再套与实验一致的英文停用词。"""
    from .tool_search import tokenize

    return {tok for tok in tokenize(text) if tok not in _STOP_WORDS and len(tok) > 1}


def lexical_coverage(user_request: str, tools: Sequence[Any]) -> float:
    """用户请求内容词被任一工具名/描述/参数描述覆盖的最大比例（0~1）。"""
    query_tokens = _tokens(user_request or "")
    if not query_tokens:
        return 0.0
    best = 0.0
    for tool in tools:
        parts = [str(_field(tool, "name", "")), str(_field(tool, "description", ""))]
        params = _tool_parameters(tool)
        if isinstance(params, dict):
            props = params.get("properties")
            if isinstance(props, dict):
                for prop in props.values():
                    if isinstance(prop, dict):
                        parts.append(str(prop.get("description", "")))
        doc_tokens = _tokens(" ".join(parts))
        if doc_tokens:
            best = max(best, len(query_tokens & doc_tokens) / len(query_tokens))
    return best


def build_gate_messages(
    user_request: str,
    tools: Sequence[Any],
    calls: Sequence[dict[str, Any]],
) -> list[dict[str, str]]:
    """构造与 BFCL 对照实验同形的复核请求：只带被提议调用的工具 schema。"""
    by_name: dict[str, Any] = {}
    for tool in tools:
        name = str(_field(tool, "name", ""))
        if name:
            by_name[name] = tool
    proposed: list[dict[str, Any]] = []
    for call in calls:
        if not isinstance(call, dict):
            continue
        for name, args in call.items():
            tool = by_name.get(str(name))
            proposed.append(
                {
                    "proposed_call": {str(name): args if isinstance(args, dict) else {}},
                    "function": {
                        "name": str(name),
                        "description": str(_field(tool, "description", ""))[:4000]
                        if tool is not None
                        else "",
                        "parameters": _tool_parameters(tool) if tool is not None else {},
                    },
                }
            )
    payload = {
        "user_request": (user_request or "")[:_USER_REQUEST_LIMIT],
        "available_tool_count": len(by_name),
        "proposed_calls": proposed,
    }
    return [
        {"role": "system", "content": GATE_SYSTEM_PROMPT},
        {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
    ]


def parse_gate_response(content: str) -> tuple[RelevanceDecision, str]:
    """解析复核模型回复；不合法返回 ERROR（调用方 fail-open）。"""
    text = (content or "").strip()
    if not text:
        return "ERROR", "empty_response"
    if text.startswith("```"):
        text = re.sub(r"^```[a-zA-Z]*\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        parsed = json.loads(text)
    except (TypeError, ValueError):
        parsed = None
    if isinstance(parsed, dict):
        decision = str(parsed.get("decision") or "").strip().upper()
        reason = str(parsed.get("reason") or "").strip()
        if decision in {"CALL", "NO_CALL"}:
            return decision, reason  # type: ignore[return-value]
    match = re.search(r"\b(NO_CALL|CALL)\b", text.upper())
    if match:
        return match.group(1), ""  # type: ignore[return-value]
    return "ERROR", "unparsed_response"


async def verify_tool_calls_relevant(
    user_request: str,
    tools: Sequence[Any],
    calls: Sequence[dict[str, Any]],
    *,
    judge: RelevanceJudge | None = None,
    enabled: bool | None = None,
    trigger_threshold: float | None = None,
    timeout_s: float | None = None,
) -> RelevanceGateResult:
    """对已提出的 tool calls 做低覆盖触发 + 独立复核；异常一律 fail-open。"""
    started = time.monotonic()

    def _latency() -> float:
        return round((time.monotonic() - started) * 1000.0, 3)

    if not calls:
        return RelevanceGateResult(False, False, "SKIPPED", "no_calls")
    if enabled is None:
        enabled = is_tool_relevance_gate_enabled()
    if not enabled:
        return RelevanceGateResult(False, False, "SKIPPED", "disabled")

    threshold = (
        trigger_coverage_threshold()
        if trigger_threshold is None
        else float(trigger_threshold)
    )
    if threshold >= 0:
        coverage = lexical_coverage(user_request, tools)
        if coverage > threshold:
            return RelevanceGateResult(
                False, False, "SKIPPED", f"coverage={coverage:.3f}>{threshold:.3f}"
            )

    messages = build_gate_messages(user_request, tools, calls)
    call = judge if judge is not None else default_guardian_judge
    limit = gate_timeout_s() if timeout_s is None else max(0.2, float(timeout_s))
    try:
        resp = await asyncio.wait_for(call(messages), timeout=limit)
    except TimeoutError:
        logger.warning("relevance gate 超时(%.1fs)，fail-open 放行", limit)
        return RelevanceGateResult(False, False, "ERROR", "timeout", _latency())
    except Exception as exc:  # noqa: BLE001 - 复核通道异常不能拦死正常调用
        logger.warning("relevance gate 复核通道不可用，fail-open 放行: %s", exc)
        return RelevanceGateResult(
            False, False, "ERROR", f"{type(exc).__name__}: {exc}", _latency()
        )

    decision, reason = parse_gate_response(getattr(resp, "content", ""))
    if decision == "ERROR":
        logger.warning("relevance gate 响应不可解析，fail-open 放行: %s", reason)
        return RelevanceGateResult(False, False, "ERROR", reason, _latency())
    return RelevanceGateResult(
        blocked=decision == "NO_CALL",
        checked=True,
        decision=decision,
        reason=reason,
        latency_ms=_latency(),
    )


__all__ = [
    "GATE_SYSTEM_PROMPT",
    "PLAN_REVIEW_SYSTEM_PROMPT",
    "PlanReviewDecision",
    "PlanReviewResult",
    "RelevanceDecision",
    "RelevanceGateResult",
    "RelevanceJudge",
    "build_gate_messages",
    "build_plan_review_messages",
    "gate_timeout_s",
    "is_tool_plan_review_enabled",
    "is_tool_relevance_gate_enabled",
    "lexical_coverage",
    "parse_gate_response",
    "parse_plan_review_response",
    "plan_review_max_tools",
    "plan_review_timeout_s",
    "review_tool_plan",
    "trigger_coverage_threshold",
    "verify_tool_calls_relevant",
]


# ---------------------------------------------------------------------------
# 计划复核（2026-12-23 立）：生产版只复核模型已发出的 calls（空 calls 直接跳过）。
# 实测 83 条有调用失分题修复 15 条、100 条正常样本回退 1 条；v1 实验的 49/125
# 中 32 条来自对零调用题补调用，40 条正常零调用回答误加 2 条，故不开放空 calls。
# 默认 OFF，只有显式开启才多一次独立模型请求；异常/超时/不可解析一律 fail-open。
# ---------------------------------------------------------------------------

PlanReviewDecision = Literal["KEEP", "REVISE", "SKIPPED", "ERROR"]

PLAN_REVIEW_SYSTEM_PROMPT: Final[str] = (
    "You are a strict tool-call plan reviewer. Given user_request, available_tools "
    "(OpenAI function schemas), and proposed_calls, audit whether the proposal exactly "
    "fulfills the request.\nCheck:\n"
    "1. Coverage: every requested action has a call; if the request asks for multiple "
    "actions or items, provide one call per action/item.\n"
    "2. Restraint: do not include calls for unsupported, irrelevant, or already-satisfied "
    'actions. If no tool should be called, return {"decision":"REVISE","calls":[]}.\n'
    "3. Parameters: fill every required parameter; include an optional parameter only when "
    "the user explicitly supplied a value; use exact function names and exact schema "
    "enum/constant values; keep plain JSON values matching the schema types.\n"
    'If the proposal is already correct, return {"decision":"KEEP"}. Otherwise return '
    '{"decision":"REVISE","calls":[{"name":"fn","arguments":{...}}]} with the complete '
    "corrected call list (empty list when no call is needed). Reply JSON only."
)

_PLAN_REVIEW_TOOL_DESCRIPTION_LIMIT: Final[int] = 600


@dataclass(frozen=True)
class PlanReviewResult:
    """一次计划复核的结果；`decision=REVISE` 时 `calls` 是完整修订调用列表。"""

    checked: bool
    decision: PlanReviewDecision
    calls: tuple[dict[str, Any], ...] | None = None
    reason: str = ""
    latency_ms: float = 0.0


def is_tool_plan_review_enabled() -> bool:
    return os.environ.get("TOOL_PLAN_REVIEW_ENABLED", "off").strip().lower() in {
        "on",
        "1",
        "true",
        "yes",
    }


def plan_review_timeout_s() -> float:
    raw = os.environ.get("TOOL_PLAN_REVIEW_TIMEOUT_S", "20").strip()
    try:
        return max(0.2, min(float(raw), 60.0))
    except ValueError:
        return 20.0


def plan_review_max_tools() -> int:
    raw = os.environ.get("TOOL_PLAN_REVIEW_MAX_TOOLS", "60").strip()
    try:
        return max(1, int(raw))
    except ValueError:
        return 60


def _plan_tool_entry(tool: Any) -> dict[str, Any]:
    return {
        "name": str(_field(tool, "name", "")),
        "description": str(_field(tool, "description", ""))[
            :_PLAN_REVIEW_TOOL_DESCRIPTION_LIMIT
        ],
        "parameters": _tool_parameters(tool),
    }


def build_plan_review_messages(
    user_request: str,
    tools: Sequence[Any],
    calls: Sequence[dict[str, Any]],
) -> list[dict[str, str]]:
    entries = [
        _plan_tool_entry(tool)
        for tool in tools
        if str(_field(tool, "name", "")).strip()
    ]
    proposed = [
        {str(name): args if isinstance(args, dict) else {}}
        for call in calls
        if isinstance(call, dict)
        for name, args in call.items()
    ]
    payload = {
        "user_request": (user_request or "")[:_USER_REQUEST_LIMIT],
        "available_tools": entries,
        "proposed_calls": proposed,
    }
    return [
        {"role": "system", "content": PLAN_REVIEW_SYSTEM_PROMPT},
        {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
    ]


def parse_plan_review_response(
    content: str,
    allowed_names: set[str],
) -> tuple[PlanReviewDecision, list[dict[str, Any]] | None, str]:
    """解析计划复核回复；任何不合法项整条撤回到 ERROR（调用方保持原调用）。"""
    text = (content or "").strip()
    if not text:
        return "ERROR", None, "empty_response"
    if text.startswith("```"):
        text = re.sub(r"^```[a-zA-Z]*\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        parsed = json.loads(text)
    except (TypeError, ValueError):
        parsed = None
    if not isinstance(parsed, dict):
        return "ERROR", None, "unparsed_response"
    decision = str(parsed.get("decision") or "").strip().upper()
    if decision == "KEEP":
        return "KEEP", None, ""
    if decision != "REVISE":
        return "ERROR", None, "unparsed_response"
    raw_calls = parsed.get("calls")
    if not isinstance(raw_calls, list):
        return "ERROR", None, "missing_calls"
    revised: list[dict[str, Any]] = []
    for item in raw_calls:
        if not isinstance(item, dict):
            return "ERROR", None, "invalid_call_item"
        name = item.get("name")
        args = item.get("arguments", item.get("args", {}))
        if isinstance(args, str):
            try:
                args = json.loads(args)
            except (TypeError, ValueError):
                return "ERROR", None, "invalid_arguments_json"
        if not isinstance(name, str) or name not in allowed_names:
            return "ERROR", None, "unknown_function"
        if not isinstance(args, dict):
            return "ERROR", None, "invalid_arguments"
        revised.append({name: args})
    return "REVISE", revised, ""


async def review_tool_plan(
    user_request: str,
    tools: Sequence[Any],
    calls: Sequence[dict[str, Any]],
    *,
    judge: RelevanceJudge | None = None,
    enabled: bool | None = None,
    timeout_s: float | None = None,
    max_tools: int | None = None,
    allow_empty: bool = False,
) -> PlanReviewResult:
    """对整批 tool calls 做一次完整计划复核；只读、异常 fail-open。

    常规路径 `allow_empty=False` 对空 calls 直接跳过；只有证据补步后仍零调用的
    任务型目标才显式传 `allow_empty=True`，复用同一提示词与解析器补出调用。
    """
    started = time.monotonic()

    def _latency() -> float:
        return round((time.monotonic() - started) * 1000.0, 3)

    if not calls and not allow_empty:
        return PlanReviewResult(False, "SKIPPED", reason="no_calls")
    if enabled is None:
        enabled = is_tool_plan_review_enabled()
    if not enabled:
        return PlanReviewResult(False, "SKIPPED", reason="disabled")
    tool_entries = [
        _plan_tool_entry(tool)
        for tool in tools
        if str(_field(tool, "name", "")).strip()
    ]
    if not tool_entries:
        return PlanReviewResult(False, "SKIPPED", reason="no_tools")
    limit_tools = plan_review_max_tools() if max_tools is None else max(1, int(max_tools))
    if len(tool_entries) > limit_tools:
        return PlanReviewResult(
            False, "SKIPPED", reason=f"too_many_tools={len(tool_entries)}>{limit_tools}"
        )
    messages = build_plan_review_messages(user_request, tools, calls)
    call = judge if judge is not None else default_guardian_judge
    limit = plan_review_timeout_s() if timeout_s is None else max(0.2, float(timeout_s))
    try:
        resp = await asyncio.wait_for(call(messages), timeout=limit)
    except TimeoutError:
        logger.warning("plan review 超时(%.1fs)，fail-open 保持原调用", limit)
        return PlanReviewResult(False, "ERROR", reason="timeout", latency_ms=_latency())
    except Exception as exc:  # noqa: BLE001 - 复核通道异常不能改变正常调用
        logger.warning("plan review 复核通道不可用，fail-open 保持原调用: %s", exc)
        return PlanReviewResult(
            False, "ERROR", reason=f"{type(exc).__name__}: {exc}", latency_ms=_latency()
        )
    allowed = {entry["name"] for entry in tool_entries}
    decision, revised, reason = parse_plan_review_response(
        getattr(resp, "content", ""), allowed
    )
    if decision == "ERROR":
        logger.warning("plan review 响应不可解析，fail-open 保持原调用: %s", reason)
        return PlanReviewResult(False, "ERROR", reason=reason, latency_ms=_latency())
    return PlanReviewResult(
        True,
        decision,
        calls=tuple(revised) if revised is not None else None,
        reason=reason,
        latency_ms=_latency(),
    )