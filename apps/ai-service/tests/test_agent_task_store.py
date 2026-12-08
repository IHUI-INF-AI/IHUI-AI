# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""agent_task_store 单测(2026-12-01)。

测试隔离铁律(AGENTS §5):全程**不连库**,psycopg 池与连接全部 fake;
断言的是 SQL 形态、参数顺序、CAS 语义与状态封闭集,不是"真跑通 PG"。
真库验收留在部署阶段(见 7×24 蓝图的验收条款)。
"""

from __future__ import annotations

import json
from datetime import UTC, datetime

import pytest

import app.services.agent_task_store as m


class _FakeCursor:
    """psycopg cursor 最小 fake(fetchone / fetchall / rowcount)。

    2026-12-01:存储层换同步池 + to_thread,这里的方法也跟着去 async ——
    被测代码在线程里同步调用它们,不能再是协程。
    """

    def __init__(self, rows: list | None = None, rowcount: int = 0):
        self._rows = rows or []
        self.rowcount = rowcount

    def fetchone(self):
        return self._rows[0] if self._rows else None

    def fetchall(self):
        return list(self._rows)


class _FakeConn:
    """psycopg 同步连接最小 fake(记录 execute 调用,可注入行集/异常/影响行数)。"""

    def __init__(self, rows: list | None = None, rowcount: int = 0,
                 error: Exception | None = None):
        self.executed: list[tuple[str, tuple]] = []
        self._rows = rows or []
        self._rowcount = rowcount
        self._error = error

    def execute(self, sql: str, params=None):
        if self._error is not None:
            raise self._error
        self.executed.append((sql, tuple(params) if params is not None else ()))
        return _FakeCursor(self._rows, self._rowcount)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class _FakePool:
    """psycopg ConnectionPool 最小 fake(connection() 返回预置 conn)。"""

    def __init__(self, conn: _FakeConn):
        self._conn = conn
        self.closed = False

    def connection(self):
        return self._conn

    def close(self):
        self.closed = True


def _row(**overrides) -> dict:
    base = {
        "task_id": "t-1",
        "owner_id": "u-1",
        "session_id": "s-1",
        "goal": "整理资料出一份报告",
        "acceptance": {"must": ["有产物"]},
        "plan_snapshot": None,
        "budget": None,
        "artifacts_spec": None,
        "task_type": None,
        "task_args": None,
        "priority": 5,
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
        "created_at": datetime(2026, 12, 1, 12, 0, tzinfo=UTC),
        "updated_at": datetime(2026, 12, 1, 12, 0, tzinfo=UTC),
        "started_at": None,
        "finished_at": None,
    }
    base.update(overrides)
    return base


def _store_with(conn: _FakeConn) -> m.AgentTaskStore:
    store = m.AgentTaskStore(dsn="postgresql://fake/db")
    store._pool = _FakePool(conn)
    return store


# ---------------- 状态封闭集 ----------------

def test_terminal_and_active_sets_are_disjoint():
    assert not (m.TERMINAL_STATES & m.ACTIVE_STATES)
    assert m.TASK_ORPHANED not in m.TERMINAL_STATES
    assert m.TASK_ORPHANED not in m.ACTIVE_STATES


def test_all_states_are_declared_once():
    assert len(m.__test__["TASK_STATES"]) == len(set(m.__test__["TASK_STATES"]))


# ---------------- 入队 ----------------

async def test_enqueue_writes_document_and_returns_row():
    conn = _FakeConn(rows=[_row()])
    store = _store_with(conn)

    task = await store.enqueue(
        owner_id="u-1",
        goal="整理资料出一份报告",
        session_id="s-1",
        acceptance={"must": ["有产物"]},
        priority=5,
    )

    assert task.task_id == "t-1"
    assert task.state == "queued"
    insert_sql, insert_params = conn.executed[0]
    assert "INSERT INTO agent_job_tasks" in insert_sql
    assert "ON CONFLICT (task_id) DO NOTHING" in insert_sql
    assert insert_params[1] == "u-1"
    assert insert_params[8] is None          # task_type 未传
    assert insert_params[9] is None          # task_args 未传
    assert insert_params[10] == 5            # priority 位次(新增两列后移)
    assert json.loads(insert_params[4]) == {"must": ["有产物"]}


async def test_enqueue_carries_task_type_and_args():
    conn = _FakeConn(rows=[_row(task_type="batch_llm", task_args={"n": 3})])
    store = _store_with(conn)

    task = await store.enqueue(
        owner_id="u-1", goal="跑批", task_type="batch_llm", task_args={"n": 3}
    )

    _, params = conn.executed[0]
    assert params[8] == "batch_llm"
    assert json.loads(params[9]) == {"n": 3}
    assert task.task_type == "batch_llm"
    assert task.task_args == {"n": 3}


async def test_enqueue_rejects_task_id_owned_by_someone_else():
    conn = _FakeConn(rows=[_row(owner_id="other")])
    store = _store_with(conn)

    with pytest.raises(m.TaskStoreUnavailable):
        await store.enqueue(owner_id="u-1", goal="x", task_id="t-1")


# ---------------- 领取 ----------------

async def test_claim_next_uses_skip_locked_and_priority_order():
    conn = _FakeConn(rows=[_row(state="running", lease_owner="w-1", attempt=1)])
    store = _store_with(conn)

    task = await store.claim_next(worker_id="w-1", lease_seconds=90)

    assert task is not None and task.lease_owner == "w-1"
    sql, params = conn.executed[0]
    assert "FOR UPDATE SKIP LOCKED" in sql
    assert "ORDER BY priority DESC, created_at ASC" in sql
    assert params[0] == "running" and params[1] == "w-1"


async def test_claim_next_returns_none_on_empty_queue():
    conn = _FakeConn(rows=[])
    store = _store_with(conn)
    assert await store.claim_next(worker_id="w-1") is None


# ---------------- 续租 ----------------

async def test_heartbeat_true_when_still_owner():
    conn = _FakeConn(rowcount=1)
    store = _store_with(conn)
    assert await store.heartbeat(task_id="t-1", worker_id="w-1") is True
    sql, params = conn.executed[0]
    assert "lease_owner = %s" in sql and "state = %s" in sql
    assert params[2] == "running" and params[3] == "w-1"


async def test_heartbeat_false_when_handed_over():
    conn = _FakeConn(rowcount=0)
    store = _store_with(conn)
    assert await store.heartbeat(task_id="t-1", worker_id="w-1") is False


# ---------------- 收尾 ----------------

async def test_finish_rejects_non_terminal_state():
    store = _store_with(_FakeConn())
    with pytest.raises(ValueError):
        await store.finish(task_id="t-1", worker_id="w-1", state="running")


async def test_finish_returns_false_when_receipt_is_stale():
    conn = _FakeConn(rowcount=0)
    store = _store_with(conn)
    assert await store.finish(
        task_id="t-1", worker_id="w-1", state="succeeded"
    ) is False


async def test_finish_writes_result_json():
    conn = _FakeConn(rowcount=1)
    store = _store_with(conn)
    assert await store.finish(
        task_id="t-1", worker_id="w-1", state="succeeded",
        result={"artifact": "https://x/report.md"},
    ) is True
    sql, params = conn.executed[0]
    assert "finished_at = now()" in sql
    assert json.loads(params[1]) == {"artifact": "https://x/report.md"}


# ---------------- 回收 / 重投 / 判死 ----------------

async def test_reap_orphans_returns_reclaimed_rows():
    conn = _FakeConn(rows=[
        _row(task_id="t-1", state="running", lease_owner="w-dead", attempt=2),
    ])
    store = _store_with(conn)

    rows = await store.reap_orphans()

    assert len(rows) == 1 and rows[0].attempt == 2
    sql, params = conn.executed[0]
    assert "lease_until < now()" in sql
    assert params[0] == "orphaned"


async def test_requeue_only_below_max_attempts():
    conn_hit = _FakeConn(rows=[_row(state="queued", attempt=2)])
    assert (await _store_with(conn_hit).requeue("t-1")) is not None
    sql, _ = conn_hit.executed[0]
    assert "attempt < max_attempts" in sql

    conn_miss = _FakeConn(rows=[])
    assert (await _store_with(conn_miss).requeue("t-1")) is None


async def test_exhaust_marks_failed_only_when_attempts_used_up():
    conn = _FakeConn(rowcount=1)
    store = _store_with(conn)
    assert await store.exhaust("t-1") is True
    sql, params = conn.executed[0]
    assert params[0] == "failed" and "attempt >= max_attempts" in sql


# ---------------- 失败重排(第二期第一刀) ----------------

async def test_retry_failure_keeps_three_cas_conditions_and_error_text():
    conn = _FakeConn(rows=[_row(state="queued", attempt=2,
                                error_code="EXECUTOR_ERROR_RETRYABLE")])
    store = _store_with(conn)

    task = await store.retry_failure(
        task_id="t-1", worker_id="w-1",
        error_code="EXECUTOR_ERROR_RETRYABLE", error_message="connection reset",
    )

    assert task is not None and task.state == "queued"
    sql, params = conn.executed[0]
    # 三个 CAS 条件缺一不可:仍是本人持有 ∧ 仍在 running ∧ 还有剩余次数
    assert "lease_owner = %s" in sql
    assert "attempt < max_attempts" in sql
    assert params[:6] == (
        "queued", "EXECUTOR_ERROR_RETRYABLE", "connection reset",
        "t-1", "running", "w-1",
    )
    # 上次的失败原因必须留在单据上,否则排队中的任务变成"一片空白重跑"
    assert "error_code = %s" in sql and "error_message = %s" in sql


async def test_retry_failure_returns_none_when_cas_misses():
    store = _store_with(_FakeConn(rows=[]))
    out = await store.retry_failure(
        task_id="t-1", worker_id="w-1", error_code="X", error_message="",
    )
    assert out is None


async def test_retry_failure_does_not_bump_attempt_itself():
    # attempt 在 claim 时自增;这条 SQL 再 +1 就会双计,3 次实际上只够跑 1 次半
    conn = _FakeConn(rows=[_row(state="queued")])
    store = _store_with(conn)
    await store.retry_failure(
        task_id="t-1", worker_id="w-1", error_code="X", error_message="",
    )
    sql, _ = conn.executed[0]
    assert "attempt = attempt + 1" not in sql


# ---------------- 查询与降级 ----------------

async def test_get_and_stats():
    conn = _FakeConn(rows=[_row()])
    store = _store_with(conn)
    task = await store.get("t-1")
    assert task is not None and task.task_id == "t-1"

    conn_stats = _FakeConn(rows=[{"state": "queued", "n": 3},
                                 {"state": "running", "n": 1}])
    stats = await _store_with(conn_stats).stats()
    assert stats == {"queued": 3, "running": 1}


async def test_retrying_count_selects_queued_and_running_over_attempt_one():
    """重试中是 queued/running 的横切面,必须两头都算,否则漏掉活单。"""
    conn = _FakeConn(rows=[{"n": 2}])
    assert await _store_with(conn).retrying_count() == 2
    sql, _ = conn.executed[0]
    assert "attempt > 1" in sql
    assert "queued" in sql and "running" in sql


async def test_retrying_count_is_zero_when_no_row():
    assert await _store_with(_FakeConn(rows=[])).retrying_count() == 0


async def test_row_to_task_ignores_unknown_columns():
    task = m._row_to_task(_row(unknown_column="x"))
    assert task.task_id == "t-1"


async def test_store_unavailable_is_explicit(monkeypatch):
    monkeypatch.setattr(m, "_PSYCOPG_AVAILABLE", False)
    store = m.AgentTaskStore(dsn="postgresql://fake/db")
    with pytest.raises(m.TaskStoreUnavailable):
        await store.claim_next(worker_id="w-1")


async def test_no_dsn_is_explicit(monkeypatch):
    monkeypatch.setattr(m, "_PSYCOPG_AVAILABLE", True)
    monkeypatch.delenv("IHUI_AGENT_TASK_DSN", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    store = m.AgentTaskStore()
    with pytest.raises(m.TaskStoreUnavailable):
        await store.get("t-1")


async def test_close_closes_pool():
    store = _store_with(_FakeConn())
    await store.close()
    assert store._pool is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
