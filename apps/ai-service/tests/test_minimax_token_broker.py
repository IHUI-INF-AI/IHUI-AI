# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
"""MiniMax 令牌经纪人回归测试:必须按上游真实 12h 寿命换票,禁止高频空转轮换。"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from app.services import minimax_token_broker as broker


def test_effective_ttl_defaults_to_upstream_12h(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("CHECKIN_MINIMAX_EFFECTIVE_TTL_MINUTES", raising=False)
    assert broker._effective_ttl_seconds(43200) == 43200
    assert broker._effective_ttl_seconds("43200") == 43200


def test_effective_ttl_still_honors_explicit_env_cap(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CHECKIN_MINIMAX_EFFECTIVE_TTL_MINUTES", "10")
    assert broker._effective_ttl_seconds(43200) == 600
    assert broker._effective_ttl_seconds(300) == 300


def test_ahead_hours_defaults_to_30_minutes(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("CHECKIN_MINIMAX_AHEAD_HOURS", raising=False)
    assert broker._ahead_hours() == pytest.approx(0.5)


@pytest.mark.asyncio
async def test_rotate_does_not_touch_token_with_long_remaining_life(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("CHECKIN_MINIMAX_EFFECTIVE_TTL_MINUTES", raising=False)
    monkeypatch.delenv("CHECKIN_MINIMAX_AHEAD_HOURS", raising=False)
    exp = (datetime.now(UTC) + timedelta(hours=11, minutes=45)).isoformat()
    row = {
        "id": 3571,
        "name": "minimax",
        "enabled": True,
        "device_map": {"refresh_token": "rt-fresh", "expires_at": exp},
    }

    async def _noop_pending() -> int:
        return 0

    async def _rows() -> list[dict]:
        return [row]

    async def _must_not_exchange(*args, **kwargs):
        raise AssertionError("剩余 11h45m 的票不应触发换票")

    monkeypatch.setattr(broker, "apply_pending", _noop_pending)
    monkeypatch.setattr(broker, "_load_rows", _rows)
    monkeypatch.setattr(broker, "_exchange", _must_not_exchange)

    stats = await broker.rotate_due_tokens()
    assert stats["skipped"] == 1
    assert stats["rotated"] == 0


@pytest.mark.asyncio
async def test_apply_clears_permanent_session_dead_cooldown(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """换票成功必须清掉旧票 401 留下的永久冷却(否则新票仍被 10 年冷却挡在签到外)。"""
    executed: list[str] = []

    class FakeTx:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

    class FakeConn:
        def transaction(self):
            return FakeTx()

        async def fetchrow(self, sql: str, *args):
            executed.append(sql)
            return {"device_map": {"pool_account_id": None}}

        async def execute(self, sql: str, *args):
            executed.append(sql)
            return "UPDATE 1"

    class FakeAcquire:
        async def __aenter__(self):
            return FakeConn()

        async def __aexit__(self, *exc):
            return False

    class FakePool:
        def acquire(self):
            return FakeAcquire()

    async def fake_pool():
        return FakePool()

    monkeypatch.setattr(broker, "_get_shared_pool", fake_pool)
    monkeypatch.setattr(broker.checkin_store, "_encrypt_jwt", lambda token: b"enc")
    monkeypatch.setattr(broker.checkin_store, "_relay_encrypt", lambda token: "enc")

    ok = await broker._apply(
        3573,
        {
            "access_token": "at-new",
            "refresh_token": "rt-new",
            "expires_in": 43200,
        },
    )
    assert ok is True
    assert any(
        "UPDATE checkin_records" in sql and "cooldown_until = NULL" in sql
        for sql in executed
    ), "换票写库必须同时清理 checkin_records 的未到期冷却"


@pytest.mark.asyncio
async def test_exchange_bypasses_dead_windows_system_proxy(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """换票客户端必须 trust_env=False:生产 Windows 系统代理 127.0.0.1:17890
    是死代理,httpx 读系统代理会 ConnectError,导致经纪人每分钟都换不出票。"""
    captured: dict = {}

    class FakeResponse:
        status_code = 200
        text = ""

        def json(self):
            return {"access_token": "at-new", "refresh_token": "rt-new", "expires_in": 43200}

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            captured.update(kwargs)

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def post(self, url, **kwargs):
            captured["url"] = url
            return FakeResponse()

    monkeypatch.setattr(broker.httpx, "AsyncClient", FakeAsyncClient)
    status, body = await broker._exchange("rt-old", {"clientId": "mcode-public"})
    assert status == 200
    assert body["access_token"] == "at-new"
    assert captured.get("trust_env") is False, "httpx 必须显式 trust_env=False,不能读系统死代理"
    assert captured["url"] == broker.TOKEN_URL
