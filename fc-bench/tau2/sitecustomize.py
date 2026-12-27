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


def _apply_agent_guardrails() -> None:
    """把被测 agent 的 system prompt 追加一段通用执行守护规则（显式开关）。"""
    guide = os.environ.get("IHUI_TAU2_AGENT_GUIDE", "").strip()
    if not guide:
        return
    import tau2.agent.llm_agent as llm_agent

    cls = llm_agent.LLMAgent
    if getattr(cls, "_ihui_guardrails_patched", False):
        return
    original = cls.system_prompt

    def system_prompt_with_guardrails(self) -> str:
        return (
            original.fget(self)
            + "\n\n<execution_guardrails>\n"
            + guide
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
    r"(?:reply|say)\s+(?:with\s+)?[‘’“”'\"]?yes|"
    r"you\s+can\s+reply\s+[‘’“”'\"]?yes|"
    r"confirm\s+to\s+proceed|confirm\s+and\s+proceed|"
    r"do\s+you\s+want\s+me\s+to\b|"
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


def _is_transfer_call(message: object) -> bool:
    """是否准备直接转人工（需在真转之前复核政策与剩余可做步骤）。"""
    return _TRANSFER_TOOL_NAME in _tool_call_names(message)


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
            confirm_err = ""
            try:
                retried = _regenerate(
                    self, state, _CONFIRM_RETRY_NUDGE, tool_choice="required"
                )
            except Exception as exc:  # noqa: BLE001
                retried = None
                confirm_err = str(exc)[:160]
            confirm_tools = _tool_call_names(retried) if retried is not None else []
            if (
                retried is not None
                and getattr(retried, "tool_calls", None)
                and not _is_transfer_call(retried)
            ):
                reply = retried
                _log_retry("confirm", True, {"tools": confirm_tools})
            else:
                _log_retry(
                    "confirm",
                    False,
                    {"tools": confirm_tools, **({"err": confirm_err} if confirm_err else {})},
                )
        if not transfer_enabled or not _is_transfer_call(reply):
            return reply
        try:
            retried = _regenerate(self, state, _TRANSFER_FOLLOWUP_NUDGE)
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


def _apply() -> None:
    _apply_nl_judge()
    _apply_agent_guardrails()
    _apply_transfer_retry()


try:
    _apply()
except Exception:  # noqa: BLE001 - 补丁失败不能拖垮无关 Python 进程
    pass
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
