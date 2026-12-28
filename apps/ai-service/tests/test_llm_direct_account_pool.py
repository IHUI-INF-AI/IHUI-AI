"""实时语音直连 LLM 的账号池路由与模型解析回归测试。

钉住三件事:
1. 显式模型与配置模型都跳过退役档,不会把退役模型送到直连上游;
2. 账号池模型不要求厂商 api_key,`available()` 仍判可用;
3. 账号池模型走本机回环连接池(trust_env=False)并剥离 openai/ 网关前缀。
"""

from __future__ import annotations

import contextlib
import types
from typing import Any

import pytest

from app.core import llm_direct


def test_resolved_model_prefers_explicit_and_skips_retired(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        llm_direct,
        "settings",
        types.SimpleNamespace(litellm_model="trae/deepseek-v4.1-flash-1214"),
    )
    assert llm_direct._resolved_model_id(None) == "trae/deepseek-v4.1-flash-1214"
    assert llm_direct._resolved_model_id("") == "trae/deepseek-v4.1-flash-1214"
    assert llm_direct._resolved_model_id("trae/other-free-model") == "trae/other-free-model"
    # stepfun/ 是永久退役前缀:显式传了也要跳过,回落到配置模型。
    assert llm_direct._resolved_model_id("stepfun/retired-model") == "trae/deepseek-v4.1-flash-1214"


def test_available_accepts_account_pool_without_vendor_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(llm_direct, "_credentials", lambda _provider: None)
    monkeypatch.setattr(
        llm_direct,
        "_account_pool_route",
        lambda _model: ("pool-bearer", "http://localhost:8802/v1", "openai/trae/free"),
    )
    assert llm_direct.available("trae/deepseek-v4.1-flash-1214") is True

    monkeypatch.setattr(llm_direct, "_account_pool_route", lambda _model: None)
    assert llm_direct.available("trae/deepseek-v4.1-flash-1214") is False


class _FakeStreamResponse:
    status_code = 200

    async def __aenter__(self) -> _FakeStreamResponse:
        return self

    async def __aexit__(self, *_exc: Any) -> None:
        return None

    async def aiter_lines(self):
        yield 'data: {"choices":[{"delta":{"content":"你"}}]}'
        yield 'data: {"choices":[{"delta":{"content":"好"}}]}'
        yield "data: [DONE]"


class _FakePoolClient:
    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []

    def stream(self, method: str, url: str, *, json: dict[str, Any], headers: dict[str, str]):
        self.calls.append({"method": method, "url": url, "json": json, "headers": headers})
        return _FakeStreamResponse()


@pytest.mark.asyncio
async def test_stream_reply_uses_loopback_pool_and_strips_openai_prefix(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.core import account_pool_route, paid_channel_policy

    monkeypatch.setattr(llm_direct, "_resolved_model_id", lambda _model: "trae/deepseek-v4.1-flash-1214")
    monkeypatch.setattr(
        llm_direct,
        "_account_pool_route",
        lambda _model: ("pool-bearer", "http://localhost:8802/v1", "openai/deepseek-v4.1-flash-1214"),
    )

    async def _allow(_provider: str, _model: str) -> None:
        return None

    monkeypatch.setattr(paid_channel_policy, "assert_paid_model_allowed", _allow)

    def _apply(call: dict[str, Any], _base: str | None) -> None:
        call["api_key"] = "internal-ticket"
        call["extra_headers"] = {"X-Ihui-Account-Pool-Only": "1"}

    monkeypatch.setattr(account_pool_route, "apply_account_pool_call", _apply)

    fake_client = _FakePoolClient()
    used_loopback = {"value": False}

    @contextlib.asynccontextmanager
    async def _loopback_conn():
        used_loopback["value"] = True
        yield fake_client

    @contextlib.asynccontextmanager
    async def _forbidden_conn():
        raise AssertionError("账号池模型不应走通用直连连接池")
        yield  # pragma: no cover

    monkeypatch.setattr(llm_direct, "_loopback_conn", _loopback_conn)
    monkeypatch.setattr(llm_direct, "_conn", _forbidden_conn)

    chunks = [
        piece
        async for piece in llm_direct.stream_reply(
            [{"role": "user", "content": "你好"}], model="trae/deepseek-v4.1-flash-1214"
        )
    ]

    assert chunks == ["你", "好"]
    assert used_loopback["value"] is True
    assert len(fake_client.calls) == 1
    call = fake_client.calls[0]
    assert call["method"] == "POST"
    assert call["url"] == "http://localhost:8802/v1/chat/completions"
    assert call["json"]["model"] == "deepseek-v4.1-flash-1214"
    assert call["headers"]["Authorization"] == "Bearer internal-ticket"
    assert call["headers"]["X-Ihui-Account-Pool-Only"] == "1"


def test_loopback_client_ignores_system_proxy() -> None:
    client = llm_direct._loopback_client()
    try:
        assert client.trust_env is False
    finally:
        # 测试里只验证构造参数,不保留全局单例给后续用例复用。
        import asyncio

        asyncio.run(client.aclose())
        llm_direct._local_client = None