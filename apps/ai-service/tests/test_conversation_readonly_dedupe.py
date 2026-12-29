# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""同参只读工具调用熔断（2026-12-28 立）。

钉住四条口径：
  1. 同一 chat 请求内，同工具同参数的只读调用第二次命中缓存，不重复执行；
  2. 重复回执保留首次结果并带 duplicateRead 标记，耗时记 0；
  3. 整轮全是重复只读调用时，下一轮不再给模型工具，强制基于已有回执收口；
  4. 写操作（delete / dispatch / memory_write 等）不在只读表内，重复也照常执行。
"""

from __future__ import annotations

import json
from typing import Any

import pytest

from app.core.llm_gateway import llm_gateway
from app.services import conversation as conversation_module
from app.services.conversation import ConversationService
from app.services.memory import memory_store
from app.services.vector_memory import vector_memory


@pytest.fixture(autouse=True)
def _clean_memory():
    memory_store._use_redis = False
    memory_store._redis = None
    memory_store._store.clear()
    vector_memory._entries.clear()
    vector_memory._vectors.clear()
    yield
    memory_store._use_redis = False
    memory_store._redis = None
    memory_store._store.clear()
    vector_memory._entries.clear()
    vector_memory._vectors.clear()


def _fake_tool_schema(self: Any, names: list[str]) -> list[dict[str, Any]]:
    return [
        {
            "type": "function",
            "function": {
                "name": "agent_registry",
                "description": "probe",
                "parameters": {"type": "object", "properties": {"action": {"type": "string"}}},
            },
        }
    ]


def _tool_call(call_id: str, action: str = "list") -> dict[str, Any]:
    return {
        "id": call_id,
        "type": "function",
        "function": {
            "name": "agent_registry",
            "arguments": json.dumps({"action": action}, ensure_ascii=False),
        },
    }


def test_repeatable_readonly_and_signature_helpers() -> None:
    assert conversation_module._is_repeatable_readonly_call("agent_registry", {"action": "list"})
    assert conversation_module._is_repeatable_readonly_call("agent_ops", {"action": "run_logs"})
    assert conversation_module._is_repeatable_readonly_call(
        "company_ops", {"action": "workflow_instances"}
    )
    assert not conversation_module._is_repeatable_readonly_call(
        "agent_registry", {"action": "delete"}
    )
    assert not conversation_module._is_repeatable_readonly_call("agent_ops", {"action": "dispatch"})
    assert not conversation_module._is_repeatable_readonly_call(
        "company_ops", {"action": "todo_claim"}
    )
    assert conversation_module._tool_call_signature("t", {"b": 1, "a": 2}) == (
        conversation_module._tool_call_signature("t", {"a": 2, "b": 1})
    )


@pytest.mark.asyncio
async def test_repeat_readonly_call_reuses_cache_and_forces_conclusion(
    monkeypatch: Any,
) -> None:
    exec_calls: list[tuple[str, dict[str, Any]]] = []
    llm_calls: list[dict[str, Any]] = []

    async def _fake_execute(
        name: str, args: dict[str, Any], **kwargs: Any
    ) -> tuple[dict[str, Any], float]:
        exec_calls.append((name, dict(args)))
        return (
            {
                "ok": True,
                "tool": name,
                "action": args.get("action"),
                "data": {"total": 2, "agents": [{"name": "A"}, {"name": "B"}]},
            },
            3.0,
        )

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        llm_calls.append(kwargs)
        n = len(llm_calls)
        if n <= 2:
            return {"content": "", "model": "auto", "tool_calls": [_tool_call(f"call_{n}")]}
        return {"content": "当前共有 2 个智能体：A、B。", "model": "auto"}

    monkeypatch.setattr(ConversationService, "_filter_tools", _fake_tool_schema)
    monkeypatch.setattr(conversation_module, "_execute_tool_call", _fake_execute)
    monkeypatch.setattr(llm_gateway, "complete", _complete)

    result = await ConversationService().chat(
        user_input="列出所有智能体",
        session_id="conv-readonly-dedupe",
        model="auto",
        allowed_tools=["agent_registry"],
        max_iterations=4,
        skip_intent=True,
        strict_tool_use=True,
        user_id="u-test",
    )

    assert len(exec_calls) == 1
    assert len(result.tool_calls) == 2
    assert result.tool_calls[0].ok and result.tool_calls[1].ok
    assert result.tool_calls[1].result.get("duplicateRead") is True
    assert result.tool_calls[1].result.get("data", {}).get("total") == 2
    assert result.tool_calls[1].duration_ms == 0.0
    assert result.final_response == "当前共有 2 个智能体：A、B。"
    # 收口轮（第三轮）不再携带工具，模型只能直接作答
    assert "tools" not in llm_calls[2]


@pytest.mark.asyncio
async def test_same_batch_duplicate_readonly_runs_once(monkeypatch: Any) -> None:
    exec_calls: list[tuple[str, dict[str, Any]]] = []
    llm_calls: list[dict[str, Any]] = []

    async def _fake_execute(
        name: str, args: dict[str, Any], **kwargs: Any
    ) -> tuple[dict[str, Any], float]:
        exec_calls.append((name, dict(args)))
        return {"ok": True, "tool": name, "data": {"total": 2}}, 2.0

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        llm_calls.append(kwargs)
        if len(llm_calls) == 1:
            return {
                "content": "",
                "model": "auto",
                "tool_calls": [_tool_call("call_a"), _tool_call("call_b")],
            }
        return {"content": "共 2 个智能体。", "model": "auto"}

    monkeypatch.setattr(ConversationService, "_filter_tools", _fake_tool_schema)
    monkeypatch.setattr(conversation_module, "_execute_tool_call", _fake_execute)
    monkeypatch.setattr(llm_gateway, "complete", _complete)

    result = await ConversationService().chat(
        user_input="列出所有智能体",
        session_id="conv-readonly-dedupe-batch",
        model="auto",
        allowed_tools=["agent_registry"],
        max_iterations=3,
        skip_intent=True,
        strict_tool_use=True,
        user_id="u-test",
    )

    assert len(exec_calls) == 1
    assert len(result.tool_calls) == 2
    assert result.tool_calls[0].result.get("duplicateRead") is None
    assert result.tool_calls[1].result.get("duplicateRead") is True
    assert result.final_response == "共 2 个智能体。"
