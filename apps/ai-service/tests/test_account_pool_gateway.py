# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""账号池网关自动发现回归锁：首选 8805、失败自动兜底、缓存与强制重探。"""

from __future__ import annotations

import pytest

import app.core.account_pool_gateway as gw


@pytest.fixture(autouse=True)
def _reset_gateway_cache():
    gw.reset_gateway_cache()
    yield
    gw.reset_gateway_cache()


def test_normalize_gateway_base_adds_v1_and_treats_auto_as_empty():
    assert gw.normalize_gateway_base("http://127.0.0.1:8805") == "http://127.0.0.1:8805/v1"
    assert gw.normalize_gateway_base(" http://127.0.0.1:8805/v1/ ") == "http://127.0.0.1:8805/v1"
    assert gw.normalize_gateway_base("auto") == ""
    assert gw.normalize_gateway_base("") == ""


def test_gateway_candidates_prefer_explicit_then_env_then_defaults():
    env = {
        "ACCOUNT_POOL_GATEWAY_BASE": "http://127.0.0.1:8815",
        "ACCOUNT_POOL_GATEWAY_CANDIDATES": "http://127.0.0.1:9001, http://127.0.0.1:8815/v1",
    }
    assert gw.gateway_candidates(env) == [
        "http://127.0.0.1:8815/v1",
        "http://127.0.0.1:9001/v1",
    ]
    assert gw.gateway_candidates({"ACCOUNT_POOL_GATEWAY_BASE": "auto"}) == list(
        gw.DEFAULT_GATEWAY_CANDIDATES
    )
    assert gw.DEFAULT_GATEWAY_CANDIDATES[0] == "http://127.0.0.1:8805/v1"


def test_resolve_picks_first_healthy_and_caches_until_forced():
    probes: list[str] = []

    def fake_probe(base: str, relay_key: str, timeout: float) -> bool:
        probes.append(base)
        return base == "http://127.0.0.1:8805/v1"

    assert gw.resolve_account_pool_gateway(env={}, relay_key="k", probe=fake_probe) == (
        "http://127.0.0.1:8805/v1"
    )
    assert probes == ["http://127.0.0.1:8805/v1"]
    # 二次调用命中缓存，不再探测。
    assert gw.resolve_account_pool_gateway(env={}, relay_key="k", probe=fake_probe) == (
        "http://127.0.0.1:8805/v1"
    )
    assert probes == ["http://127.0.0.1:8805/v1"]
    # force=True 必须重新探测（连接断开后的故障切换入口）。
    assert gw.resolve_account_pool_gateway(
        env={}, relay_key="k", probe=fake_probe, force=True
    ) == "http://127.0.0.1:8805/v1"
    assert probes[-1] == "http://127.0.0.1:8805/v1"
    assert len(probes) == 2


def test_resolve_falls_back_to_8802_when_primary_is_down():
    probed: list[str] = []

    def fake_probe(base: str, relay_key: str, timeout: float) -> bool:
        probed.append(base)
        return base == "http://127.0.0.1:8802/v1"

    assert gw.resolve_account_pool_gateway(env={}, relay_key="k", probe=fake_probe) == (
        "http://127.0.0.1:8802/v1"
    )
    assert probed == [
        "http://127.0.0.1:8805/v1",
        "http://127.0.0.1:8802/v1",
    ]


def test_resolve_returns_empty_when_all_candidates_fail():
    def fake_probe(base: str, relay_key: str, timeout: float) -> bool:
        return False

    assert gw.resolve_account_pool_gateway(env={}, relay_key="k", probe=fake_probe) == ""
    # 失败结果不缓存：下次调用会重新探测，供恢复后自动接管。
    calls: list[str] = []

    def later_probe(base: str, relay_key: str, timeout: float) -> bool:
        calls.append(base)
        return True

    assert gw.resolve_account_pool_gateway(env={}, relay_key="k", probe=later_probe) == (
        "http://127.0.0.1:8805/v1"
    )
    assert calls == ["http://127.0.0.1:8805/v1"]


def test_probe_requires_ihui_api_health_and_authenticated_models(monkeypatch):
    class FakeResponse:
        def __init__(self, status_code: int, payload: dict):
            self.status_code = status_code
            self._payload = payload

        def json(self):
            return self._payload

    state = {
        "health": FakeResponse(200, {"status": "ok", "service": "@ihui/api"}),
        "models": FakeResponse(200, {"object": "list", "data": []}),
        "seen_auth": "",
    }

    class FakeClient:
        def __init__(self, **_kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def get(self, url: str, headers=None):
            if url.endswith("/api/health"):
                return state["health"]
            if url.endswith("/v1/models"):
                state["seen_auth"] = str((headers or {}).get("Authorization") or "")
                return state["models"]
            raise AssertionError(f"unexpected url {url}")

    monkeypatch.setattr(gw.httpx, "Client", FakeClient)

    assert gw.probe_account_pool_gateway("http://127.0.0.1:8805/v1", "secret-key") is True
    assert state["seen_auth"] == "Bearer secret-key"

    state["models"] = FakeResponse(401, {"error": "unauthorized"})
    assert gw.probe_account_pool_gateway("http://127.0.0.1:8805/v1", "secret-key") is False

    state["health"] = FakeResponse(200, {"status": "ok", "service": "not-ihui"})
    state["models"] = FakeResponse(200, {"object": "list", "data": []})
    assert gw.probe_account_pool_gateway("http://127.0.0.1:8805/v1", "secret-key") is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
