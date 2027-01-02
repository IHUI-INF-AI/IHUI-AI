# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""团队任务板的 PostgreSQL 存储（6 万席位专项 AT6-P1-03，2026-12-31）。

为什么要有这一格：
`agent_teams.TeamTaskBoard` 此前是「进程内 dict 主副本 + 本地 JSON 单文件」，
多进程 / 多机部署时各自一份内存，谁的认领都不算数，6 万席位并发领活必然超卖。
本模块把任务板行落到 Postgres，认领交给数据库行锁：

- 按 id 认领：单条 `UPDATE ... WHERE team_id = ? AND id = ? AND owner = '' RETURNING ...`，
  同一条任务 N 个席位同时认领只有一个能改到行（零冲突，不靠内存锁）。
- 领取下一条（claim-next）：`WITH n AS (SELECT ... ORDER BY created_at, id LIMIT 1
  FOR UPDATE SKIP LOCKED) UPDATE ... FROM n RETURNING ...`，多人同抢会自动跳过被锁的行，
  各拿各的、互不阻塞。

边界：
- 本模块只管**行存取**，不做状态词校验、不发换手事件、不造 id —— 这些仍在
  `agent_teams.TeamTaskBoard`（单一真相源），JSON 存档与 PG 共用同一套业务判定。
- 表 `team_tasks` 归「运行期懒建表」族（同 `agent_job_tasks`），首次取连接时
  `CREATE TABLE IF NOT EXISTS`，已登记在 `app/core/schema_check.py` 的
  `LAZY_SELF_CREATED_TABLES`。
- 连接用**同步** psycopg 连接池（理由同 `agent_task_store`：Windows 上 ai-service 跑
  Proactor 事件循环，psycopg 异步连接明确拒绝 Proactor）；连接不可用时抛
  `TeamTaskStoreUnavailable`，绝不返回假成功。
"""

from __future__ import annotations

import importlib
import logging
import os
import threading
from collections.abc import Iterable
from datetime import UTC, datetime
from typing import Any

logger = logging.getLogger(__name__)

# 软依赖 psycopg（缺失时模块仍可导入，调用时显式不可用）
dict_row: Any = None
ConnectionPool: Any = None
try:  # pragma: no cover - 依赖缺失分支由单测覆盖
    dict_row = importlib.import_module("psycopg.rows").dict_row
    ConnectionPool = importlib.import_module("psycopg_pool").ConnectionPool
    _PSYCOPG_AVAILABLE = True
except ImportError:
    _PSYCOPG_AVAILABLE = False


class TeamTaskStoreUnavailable(RuntimeError):
    """任务板存储不可用：显式失败，调用方按「不可用」处理，不得当作已落库。"""


# 表名：登记在 schema_check.LAZY_SELF_CREATED_TABLES
TEAM_TASK_TABLE = "team_tasks"

# 认领即开工的待执行档位（与 TeamTaskBoard 的推进规则同源：triage/todo/ready）
_CLAIMABLE_STATUSES_SQL = "('triage', 'todo', 'ready')"

_COLUMNS = "id, team_id, title, status, owner, created_at, updated_at"

# 懒建 DDL（幂等；部署流程未建时首次使用自动建）
_ENSURE_TABLE_SQLS: tuple[str, ...] = (
    "CREATE TABLE IF NOT EXISTS team_tasks ("
    "id varchar(64) PRIMARY KEY, "
    "team_id varchar(160) NOT NULL, "
    "title varchar(200) NOT NULL, "
    "status varchar(24) NOT NULL DEFAULT 'todo', "
    "owner varchar(64) NOT NULL DEFAULT '', "
    "created_at timestamptz NOT NULL DEFAULT now(), "
    "updated_at timestamptz NOT NULL DEFAULT now())",
    # 列表：按团队 + (created_at, id) 稳定排序
    "CREATE INDEX IF NOT EXISTS team_tasks_team_created_idx "
    "ON team_tasks (team_id, created_at, id)",
    # 领取下一条：只给「无人持有且在待执行档」的行建部分索引，找候选不必扫全表
    "CREATE INDEX IF NOT EXISTS team_tasks_claim_idx "
    "ON team_tasks (team_id, created_at, id) "
    f"WHERE owner = '' AND status IN {_CLAIMABLE_STATUSES_SQL}",
)

_LIST_SQL = (
    f"SELECT {_COLUMNS} FROM team_tasks WHERE team_id = %s "
    "ORDER BY created_at ASC, id ASC"
)
_GET_SQL = f"SELECT {_COLUMNS} FROM team_tasks WHERE team_id = %s AND id = %s"
_GET_FOR_UPDATE_SQL = (
    f"SELECT {_COLUMNS} FROM team_tasks WHERE team_id = %s AND id = %s FOR UPDATE"
)
_INSERT_SQL = (
    "INSERT INTO team_tasks (id, team_id, title, status, owner) "
    "VALUES (%s, %s, %s, %s, %s) "
    f"RETURNING {_COLUMNS}"
)
# 按 id 原子认领：只有 owner 仍为空串时才能改行 —— 没有「先读后写」窗口
_CLAIM_BY_ID_SQL = (
    "UPDATE team_tasks SET owner = %s, "
    f"status = CASE WHEN status IN {_CLAIMABLE_STATUSES_SQL} THEN 'in_progress' ELSE status END, "
    "updated_at = now() "
    "WHERE team_id = %s AND id = %s AND owner = '' "
    f"RETURNING {_COLUMNS}"
)
# 领取下一条：候选行先加行锁，SKIP LOCKED 让并发席位各拿各的、互不阻塞
_CLAIM_NEXT_SQL = (
    "WITH n AS ("
    "  SELECT id FROM team_tasks "
    f"  WHERE team_id = %s AND owner = '' AND status IN {_CLAIMABLE_STATUSES_SQL} "
    "  ORDER BY created_at ASC, id ASC "
    "  LIMIT 1 FOR UPDATE SKIP LOCKED"
    ") "
    "UPDATE team_tasks AS t SET owner = %s, status = 'in_progress', updated_at = now() "
    "FROM n WHERE t.id = n.id "
    "RETURNING t.id, t.team_id, t.title, t.status, t.owner, t.created_at, t.updated_at"
)
_UPDATE_SQL = (
    "UPDATE team_tasks SET title = %s, status = %s, owner = %s, updated_at = now() "
    "WHERE team_id = %s AND id = %s "
    f"RETURNING {_COLUMNS}"
)
_DELETE_SQL = "DELETE FROM team_tasks WHERE team_id = %s AND id = %s RETURNING id"
_IMPORT_SQL = (
    "INSERT INTO team_tasks (id, team_id, title, status, owner, created_at, updated_at) "
    "VALUES (%s, %s, %s, %s, %s, %s, %s) "
    "ON CONFLICT (id) DO NOTHING RETURNING id"
)


def _parse_ts(value: Any) -> datetime:
    """把旧 JSON 存档里的 ISO 字符串转成 datetime；认不出就用当前时刻。"""
    if isinstance(value, datetime):
        return value
    if isinstance(value, str) and value:
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            pass
    return datetime.now(UTC)


def _row_dict(row: Any) -> dict[str, Any] | None:
    return dict(row) if row is not None else None


class PgTeamTaskStore:
    """团队任务板的 PG 行存取（同步连接池；线程间共享）。"""

    def __init__(self, dsn: str | None = None) -> None:
        self._dsn = dsn
        self._pool: Any = None
        self._pool_lock = threading.Lock()
        self._schema_ready = False

    # ---------------- 环境与连接 ----------------

    @staticmethod
    def dsn_configured() -> bool:
        """是否配置了任务板数据库（显式 IHUI_TEAM_TASK_DSN 优先，其次 DATABASE_URL）。"""
        return bool(os.environ.get("IHUI_TEAM_TASK_DSN") or os.environ.get("DATABASE_URL"))

    def _resolve_dsn(self) -> str | None:
        return (
            self._dsn
            or os.environ.get("IHUI_TEAM_TASK_DSN")
            or os.environ.get("DATABASE_URL")
        )

    def _pool_sync(self) -> Any:
        """取同步连接池（首次建池 + 懒建表）。不可用抛 TeamTaskStoreUnavailable。"""
        if not _PSYCOPG_AVAILABLE:
            raise TeamTaskStoreUnavailable("psycopg 未安装:团队任务板存储不可用")
        if self._pool is None:
            with self._pool_lock:
                if self._pool is None:
                    dsn = self._resolve_dsn()
                    if not dsn:
                        raise TeamTaskStoreUnavailable(
                            "未配置 IHUI_TEAM_TASK_DSN / DATABASE_URL"
                        )
                    # 参数对齐 agent_task_store：autocommit + prepare_threshold=0
                    pool = ConnectionPool(
                        conninfo=dsn,
                        min_size=1,
                        max_size=8,
                        kwargs={
                            "autocommit": True,
                            "prepare_threshold": 0,
                            "row_factory": dict_row,
                        },
                        open=False,
                    )
                    pool.open(wait=True, timeout=15)
                    self._pool = pool
        if not self._schema_ready:
            self._ensure_tables_sync()
        return self._pool

    def _ensure_tables_sync(self) -> None:
        pool = self._pool
        if pool is None:
            raise TeamTaskStoreUnavailable("连接池未初始化")
        with pool.connection() as conn:
            for ddl in _ENSURE_TABLE_SQLS:
                conn.execute(ddl)
        self._schema_ready = True
        logger.info("[team_task_store] team_tasks 建表/索引就绪")

    def close(self) -> None:
        if self._pool is not None:
            self._pool.close()
            self._pool = None
            self._schema_ready = False

    # ---------------- 读 ----------------

    def list_records(self, team_id: str) -> list[dict[str, Any]]:
        with self._pool_sync().connection() as conn:
            cur = conn.execute(_LIST_SQL, (team_id,))
            rows = cur.fetchall() if cur is not None else []
        return [dict(row) for row in (rows or [])]

    def get_record(self, team_id: str, task_id: str) -> dict[str, Any] | None:
        with self._pool_sync().connection() as conn:
            row = conn.execute(_GET_SQL, (team_id, task_id)).fetchone()
        return _row_dict(row)

    # ---------------- 写 ----------------

    def insert_record(
        self,
        *,
        task_id: str,
        team_id: str,
        title: str,
        status: str,
        owner: str,
    ) -> dict[str, Any]:
        with self._pool_sync().connection() as conn:
            row = conn.execute(_INSERT_SQL, (task_id, team_id, title, status, owner)).fetchone()
        if row is None:
            raise TeamTaskStoreUnavailable("团队任务写入未返回记录")
        return dict(row)

    def claim_record(
        self, team_id: str, task_id: str, owner: str
    ) -> tuple[str, dict[str, Any] | None]:
        """按 id 原子认领。返回 (outcome, 当前记录)。

        outcome ∈ claimed / already_owned / already_claimed / not_found。
        唯一性靠单条条件 UPDATE（owner='' 才能改行）；没改到行再读一次当前态分类。
        """
        with self._pool_sync().connection() as conn:
            current: dict[str, Any] | None = None
            for _ in range(3):
                row = conn.execute(_CLAIM_BY_ID_SQL, (owner, team_id, task_id)).fetchone()
                if row is not None:
                    return "claimed", dict(row)
                row = conn.execute(_GET_SQL, (team_id, task_id)).fetchone()
                if row is None:
                    return "not_found", None
                current = dict(row)
                current_owner = str(current.get("owner") or "")
                if current_owner == owner:
                    return "already_owned", current
                if current_owner:
                    return "already_claimed", current
                # 前手恰好刚释放（owner 又为空）：再抢一次
        return "already_claimed", current

    def claim_next_record(self, team_id: str, owner: str) -> dict[str, Any] | None:
        """领取团队最早一条待执行且无人持有的任务；空池返回 None。"""
        with self._pool_sync().connection() as conn:
            row = conn.execute(_CLAIM_NEXT_SQL, (team_id, owner)).fetchone()
        return _row_dict(row)

    def update_record(
        self,
        team_id: str,
        task_id: str,
        *,
        title: str | None = None,
        status: str | None = None,
        owner: str | None = None,
    ) -> tuple[str, str, dict[str, Any] | None]:
        """改标题/状态/持有者。返回 (outcome, before_owner, 记录)。

        outcome ∈ not_found / unchanged / updated。
        同一事务里 `SELECT ... FOR UPDATE` 锁住这一行再判改不改，避免和并发认领交错。
        """
        pool = self._pool_sync()
        with pool.connection() as conn:
            with conn.transaction():
                row = conn.execute(_GET_FOR_UPDATE_SQL, (team_id, task_id)).fetchone()
                if row is None:
                    return "not_found", "", None
                current = dict(row)
                before_owner = str(current.get("owner") or "")
                next_title = current["title"] if title is None else title
                next_status = current["status"] if status is None else status
                next_owner = before_owner if owner is None else owner
                if (
                    next_title == current["title"]
                    and next_status == current["status"]
                    and next_owner == before_owner
                ):
                    return "unchanged", before_owner, current
                updated = conn.execute(
                    _UPDATE_SQL,
                    (next_title, next_status, next_owner, team_id, task_id),
                ).fetchone()
                if updated is None:
                    return "not_found", before_owner, None
                return "updated", before_owner, dict(updated)

    def delete_record(self, team_id: str, task_id: str) -> bool:
        with self._pool_sync().connection() as conn:
            row = conn.execute(_DELETE_SQL, (team_id, task_id)).fetchone()
        return row is not None

    def import_records(self, records: Iterable[dict[str, Any]]) -> int:
        """把旧 JSON 存档行导入 PG（幂等：主键冲突跳过），返回真正写入的行数。"""
        applied = 0
        pool = self._pool_sync()
        with pool.connection() as conn:
            for record in records:
                row = conn.execute(
                    _IMPORT_SQL,
                    (
                        str(record.get("id", "")),
                        str(record.get("team_id", "")),
                        str(record.get("title", "")),
                        str(record.get("status", "todo")),
                        str(record.get("owner", "") or ""),
                        _parse_ts(record.get("created_at")),
                        _parse_ts(record.get("updated_at")),
                    ),
                ).fetchone()
                if row is not None:
                    applied += 1
        return applied
