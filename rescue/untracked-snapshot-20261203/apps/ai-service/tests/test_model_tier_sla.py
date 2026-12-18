# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""W1-3 主档 SLA：档位解析与分层超时预算。"""
from __future__ import annotations

import pytest

from app.core import llm_gateway as gateway_module
from app.services.combo_router import (
    TIER_LABELS,
    TIER_TIMEOUT_SECONDS,
    ComboRouter,
)


def _router_with_chain(chain: list[str]) -> ComboRouter:
    router = ComboRouter()
    router.configure_combo("sla-test", {"strategy": "priority", "chain": chain})
    return router


def test_resolve_model_tier_maps_chain_position():
    router = _router_with_chain(["main-model", "backup-model", "guard-model"])
    assert router.resolve_model_tier("main-model") == ("primary", 0, 60.0)
    assert router.resolve_model_tier("backup-model") == ("backup", 1, 45.0)
    assert router.resolve_model_tier("guard-model") == ("guard", 2, 30.0)
    # 未知模型按主档，不因查不到而拒绝服务
    assert router.resolve_model_tier("unknown-model") == ("primary", 0, 60.0)
    assert router.resolve_model_tier(None) == ("primary", 0, 60.0)


@pytest.mark.asyncio
async def test_route_with_combo_passes_tier_timeout_and_annotates(monkeypatch):
    router = _router_with_chain(["main-model", "backup-model", "guard-model"])
    calls: list[tuple[str, float | None]] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append((model, kwargs.get("timeout")))
        if model == "main-model":
            return {"content": "", "error": "primary down"}
        return {"content": "ok", "model": model}

    monkeypatch.setattr(gateway_module.llm_gateway, "complete", fake_complete)
    result = await router.route_with_combo(
        [{"role": "user", "content": "ping"}],
        "sla-test",
        primary="main-model",
    )

    assert result["content"] == "ok"
    assert result["_ihui_tier"] == "backup"
    assert result["_ihui_tier_index"] == 1
    assert result["_ihui_tier_timeout_s"] == 45.0
    assert calls == [("main-model", 60.0), ("backup-model", 45.0)]


@pytest.mark.asyncio
async def test_route_with_combo_keeps_explicit_timeout(monkeypatch):
    """调用方显式 timeout 优先，不被档位预算覆盖。"""
    router = _router_with_chain(["main-model"])
    calls: list[float | None] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append(kwargs.get("timeout"))
        return {"content": "ok", "model": model}

    monkeypatch.setattr(gateway_module.llm_gateway, "complete", fake_complete)
    await router.route_with_combo(
        [{"role": "user", "content": "ping"}],
        "sla-test",
        primary="main-model",
        timeout=120.0,
    )
    assert calls == [120.0]


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("failure", "expected_reason"),
    [
        ("quota", "rate_limit"),
        ("timeout", "timeout"),
        ("api_error", "api_error"),
    ],
)
async def test_route_with_combo_survives_three_failure_modes(monkeypatch, failure, expected_reason):
    """W1-3 故障注入：配额耗尽 / 超时 / 上游 5xx 都必须切到备档并标 tier。"""
    router = _router_with_chain(["main-model", "backup-model"])
    calls: list[str] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append(model)
        if model == "main-model":
            if failure == "quota":
                return {
                    "content": "",
                    "error": "429 quota exhausted",
                    "error_code": "PROVIDER_QUOTA_EXHAUSTED",
                }
            if failure == "timeout":
                raise TimeoutError("upstream timed out")
            return {"content": "", "error": "502 upstream error"}
        return {"content": "ok", "model": model}

    monkeypatch.setattr(gateway_module.llm_gateway, "complete", fake_complete)
    result = await router.route_with_combo(
        [{"role": "user", "content": "ping"}],
        "sla-test",
        primary="main-model",
    )

    assert result["content"] == "ok"
    assert result["_ihui_tier"] == "backup"
    assert calls == ["main-model", "backup-model"]
    assert any(record.reason == expected_reason for record in router._fallback_history)


def test_tier_labels_and_budgets_contract():
    assert TIER_LABELS == ("primary", "backup", "guard")
    assert TIER_TIMEOUT_SECONDS == (60.0, 45.0, 30.0)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
