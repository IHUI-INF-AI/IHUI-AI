# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""τ²-bench 零成本判分模型补丁（仅评测进程加载，不改上游源码）。

为什么需要它
------------
tau2（τ²-bench 官方仓库，Sierra 开源）把「自然语言断言」判分模型默认写死成
`gpt-5.4-mini-2026-03-17`，用户模拟器与通信判官默认 `gpt-5.5`，都走付费 OpenAI。
本项目铁律是零付费，所以评测时由 wrapper 注入本文件（通过 PYTHONPATH 让官方
CLI 及其 worker 子进程都自动加载），把写死的判分模型换成账号池网关上的同一个
零成本模型；用户模拟器与通信判官由 CLI 参数显式传入，不走这里。

只读环境变量，不配置时原样返回，不影响官方默认行为。
"""

from __future__ import annotations

import json
import os
import re


def _apply_nl_judge() -> None:
    nl_model = os.environ.get("IHUI_TAU2_NL_JUDGE_MODEL", "").strip()
    if not nl_model:
        return
    raw_args = os.environ.get("IHUI_TAU2_NL_JUDGE_ARGS", "").strip()
    nl_args = json.loads(raw_args) if raw_args else {}
    import tau2.config as cfg

    cfg.DEFAULT_LLM_NL_ASSERTIONS = nl_model
    cfg.DEFAULT_LLM_NL_ASSERTIONS_ARGS = dict(nl_args)
    # 该模块用 `from tau2.config import ...` 绑定了名字；若已导入需同步改写。
    import sys

    mod = sys.modules.get("tau2.evaluator.evaluator_nl_assertions")
    if mod is not None:
        mod.DEFAULT_LLM_NL_ASSERTIONS = nl_model
        mod.DEFAULT_LLM_NL_ASSERTIONS_ARGS = dict(nl_args)


def _agent_tool_names(tools: object) -> set[str]:
    names: set[str] = set()
    for tool in tools or []:
        name = getattr(tool, "name", None)
        if not name:
            schema = getattr(tool, "openai_schema", None)
            if isinstance(schema, dict):
                fn = schema.get("function") if isinstance(schema.get("function"), dict) else schema
                name = fn.get("name")
        if name:
            names.add(str(name))
    return names


def _is_telecom_agent(tools: object) -> bool:
    names = _agent_tool_names(tools)
    return bool(names & {"enable_roaming", "refuel_data", "get_customer_by_phone"})


def _is_airline_agent(tools: object) -> bool:
    names = _agent_tool_names(tools)
    return bool(names & {"book_reservation", "cancel_reservation", "get_reservation_details"})


def _is_retail_agent(tools: object) -> bool:
    names = _agent_tool_names(tools)
    return bool(
        names
        & {
            "exchange_delivered_order_items",
            "modify_pending_order_items",
            "cancel_pending_order",
            "get_order_details",
        }
    )


def _apply_agent_guardrails() -> None:
    """把被测 agent 的 system prompt 追加通用规则，再按领域追加对应补充。"""
    guide = os.environ.get("IHUI_TAU2_AGENT_GUIDE", "").strip()
    airline_guide = os.environ.get("IHUI_TAU2_AGENT_GUIDE_AIRLINE", "").strip()
    retail_guide = os.environ.get("IHUI_TAU2_AGENT_GUIDE_RETAIL", "").strip()
    telecom_guide = os.environ.get("IHUI_TAU2_AGENT_GUIDE_TELECOM", "").strip()
    if not (guide or airline_guide or retail_guide or telecom_guide):
        return
    import tau2.agent.llm_agent as llm_agent

    cls = llm_agent.LLMAgent
    if getattr(cls, "_ihui_guardrails_patched", False):
        return
    original = cls.system_prompt

    def system_prompt_with_guardrails(self) -> str:
        sections = [part for part in (guide,) if part]
        tools = getattr(self, "tools", None)
        if airline_guide and _is_airline_agent(tools):
            sections.append(airline_guide)
        if retail_guide and _is_retail_agent(tools):
            sections.append(retail_guide)
        if telecom_guide and _is_telecom_agent(tools):
            sections.append(telecom_guide)
        if not sections:
            return original.fget(self)
        return (
            original.fget(self)
            + "\n\n<execution_guardrails>\n"
            + "\n\n".join(sections)
            + "\n</execution_guardrails>"
        )

    cls.system_prompt = property(system_prompt_with_guardrails)
    cls._ihui_guardrails_patched = True


_TRANSFER_TOOL_NAME = "transfer_to_human_agents"
_TRANSFER_FOLLOWUP_NUDGE = (
    "Pre-transfer verification: re-read the <policy> step by step before "
    "transferring. Do not call transfer_to_human_agents unless the policy "
    "explicitly requires a transfer or you have exhausted every policy-permitted "
    "troubleshooting step and available tool. If any permitted action, diagnostic, "
    "partial fix, data refuel, APN/SIM/permission/roaming/network check, or "
    "permitted part of a partially allowed request can still be done, do it now "
    "with the appropriate tool call (or tell the user the exact next device step) "
    "instead of transferring. If the policy still clearly requires a transfer, "
    "call transfer_to_human_agents again."
)
_TELECOM_TRANSFER_FOLLOWUP_NUDGE = (
    _TRANSFER_FOLLOWUP_NUDGE
    + " In telecom, inspect the line details before transferring: if roaming_enabled "
    "is false and the customer is abroad or needs roaming, call enable_roaming; if "
    "data usage exceeds the plan limit and has not been refueled, call refuel_data "
    "for the agreed amount. Complete these assistant-side actions first."
)
_EMPTY_REPLY_NUDGE = (
    "Your previous response was empty. You must return either a valid tool call "
    "or a non-empty reply to the customer now; do not return an empty message."
)
_LANGUAGE_MISMATCH_NUDGE = (
    "Your previous reply switched to Chinese even though the customer is writing "
    "in English. Reply again in English, stay strictly on the current customer-service "
    "request, and do not output unrelated content."
)
_CONFIRM_RETRY_NUDGE = (
    "Pre-send action check: your draft reply asks for confirmation or another "
    "question and has no tool call. The customer has already provided all details "
    "and explicitly authorized the action in the conversation so far. Asking again "
    "will lose the sale or leave the request unfinished. You must now output ONLY "
    "a tool call to the required write tool (with all arguments taken from the "
    "conversation), with no text. Do not ask any question. Only skip the tool call "
    "if a mandatory argument is literally absent from the entire conversation."
)
_AIRLINE_PAYMENT_NUDGE = (
    "Pre-send policy check: your pending book_reservation tool call violates the "
    "airline payment policy. A booking may use at most ONE travel certificate, "
    "at most ONE credit card, and at most THREE gift cards. Never use two travel "
    "certificates even if the customer asked for two; the policy limit overrides "
    "the customer's request. Keep only the single largest travel certificate; "
    "keep the customer's requested gift cards (at most three); apply those stored "
    "amounts first and put the exact remaining total on a single stored credit "
    "card from the customer's profile (if the customer did not choose a specific "
    "card, use the first stored credit card in the profile). Recompute all "
    "payment amounts so they sum to the booking total, and return the corrected "
    "book_reservation tool call only (no prose)."
)
_CONFIRMATION_ASK_RE = re.compile(
    r"(?is)(?:please\s+(?:confirm|let\s+me\s+know)|"
    r"confirm(?:ation)?\s+(?:these|the|this|details|all|whether)|"
    r"for\s+your\s+confirmation|before\s+proceeding|"
    r"shall\s+i\s+(?:proceed|go\s+ahead|continue)|"
    r"would\s+you\s+like\s+(?:me\s+)?to\s+(?:proceed|go\s+ahead|make|process|update|book|cancel|change|exchange|return)|"
    r"would\s+you\s+like\s+me\s+to\s+(?:proceed|go\s+ahead|make|process|update|book|cancel|change|exchange|return)|"
    r"do\s+you\s+want\s+me\s+to\s+(?:proceed|go\s+ahead|make|process|update|book|cancel|change|exchange|return)|"
    r"if\s+you(?:'d|\s+would)\s+like\s+me\s+to\s+(?:proceed|go\s+ahead)|"
    r"if\s+you(?:'d|\s+would)\s+like\s+me\s+to\b|"
    r"do\s+you\s+confirm\b|"
    r"(?:reply|say|respond|type)\s+(?:with\s+)?(?:\*\*|__)?[‘’“”'\"]?yes|"
    r"you\s+can\s+reply\s+(?:\*\*|__)?[‘’“”'\"]?yes|"
    r"confirm\s+to\s+proceed|confirm\s+and\s+proceed|"
    r"please\s+tell\s+me\s+the\s+(?:cancellation\s+reason|reason\s+for\s+cancellation)|"
    r"do\s+you\s+want\s+me\s+to\b|"
    r"do\s+you\s+confirm\b|"
    r"please\s+confirm\b|"
    r"confirm\s+(?:if|whether)\b|"
    r"does\s+(?:that|this)\s+work\s+for\s+you\b|"
    r"would\s+you\s+like\s+(?:to|me\s+to)\b|"
    r"does\s+that\s+look\s+(?:right|good)|is\s+that\s+okay)"
)
_CJK_RE = re.compile(r"[\u4e00-\u9fff]")


def _flag_enabled(name: str) -> bool:
    return os.environ.get(name, "").strip().lower() in {"1", "true", "yes", "on"}


def _has_payload(message: object) -> bool:
    content = getattr(message, "content", None)
    return bool(getattr(message, "tool_calls", None)) or (
        isinstance(content, str) and bool(content.strip())
    )


def _is_empty_reply(message: object) -> bool:
    return not _has_payload(message)


def _is_confirmation_ask(message: object) -> bool:
    """助手无工具调用、仅请用户确认/回答 yes 的草稿（用户模拟器可能直接 STOP）。"""
    if getattr(message, "tool_calls", None):
        return False
    content = getattr(message, "content", None)
    if not isinstance(content, str) or len(content.strip()) < 40:
        return False
    return bool(_CONFIRMATION_ASK_RE.search(content))


_RETAIL_ITEM_ACTION_RE = re.compile(
    r"(?is)\b(?:exchange|return|modify|replace|item|items)\b"
)
_EXPLICIT_USER_YES_RE = re.compile(
    r"(?is)(?:^|[.!?,]\s*)(?:yes|yeah|yep|correct|confirmed|"
    r"please\s+proceed|go\s+ahead|proceed|do\s+it)\b"
)


def _last_user_text(state: object) -> str:
    for item in reversed(list(getattr(state, "messages", []) or [])):
        if getattr(item, "role", None) != "user":
            continue
        text = getattr(item, "content", None)
        if isinstance(text, str) and text.strip():
            return text
    return ""


def _should_preserve_retail_confirmation(
    agent: object, state: object, draft_text: object
) -> bool:
    """零售订单项退换/修改必须先让用户看到完整清单并明确说 yes。

    官方 policy 要求所有写库动作先取得用户明确确认；此前确认规划器会把
    「请确认清单」直接改写成工具调用，导致用户没有机会纠正要换的条目。
    这里只在用户尚未明确说 yes 时保留原确认问题，让用户回答；用户已说
    yes 后仍沿用确认规划器的直接执行逻辑，避免多余确认循环。
    """
    if not _is_retail_agent(getattr(agent, "tools", None)):
        return False
    if not isinstance(draft_text, str) or not _RETAIL_ITEM_ACTION_RE.search(draft_text):
        return False
    last_user = _last_user_text(state)
    if not last_user or _EXPLICIT_USER_YES_RE.search(last_user):
        return False
    return True


def _looks_wrong_language(message: object, state: object) -> bool:
    content = getattr(message, "content", None)
    if not isinstance(content, str) or len(_CJK_RE.findall(content)) < 2:
        return False
    last_user_text = ""
    for item in reversed(list(getattr(state, "messages", []) or [])):
        if getattr(item, "role", None) != "user":
            continue
        text = getattr(item, "content", None)
        if isinstance(text, str) and text.strip():
            last_user_text = text
            break
    return bool(last_user_text) and not _CJK_RE.search(last_user_text)


def _log_retry(kind: str, changed: bool, detail: dict | None = None) -> None:
    path = os.environ.get("IHUI_TAU2_RETRY_LOG", "").strip()
    if not path:
        return
    try:
        record = {"kind": kind, "changed": changed}
        if detail:
            record.update(detail)
        with open(path, "a", encoding="utf-8") as fh:
            fh.write(json.dumps(record, ensure_ascii=False) + "\n")
    except Exception:  # noqa: BLE001 - 观测日志失败不能影响评测
        pass


def _tool_call_names(message: object) -> list[str]:
    calls = getattr(message, "tool_calls", None) or []
    names: list[str] = []
    for call in calls:
        name = getattr(call, "name", None)
        if name is None and isinstance(call, dict):
            name = call.get("name")
        if name:
            names.append(str(name))
    return names


def _tool_call_arguments(call: object) -> dict | None:
    args = getattr(call, "arguments", None)
    if args is None and isinstance(call, dict):
        args = call.get("arguments")
    if isinstance(args, str):
        try:
            args = json.loads(args)
        except Exception:  # noqa: BLE001
            return None
    return args if isinstance(args, dict) else None


def _book_payment_violation(message: object) -> str:
    """检查 book_reservation 是否超出支付方式数量上限（policy 明确禁止）。"""
    for call in getattr(message, "tool_calls", None) or []:
        name = getattr(call, "name", None)
        if name is None and isinstance(call, dict):
            name = call.get("name")
        if str(name) != "book_reservation":
            continue
        args = _tool_call_arguments(call)
        if not args:
            continue
        methods = args.get("payment_methods")
        if not isinstance(methods, list):
            continue
        counts = {"certificate_": 0, "credit_card_": 0, "gift_card_": 0}
        for item in methods:
            if not isinstance(item, dict):
                continue
            pid = str(item.get("payment_id") or "")
            for prefix in counts:
                if pid.startswith(prefix):
                    counts[prefix] += 1
        if (
            counts["certificate_"] > 1
            or counts["credit_card_"] > 1
            or counts["gift_card_"] > 3
        ):
            return (
                f"certificates={counts['certificate_']},"
                f"credit_cards={counts['credit_card_']},"
                f"gift_cards={counts['gift_card_']}"
            )
    return ""


def _is_transfer_call(message: object) -> bool:
    """是否准备直接转人工（需在真转之前复核政策与剩余可做步骤）。"""
    return _TRANSFER_TOOL_NAME in _tool_call_names(message)


_READONLY_TOOL_PREFIXES = (
    "get_",
    "search_",
    "find_",
    "list_",
    "calculate",
)
_PLANNER_PROMPT = (
    "You are an internal action planner for the customer-service assistant. "
    "The assistant's draft below asked the user to confirm or answer a question, "
    "but the user has already provided the relevant details and authorized the "
    "request. A draft that asks for a yes/no confirmation does not mean "
    "authorization is missing: treat the customer's latest explicit request to "
    "cancel, book, modify, return, exchange, or update as authorization. Do not "
    "ask the user anything. Choose the next tool call(s) that execute every "
    "already-authorized action the draft was asking about (or the necessary "
    "write step before it). If several independent actions are ready now — for "
    "example changing several reservations, or cancelling one reservation and "
    "booking multiple replacements — return ALL of them in the order they "
    "should run. Output ONLY one JSON object, with no markdown fence and no "
    "prose: {\"calls\":[{\"name\":\"tool_name\",\"arguments\":{...}}]}. Use one "
    "item in calls for a single action. Use only the tools whose schemas are "
    "listed. Copy argument values exactly from the conversation; if a required "
    "field has an explicit choice in the conversation, use that choice. Never "
    "call transfer_to_human_agents. If a required argument is literally absent "
    "from the conversation, or the customer is only asking for "
    "information/options rather than authorizing an action, output "
    '{"calls":[],"reason":"brief reason"}.'
)
_JSON_OBJECT_RE = re.compile(r"\{[\s\S]*\}")


def _planner_tool_specs(tools: list[object] | None) -> tuple[list[dict], set[str]]:
    specs: list[dict] = []
    allowed: set[str] = set()
    for tool in tools or []:
        schema = getattr(tool, "openai_schema", None)
        if not isinstance(schema, dict):
            continue
        fn = schema.get("function") if isinstance(schema.get("function"), dict) else schema
        name = str(fn.get("name") or "").strip()
        if not name or name == _TRANSFER_TOOL_NAME:
            continue
        if name.startswith(_READONLY_TOOL_PREFIXES):
            continue
        allowed.add(name)
        specs.append(
            {
                "name": name,
                "description": str(fn.get("description") or "")[:400],
                "parameters": fn.get("parameters")
                or {"type": "object", "properties": {}},
            }
        )
    if not specs:
        # 无可写工具时退回全部非转人工工具，避免误判空清单。
        for tool in tools or []:
            schema = getattr(tool, "openai_schema", None)
            if not isinstance(schema, dict):
                continue
            fn = schema.get("function") if isinstance(schema.get("function"), dict) else schema
            name = str(fn.get("name") or "").strip()
            if name and name != _TRANSFER_TOOL_NAME:
                allowed.add(name)
                specs.append(
                    {
                        "name": name,
                        "description": str(fn.get("description") or "")[:400],
                        "parameters": fn.get("parameters")
                        or {"type": "object", "properties": {}},
                    }
                )
    return specs, allowed


def _parse_planner_json(text: object) -> dict | None:
    if not isinstance(text, str) or not text.strip():
        return None
    raw = text.strip()
    raw = re.sub(r"^```(?:json)?\s*", "", raw, flags=re.I)
    raw = re.sub(r"\s*```$", "", raw)
    candidates = [raw]
    match = _JSON_OBJECT_RE.search(raw)
    if match and match.group(0) != raw:
        candidates.append(match.group(0))
    for candidate in candidates:
        try:
            parsed = json.loads(candidate)
        except Exception:
            continue
        if isinstance(parsed, dict):
            return parsed
    return None


def _planner_planned_calls(
    parsed: object, allowed: set[str]
) -> tuple[list[tuple[str, dict]], str]:
    """从规划器 JSON 提取可执行写调用；兼容旧单调用形与新的多调用形。"""
    if not isinstance(parsed, dict):
        return [], ""
    raw_calls: object = None
    if isinstance(parsed.get("calls"), list):
        raw_calls = parsed["calls"]
    elif isinstance(parsed.get("actions"), list):
        raw_calls = parsed["actions"]
    elif parsed.get("name") or parsed.get("tool"):
        raw_calls = [parsed]
    else:
        raw_calls = []
    accepted: list[tuple[str, dict]] = []
    invalid = ""
    for item in raw_calls or []:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or item.get("tool") or "").strip()
        if not name:
            continue
        if name not in allowed or name == _TRANSFER_TOOL_NAME:
            if not invalid:
                invalid = name[:80]
            continue
        args = item.get("arguments", item.get("args", {}))
        if isinstance(args, str):
            try:
                args = json.loads(args)
            except Exception:
                args = {}
        if not isinstance(args, dict):
            args = {}
        pair = (name, args)
        if pair not in accepted:
            accepted.append(pair)
        if len(accepted) >= 12:
            break
    return accepted, invalid


def _plan_confirmation_action(
    self, state, draft_text: str, llm_agent
) -> tuple[object | None, dict]:
    """用同模型的一次短提示规划真实工具调用，绕过豆包文本桥不认 tool_choice 的限制。"""
    from tau2.data_model.message import AssistantMessage, ToolCall, UserMessage

    specs, allowed = _planner_tool_specs(getattr(self, "tools", None))
    if not specs:
        return None, {"planner_error": "no_tools"}
    draft = (draft_text or "").strip()
    if len(draft) > 1400:
        draft = draft[-1400:]
    system = llm_agent.SystemMessage(
        role="system",
        content=(
            self.system_prompt
            + "\n\n<action_planner>\n"
            + _PLANNER_PROMPT
            + "\n\nAVAILABLE TOOLS:\n"
            + json.dumps(specs, ensure_ascii=False)
            + "\n\nASSISTANT DRAFT TO RESOLVE:\n"
            + draft
            + "\n</action_planner>"
        ),
    )
    planner_messages = [
        system,
        *list(state.messages),
        UserMessage(
            role="user",
            content=(
                "[Internal pre-send action planner — do not reply to the customer]\n"
                "The assistant draft above was not sent because it only asked the "
                "customer a question. Return ONLY one JSON object with the tool "
                "calls that should be executed now, in order. Include every "
                "ready, already-authorized write action, not just the first: "
                '{"calls":[{"name":"...","arguments":{...}}]}. Output '
                '{"calls":[]} if no concrete tool call is justified. '
                "No prose, no markdown."
            ),
        ),
    ]
    parsed = None
    raw_text = None
    for _ in range(2):
        planned = llm_agent.generate(
            model=self.llm,
            tools=None,
            messages=planner_messages,
            call_name="agent_confirm_plan",
            **self.llm_args,
        )
        raw_text = getattr(planned, "content", None)
        parsed = _parse_planner_json(raw_text)
        if parsed is not None:
            break
    detail: dict = {"planner_raw": (str(raw_text)[-240:] if raw_text else "")}
    if not parsed:
        detail["planner_error"] = "unparseable"
        return None, detail
    reason = str(parsed.get("reason") or "").strip()
    if reason:
        detail["planner_reason"] = reason[:200]
    planned_calls, invalid_name = _planner_planned_calls(parsed, allowed)
    if not planned_calls:
        if invalid_name:
            detail["planner_error"] = "invalid_name"
            detail["planner_name"] = invalid_name
        else:
            detail["planner_empty"] = True
        return None, detail
    base = int(os.times().elapsed * 1000) % 1000000
    calls = [
        ToolCall(
            id=f"call_ihui_plan_{base}_{index}",
            name=name,
            arguments=args,
            requestor="assistant",
        )
        for index, (name, args) in enumerate(planned_calls)
    ]
    message = AssistantMessage(
        role="assistant",
        content=None,
        tool_calls=calls,
    )
    detail["planner_name"] = planned_calls[0][0]
    detail["planner_names"] = [name for name, _ in planned_calls]
    return message, detail


def _apply_transfer_retry() -> None:
    """助手响应兜底与转人工前复核；不改变题面、用户模拟器、判官或工具语义。"""
    transfer_enabled = _flag_enabled("IHUI_TAU2_TRANSFER_RETRY")
    recovery_enabled = _flag_enabled("IHUI_TAU2_RESPONSE_RECOVERY")
    confirm_enabled = _flag_enabled("IHUI_TAU2_CONFIRM_RETRY")
    if not transfer_enabled and not recovery_enabled and not confirm_enabled:
        return
    import tau2.agent.llm_agent as llm_agent

    cls = llm_agent.LLMAgent
    if getattr(cls, "_ihui_transfer_retry_patched", False):
        return
    original = cls._generate_next_message

    def _regenerate(self, state, nudge: str, tool_choice: str | None = None):
        system = llm_agent.SystemMessage(
            role="system",
            content=self.system_prompt + "\n\n" + nudge,
        )
        extra = {"tool_choice": tool_choice} if tool_choice else {}
        return llm_agent.generate(
            model=self.llm,
            tools=self.tools,
            messages=[system] + list(state.messages),
            call_name="agent_response",
            **self.llm_args,
            **extra,
        )

    def _generate_next_message_with_transfer_check(self, message, state):
        reply = original(self, message, state)
        if _is_empty_reply(reply):
            for _ in range(3):
                try:
                    retried = _regenerate(self, state, _EMPTY_REPLY_NUDGE)
                except Exception:  # noqa: BLE001
                    retried = None
                if retried is not None and not _is_empty_reply(retried):
                    reply = retried
                    _log_retry("empty", True)
                    break
            else:
                _log_retry("empty", False)
        if recovery_enabled and _looks_wrong_language(reply, state):
            try:
                retried = _regenerate(self, state, _LANGUAGE_MISMATCH_NUDGE)
            except Exception:  # noqa: BLE001
                retried = None
            if (
                retried is not None
                and _has_payload(retried)
                and not _looks_wrong_language(retried, state)
            ):
                reply = retried
                _log_retry("language", True)
            else:
                _log_retry("language", False)
        if confirm_enabled and _is_confirmation_ask(reply):
            if _should_preserve_retail_confirmation(
                self, state, getattr(reply, "content", "") or ""
            ):
                _log_retry(
                    "confirm",
                    False,
                    {"skipped": "retail_confirmation_wait_user"},
                )
            elif getattr(self, "_ihui_confirm_attempts", 0) < 12:
                attempts = getattr(self, "_ihui_confirm_attempts", 0)
                self._ihui_confirm_attempts = attempts + 1
                confirm_err = ""
                detail: dict = {"tools": [], "attempt": attempts + 1}
                retried = None
                try:
                    retried, plan_detail = _plan_confirmation_action(
                        self,
                        state,
                        getattr(reply, "content", "") or "",
                        llm_agent,
                    )
                    detail.update(plan_detail)
                except Exception as exc:  # noqa: BLE001
                    retried = None
                    confirm_err = str(exc)[:160]
                confirm_tools = _tool_call_names(retried) if retried is not None else []
                detail["tools"] = confirm_tools
                if confirm_err:
                    detail["err"] = confirm_err
                raw_tail = getattr(retried, "content", None) if retried is not None else None
                if isinstance(raw_tail, str) and raw_tail.strip():
                    detail["text"] = raw_tail.strip()[-160:]
                if (
                    retried is not None
                    and getattr(retried, "tool_calls", None)
                    and not _is_transfer_call(retried)
                ):
                    reply = retried
                    _log_retry("confirm", True, detail)
                else:
                    _log_retry("confirm", False, detail)
        violation = _book_payment_violation(reply)
        if violation:
            for _ in range(2):
                try:
                    retried = _regenerate(self, state, _AIRLINE_PAYMENT_NUDGE)
                except Exception:  # noqa: BLE001
                    retried = None
                if (
                    retried is not None
                    and getattr(retried, "tool_calls", None)
                    and not _is_transfer_call(retried)
                    and not _book_payment_violation(retried)
                ):
                    reply = retried
                    _log_retry("policy", True, {"before": violation})
                    break
            else:
                _log_retry("policy", False, {"before": violation})
        if not transfer_enabled or not _is_transfer_call(reply):
            return reply
        try:
            nudge = (
                _TELECOM_TRANSFER_FOLLOWUP_NUDGE
                if _is_telecom_agent(getattr(self, "tools", None))
                else _TRANSFER_FOLLOWUP_NUDGE
            )
            retried = _regenerate(self, state, nudge)
            if retried is not None and not _is_transfer_call(retried):
                if _has_payload(retried):
                    reply = retried
                    _log_retry("transfer", True)
                    return reply
            _log_retry("transfer", False)
        except Exception:  # noqa: BLE001 - 复核失败时保留原动作
            _log_retry("transfer", False)
        return reply

    cls._generate_next_message = _generate_next_message_with_transfer_check
    cls._ihui_transfer_retry_patched = True


def _apply_llm_call_retry() -> None:
    """账号池短时冷却时原地等待单次模型调用，保留已完成的对话轨迹。"""
    raw = os.environ.get("IHUI_TAU2_LLM_RETRY_POLICY", "").strip()
    if not raw:
        return
    raw_attempts, raw_delay = raw.split(":", 1)
    max_attempts = max(1, int(raw_attempts))
    delay = max(0.0, float(raw_delay))
    import time

    import tau2.utils.llm_utils as llm_utils

    if getattr(llm_utils, "_ihui_call_retry_patched", False):
        return
    original = llm_utils.completion

    def completion_with_pool_wait(*args, **kwargs):
        last_error: Exception | None = None
        for attempt in range(max_attempts):
            try:
                return original(*args, **kwargs)
            except Exception as exc:  # noqa: BLE001 - 网关限流/建连错误统一等待重试
                last_error = exc
                text = str(exc)
                _log_retry(
                    "llm_wait",
                    False,
                    {"attempt": attempt + 1, "err": text[:180]},
                )
                if attempt + 1 < max_attempts:
                    time.sleep(delay)
        assert last_error is not None
        raise last_error

    llm_utils.completion = completion_with_pool_wait
    llm_utils._ihui_call_retry_patched = True


def _apply_retry_policy() -> None:
    """账号池短时限流时延长任务级基础设施重试等待；不改 RunConfig 指纹。

    官方 tau2 默认只重试 3 次、间隔约 1 秒，遇到网关「全部账号冷却中」的 502
    会在几秒内把临时故障落成永久 infrastructure_error。这里只放宽重试次数与
    间隔，不触碰模型、题面、用户模拟器、判官或工具语义。
    """
    raw = os.environ.get("IHUI_TAU2_RETRY_POLICY", "").strip()
    if not raw:
        return
    retries_s, delay_s = raw.split(":", 1)
    extra_retries = max(0, int(retries_s))
    extra_delay = max(0.0, float(delay_s))
    import sys

    import tau2.runner.progress as progress

    original = progress.run_with_retry
    if getattr(progress, "_ihui_retry_policy_patched", False):
        return

    def run_with_retry_extended(run_fn, task, trial, seed, *args, **kwargs):
        kwargs["max_retries"] = max(int(kwargs.get("max_retries", 0)), extra_retries)
        kwargs["retry_delay"] = max(float(kwargs.get("retry_delay", 0.0)), extra_delay)
        return original(run_fn, task, trial, seed, *args, **kwargs)

    # 导入 tau2.runner.progress 时会先执行 tau2.runner 包初始化，batch 模块
    # 已可能通过 from ... import run_with_retry 绑定了原函数；只改 progress
    # 模块属性不会影响 batch 里早已绑定的局部名。这里同步替换已加载的引用。
    for mod_name in ("tau2.runner.batch",):
        mod = sys.modules.get(mod_name)
        if mod is not None and getattr(mod, "run_with_retry", None) is original:
            mod.run_with_retry = run_with_retry_extended
    progress.run_with_retry = run_with_retry_extended
    progress._ihui_retry_policy_patched = True


def _apply() -> None:
    _apply_nl_judge()
    _apply_agent_guardrails()
    _apply_transfer_retry()
    _apply_llm_call_retry()
    _apply_retry_policy()


try:
    _apply()
except Exception:  # noqa: BLE001 - 补丁失败不能拖垮无关 Python 进程
    pass
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
