# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
"""豆包签到「号池 Cookie 包优先」回归测试(2027-01-01 立)。"""

from __future__ import annotations

import json
import time

import pytest

from app.services import checkin_scheduler as cs
from app.services import checkin_store


def _bundle(session_id: str, *, guard_issued: int, guard_ttl: int) -> str:
    guard = f"{session_id}|{guard_issued}|{guard_ttl}|sig"
    return json.dumps(
        [
            {"name": "sessionid", "value": session_id},
            {"name": "sessionid_ss", "value": session_id},
            {"name": "sid_guard", "value": guard},
            {"name": "ttwid", "value": "1%7Ctt"},
        ]
    )


@pytest.mark.asyncio
async def test_doubao_overlay_adopts_fresh_pool_cookie_bundle(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    now = int(time.time())
    cookies = _bundle("new-session", guard_issued=now - 60, guard_ttl=3600)
    acc = {
        "id": 3684,
        "name": "doubao",
        "platform": "doubao",
        "jwt": "old-session",
        "device_map": {"uid": "auto:u1", "pool_account_id": "p1"},
    }

    async def _pool(platform: str, uid: str, pool_account_id=None):
        return {"token": "old-session", "cookies": cookies, "expires_at": None}

    monkeypatch.setattr(checkin_store, "load_pool_token", _pool)
    sched = cs.CheckinScheduler()
    ok = await sched._overlay_pool_cred(acc)
    assert ok is True
    assert "sessionid=new-session" in acc["jwt"]
    assert "ttwid=1%7Ctt" in acc["jwt"]
    assert acc["device_map"]["expires_at"] is not None


@pytest.mark.asyncio
async def test_doubao_overlay_rejects_expired_stale_pool_bundle(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    now = int(time.time())
    cookies = _bundle("stale-session", guard_issued=now - 99999, guard_ttl=3600)
    acc = {
        "id": 3684,
        "name": "doubao",
        "platform": "doubao",
        "jwt": "local-session",
        "device_map": {"uid": "auto:u1", "pool_account_id": "p1"},
    }

    async def _pool(platform: str, uid: str, pool_account_id=None):
        return {"token": "stale-session", "cookies": cookies, "expires_at": None}

    monkeypatch.setattr(checkin_store, "load_pool_token", _pool)
    sched = cs.CheckinScheduler()
    ok = await sched._overlay_pool_cred(acc)
    assert ok is False
    assert acc["jwt"] == "local-session"
