# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""AgentLoopV2 模型闭包跨模型自动兜底回归锁(2026-12-17)。

用户诉求:总管/员工执行链路不允许因单条模型通道故障就判“执行失败”。
覆盖四格:非流式 error dict 切换 auto、抛异常切换 auto、流式半途断掉后
auto 非流式补齐且不重复已流前缀、本来就是 auto 时不重复兜底。
"""

from __future__ import annotations

from typing import Any

import pytest

from app.core.llm_gateway import llm_gateway
from app.routers import agents as agents_router

_MSGS = [{"role": "user", "content": "你好"}]


@pytest.mark.asyncio
async def test_complete_gateway_error_falls_back_to_auto(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"error": True, "errorCode": "rate_limit", "error_message": "boom"}
        return {"content": "兜底成功", "model": "auto-model", "finish_reason": "stop"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    llm = agents_router._make_loop_v2_llm("primary")

    out = await llm(_MSGS, [])
    assert out["content"] == "兜底成功"
    assert calls == ["primary", "auto"]

    # 切过一次之后后续轮次直接走 auto,不再反复撞坏通道
    await llm(_MSGS, [])
    assert calls == ["primary", "auto", "auto"]


@pytest.mark.asyncio
async def test_complete_exception_falls_back_to_auto(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            raise RuntimeError("upstream timeout")
        return {"content": "ok", "model": "auto-model"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    llm = agents_router._make_loop_v2_llm("primary")

    out = await llm(_MSGS, [])
    assert out["content"] == "ok"
    assert calls == ["primary", "auto"]


@pytest.mark.asyncio
async def test_stream_partial_then_error_falls_back_without_duplicate_prefix(
    monkeypatch: Any,
) -> None:
    stream_models: list[Any] = []
    complete_models: list[Any] = []

    async def _astream(messages: Any, **kwargs: Any) -> Any:
        stream_models.append(kwargs.get("model"))
        yield {"type": "chunk", "content": "前半"}
        yield {"type": "error", "errorCode": "stream_reset", "message": "断开"}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        complete_models.append(kwargs.get("model"))
        return {"content": "前半完整收口", "model": "auto-model"}

    monkeypatch.setattr(llm_gateway, "astream", _astream)
    monkeypatch.setattr(llm_gateway, "complete", _complete)
    seen: list[str] = []

    async def _on_chunk(text: str) -> None:
        seen.append(text)

    llm = agents_router._make_loop_v2_llm("primary")
    out = await llm(_MSGS, [], on_chunk=_on_chunk)

    assert stream_models == ["primary"]
    assert complete_models == ["auto"]
    assert out["content"] == "前半完整收口"
    assert seen == ["前半", "完整收口"]


@pytest.mark.asyncio
async def test_explicit_auto_does_not_double_fallback(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        return {"error": True, "errorCode": "all_down", "error_message": "全挂了"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    llm = agents_router._make_loop_v2_llm("auto")

    with pytest.raises(Exception):
        await llm(_MSGS, [])
    assert calls == ["auto"]


@pytest.mark.asyncio
async def test_complete_empty_reply_falls_back_to_auto(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"content": "  ", "tool_calls": [], "model": "primary"}
        return {"content": "空回包兜底成功", "model": "auto-model"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    llm = agents_router._make_loop_v2_llm("primary")

    out = await llm(_MSGS, [])
    assert out["content"] == "空回包兜底成功"
    assert calls == ["primary", "auto"]


@pytest.mark.asyncio
async def test_stream_empty_reply_falls_back_to_auto(monkeypatch: Any) -> None:
    stream_models: list[Any] = []
    complete_models: list[Any] = []

    async def _astream(messages: Any, **kwargs: Any) -> Any:
        stream_models.append(kwargs.get("model"))
        yield {"type": "done", "model": "primary", "usage": {"total_tokens": 1}}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        complete_models.append(kwargs.get("model"))
        return {"content": "流式空回包兜底成功", "model": "auto-model"}

    monkeypatch.setattr(llm_gateway, "astream", _astream)
    monkeypatch.setattr(llm_gateway, "complete", _complete)
    seen: list[str] = []

    async def _on_chunk(text: str) -> None:
        seen.append(text)

    llm = agents_router._make_loop_v2_llm("primary")
    out = await llm(_MSGS, [], on_chunk=_on_chunk)

    assert stream_models == ["primary"]
    assert complete_models == ["auto"]
    assert out["content"] == "流式空回包兜底成功"
    assert seen == ["流式空回包兜底成功"]


@pytest.mark.asyncio
async def test_complete_fallback_empty_raises(monkeypatch: Any) -> None:
    """auto 兜底也返回空包时抛错交给上层重试/收口，不返回空成功。"""
    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        return {"content": "   ", "tool_calls": [], "model": "auto-model"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    llm = agents_router._make_loop_v2_llm("primary")

    with pytest.raises(RuntimeError, match="auto 兜底返回空回复"):
        await llm(_MSGS, [])


@pytest.mark.asyncio
async def test_stream_fallback_empty_raises(monkeypatch: Any) -> None:
    """流式空包切 auto 后仍空包，同样显式抛错。"""
    async def _astream(messages: Any, **kwargs: Any) -> Any:
        yield {"type": "done", "model": "primary", "usage": {}}

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        return {"content": "", "tool_calls": [], "model": "auto-model"}

    monkeypatch.setattr(llm_gateway, "astream", _astream)
    monkeypatch.setattr(llm_gateway, "complete", _complete)

    async def _on_chunk(text: str) -> None:
        return None

    llm = agents_router._make_loop_v2_llm("primary")
    with pytest.raises(RuntimeError, match="auto 兜底返回空回复"):
        await llm(_MSGS, [], on_chunk=_on_chunk)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
