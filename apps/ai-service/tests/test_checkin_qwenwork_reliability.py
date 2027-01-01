# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""千问办公自动签到可靠性加固回归(2027-01-01 立)。

钉住 4 条不变量:
1. 补跑轮只挑「今日还没有 ok=True 结算记录」的 qwenwork 号,非 qwenwork 不碰;
2. 补跑轮结束(含异常)必须释放防重入标志;
3. 401 留下的 SessionDead 冷却可由号池更新的票解除(qwenwork 纳入池票覆盖);
4. 批处理遇 qwenwork 冷却时,若池票能覆盖则清冷却并继续执行,不永久停签。
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from app.services import checkin_scheduler as cs
from app.services import checkin_store


@pytest.mark.asyncio
async def test_qwenwork_reconcile_only_runs_unsettled_qwenwork(monkeypatch: pytest.MonkeyPatch) -> None:
    sched = cs.CheckinScheduler()
    now = datetime.now(UTC)
    accounts = [
        {"id": 1, "name": "qw-done", "platform": "qwenwork"},
        {"id": 2, "name": "qw-partial", "platform": "qwenwork"},
        {"id": 3, "name": "qoder-other", "platform": "qoder"},
    ]
    records = [
        {"account_id": 1, "ok": True, "action": "checkin", "created_at": now},
        {"account_id": 2, "ok": False, "action": "checkin_partial", "created_at": now},
        {"account_id": 3, "ok": False, "action": "checkin", "created_at": now},
    ]
    batches: list[tuple[list[int], str]] = []

    async def _load(_label: str):
        return accounts, {}

    async def _records(_since: datetime):
        return records

    async def _batch(accs, _cooldowns, label: str):
        batches.append(([a["id"] for a in accs], label))
        return {"accounts": len(accs), "claimed": 1, "skipped": 0, "failed": 0, "aborted": False}

    monkeypatch.setattr(sched, "_load_accounts_and_cooldowns", _load)
    monkeypatch.setattr(checkin_store, "list_records_since", _records)
    monkeypatch.setattr(sched, "_run_batch", _batch)

    await sched._qwenwork_reconcile_tick()

    assert batches == [([2], "千问办公补跑")]
    assert sched._qwenwork_reconcile_running is False


@pytest.mark.asyncio
async def test_qwenwork_reconcile_releases_flag_on_exception(monkeypatch: pytest.MonkeyPatch) -> None:
    sched = cs.CheckinScheduler()

    async def _boom(_label: str):
        raise RuntimeError("db down")

    monkeypatch.setattr(sched, "_load_accounts_and_cooldowns", _boom)
    with pytest.raises(RuntimeError):
        await sched._qwenwork_reconcile_tick()
    assert sched._qwenwork_reconcile_running is False


@pytest.mark.asyncio
async def test_overlay_pool_cred_supports_qwenwork(monkeypatch: pytest.MonkeyPatch) -> None:
    sched = cs.CheckinScheduler()
    now = datetime.now(UTC)
    old_exp = (now - timedelta(hours=1)).isoformat()
    pool_exp = (now + timedelta(days=2)).timestamp()
    acc = {
        "id": 9,
        "name": "qw",
        "platform": "qwenwork",
        "jwt": "old-token",
        "device_map": {"uid": "u-qw", "expires_at": old_exp},
    }
    seen: list[tuple[str, str]] = []

    async def _pool(platform: str, uid: str, pool_account_id=None):
        seen.append((platform, uid))
        return {"token": "new-token", "expires_at": pool_exp, "refresh_token": "new-rt"}

    monkeypatch.setattr(checkin_store, "load_pool_token", _pool)
    ok = await sched._overlay_pool_cred(acc)
    assert ok is True and seen == [("qwenwork", "u-qw")]
    assert acc["jwt"] == "new-token"
    assert acc["device_map"]["refresh_token"] == "new-rt"
    assert acc["device_map"]["expires_at"] == datetime.fromtimestamp(pool_exp, UTC).isoformat()


@pytest.mark.asyncio
async def test_run_batch_clears_qwenwork_cooldown_when_pool_ticket_newer(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sched = cs.CheckinScheduler()
    acc = {"id": 5, "name": "qw-cooldown", "platform": "qwenwork"}
    cooldown = {5: datetime.now(UTC) + timedelta(hours=1)}
    cleared: list[int] = []

    async def _overlay(_acc) -> bool:
        return True

    async def _clear(account_id: int) -> None:
        cleared.append(account_id)

    async def _one(_acc):
        return {
            "name": "qw-cooldown",
            "ok": True,
            "status": "ok",
            "action": "checkin",
            "code": 0,
            "message": "done",
        }

    async def _record(_account_id: int, _result):
        return {}

    monkeypatch.setattr(sched, "_overlay_pool_cred", _overlay)
    monkeypatch.setattr(checkin_store, "clear_open_cooldowns", _clear)
    monkeypatch.setattr(sched, "checkin_one", _one)
    monkeypatch.setattr(sched, "record_result", _record)
    monkeypatch.setenv("CHECKIN_BATCH_JITTER_MIN", "0")
    monkeypatch.setenv("CHECKIN_BATCH_JITTER_MAX", "0")

    stats = await sched._run_batch([acc], cooldown, "千问办公补跑")
    assert cleared == [5]
    assert stats["claimed"] == 1
    assert sched._batch_running is False
