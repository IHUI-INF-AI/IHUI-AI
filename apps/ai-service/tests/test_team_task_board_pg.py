# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""团队任务板落 Postgres（6 万席位专项 AT6-P1-03，2026-12-31）。

测试隔离铁律：全程**不连库**，psycopg 连接池与连接全部 fake；断言的是 SQL 形态、
参数顺序、条件 UPDATE / `FOR UPDATE SKIP LOCKED` 语义、结果分类与换手事件，
真库并发压测留在部署/压测阶段。
"""

from __future__ import annotations

from datetime import UTC, datetime

import pytest

from app.routers import team_orchestration as team_router_module
from app.services.agent_teams import TeamTaskBoard
from app.services.team_task_store import PgTeamTaskStore, TeamTaskStoreUnavailable


class _RecordingSink:
    """记录换手事件的内存出口（替代编排事件总线，避免测试打 Redis）。"""

    def __init__(self) -> None:
        self.events: list[tuple[str, dict]] = []

    async def __call__(self, event_type: str, payload: dict) -> str:
        self.events.append((event_type, payload))
        return f"evt-{len(self.events)}"


class _FakeCursor:
    def __init__(self, rows: list | None = None):
        self._rows = list(rows or [])
        self.rowcount = len(self._rows)

    def fetchone(self):
        return self._rows[0] if self._rows else None

    def fetchall(self):
        return list(self._rows)


class _FakeTx:
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class _ScriptedConn:
    """psycopg 同步连接最小 fake：DDL 单独记账；其余每条 SQL 按脚本依次吐行。"""

    def __init__(self, script: list | None = None):
        self.script = list(script or [])
        self.executed: list[tuple[str, tuple]] = []
        self.ddl: list[str] = []

    def transaction(self):
        return _FakeTx()

    def execute(self, sql: str, params=None):
        if sql.lstrip().upper().startswith("CREATE "):
            self.ddl.append(sql)
            return _FakeCursor([])
        self.executed.append((sql, tuple(params) if params is not None else ()))
        rows = self.script.pop(0) if self.script else []
        return _FakeCursor(rows)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class _FakePool:
    def __init__(self, conn: _ScriptedConn):
        self._conn = conn
        self.closed = False

    def connection(self):
        return self._conn

    def close(self):
        self.closed = True


def _row(**overrides):
    base = {
        "id": "tt-1",
        "team_id": "team-a",
        "title": "写协议文档",
        "status": "todo",
        "owner": "",
        "created_at": datetime(2026, 12, 31, 10, 0, tzinfo=UTC),
        "updated_at": datetime(2026, 12, 31, 10, 0, tzinfo=UTC),
    }
    base.update(overrides)
    return base


def _store(conn: _ScriptedConn) -> PgTeamTaskStore:
    store = PgTeamTaskStore(dsn="postgresql://fake/db")
    store._pool = _FakePool(conn)
    store._schema_ready = True
    return store


def _board(conn: _ScriptedConn, sink=None) -> TeamTaskBoard:
    return TeamTaskBoard(store=_store(conn), sink=sink)


# =============================================================================
# 连接与建表
# =============================================================================


def test_missing_dsn_is_explicit_unavailable(monkeypatch):
    """没有数据库配置必须显式报不可用，不能悄悄退回内存假装成功。"""
    monkeypatch.delenv("IHUI_TEAM_TASK_DSN", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    store = PgTeamTaskStore()
    with pytest.raises(TeamTaskStoreUnavailable):
        store.list_records("team-a")


def test_ensure_table_sql_is_idempotent_and_has_claim_partial_index():
    conn = _ScriptedConn()
    store = PgTeamTaskStore(dsn="postgresql://fake/db")
    store._pool = _FakePool(conn)
    assert store._schema_ready is False
    store._ensure_tables_sync()
    assert store._schema_ready is True
    assert len(conn.ddl) == 3
    assert conn.ddl[0].startswith("CREATE TABLE IF NOT EXISTS team_tasks")
    assert "team_id varchar(160) NOT NULL" in conn.ddl[0]
    assert "owner varchar(64) NOT NULL DEFAULT ''" in conn.ddl[0]
    assert "CREATE INDEX IF NOT EXISTS team_tasks_team_created_idx" in conn.ddl[1]
    assert "CREATE INDEX IF NOT EXISTS team_tasks_claim_idx" in conn.ddl[2]
    assert "WHERE owner = '' AND status IN ('triage', 'todo', 'ready')" in conn.ddl[2]


def test_default_board_prefers_postgres_when_database_configured(monkeypatch):
    """默认单例：配了数据库走 PG；没配才退回 JSON（显式 file_path 永远走 JSON）。"""
    monkeypatch.delenv("IHUI_TEAM_TASK_DSN", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert TeamTaskBoard().backend == "json"
    monkeypatch.setenv("DATABASE_URL", "postgresql://fake/db")
    assert TeamTaskBoard().backend == "postgres"


def test_backend_reports_injected_store(tmp_path):
    assert TeamTaskBoard(file_path=tmp_path / "t.json").backend == "json"
    assert _board(_ScriptedConn()).backend == "postgres"


# =============================================================================
# 增删改查（PG）
# =============================================================================


def test_create_inserts_row_and_formats_iso_time():
    conn = _ScriptedConn([[_row(id="tt-new", title="写协议文档")]])
    board = _board(conn)
    created = board.create("team-a", "写协议文档", task_id="tt-new")

    sql, params = conn.executed[0]
    assert "INSERT INTO team_tasks (id, team_id, title, status, owner)" in sql
    assert params == ("tt-new", "team-a", "写协议文档", "todo", "")
    assert created.id == "tt-new" and created.status == "todo" and created.owner == ""
    assert created.created_at == "2026-12-31T10:00:00Z"
    assert created.updated_at == "2026-12-31T10:00:00Z"


def test_create_rejects_unknown_status_before_hitting_db():
    conn = _ScriptedConn()
    board = _board(conn)
    with pytest.raises(ValueError):
        board.create("team-a", "x", status="doing")
    assert conn.executed == []


def test_list_and_get_are_scoped_by_team():
    conn = _ScriptedConn([[_row(id="tt-1"), _row(id="tt-2", title="第二张")]])
    board = _board(conn)
    tasks = board.list_tasks("team-a")
    assert [t.id for t in tasks] == ["tt-1", "tt-2"]
    sql, params = conn.executed[0]
    assert "WHERE team_id = %s" in sql
    assert "ORDER BY created_at ASC, id ASC" in sql
    assert params == ("team-a",)

    conn2 = _ScriptedConn([[_row()], []])
    board2 = _board(conn2)
    assert board2.get_task("team-a", "tt-1") is not None
    assert board2.get_task("team-b", "tt-1") is None
    sql, params = conn2.executed[0]
    assert "WHERE team_id = %s AND id = %s" in sql
    assert params == ("team-a", "tt-1")


# =============================================================================
# 按 id 认领：单条条件 UPDATE，只有一个赢家
# =============================================================================


async def test_claim_first_winner_uses_single_conditional_update():
    sink = _RecordingSink()
    conn = _ScriptedConn([[_row(status="in_progress", owner="alice")]])
    board = _board(conn, sink=sink)

    mutation = await board.claim("team-a", "tt-1", "alice")

    assert mutation.ok is True and mutation.reason == "claimed"
    assert mutation.task is not None
    assert mutation.task.owner == "alice" and mutation.task.status == "in_progress"
    sql, params = conn.executed[0]
    assert "UPDATE team_tasks SET owner = %s" in sql
    assert "WHERE team_id = %s AND id = %s AND owner = ''" in sql
    assert "CASE WHEN status IN ('triage', 'todo', 'ready') THEN 'in_progress' ELSE status END" in sql
    assert params == ("alice", "team-a", "tt-1")
    assert len(sink.events) == 1
    _, payload = sink.events[0]
    assert payload["from_owner"] == "" and payload["to_owner"] == "alice"
    assert payload["reason"] == "claim"


async def test_claim_conflict_returns_current_snapshot_without_event():
    sink = _RecordingSink()
    conn = _ScriptedConn([[], [_row(owner="bob")]])
    board = _board(conn, sink=sink)

    mutation = await board.claim("team-a", "tt-1", "alice")

    assert mutation.ok is False and mutation.reason == "already_claimed"
    assert mutation.task is not None and mutation.task.owner == "bob"
    # 第一条是条件 UPDATE（没改到行），第二条是回读当前态
    assert conn.executed[0][0].startswith("UPDATE team_tasks SET owner = %s")
    assert conn.executed[1][0].startswith("SELECT id, team_id")
    assert sink.events == []


async def test_claim_same_owner_is_idempotent_and_silent():
    sink = _RecordingSink()
    conn = _ScriptedConn([[], [_row(owner="alice")]])
    board = _board(conn, sink=sink)

    mutation = await board.claim("team-a", "tt-1", "alice")

    assert mutation.ok is True and mutation.reason == "already_owned"
    assert mutation.task is not None and mutation.task.owner == "alice"
    assert sink.events == []


async def test_claim_missing_task_is_not_found():
    conn = _ScriptedConn([[], []])
    board = _board(conn)
    mutation = await board.claim("team-a", "tt-nope", "alice")
    assert mutation.ok is False and mutation.reason == "not_found"
    assert mutation.task is None


# =============================================================================
# 领取下一条：FOR UPDATE SKIP LOCKED
# =============================================================================


async def test_claim_next_uses_skip_locked_cte_and_emits_handoff():
    sink = _RecordingSink()
    conn = _ScriptedConn([[_row(status="in_progress", owner="alice")]])
    board = _board(conn, sink=sink)

    mutation = await board.claim_next("team-a", "alice")

    assert mutation.ok is True and mutation.reason == "claimed"
    assert mutation.task is not None
    assert mutation.task.owner == "alice" and mutation.task.status == "in_progress"
    sql, params = conn.executed[0]
    assert sql.startswith("WITH n AS (")
    assert "FOR UPDATE SKIP LOCKED" in sql
    assert "ORDER BY created_at ASC, id ASC" in sql
    assert "LIMIT 1 FOR UPDATE SKIP LOCKED" in sql
    assert "UPDATE team_tasks AS t SET owner = %s, status = 'in_progress'" in sql
    assert "FROM n WHERE t.id = n.id" in sql
    assert params == ("team-a", "alice")
    assert len(sink.events) == 1
    assert sink.events[0][1]["to_owner"] == "alice"


async def test_claim_next_empty_pool_returns_empty():
    sink = _RecordingSink()
    conn = _ScriptedConn([[]])
    board = _board(conn, sink=sink)
    mutation = await board.claim_next("team-a", "alice")
    assert mutation.ok is False and mutation.reason == "empty"
    assert mutation.task is None
    assert sink.events == []


# =============================================================================
# 改任务：事务内 SELECT FOR UPDATE + 仅持有者变更发事件
# =============================================================================


async def test_update_changes_fields_and_emits_handoff_on_owner_change():
    sink = _RecordingSink()
    conn = _ScriptedConn(
        [
            [_row(owner="alice")],
            [_row(title="新标题", status="done", owner="bob")],
        ]
    )
    board = _board(conn, sink=sink)

    mutation = await board.update(
        "team-a", "tt-1", title="新标题", status="done", owner="bob", reason="转派"
    )

    assert mutation.ok is True and mutation.reason == "updated"
    assert mutation.task is not None
    assert mutation.task.title == "新标题"
    assert mutation.task.status == "done" and mutation.task.owner == "bob"
    lock_sql, lock_params = conn.executed[0]
    assert lock_sql.endswith("FOR UPDATE")
    assert lock_params == ("team-a", "tt-1")
    upd_sql, upd_params = conn.executed[1]
    assert upd_sql.startswith("UPDATE team_tasks SET title = %s, status = %s, owner = %s")
    assert upd_params == ("新标题", "done", "bob", "team-a", "tt-1")
    assert len(sink.events) == 1
    _, payload = sink.events[0]
    assert payload["from_owner"] == "alice" and payload["to_owner"] == "bob"
    assert payload["reason"] == "转派" and payload["status"] == "done"


async def test_update_unchanged_does_not_write_or_emit():
    sink = _RecordingSink()
    conn = _ScriptedConn([[_row(owner="alice", title="x", status="todo")]])
    board = _board(conn, sink=sink)

    mutation = await board.update("team-a", "tt-1", title="x")

    assert mutation.ok is True and mutation.reason == "unchanged"
    assert len(conn.executed) == 1  # 只有 SELECT FOR UPDATE，没有 UPDATE
    assert sink.events == []


async def test_update_title_only_does_not_emit_handoff():
    sink = _RecordingSink()
    conn = _ScriptedConn([[_row(owner="alice")], [_row(owner="alice", title="y")]])
    board = _board(conn, sink=sink)

    mutation = await board.update("team-a", "tt-1", title="y")

    assert mutation.ok is True and mutation.reason == "updated"
    assert mutation.task is not None and mutation.task.title == "y"
    assert sink.events == []


async def test_update_missing_task_is_not_found():
    conn = _ScriptedConn([[]])
    board = _board(conn)
    mutation = await board.update("team-a", "tt-nope", title="x")
    assert mutation.ok is False and mutation.reason == "not_found"


# =============================================================================
# 删任务 / 旧档导入
# =============================================================================


def test_delete_returns_true_or_false():
    conn = _ScriptedConn([[{"id": "tt-1"}]])
    board = _board(conn)
    assert board.delete("team-a", "tt-1") is True
    sql, params = conn.executed[0]
    assert sql == "DELETE FROM team_tasks WHERE team_id = %s AND id = %s RETURNING id"
    assert params == ("team-a", "tt-1")

    assert _board(_ScriptedConn([[]])).delete("team-a", "tt-1") is False


def test_import_records_is_idempotent_via_on_conflict():
    conn = _ScriptedConn([[{"id": "tt-1"}], []])
    store = _store(conn)
    applied = store.import_records(
        [
            {
                "id": "tt-1",
                "team_id": "team-a",
                "title": "旧档任务",
                "status": "todo",
                "owner": "",
                "created_at": "2026-12-30T08:00:00Z",
                "updated_at": "2026-12-30T08:00:00Z",
            },
            {
                "id": "tt-2",
                "team_id": "team-a",
                "title": "已存在，跳过",
                "status": "done",
                "owner": "alice",
            },
        ]
    )
    assert applied == 1
    sql, params = conn.executed[0]
    assert "ON CONFLICT (id) DO NOTHING RETURNING id" in sql
    assert params[0] == "tt-1" and params[2] == "旧档任务"
    assert params[5] == datetime(2026, 12, 30, 8, 0, tzinfo=UTC)
    assert params[6] == datetime(2026, 12, 30, 8, 0, tzinfo=UTC)


# =============================================================================
# JSON 兜底后端 + 路由信封
# =============================================================================


async def test_json_backend_claim_next_picks_oldest_claimable(tmp_path):
    """无数据库时 JSON 后端同样支持 claim_next：跳过已持有 / 非待执行档，按 (created_at,id) 取最早。"""
    sink = _RecordingSink()
    board = TeamTaskBoard(file_path=tmp_path / "team_tasks.json", sink=sink)
    board.create("team-a", "已持有", owner="bob", task_id="tt-00")
    board.create("team-a", "已完成", status="done", task_id="tt-01")
    board.create("team-a", "待办乙", status="todo", task_id="tt-b")
    board.create("team-a", "待办甲", status="triage", task_id="tt-a")

    first = await board.claim_next("team-a", "alice")
    assert first.ok is True and first.task is not None
    assert first.task.id == "tt-a" and first.task.owner == "alice"
    assert first.task.status == "in_progress"

    second = await board.claim_next("team-a", "carol")
    assert second.ok is True and second.task is not None and second.task.id == "tt-b"

    third = await board.claim_next("team-a", "dave")
    assert (third.ok, third.reason) == (False, "empty")
    assert len(sink.events) == 2
    assert board.get_task("team-a", "tt-a").owner == "alice"  # type: ignore[union-attr]


async def test_router_claim_next_envelope(client, monkeypatch, tmp_path):
    board = TeamTaskBoard(
        file_path=tmp_path / "team_tasks.json", sink=_RecordingSink()
    )
    monkeypatch.setattr(team_router_module, "team_task_board", board)
    base = "/api/orchestration/teams/team-a/tasks"

    created = await client.post(base, json={"title": "端到端待领"})
    task_id = created.json()["data"]["id"]

    blank = await client.post(f"{base}/claim-next", json={"owner": "  "})
    assert blank.status_code == 422

    got = await client.post(f"{base}/claim-next", json={"owner": "alice"})
    assert got.json()["code"] == 0
    assert got.json()["data"]["id"] == task_id
    assert got.json()["data"]["owner"] == "alice"
    assert got.json()["data"]["status"] == "in_progress"

    empty = await client.post(f"{base}/claim-next", json={"owner": "bob"})
    assert empty.json()["code"] == 404
    assert empty.json()["message"] == "empty"
    assert empty.json()["data"] is None


# =============================================================================
# 旧 JSON 存档迁移脚本（幂等、可预演、损坏不静默）
# =============================================================================


def test_migrate_legacy_json_into_pg_is_idempotent(tmp_path):
    from app.scripts.migrate_team_tasks_to_pg import load_legacy_records, migrate

    legacy_board = TeamTaskBoard(file_path=tmp_path / "team_tasks.json")
    legacy_board.create("team-a", "旧任务一", task_id="tt-1")
    legacy_board.create("team-a", "旧任务二", owner="bob", task_id="tt-2")

    loaded = load_legacy_records(tmp_path / "team_tasks.json")
    assert [r["id"] for r in loaded] == ["tt-1", "tt-2"]

    conn = _ScriptedConn([[{"id": "tt-1"}], []])
    result = migrate(tmp_path / "team_tasks.json", _store(conn))
    assert result == {"total": 2, "applied": 1, "skipped": 1}
    assert "ON CONFLICT (id) DO NOTHING RETURNING id" in conn.executed[0][0]


def test_migrate_legacy_reader_missing_is_empty_and_corrupt_fails(tmp_path):
    from app.scripts.migrate_team_tasks_to_pg import load_legacy_records, main

    assert load_legacy_records(tmp_path / "nope.json") == []
    bad = tmp_path / "bad.json"
    bad.write_text("[1, 2, 3]", encoding="utf-8")
    with pytest.raises(ValueError):
        load_legacy_records(bad)
    assert main(["--file", str(bad), "--dry-run"]) == 2

    good = tmp_path / "good.json"
    good.write_text('{"tt-1": {"id": "tt-1", "team_id": "t", "title": "x"}}', encoding="utf-8")
    assert main(["--file", str(good), "--dry-run"]) == 0
