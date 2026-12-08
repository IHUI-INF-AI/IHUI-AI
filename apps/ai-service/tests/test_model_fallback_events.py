# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""W1-1b 降级台账判据：写入、24h 汇总、不可用降级、事件循环调度、路由接线。"""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime
from typing import Any

import pytest

import app.services.model_fallback_events as mfe
from app.services.combo_router import ComboRouter


class FakePool:
    """只实现台账用到的 execute/fetchrow/fetch，记录收到的参数。"""

    def __init__(self) -> None:
        self.executed: list[tuple[str, tuple[Any, ...]]] = []

    async def execute(self, sql: str, *args: Any) -> None:
        self.executed.append((sql, args))

    async def fetchrow(self, sql: str, *args: Any) -> dict[str, Any]:
        return {"total": 3, "succeeded": 2}

    async def fetch(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        if "GROUP BY" in sql:
            return [
                {"reason": "rate_limit", "count": 2, "succeeded": 1},
                {"reason": "timeout", "count": 1, "succeeded": 1},
            ]
        return [
            {
                "at": datetime(2026, 12, 2, 1, 2, 3, tzinfo=UTC),
                "primary_model": "leg-a",
                "backup_model": "leg-b",
                "reason": "rate_limit",
                "success": False,
                "duration_ms": 12.5,
                "error": "429",
            }
        ]


@pytest.fixture()
def fake_pool(monkeypatch):
    pool = FakePool()

    async def _get_pool():
        return pool

    monkeypatch.setattr(mfe, "get_shared_pool", _get_pool)
    monkeypatch.setattr(mfe, "_ready", False)
    monkeypatch.setattr(mfe, "_failure_until", 0.0)
    monkeypatch.setattr(mfe, "_pending", False)
    return pool


@pytest.mark.asyncio
async def test_record_event_writes_clipped_error(fake_pool):
    ok = await mfe.record_event(
        primary_model="leg-a",
        backup_model="leg-b",
        reason="rate_limit",
        success=False,
        duration_ms=12.34,
        error="x" * 300 + "\nsecond line",
    )
    assert ok is True
    inserts = [item for item in fake_pool.executed if "INSERT" in item[0]]
    assert len(inserts) == 1
    args = inserts[0][1]
    assert args[:4] == ("leg-a", "leg-b", "rate_limit", False)
    assert args[4] == 12.3
    assert args[5] == "x" * 200
    assert "\n" not in args[5]


@pytest.mark.asyncio
async def test_summarize_returns_window_and_breakdown(fake_pool):
    summary = await mfe.summarize(hours=24, limit=5)
    assert summary["ok"] is True
    assert summary["window_hours"] == 24
    assert summary["total"] == 3
    assert summary["succeeded"] == 2
    assert summary["failed"] == 1
    assert summary["by_reason"][0] == {"reason": "rate_limit", "count": 2, "succeeded": 1}
    assert summary["recent"][0]["at"] == "2026-12-02T01:02:03+00:00"


@pytest.mark.asyncio
async def test_summarize_degrades_without_db(monkeypatch):
    async def _boom():
        raise RuntimeError("db down")

    monkeypatch.setattr(mfe, "get_shared_pool", _boom)
    summary = await mfe.summarize(hours=24, limit=5)
    assert summary["ok"] is False
    assert summary["error"] == "ledger_unavailable"


def test_schedule_without_loop_is_noop():
    assert mfe.schedule_record(primary_model="a", backup_model="b", reason="x", success=True) is False


@pytest.mark.asyncio
async def test_schedule_runs_inside_loop(monkeypatch):
    captured: dict[str, Any] = {}

    async def _fake_record(**kwargs):
        captured.update(kwargs)
        return True

    monkeypatch.setattr(mfe, "record_event", _fake_record)
    monkeypatch.setattr(mfe, "_pending", False)
    assert mfe.schedule_record(
        primary_model="leg-a",
        backup_model="leg-b",
        reason="timeout",
        success=False,
        duration_ms=8.0,
        error="boom",
    ) is True
    # 同一条腿的第二次降级在第一条落库完成前直接跳过，防风暴堆协程。
    assert mfe.schedule_record(
        primary_model="leg-c", backup_model="leg-d", reason="timeout", success=False
    ) is False
    await asyncio.sleep(0.05)
    assert captured["reason"] == "timeout"
    assert captured["error"] == "boom"
    assert mfe._pending is False


@pytest.mark.asyncio
async def test_combo_fallback_schedules_ledger(monkeypatch):
    captured: dict[str, Any] = {}

    async def _fake_record(**kwargs):
        captured.update(kwargs)
        return True

    monkeypatch.setattr(mfe, "record_event", _fake_record)
    router = ComboRouter()
    router._combos.clear()
    router._health.clear()
    router._record_fallback("leg-a", "leg-b", "rate_limit", True, 12.5, None)
    await asyncio.sleep(0)
    assert captured == {
        "primary_model": "leg-a",
        "backup_model": "leg-b",
        "reason": "rate_limit",
        "success": True,
        "duration_ms": 12.5,
        "error": None,
    }


def test_health_endpoint_removed_summarize_stays_internal():
    """`/health/model-fallback-events` 已整体下线 —— 观测子路径不对外暴露。

    实测现状(2026-12-06):`app/routers/health.py` 只注册 `/`、`/health`、
    `/health/live`、`/health/ready` 四条;全仓 grep 无 `model-fallback-events`
    路由。服务层 `model_fallback_events.summarize` 仍在(内部调用),但不得再挂
    HTTP。这条是防回潮锁:要回,必须连"hours/limit 透传"的断言一起补。
    """
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from app.routers import health

    app = FastAPI()
    app.include_router(health.router)
    client = TestClient(app)
    assert client.get("/health/model-fallback-events?hours=24&limit=10").status_code == 404
    # 下线的是观测子路径,不是整个健康面
    assert client.get("/health").status_code == 200
    # 服务层能力没被删,只是不再对外
    assert callable(mfe.summarize)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
