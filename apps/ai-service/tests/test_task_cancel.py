# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""任务撤销单测(2026-12-01 撤销刀)。

隔离铁律同 agent_task_store 那套:全程不连库,连接池全部 fake。
断言的是 SQL 形态、CAS 判据、"撤不动"的分支与参数顺序,不是"真跑通 PG"。

这一刀最容易被后来人改坏的两处,专门留了守卫用例:
1. 有人把 `state IN (queued, running)` 缩成单个 state —— 撤销就只对一种状态生效;
2. 有人把 `owner_id` 校验从 SQL 里摘掉 —— 撤销就能越权撤别人的活。
"""

from __future__ import annotations

import pytest

import app.services.agent_task_store as store_mod
import app.services.durable_submit as submit_mod


class _FakeCursor:
    def __init__(self, rows=None, rowcount=0):
        self._rows = rows or []
        self.rowcount = rowcount

    def fetchone(self):
        return self._rows[0] if self._rows else None


class _FakeConn:
    def __init__(self, rows=None, rowcount=0):
        self.executed: list[tuple[str, tuple]] = []
        self._rows = rows or []
        self._rowcount = rowcount

    def execute(self, sql, params=None):
        self.executed.append((sql, tuple(params) if params is not None else ()))
        return _FakeCursor(self._rows, self._rowcount)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class _FakePool:
    def __init__(self, conn):
        self._conn = conn

    def connection(self):
        return self._conn


def _row(**overrides) -> dict:
    base = {
        "task_id": "t-1",
        "owner_id": "u-1",
        "session_id": None,
        "goal": "占位目标",
        "acceptance": None,
        "plan_snapshot": None,
        "budget": None,
        "artifacts_spec": None,
        "task_type": "sleep",
        "task_args": None,
        "priority": 0,
        "state": "queued",
        "attempt": 0,
        "max_attempts": 3,
        "lease_owner": None,
        "lease_until": None,
        "heartbeat_at": None,
        "deadline": None,
        "result": None,
        "error_code": None,
        "error_message": None,
        "created_at": None,
        "updated_at": None,
        "started_at": None,
        "finished_at": None,
    }
    base.update(overrides)
    return base


def _store_with(conn: _FakeConn) -> store_mod.AgentTaskStore:
    store = store_mod.AgentTaskStore(dsn="postgresql://fake/db")
    store._pool = _FakePool(conn)
    return store


# ---------------- SQL 形态守卫 ----------------

def test_cancel_sql_targets_both_active_states():
    """撤销必须同时覆盖排队中与执行中;缩成单个状态会让一半任务撤不动。"""
    sql = store_mod._CANCEL_SQL
    assert "state IN (%s, %s)" in sql
    # 两个占位符依次绑定 queued / running,数量对不上就会在边界处漏一种
    assert sql.count("%s") >= 8


def test_cancel_sql_keeps_owner_guard():
    """归属校验必须留在 SQL 里,不能只靠上层 if —— 上层绕过去就越权了。"""
    sql = store_mod._CANCEL_SQL
    assert "owner_id = %s" in sql
    assert "%s::text IS NULL" in sql


def test_cancel_sql_never_touches_terminal_state():
    """终态不能倒回去:SQL 的 WHERE 里不能出现 succeeded/failed 之类。"""
    sql = store_mod._CANCEL_SQL
    for terminal in ("succeeded", "failed", "timeout"):
        assert terminal not in sql


# ---------------- 存储层 ----------------

async def test_cancel_returns_ticket_on_success():
    conn = _FakeConn(rows=[_row(state="cancelled", error_code="USER_CANCELLED")])
    store = _store_with(conn)

    ticket = await store.cancel("t-1", owner_id="u-1", reason="提交错了")

    assert ticket is not None
    assert ticket.task_id == "t-1"
    assert ticket.state == "cancelled"


async def test_cancel_params_bound_in_order():
    """参数顺序错了 SQL 也能跑,但会把 str 绑进 state 位 —— 这里锁死顺序。"""
    conn = _FakeConn(rows=[_row()])
    store = _store_with(conn)

    await store.cancel("t-9", owner_id="u-1", reason="不要了")

    _, params = conn.executed[0]
    assert params[0] == store_mod.TASK_CANCELLED
    assert params[1] == "USER_CANCELLED"
    assert params[2] == "不要了"
    assert params[3] == "t-9"
    assert params[4] == store_mod.TASK_QUEUED
    assert params[5] == store_mod.TASK_RUNNING
    assert params[6] == "u-1"
    assert params[7] == "u-1"


async def test_cancel_returns_none_when_no_row():
    conn = _FakeConn(rows=[], rowcount=0)
    store = _store_with(conn)

    assert await store.cancel("t-missing") is None


async def test_cancel_reason_is_capped():
    """理由会进 error_message 列(varchar 有限长),超长必须截断而不是让 SQL 报错。"""
    conn = _FakeConn(rows=[_row()])
    store = _store_with(conn)

    await store.cancel("t-1", reason="x" * 500)

    _, params = conn.executed[0]
    assert len(params[2]) == 300


async def test_cancel_without_owner_is_allowed_for_internal_channel():
    """内部/运维通道传 None:SQL 的 `%s::text IS NULL` 分支放行。"""
    conn = _FakeConn(rows=[_row()])
    store = _store_with(conn)

    ticket = await store.cancel("t-1", owner_id=None, reason="运维清队")

    assert ticket is not None
    _, params = conn.executed[0]
    assert params[6] is None and params[7] is None


# ---------------- 对外层四态 ----------------

class _StubStore:
    def __init__(self, existing=None, cancelled=None):
        self._existing = existing
        self._cancelled = cancelled
        self.cancel_calls: list[tuple] = []

    async def get(self, task_id):
        return self._existing

    async def cancel(self, task_id, *, owner_id=None, reason=""):
        self.cancel_calls.append((task_id, owner_id, reason))
        return self._cancelled


async def test_cancel_durable_not_found_skips_store_cancel():
    stub = _StubStore(existing=None)

    out = await submit_mod.cancel_durable("t-x", owner_id="u-1", store=stub)

    assert out == {"cancelled": False, "task_id": "t-x", "reason": "not_found"}
    assert stub.cancel_calls == []


async def test_cancel_durable_owner_mismatch_skips_store_cancel():
    """别人的任务:连 cancel 都不该发起,直接在半路拦掉。"""
    existing = store_mod._row_to_task(_row(state="queued", owner_id="u-2"))
    stub = _StubStore(existing=existing)

    out = await submit_mod.cancel_durable("t-1", owner_id="u-1", store=stub)

    assert out["cancelled"] is False
    assert out["reason"] == "owner_mismatch"
    assert stub.cancel_calls == []


async def test_cancel_durable_not_cancellable_on_terminal():
    existing = store_mod._row_to_task(_row(state="succeeded"))
    stub = _StubStore(existing=existing, cancelled=None)

    out = await submit_mod.cancel_durable("t-1", owner_id="u-1", store=stub)

    assert out["cancelled"] is False
    assert out["reason"] == "not_cancellable"
    assert out["state"] == "succeeded"


async def test_cancel_durable_ok_path():
    existing = store_mod._row_to_task(_row(state="running"))
    cancelled = store_mod._row_to_task(_row(state="cancelled"))
    stub = _StubStore(existing=existing, cancelled=cancelled)

    out = await submit_mod.cancel_durable("t-1", owner_id="u-1", store=stub)

    assert out == {"cancelled": True, "task_id": "t-1", "state": "cancelled"}
    assert stub.cancel_calls == [("t-1", "u-1", "")]


async def test_cancel_durable_internal_channel_passes_none_owner():
    existing = store_mod._row_to_task(_row(state="queued"))
    cancelled = store_mod._row_to_task(_row(state="cancelled"))
    stub = _StubStore(existing=existing, cancelled=cancelled)

    out = await submit_mod.cancel_durable("t-1", owner_id=None, store=stub)

    assert out["cancelled"] is True
    assert stub.cancel_calls == [("t-1", None, "")]


# ---------------- HTTP 入口 ----------------

def test_cancel_route_is_registered():
    """路由必须注册出来,否则前面全对也只是"只有单测用过"。"""
    import app.api.v1.agent_tasks as api_mod

    paths = {getattr(route, "path", "") for route in api_mod.router.routes}
    assert any(p.endswith("/{task_id}/cancel") for p in paths), paths


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(pytest.main([__file__, "-v"]))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
