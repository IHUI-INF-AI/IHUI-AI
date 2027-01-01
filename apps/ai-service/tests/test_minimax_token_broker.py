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
