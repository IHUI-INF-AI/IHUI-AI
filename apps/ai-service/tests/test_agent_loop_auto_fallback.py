# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""旧版 AgentLoop 模型调用跨模型自动兜底回归锁(2026-12-17)。

覆盖:显式模型 error 回执切 auto、显式模型抛异常切 auto、auto 本身失败不冒充成功。
"""

from __future__ import annotations

from typing import Any

import pytest

from app.core.llm_gateway import llm_gateway
from app.services.agent_loop import _complete_with_auto_fallback

_MSGS = [{"role": "user", "content": "你好"}]


@pytest.mark.asyncio
async def test_gateway_error_falls_back_to_auto(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"error": True, "errorCode": "rate_limit", "error_message": "boom"}
        return {"content": "兜底成功", "model": "auto-model"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result, active = await _complete_with_auto_fallback(_MSGS, "primary")
    assert result["content"] == "兜底成功"
    assert active == "auto"
    assert calls == ["primary", "auto"]

    # 切过之后调用方把 active 带回来,后续轮次直接走 auto
    await _complete_with_auto_fallback(_MSGS, active)
    assert calls == ["primary", "auto", "auto"]


@pytest.mark.asyncio
async def test_exception_falls_back_to_auto(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            raise TimeoutError("upstream timeout")
        return {"content": "兜底成功"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result, active = await _complete_with_auto_fallback(_MSGS, "primary")
    assert result["content"] == "兜底成功"
    assert active == "auto"
    assert calls == ["primary", "auto"]


@pytest.mark.asyncio
async def test_auto_route_error_raises_not_fake_success(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        return {"error": True, "errorCode": "upstream_error", "error_message": "down"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    with pytest.raises(RuntimeError, match="LLM 网关调用失败"):
        await _complete_with_auto_fallback(_MSGS, "auto")
    # auto 已是最宽路由,不重复兜底
    assert calls == ["auto"]


@pytest.mark.asyncio
async def test_empty_reply_falls_back_to_auto(monkeypatch: Any) -> None:
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"content": "   ", "tool_calls": []}
        return {"content": "空回包兜底成功"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result, active = await _complete_with_auto_fallback(_MSGS, "primary")
    assert result["content"] == "空回包兜底成功"
    assert active == "auto"
    assert calls == ["primary", "auto"]


@pytest.mark.asyncio
async def test_fallback_empty_reply_raises_not_fake_success(monkeypatch: Any) -> None:
    """auto 兜底也返回空包时必须显式失败，不能把空正文当成功回给调用方。"""
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        return {"content": "   ", "tool_calls": []}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    with pytest.raises(RuntimeError, match="auto 兜底也失败"):
        await _complete_with_auto_fallback(_MSGS, "primary")
    assert calls == ["primary", "auto", "auto"]


@pytest.mark.asyncio
async def test_fallback_empty_after_exception_raises(monkeypatch: Any) -> None:
    """主通道抛异常、auto 兜底又空包时同样显式失败。"""
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            raise TimeoutError("upstream timeout")
        return {"content": "", "tool_calls": []}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    with pytest.raises(RuntimeError, match="auto 兜底也失败"):
        await _complete_with_auto_fallback(_MSGS, "primary")
    assert calls == ["primary", "auto", "auto"]


@pytest.mark.asyncio
async def test_auto_route_empty_reply_raises_not_fake_success(monkeypatch: Any) -> None:
    """直走 auto 路由返回空包也必须报错，不能把空正文当成功。"""
    calls: list[Any] = []

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        return {"content": "  ", "tool_calls": []}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    with pytest.raises(RuntimeError, match="模型返回空回包"):
        await _complete_with_auto_fallback(_MSGS, "auto")
    assert calls == ["auto"]


@pytest.mark.asyncio
async def test_fallback_auto_retries_once_and_recovers(monkeypatch: Any) -> None:
    """主通道失败后 auto 首次空包，立即再试一次可恢复成功。"""
    calls: list[Any] = []
    auto_count = 0

    async def _complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        nonlocal auto_count
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"error": True, "error_message": "down"}
        auto_count += 1
        if auto_count == 1:
            return {"content": "", "tool_calls": []}
        return {"content": "第二次兜底成功"}

    monkeypatch.setattr(llm_gateway, "complete", _complete)
    result, active = await _complete_with_auto_fallback(_MSGS, "primary")
    assert result["content"] == "第二次兜底成功"
    assert active == "auto"
    assert calls == ["primary", "auto", "auto"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
