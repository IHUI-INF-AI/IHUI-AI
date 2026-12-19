# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""news 路由单元测试(2026-08-12 立;2026-12-19 改真实信源后重写刷新用例)。

策略:
- 路由层不再自己拼 LLM prompt/解析 JSON,refresh-daily 只委托 news_ingestor.ingest_real_news;
- 这里 monkeypatch 掉 ingest_real_news 与 get_shared_pool,不连真实 DB / 不发外网请求。
"""

from __future__ import annotations

from datetime import datetime

import pytest
from fastapi import HTTPException

from app.routers import news as news_mod
from app.routers.news import (
    get_status,
    publish_recent,
    refresh_daily,
    scheduler_status,
    trigger_refresh,
)
from app.services.news_ingestor import NewsIngestError


# =============================================================================
# fake pool / conn 辅助
# =============================================================================


class _AcquireCtx:
    def __init__(self, conn):
        self._conn = conn

    async def __aenter__(self):
        return self._conn

    async def __aexit__(self, *exc):
        return False


class _FakePool:
    def __init__(self, conn):
        self._conn = conn

    def acquire(self):
        return _AcquireCtx(self._conn)


class _FakeConn:
    """按 SQL 子串路由到 handler,记录调用参数。"""

    def __init__(self):
        self._handlers: list[tuple[str, object]] = []
        self.calls: list[tuple[str, tuple]] = []

    def on(self, marker, handler):
        self._handlers.append((marker, handler))

    def _route(self, sql, args):
        self.calls.append((sql, args))
        for marker, handler in self._handlers:
            if marker in sql:
                return handler(sql, args)
        raise AssertionError(f"未注册的 SQL: {sql[:80]}")

    async def fetchval(self, sql, *args, **kwargs):
        return self._route(sql, (args, kwargs))

    async def fetch(self, sql, *args, **kwargs):
        return self._route(sql, (args, kwargs))

    async def fetchrow(self, sql, *args, **kwargs):
        return self._route(sql, (args, kwargs))


@pytest.fixture
def fake_db(monkeypatch):
    """注册 get_shared_pool → 可编程 FakePool/FakeConn。"""
    conn = _FakeConn()

    async def _get_pool():
        return _FakePool(conn)

    monkeypatch.setattr("app.routers.news.get_shared_pool", _get_pool)
    return conn


# =============================================================================
# GET /status
# =============================================================================


async def test_get_status_basic(fake_db):
    fake_db.on("status = 0", lambda sql, a: 5)
    fake_db.on("status = 1", lambda sql, a: 3)
    fake_db.on(
        "SELECT max(created_at)",
        lambda sql, a: datetime(2026, 8, 13, 1, 0, 0),
    )
    resp = await get_status()
    assert resp["lastGeneratedAt"] == "2026-08-13T01:00:00"
    assert resp["draftLast24h"] == 5
    assert resp["publishedLast24h"] == 3
    assert resp["allowedCategories"] == sorted(news_mod._ALLOWED_CATEGORIES)
    assert resp["defaultModel"] == news_mod.settings.litellm_model
    assert resp["dataSource"] == "aihot-real-feed"


async def test_get_status_last_generated_none(fake_db):
    fake_db.on("status = 0", lambda sql, a: 0)
    fake_db.on("status = 1", lambda sql, a: 0)
    fake_db.on("SELECT max(created_at)", lambda sql, a: None)
    resp = await get_status()
    assert resp["lastGeneratedAt"] is None


# =============================================================================
# POST /refresh-daily
# =============================================================================


async def test_refresh_daily_count_out_of_range():
    for bad in (0, -1, 13):
        with pytest.raises(HTTPException) as exc:
            await refresh_daily(count=bad)
        assert exc.value.status_code == 400
        assert "count 必须在 1-12 之间" in exc.value.detail


async def test_refresh_daily_success(monkeypatch):
    """正常链路:直接委托真实资讯采集,原样返回插入统计与封面数。"""
    calls: list[int] = []

    async def _fake_ingest(*, count: int):
        calls.append(count)
        return {
            "generated": 6,
            "inserted": 6,
            "skipped": 0,
            "ids": [f"id-{i}" for i in range(6)],
            "source": "aihot",
            "with_covers": 6,
            "executedAt": "2026-12-19T13:00:00+08:00",
        }

    monkeypatch.setattr("app.routers.news.ingest_real_news", _fake_ingest)
    resp = await refresh_daily(count=6)
    assert calls == [6]
    assert resp["inserted"] == 6
    assert resp["source"] == "aihot"
    assert resp["with_covers"] == 6
    assert resp["executedAt"] == "2026-12-19T13:00:00+08:00"


async def test_refresh_daily_ingest_error_maps_502(monkeypatch):
    async def _boom(*, count: int):
        raise NewsIngestError("AIHOT 抓取失败: timeout")

    monkeypatch.setattr("app.routers.news.ingest_real_news", _boom)
    with pytest.raises(HTTPException) as exc:
        await refresh_daily(count=6)
    assert exc.value.status_code == 502
    assert "AIHOT 抓取失败" in exc.value.detail


async def test_refresh_daily_unexpected_error_maps_502(monkeypatch):
    async def _boom(*, count: int):
        raise RuntimeError("db down")

    monkeypatch.setattr("app.routers.news.ingest_real_news", _boom)
    with pytest.raises(HTTPException) as exc:
        await refresh_daily(count=6)
    assert exc.value.status_code == 502
    assert "真实资讯采集失败" in exc.value.detail


# =============================================================================
# POST /publish-recent
# =============================================================================


async def test_publish_recent_count_out_of_range():
    for bad in (0, -1, 169):
        with pytest.raises(HTTPException) as exc:
            await publish_recent(hours=bad)
        assert exc.value.status_code == 400
        assert "hours 必须在 1-168 之间" in exc.value.detail


async def test_publish_recent_success(fake_db):
    fake_db.on("UPDATE news_articles", lambda sql, a: 3)
    resp = await publish_recent(hours=24)
    assert resp == {"published": 3, "windowHours": 24}
    sql, (args, kwargs) = fake_db.calls[0]
    assert isinstance(args[0], datetime)
    assert args[1] == "24"


async def test_publish_recent_none_result(fake_db):
    fake_db.on("UPDATE news_articles", lambda sql, a: None)
    resp = await publish_recent(hours=12)
    assert resp == {"published": 0, "windowHours": 12}


# =============================================================================
# POST /trigger-refresh 与 GET /scheduler-status
# =============================================================================


async def test_trigger_refresh(monkeypatch):
    class _Sched:
        async def trigger_refresh(self):
            return {"status": "running", "count": 3}

    monkeypatch.setattr("app.services.news_scheduler.news_scheduler", _Sched())
    resp = await trigger_refresh()
    assert resp == {"status": "running", "count": 3}


async def test_scheduler_status(monkeypatch):
    class _Sched:
        def get_status(self):
            return {"running": True, "lastRun": "2026-08-13"}

        def list_history(self, limit):
            assert limit == 5
            return [{"triggered_at": "t1"}]

    monkeypatch.setattr("app.services.news_scheduler.news_scheduler", _Sched())
    resp = await scheduler_status()
    assert resp["running"] is True
    assert resp["lastRun"] == "2026-08-13"
    assert resp["history"] == [{"triggered_at": "t1"}]
