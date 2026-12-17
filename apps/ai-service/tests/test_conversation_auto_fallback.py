# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管主对话/通用对话模型通道失败自动切 auto 的回归锁(2026-12-17)。"""

from __future__ import annotations

from typing import Any

import pytest

from app.core.llm_gateway import llm_gateway
from app.services.conversation import ConversationService, _stream_round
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


@pytest.mark.asyncio
async def test_chat_complete_error_dict_falls_back_to_auto(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"error": True, "error_message": "429 rate limited"}
        return {"content": "总管兜底回复", "model": "auto", "finish_reason": "stop"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result = await ConversationService().chat(
        user_input="今天有什么要紧事",
        session_id="conv-auto-fallback-1",
        model="primary",
        allowed_tools=[],
        skip_intent=True,
        user_id="u-test",
    )
    assert result.final_response == "总管兜底回复"
    assert calls == ["primary", "auto"]


@pytest.mark.asyncio
async def test_chat_complete_exception_falls_back_to_auto(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            raise TimeoutError("upstream timeout")
        return {"content": "异常后兜底回复", "model": "auto"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result = await ConversationService().chat(
        user_input="给我安排一下",
        session_id="conv-auto-fallback-2",
        model="primary",
        allowed_tools=[],
        skip_intent=True,
        user_id="u-test",
    )
    assert result.final_response == "异常后兜底回复"
    assert calls == ["primary", "auto"]


@pytest.mark.asyncio
async def test_stream_partial_error_falls_back_without_duplicate(monkeypatch: Any) -> None:
    complete_models: list[Any] = []

    async def _astream(messages: Any, **kwargs: Any) -> Any:
        yield {"type": "chunk", "content": "前半"}
        yield {"type": "error", "message": "stream reset"}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        complete_models.append(kwargs.get("model"))
        return {"content": "前半完整收口", "model": "auto"}

    monkeypatch.setattr(llm_gateway, "astream", _astream)
    monkeypatch.setattr(llm_gateway, "complete", _complete)
    tokens: list[str] = []

    async def _on_token(text: str) -> None:
        tokens.append(text)

    out = await _stream_round([{"role": "user", "content": "hi"}], "primary", {}, _on_token)
    assert complete_models == ["auto"]
    assert out["content"] == "前半完整收口"
    assert out["_auto_fallback_used"] is True
    assert tokens == ["前半", "完整收口"]


@pytest.mark.asyncio
async def test_chat_empty_primary_reply_falls_back_to_auto(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"content": "   ", "model": "primary"}
        return {"content": "空回包后的兜底回复", "model": "auto"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result = await ConversationService().chat(
        user_input="说句话",
        session_id="conv-auto-fallback-empty",
        model="primary",
        allowed_tools=[],
        skip_intent=True,
        user_id="u-test",
    )
    assert result.final_response == "空回包后的兜底回复"
    assert calls == ["primary", "auto"]


@pytest.mark.asyncio
async def test_stream_empty_primary_reply_falls_back_to_auto(monkeypatch: Any) -> None:
    complete_models: list[Any] = []

    async def _astream(messages: Any, **kwargs: Any) -> Any:
        yield {"type": "done", "model": "primary"}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        complete_models.append(kwargs.get("model"))
        return {"content": "流式空回包兜底", "model": "auto"}

    monkeypatch.setattr(llm_gateway, "astream", _astream)
    monkeypatch.setattr(llm_gateway, "complete", _complete)
    tokens: list[str] = []

    async def _on_token(text: str) -> None:
        tokens.append(text)

    out = await _stream_round([{"role": "user", "content": "hi"}], "primary", {}, _on_token)
    assert complete_models == ["auto"]
    assert out["content"] == "流式空回包兜底"
    assert out["_auto_fallback_used"] is True
    assert tokens == ["流式空回包兜底"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
