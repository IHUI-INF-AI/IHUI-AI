# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""admin 账号池反代：官方厂商形态改写到本机 /v1，不依赖用户 API Key。"""

from __future__ import annotations

import pytest

import app.core.account_pool_route as route
from app.core.internal_ticket import InternalServiceCredentialError


def test_bare_official_name_targets_gateway(monkeypatch):
    monkeypatch.delenv("IHUI_API_KEY", raising=False)
    monkeypatch.delenv("ACCOUNT_POOL_GATEWAY_BASE", raising=False)
    resolved = route.account_pool_resolution("glm-5.4")
    assert resolved is not None
    key, base, litellm_model = resolved
    assert key == route.ACCOUNT_POOL_SERVICE_BEARER
    assert base.endswith("/v1")
    assert litellm_model == "openai/glm-5.4"


def test_vendor_prefix_targets_gateway(monkeypatch):
    monkeypatch.delenv("IHUI_API_KEY", raising=False)
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")
    resolved = route.account_pool_resolution("deepseek/deepseek-v4-flash")
    assert resolved is not None
    assert resolved[2] == "openai/deepseek/deepseek-v4-flash"


def test_pool_prefix_is_not_rewritten():
    assert route.gateway_model_of("workbuddy/deepseek-v4-flash") is None
    assert route.gateway_model_of("ihui/glm-5.3") is None
    assert route.account_pool_resolution("workbuddy/deepseek-v4-flash") is None


def test_retired_and_local_prefixes_stay():
    assert route.gateway_model_of("stepfun/step-3.7-flash") is None
    assert route.gateway_model_of("ollama/llama3") is None
    assert route.gateway_model_of("auto") is None
    assert route.gateway_model_of("") is None


def test_pool_models_outside_vendor_prefix_table_still_route():
    """号池里真实存在、但不在厂商前缀表里的模型也必须走账号池。

    2026-12-15 实测:spark-x2.6 在网关 200/tool_ok,ai-service 却报
    `MODEL_NOT_CONFIGURED` —— 根因就是这张判定表只认十来族前缀。用户看到的是
    "能力缺失",真因是"路由判定漏族"。下面每个名字都是网关 /v1/models 里真有的。
    """
    for name in (
        "spark-x2.6",
        "space-bunny",
        "muse-spark-open",
        "hy4flash",
        "hy4std",
        "minimax-m4",
        "MiniMax-M3.1-Flash",
        "gemma-4-31b-it",
        "openpangu-2.1-pro",
        "openai-fast",
        "poolside/laguna-xs-2.1",
        "thinkingmachines/inkling-2-small",
    ):
        assert route.gateway_model_of(name) == name, f"{name} 没被判成池模型"


def test_self_hosted_endpoint_is_never_rewritten():
    """agnes 是自有免费端点,不在池里;改写它等于把能跑的活改坏。"""
    assert route.gateway_model_of("agnes/agnes-3.0-flash") is None


def test_call_marks_pool_only_and_raises_timeout(monkeypatch):
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")

    def fake_headers(user_id, scope, **_kwargs):
        assert user_id == "service:ai-service"
        assert scope == route.ACCOUNT_POOL_CHAT_SCOPE
        return {"x-internal-service-ticket": "signed-ticket"}

    monkeypatch.setattr(
        "app.core.internal_ticket.require_internal_service_headers",
        fake_headers,
    )
    kwargs: dict = {"timeout": 30, "extra_headers": {"X-Trace": "1"}, "num_retries": 2}
    route.apply_account_pool_call(kwargs, "http://127.0.0.1:8802/v1/")
    assert kwargs["extra_headers"][route.ACCOUNT_POOL_ONLY_HEADER] == "1"
    assert kwargs["extra_headers"]["x-internal-service-ticket"] == "signed-ticket"
    assert kwargs["extra_headers"]["X-Trace"] == "1"
    assert kwargs["timeout"] == route.ACCOUNT_POOL_TIMEOUT_S
    assert kwargs["num_retries"] == 0


def test_missing_ticket_refuses_the_call(monkeypatch):
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")

    def boom(*_args, **_kwargs):
        raise InternalServiceCredentialError("签不出票")

    monkeypatch.setattr(
        "app.core.internal_ticket.require_internal_service_headers",
        boom,
    )
    with pytest.raises(InternalServiceCredentialError):
        route.apply_account_pool_call({}, "http://127.0.0.1:8802/v1")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
