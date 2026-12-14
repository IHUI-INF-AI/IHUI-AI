# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""admin 账号池反代优先：官方厂商形态改写到本机 /v1，账号池句柄不改写。"""

from __future__ import annotations

import app.core.account_pool_route as route


def test_bare_official_name_targets_gateway(monkeypatch):
    monkeypatch.setenv("IHUI_API_KEY", "test-gateway-key")
    monkeypatch.delenv("ACCOUNT_POOL_GATEWAY_BASE", raising=False)
    resolved = route.account_pool_resolution("glm-5.4")
    assert resolved is not None
    key, base, litellm_model = resolved
    assert key == "test-gateway-key"
    assert base.endswith("/v1")
    assert litellm_model == "openai/glm-5.4"


def test_vendor_prefix_targets_gateway(monkeypatch):
    monkeypatch.setenv("IHUI_API_KEY", "test-gateway-key")
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")
    resolved = route.account_pool_resolution("deepseek/deepseek-v4-flash")
    assert resolved is not None
    assert resolved[2] == "openai/deepseek/deepseek-v4-flash"


def test_pool_prefix_is_not_rewritten(monkeypatch):
    monkeypatch.setenv("IHUI_API_KEY", "test-gateway-key")
    assert route.gateway_model_of("workbuddy/deepseek-v4-flash") is None
    assert route.gateway_model_of("ihui/glm-5.3") is None
    assert route.account_pool_resolution("workbuddy/deepseek-v4-flash") is None


def test_missing_gateway_key_does_not_rewrite(monkeypatch):
    monkeypatch.delenv("IHUI_API_KEY", raising=False)
    assert route.account_pool_resolution("glm-5.4") is None


def test_retired_and_local_prefixes_stay(monkeypatch):
    monkeypatch.setenv("IHUI_API_KEY", "test-gateway-key")
    assert route.gateway_model_of("stepfun/step-3.7-flash") is None
    assert route.gateway_model_of("ollama/llama3") is None
    assert route.gateway_model_of("auto") is None
    assert route.gateway_model_of("") is None


def test_call_marks_pool_only_and_raises_timeout(monkeypatch):
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")
    kwargs: dict = {"timeout": 30, "extra_headers": {"X-Trace": "1"}}
    route.apply_account_pool_call(kwargs, "http://127.0.0.1:8802/v1/")
    assert kwargs["extra_headers"][route.ACCOUNT_POOL_ONLY_HEADER] == "1"
    assert kwargs["extra_headers"]["X-Trace"] == "1"
    assert kwargs["timeout"] == route.ACCOUNT_POOL_TIMEOUT_S
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
