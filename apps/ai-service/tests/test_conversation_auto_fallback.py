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


@pytest.mark.asyncio
async def test_stream_fallback_empty_marks_error(monkeypatch: Any) -> None:
    """主通道空包、auto 兜底也空包时，结果必须显式带 error，不能当成功正文。"""
    async def _astream(messages: Any, **kwargs: Any) -> Any:
        yield {"type": "done", "model": "primary"}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        return {"content": "   ", "tool_calls": []}

    monkeypatch.setattr(llm_gateway, "astream", _astream)
    monkeypatch.setattr(llm_gateway, "complete", _complete)

    async def _on_token(text: str) -> None:
        return None

    out = await _stream_round([{"role": "user", "content": "hi"}], "primary", {}, _on_token)
    assert out.get("error") is True
    assert "空回包" in str(out.get("error_message") or "")


@pytest.mark.asyncio
async def test_chat_fallback_empty_raises_error_not_empty_reply(monkeypatch: Any) -> None:
    """主通道空包、auto 也空包时总管对话要明确报错，不能交付空正文。"""
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        return {"content": "", "tool_calls": []}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result = await ConversationService().chat(
        user_input="说句话",
        session_id="conv-auto-fallback-double-empty",
        model="primary",
        allowed_tools=[],
        skip_intent=True,
        user_id="u-test",
    )
    assert calls == ["primary", "auto", "auto"]
    assert result.final_response.startswith("[LLM 调用失败]")


@pytest.mark.asyncio
async def test_chat_fallback_exception_returns_error_dict(monkeypatch: Any) -> None:
    """主通道空包后 auto 兜底抛异常时，不向调用方漏出未处理异常。"""
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"content": "", "tool_calls": []}
        raise TimeoutError("auto timeout")

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result = await ConversationService().chat(
        user_input="说句话",
        session_id="conv-auto-fallback-auto-exc",
        model="primary",
        allowed_tools=[],
        skip_intent=True,
        user_id="u-test",
    )
    assert calls == ["primary", "auto", "auto"]
    assert result.final_response.startswith("[LLM 调用失败]")
    assert "auto timeout" in result.final_response


@pytest.mark.asyncio
async def test_chat_explicit_auto_exception_returns_llm_failure_not_orchestration_crash(
    monkeypatch: Any,
) -> None:
    """本来就是 auto 路由时抛异常，也只标记 LLM 调用失败，不让整个对话编排崩掉。"""
    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        raise TimeoutError("auto direct timeout")

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result = await ConversationService().chat(
        user_input="说句话",
        session_id="conv-auto-direct-exc",
        model="auto",
        allowed_tools=[],
        skip_intent=True,
        user_id="u-test",
    )
    assert result.final_response.startswith("[LLM 调用失败]")
    assert "auto direct timeout" in result.final_response
    assert "[对话编排失败]" not in result.final_response


@pytest.mark.asyncio
async def test_chat_explicit_auto_empty_reply_marks_failure_not_empty_success(
    monkeypatch: Any,
) -> None:
    """本来就是 auto 路由且返回空包时，也要显式报错，不交付空正文。"""
    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        return {"content": "   ", "tool_calls": []}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result = await ConversationService().chat(
        user_input="说句话",
        session_id="conv-auto-direct-empty",
        model="auto",
        allowed_tools=[],
        skip_intent=True,
        user_id="u-test",
    )
    assert result.final_response.startswith("[LLM 调用失败]")
    assert "空回包" in result.final_response


@pytest.mark.asyncio
async def test_stream_explicit_auto_empty_reply_marks_error(monkeypatch: Any) -> None:
    """流式直走 auto 且空回包时，结果显式带 error。"""
    async def _astream(messages: Any, **kwargs: Any) -> Any:
        yield {"type": "done", "model": "auto"}

    monkeypatch.setattr(llm_gateway, "astream", _astream)

    async def _on_token(text: str) -> None:
        return None

    out = await _stream_round([{"role": "user", "content": "hi"}], "auto", {}, _on_token)
    assert out.get("error") is True
    assert "空回包" in str(out.get("error_message") or "")


@pytest.mark.asyncio
async def test_chat_auto_route_retries_once_and_recovers_from_transient_error(
    monkeypatch: Any,
) -> None:
    """auto 路由首包异常时立即再试一次，恢复后正常交付结果。"""
    calls = {"n": 0}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls["n"] += 1
        if calls["n"] == 1:
            raise TimeoutError("auto 瞬时超时")
        return {"content": "重试后正常回复", "tool_calls": []}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result = await ConversationService().chat(
        user_input="说句话",
        session_id="conv-auto-retry-ok",
        model="auto",
        allowed_tools=[],
        skip_intent=True,
        user_id="u-test",
    )
    assert calls["n"] == 2
    assert result.final_response == "重试后正常回复"


@pytest.mark.asyncio
async def test_chat_auto_fallback_timeout_is_bounded(monkeypatch: Any) -> None:
    """主模型失败后 auto 兜底卡死时，单次尝试必须有硬超时，不能拖过客户端上限。"""
    import asyncio
    import time

    calls: list[str | None] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"error": True, "error_message": "primary down"}
        await asyncio.sleep(5)
        return {"content": "too late", "tool_calls": []}

    monkeypatch.setenv("CONVERSATION_AUTO_FALLBACK_TIMEOUT_SECONDS", "0.05")
    monkeypatch.setattr(llm_gateway, "complete", _complete)
    started = time.monotonic()
    result = await ConversationService().chat(
        user_input="说句话",
        session_id="conv-auto-fallback-timeout",
        model="primary",
        allowed_tools=[],
        skip_intent=True,
        user_id="u-test",
    )
    elapsed = time.monotonic() - started
    assert calls == ["primary", "auto", "auto"]
    assert elapsed < 1.5
    assert result.final_response.startswith("[LLM 调用失败]")
    assert "超时" in result.final_response


@pytest.mark.asyncio
async def test_stream_auto_fallback_timeout_is_bounded(monkeypatch: Any) -> None:
    """流式主模型失败后切 auto 兜底，同样必须有硬超时并显式报错。"""
    import asyncio
    import time

    async def _astream(messages: Any, **kwargs: Any) -> Any:
        yield {"type": "error", "message": "stream boom"}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        await asyncio.sleep(5)
        return {"content": "too late", "tool_calls": []}

    monkeypatch.setenv("CONVERSATION_AUTO_FALLBACK_TIMEOUT_SECONDS", "0.05")
    monkeypatch.setattr(llm_gateway, "astream", _astream)
    monkeypatch.setattr(llm_gateway, "complete", _complete)

    async def _on_token(text: str) -> None:
        return None

    started = time.monotonic()
    out = await _stream_round(
        [{"role": "user", "content": "hi"}], "primary", {}, _on_token
    )
    elapsed = time.monotonic() - started
    assert elapsed < 1.5
    assert out.get("error") is True
    assert "超时" in str(out.get("error_message") or "")


@pytest.mark.asyncio
async def test_auto_fallback_timeout_ignores_invalid_env(monkeypatch: Any) -> None:
    """环境变量写错或非正数时回落默认 30 秒，不能变成无超时或立即失败。"""
    from app.services import conversation as conversation_module

    monkeypatch.setenv("CONVERSATION_AUTO_FALLBACK_TIMEOUT_SECONDS", "abc")
    assert conversation_module._auto_fallback_timeout_seconds() == 30.0
    monkeypatch.setenv("CONVERSATION_AUTO_FALLBACK_TIMEOUT_SECONDS", "0")
    assert conversation_module._auto_fallback_timeout_seconds() == 30.0
    monkeypatch.setenv("CONVERSATION_AUTO_FALLBACK_TIMEOUT_SECONDS", "12.5")
    assert conversation_module._auto_fallback_timeout_seconds() == 12.5
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
