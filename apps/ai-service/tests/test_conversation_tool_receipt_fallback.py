# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""对话服务：工具已成功但模型失败/空回复时用工具回执收口，不判失败(2026-12-17)。"""

from __future__ import annotations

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
                "name": "echo_probe",
                "description": "probe",
                "parameters": {"type": "object", "properties": {}},
            },
        }
    ]


async def _fake_execute(name: str, args: dict[str, Any], **kwargs: Any) -> tuple[dict[str, Any], float]:
    return {"ok": True, "output": "工具回执：已经办妥"}, 1.0


@pytest.mark.asyncio
async def test_chat_tools_ok_then_model_error_uses_tool_receipt(monkeypatch: Any) -> None:
    calls = {"n": 0}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "model": "auto",
                "tool_calls": [
                    {
                        "id": "call_1",
                        "function": {"name": "echo_probe", "arguments": "{}"},
                    }
                ],
            }
        return {"error": True, "error_message": "summary channel down"}

    monkeypatch.setattr(ConversationService, "_filter_tools", _fake_tool_schema)
    monkeypatch.setattr(conversation_module, "_execute_tool_call", _fake_execute)
    monkeypatch.setattr(llm_gateway, "complete", _complete)

    result = await ConversationService().chat(
        user_input="跑一下工具",
        session_id="conv-tool-receipt-err",
        model="auto",
        allowed_tools=["echo_probe"],
        max_iterations=2,
        skip_intent=True,
        user_id="u-test",
    )

    assert "echo_probe" in result.final_response
    assert "已经办妥" in result.final_response
    assert "[LLM" not in result.final_response


@pytest.mark.asyncio
async def test_chat_tools_ok_then_empty_summary_uses_tool_receipt(monkeypatch: Any) -> None:
    calls = {"n": 0}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "model": "auto",
                "tool_calls": [
                    {
                        "id": "call_1",
                        "function": {"name": "echo_probe", "arguments": "{}"},
                    }
                ],
            }
        return {"content": "  ", "model": "auto"}

    monkeypatch.setattr(ConversationService, "_filter_tools", _fake_tool_schema)
    monkeypatch.setattr(conversation_module, "_execute_tool_call", _fake_execute)
    monkeypatch.setattr(llm_gateway, "complete", _complete)

    result = await ConversationService().chat(
        user_input="跑一下工具然后收口",
        session_id="conv-tool-receipt-empty",
        model="auto",
        allowed_tools=["echo_probe"],
        max_iterations=2,
        skip_intent=True,
        user_id="u-test",
    )

    assert "echo_probe" in result.final_response
    assert "已经办妥" in result.final_response
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
