# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""小浣熊每日积分补领可靠性回归(2027-01-01 立)。

钉住 3 条不变量:
1. claim_required 绝不算今日已结算——即便历史版本记录的 ok=True;
2. 补跑轮只挑「今日尚无 ok=True 结算记录」的 raccoon 号,不碰其它平台;
3. 补跑轮结束(含异常)必须释放防重入标志。
"""

from __future__ import annotations

from datetime import UTC, datetime

import pytest

from app.services import checkin_scheduler as cs
from app.services import checkin_store


def test_settled_today_rejects_claim_required_even_with_legacy_ok_true() -> None:
    now = datetime.now(UTC)
    today = cs._cn_day(now)
    legacy = {"ok": True, "action": "claim_required", "created_at": now}
    assert cs._settled_today(legacy, today) is False


@pytest.mark.asyncio
async def test_list_records_since_projects_action_for_settlement_check(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """判定今日是否结算的取数必须带 action,否则旧 ok=True claim_required 仍被误判。"""
    now = datetime.now(UTC)

    class _Conn:
        async def fetch(self, sql: str, _since: datetime):
            assert "action" in sql
            return [
                {
                    "id": 1,
                    "account_id": 9,
                    "ok": True,
                    "action": "claim_required",
                    "created_at": now,
                }
            ]

    class _Acquire:
        async def __aenter__(self):
            return _Conn()

        async def __aexit__(self, *_exc):
            return False

    class _Pool:
        def acquire(self):
            return _Acquire()

    async def _pool():
        return _Pool()

    monkeypatch.setattr(checkin_store, "get_shared_pool", _pool)
    rows = await checkin_store.list_records_since(now)
    assert rows[0]["action"] == "claim_required"
    assert cs._settled_today(rows[0], cs._cn_day(now)) is False


@pytest.mark.asyncio
async def test_raccoon_reconcile_only_runs_unsettled_raccoon(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sched = cs.CheckinScheduler()
    now = datetime.now(UTC)
    accounts = [
        {"id": 1, "name": "rc-done", "platform": "raccoon"},
        {"id": 2, "name": "rc-claim-required", "platform": "raccoon"},
        {"id": 3, "name": "qwen-other", "platform": "qwenwork"},
    ]
    records = [
        {"account_id": 1, "ok": True, "action": "checkin", "created_at": now},
        {
            "account_id": 2,
            "ok": True,
            "action": "claim_required",
            "created_at": now,
        },
        {"account_id": 3, "ok": False, "action": "checkin", "created_at": now},
    ]
    batches: list[tuple[list[int], str]] = []

    async def _load(_label: str):
        return accounts, {}

    async def _records(_since: datetime):
        return records

    async def _batch(accs, _cooldowns, label: str):
        batches.append(([a["id"] for a in accs], label))
        return {
            "accounts": len(accs),
            "claimed": 0,
            "skipped": 0,
            "failed": 0,
            "aborted": False,
        }

    monkeypatch.setattr(sched, "_load_accounts_and_cooldowns", _load)
    monkeypatch.setattr(checkin_store, "list_records_since", _records)
    monkeypatch.setattr(sched, "_run_batch", _batch)

    await sched._raccoon_reconcile_tick()

    assert batches == [([2], "小浣熊补跑")]
    assert sched._raccoon_reconcile_running is False


@pytest.mark.asyncio
async def test_raccoon_reconcile_releases_flag_on_exception(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sched = cs.CheckinScheduler()

    async def _boom(_label: str):
        raise RuntimeError("db down")

    monkeypatch.setattr(sched, "_load_accounts_and_cooldowns", _boom)
    with pytest.raises(RuntimeError):
        await sched._raccoon_reconcile_tick()
    assert sched._raccoon_reconcile_running is False
