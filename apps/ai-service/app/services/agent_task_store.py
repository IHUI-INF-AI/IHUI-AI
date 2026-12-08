# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="no-any-return"

"""Agent 任务持久存储与租约(2026-12-01 立,7×24 交付地基)。

为什么要有这一格:
`app/services/background_tasks.py` 的任务注册表是**进程内 dict**,`submit()`
直接 `asyncio.create_task`,进程重启/部署换版/容器驱逐时运行中的任务全部消失;
`task_run_journal` 只按行派生**终态**,跑在中间的任务不会被恢复。本模块把"任务"
从进程内协程提升为**可持久、可领取、可续租、可回收**的一等公民。

边界(与既有能力的单一真相源约定,禁止再造第二份):
- 本模块**只管存储与租约**,不管执行、不管通知、不管预算;
  执行归 worker,通知沿用 `message_bus`,预算沿用 `cost_ledger`。
- 与 `app/services/sandbox_task_queue.py` **不同域**:那边是容器镜像任务道
  (按镜像分道、进程内、满即 429);本模块是 agent 任务单据,落 PG、跨进程可见。
  两者不互相替代,也不共享状态。
- 与 `app/services/agent_resume_semantics.py` 分工:那边判"这一步该 REPLAY 还是
  EXECUTE",本模块判"这个任务该归谁、还活着没有"。回执读写在 checkpoint 侧,不在这里。

设计取舍:
- PG + `FOR UPDATE SKIP LOCKED` 领取,不引消息队列 —— PG 已在跑,少一个组件。
- 租约(lease)而非心跳即活:worker 必须持续续租,租约到期即视为失联,
  由巡检器标 `orphaned` 再按 `max_attempts` 决定重投或判死。
- 所有状态变更走 **CAS**(WHERE 带期望旧态 + 期望 lease_owner),
  同一行第二次调用必然 0 行受影响 —— 幂等由存储层兜住,不靠内存判断。
- 池不可用 ⇒ 抛 `TaskStoreUnavailable`,**绝不返回假成功**(AGENTS §0.3)。

表归属:非 Drizzle 管理表,运行期懒建(`CREATE TABLE IF NOT EXISTS`),
已登记在 `app/core/schema_check.py` 的 `LAZY_SELF_CREATED_TABLES`。
"""

from __future__ import annotations

import asyncio
import importlib
import json
import logging
import os
import threading
import uuid
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from typing import Any

logger = logging.getLogger(__name__)

# 状态封闭集(唯一真源 = 本模块;新增值必须同时进终态/活动态集合与测试)
TASK_QUEUED = "queued"
TASK_RUNNING = "running"
TASK_SUCCEEDED = "succeeded"
TASK_FAILED = "failed"
TASK_TIMEOUT = "timeout"
TASK_CANCELLED = "cancelled"
TASK_ORPHANED = "orphaned"
TASK_WAITING_APPROVAL = "waiting_approval"

ACTIVE_STATES: frozenset[str] = frozenset({TASK_RUNNING, TASK_WAITING_APPROVAL})
TERMINAL_STATES: frozenset[str] = frozenset(
    {TASK_SUCCEEDED, TASK_FAILED, TASK_TIMEOUT, TASK_CANCELLED}
)

# 默认租约与尝试上限(秒/次);调用方可逐次覆盖
DEFAULT_LEASE_SECONDS = 90
DEFAULT_MAX_ATTEMPTS = 3
# 单枚任务默认执行上限。与 background_tasks 的 300 秒对齐的是"默认值",不是天花板:
# 持久化任务可以按单写更长(见 budget.timeout_s),但绝不能无限——没有上限的任务
# 靠心跳永久续租,永远不会被巡检捡回来,七天二十四小时会变成"永远九天的假象"。
DEFAULT_TASK_TIMEOUT_SECONDS = 300.0

# 软依赖 psycopg(缺失时模块仍可导入,调用时显式不可用)
# 2026-12-01:改走**同步** ConnectionPool —— 原因见下方 AgentTaskStore 类说明。
# AsyncConnectionPool 名字保留为 None 占位,防止外部按旧名 import 直接炸。
_psycopg_rows = None
_psycopg_pool_mod = None
dict_row: Any = None
ConnectionPool: Any = None
AsyncConnectionPool: Any = None
try:  # pragma: no cover - 依赖缺失时的降级分支由单测覆盖
    _psycopg_rows = importlib.import_module("psycopg.rows")
    _psycopg_pool_mod = importlib.import_module("psycopg_pool")
    dict_row = _psycopg_rows.dict_row
    ConnectionPool = _psycopg_pool_mod.ConnectionPool
    _PSYCOPG_AVAILABLE = True
except ImportError:
    _PSYCOPG_AVAILABLE = False


class TaskStoreUnavailable(RuntimeError):
    """存储不可用:显式失败,调用方按"不可用"处理,不得当作"已入队"。"""


# ---------------------------------------------------------------------------
# DDL(幂等;部署流程已建时 no-op)
# ---------------------------------------------------------------------------

_ENSURE_TABLE_SQLS: tuple[str, ...] = (
    "CREATE TABLE IF NOT EXISTS agent_job_tasks ("
    "task_id varchar(64) PRIMARY KEY, "
    "owner_id varchar(100) NOT NULL, "
    "session_id varchar(100), "
    "goal text NOT NULL, "
    "acceptance jsonb, "
    "plan_snapshot jsonb, "
    "budget jsonb, "
    "artifacts_spec jsonb, "
    "task_type varchar(64), "
    "task_args jsonb, "
    "priority integer NOT NULL DEFAULT 0, "
    "state varchar(24) NOT NULL, "
    "attempt integer NOT NULL DEFAULT 0, "
    "max_attempts integer NOT NULL DEFAULT 3, "
    "lease_owner varchar(100), "
    "lease_until timestamptz, "
    "heartbeat_at timestamptz, "
    "deadline timestamptz, "
    "result jsonb, "
    "error_code varchar(64), "
    "error_message text, "
    "created_at timestamptz NOT NULL DEFAULT now(), "
    "updated_at timestamptz NOT NULL DEFAULT now(), "
    "started_at timestamptz, "
    "finished_at timestamptz)",
    "CREATE INDEX IF NOT EXISTS agent_job_tasks_claim_idx "
    "ON agent_job_tasks (state, priority DESC, created_at ASC)",
    "CREATE INDEX IF NOT EXISTS agent_job_tasks_owner_idx "
    "ON agent_job_tasks (owner_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS agent_job_tasks_lease_idx "
    "ON agent_job_tasks (lease_until)",
    # 早期建过的表没有执行字段:补列(与 services/publish.py 同款防旧表)
    "ALTER TABLE agent_job_tasks ADD COLUMN IF NOT EXISTS task_type varchar(64)",
    "ALTER TABLE agent_job_tasks ADD COLUMN IF NOT EXISTS task_args jsonb",
)

_COLUMNS = (
    "task_id, owner_id, session_id, goal, acceptance, plan_snapshot, budget, "
    "artifacts_spec, task_type, task_args, priority, state, attempt, "
    "max_attempts, lease_owner, "
    "lease_until, heartbeat_at, deadline, result, error_code, error_message, "
    "created_at, updated_at, started_at, finished_at"
)

# 领取:候选行先按优先级取一枚并加行锁,SKIP LOCKED 让多 worker 互不阻塞。
_CLAIM_SQL = (
    "UPDATE agent_job_tasks SET state = %s, lease_owner = %s, "
    "lease_until = now() + make_interval(secs => %s), heartbeat_at = now(), "
    "attempt = attempt + 1, started_at = COALESCE(started_at, now()), "
    "updated_at = now() "
    "WHERE task_id = ("
    "  SELECT task_id FROM agent_job_tasks "
    "  WHERE state = %s AND (deadline IS NULL OR deadline > now()) "
    "  ORDER BY priority DESC, created_at ASC "
    "  FOR UPDATE SKIP LOCKED LIMIT 1"
    ") RETURNING " + _COLUMNS
)

# 续租:CAS 双条件(仍是 running ∧ 仍是本人持有),换手后旧 worker 续不上。
_HEARTBEAT_SQL = (
    "UPDATE agent_job_tasks SET lease_until = now() + make_interval(secs => %s), "
    "heartbeat_at = now(), updated_at = now() "
    "WHERE task_id = %s AND state = %s AND lease_owner = %s"
)

# 收尾:CAS 同上;用于成功/失败/超时/取消。
_FINISH_SQL = (
    "UPDATE agent_job_tasks SET state = %s, result = %s::jsonb, error_code = %s, "
    "error_message = %s, finished_at = now(), updated_at = now(), "
    "lease_owner = NULL, lease_until = NULL "
    "WHERE task_id = %s AND state = %s AND lease_owner = %s"
)

# 撤销:用户主动撤回(2026-12-01 撤销刀)。
#
# 两个判据缺一不可:
#   · 只认 queued/running —— 终态不能倒回去,已经结束的任务没有"撤销"可言;
#   · owner_id 给了就校验归属 —— 给了空值表示内部调用不限人,给了值就不许撤别人的活。
#
# 为什么不需要额外的"通知 worker"通道:改完状态后,worker 下一次续租走 _HEARTBEAT_SQL,
# 那条 SQL 的 CAS 条件带着 `state = running`,状态一变就续不上,返回 False;
# 心跳循环据此判「租约丢失」并掐掉执行体。撤销因此是零改动的,复用已有的失联感知。
_CANCEL_SQL = (
    "UPDATE agent_job_tasks SET state = %s, error_code = %s, error_message = %s, "
    "finished_at = now(), updated_at = now(), "
    "lease_owner = NULL, lease_until = NULL "
    "WHERE task_id = %s AND state IN (%s, %s) "
    "AND (%s::text IS NULL OR owner_id = %s) "
    "RETURNING " + _COLUMNS
)

# 回收:只回收"运行中且租约已过期"的行;返列表供巡检器逐条决定重投或判死。
_REAP_SQL = (
    "UPDATE agent_job_tasks SET state = %s, updated_at = now(), "
    "lease_owner = NULL, lease_until = NULL "
    "WHERE state = %s AND lease_until IS NOT NULL AND lease_until < now() "
    "RETURNING " + _COLUMNS
)

# 重投:orphaned 且仍有剩余尝试次数 ⇒ 回队列;否则判死。
_REQUEUE_SQL = (
    "UPDATE agent_job_tasks SET state = %s, lease_owner = NULL, lease_until = NULL, "
    "updated_at = now() "
    "WHERE task_id = %s AND state = %s AND attempt < max_attempts "
    "RETURNING " + _COLUMNS
)

# 判死:orphaned 且尝试次数用尽。
_EXHAUST_SQL = (
    "UPDATE agent_job_tasks SET state = %s, error_code = %s, error_message = %s, "
    "finished_at = now(), updated_at = now() "
    "WHERE task_id = %s AND state = %s AND attempt >= max_attempts"
)

# 失败重排:执行体自己报了一次「可重试的失败」时的退回通道(2026-12-01 第二期第一刀)。
#
# 与 _REQUEUE_SQL 的分工必须分清,否则两条通道会互相顶:
#   · _REQUEUE_SQL 只认 state=orphaned —— 那是**巡检**认定"进程崩了、租约过期"的结果;
#   · 本条只认 state=running ∧ lease_owner=本人 —— 那是**执行体自己**承认"我这次没成,
#     但可能只是临时故障"。认错主体不同,所以判据不能混用。
#
# 三个 CAS 条件缺一不可:
#   1) state 仍是 running —— 若中途被巡检回收,终态由巡检那条线负责,这里不该抢;
#   2) lease_owner 仍是本人 —— 换手后旧 worker 不能把别人正在跑的任务打回队列;
#   3) attempt < max_attempts —— 次数用尽的最后一次,必须由调用方落 failed 终态,
#      否则任务会在队列里无限循环,把"7×24"变成"7×24 空转"。
# 保留 error_code/error_message 是故意的:排队中的任务要能回答"上次为什么没成",
# 而不是一片空白地重跑 —— 这是可观测性与盲目重试的分界。
_RETRY_SQL = (
    "UPDATE agent_job_tasks SET state = %s, error_code = %s, error_message = %s, "
    "lease_owner = NULL, lease_until = NULL, updated_at = now() "
    "WHERE task_id = %s AND state = %s AND lease_owner = %s AND attempt < max_attempts "
    "RETURNING " + _COLUMNS
)

_GET_SQL = "SELECT " + _COLUMNS + " FROM agent_job_tasks WHERE task_id = %s"

_LIST_BY_OWNER_SQL = (
    "SELECT " + _COLUMNS + " FROM agent_job_tasks WHERE owner_id = %s "
    "ORDER BY created_at DESC LIMIT %s"
)

_STATS_SQL = "SELECT state, count(*) AS n FROM agent_job_tasks GROUP BY state"

# "重试中"的活单计数(2026-12-01 第三刀)。
#
# 它为什么不进 _STATS_SQL 的 GROUP BY:attempt>1 不是一种状态,而是 queued/running 的
# 一个横切面 —— 一条任务在重试时仍然是 queued 或 running,只用状态计数永远看不出
# "队列里有活在反复试"。状态集是本表的封闭契约,不为了多一个指标去扩它。
_STATS_RETRYING_SQL = (
    "SELECT count(*) AS n FROM agent_job_tasks "
    f"WHERE attempt > 1 AND state IN ('{TASK_QUEUED}', '{TASK_RUNNING}')"
)


@dataclass
class AgentTask:
    """任务单据(与 PG 列一一对应;不在此处做业务判定)。"""

    task_id: str
    owner_id: str
    goal: str
    session_id: str | None = None
    acceptance: dict[str, Any] | None = None
    plan_snapshot: dict[str, Any] | None = None
    budget: dict[str, Any] | None = None
    artifacts_spec: dict[str, Any] | None = None
    task_type: str | None = None
    task_args: dict[str, Any] | None = None
    priority: int = 0
    state: str = TASK_QUEUED
    attempt: int = 0
    max_attempts: int = DEFAULT_MAX_ATTEMPTS
    lease_owner: str | None = None
    lease_until: datetime | None = None
    heartbeat_at: datetime | None = None
    deadline: datetime | None = None
    result: dict[str, Any] | None = None
    error_code: str | None = None
    error_message: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    started_at: datetime | None = None
    finished_at: datetime | None = None

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        for key in ("lease_until", "heartbeat_at", "deadline", "created_at",
                    "updated_at", "started_at", "finished_at"):
            value = data.get(key)
            if isinstance(value, datetime):
                data[key] = value.astimezone(UTC).isoformat()
        return data


def _row_to_task(row: Any) -> AgentTask:
    """psycopg 行 → AgentTask(dict_row 形态;未声明的列一律忽略)。"""
    data = dict(row)
    allowed = set(AgentTask.__dataclass_fields__)
    return AgentTask(**{k: v for k, v in data.items() if k in allowed})


class AgentTaskStore:
    """agent 任务的持久存储 + 租约管理(不执行任务)。

    2026-12-01 驱动换轨(为什么必须换,别改回去):
    ai-service 为 Playwright 强制 WindowsProactorEventLoop(app/main.py L29),
    而 psycopg 的**异步连接明确拒绝** Proactor(InterfaceError: Psycopg cannot
    use the 'ProactorEventLoop');反过来把进程换成 Selector,Chromium 子进程又抛
    NotImplementedError。两个约束互斥,不存在"两边都选"的解法。
    所以这里不依赖异步驱动,改用**同步连接池** + `asyncio.to_thread` 包装:
    一次调用占一个线程,池 max_size 兜住;对外签名仍是 async,调用方零改动。
    结果:同一套存储层在 API 进程(Proactor)与 worker(任意 loop)都能用,不必分叉两份实现。
    """

    def __init__(self, dsn: str | None = None) -> None:
        self._dsn = dsn
        self._pool: Any = None
        self._pool_lock = threading.Lock()

    # ---------------- 连接 ----------------

    def _resolve_dsn(self) -> str | None:
        return self._dsn or os.environ.get("IHUI_AGENT_TASK_DSN") or os.environ.get(
            "DATABASE_URL"
        )

    def _pool_sync(self) -> Any:
        """取同步连接池(首次调用建池,带锁防并发重复建)。不可用抛 TaskStoreUnavailable。"""
        if not _PSYCOPG_AVAILABLE:
            raise TaskStoreUnavailable("psycopg 未安装:agent 任务存储不可用")
        if self._pool is not None:
            return self._pool
        with self._pool_lock:
            if self._pool is not None:  # 等锁期间已被别的线程建好
                return self._pool
            dsn = self._resolve_dsn()
            if not dsn:
                raise TaskStoreUnavailable("未配置 IHUI_AGENT_TASK_DSN / DATABASE_URL")
            # 参数对齐 agent_checkpoint:L306-310(autocommit + prepare_threshold=0)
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
            # 同步 open:建出 min_size 条连接,连不上就直接抛,不留"假装有池"的状态
            pool.open(wait=True, timeout=15)
            self._pool = pool
            return self._pool

    async def _get_pool(self) -> Any:
        """兼容旧调用点:返回已建好的池(实际建池发生在同步层)。"""
        return self._pool_sync()

    async def _call(self, fn: Any, *args: Any, **kwargs: Any) -> Any:
        """把一次同步数据库操作丢到线程——Proactor / Selector 下都不阻塞事件循环。"""
        return await asyncio.to_thread(fn, *args, **kwargs)

    async def close(self) -> None:
        await self._call(self._close_sync)

    def _close_sync(self) -> None:
        if self._pool is not None:
            self._pool.close()
            self._pool = None

    async def ensure_tables(self) -> None:
        await self._call(self._ensure_tables_sync)

    def _ensure_tables_sync(self) -> None:
        pool = self._pool_sync()
        with pool.connection() as conn:
            for ddl in _ENSURE_TABLE_SQLS:
                conn.execute(ddl)
        logger.info("[agent_task_store] 建表/索引就绪")

    # ---------------- 写入 ----------------

    async def enqueue(
        self,
        *,
        owner_id: str,
        goal: str,
        session_id: str | None = None,
        acceptance: dict[str, Any] | None = None,
        plan_snapshot: dict[str, Any] | None = None,
        budget: dict[str, Any] | None = None,
        artifacts_spec: dict[str, Any] | None = None,
        task_type: str | None = None,
        task_args: dict[str, Any] | None = None,
        priority: int = 0,
        max_attempts: int = DEFAULT_MAX_ATTEMPTS,
        deadline: datetime | None = None,
        task_id: str | None = None,
    ) -> AgentTask:
        """入队。返回落库后的单据;存储不可用抛 TaskStoreUnavailable(不吞)。"""
        tid = task_id or uuid.uuid4().hex
        return await self._call(
            self._enqueue_sync,
            tid,
            owner_id,
            goal,
            session_id,
            acceptance,
            plan_snapshot,
            budget,
            artifacts_spec,
            task_type,
            task_args,
            priority,
            max_attempts,
            deadline,
        )

    def _enqueue_sync(
        self,
        tid: str,
        owner_id: str,
        goal: str,
        session_id: str | None,
        acceptance: dict[str, Any] | None,
        plan_snapshot: dict[str, Any] | None,
        budget: dict[str, Any] | None,
        artifacts_spec: dict[str, Any] | None,
        task_type: str | None,
        task_args: dict[str, Any] | None,
        priority: int,
        max_attempts: int,
        deadline: datetime | None,
    ) -> AgentTask:
        def _j(value: dict[str, Any] | None) -> str | None:
            return json.dumps(value, ensure_ascii=False) if value is not None else None

        pool = self._pool_sync()
        with pool.connection() as conn:
            conn.execute(
                "INSERT INTO agent_job_tasks (task_id, owner_id, session_id, goal, "
                "acceptance, plan_snapshot, budget, artifacts_spec, task_type, "
                "task_args, priority, "
                "max_attempts, deadline, state) "
                "VALUES (%s, %s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb, %s::jsonb, "
                "%s, %s::jsonb, %s, %s, %s, %s) ON CONFLICT (task_id) DO NOTHING",
                (
                    tid, owner_id, session_id, goal, _j(acceptance), _j(plan_snapshot),
                    _j(budget), _j(artifacts_spec), task_type, _j(task_args),
                    priority, max_attempts, deadline, TASK_QUEUED,
                ),
            )
        task = self._get_sync(tid)
        if task is None:
            raise TaskStoreUnavailable("入队后读不回记录")
        if task.owner_id != owner_id:
            # 幂等键撞上他人任务:不返回别人的单据,也不覆盖
            raise TaskStoreUnavailable("task_id 已被其他 owner 占用")
        return task

    # ---------------- 领取 / 续租 / 收尾 ----------------

    async def claim_next(
        self, *, worker_id: str, lease_seconds: int = DEFAULT_LEASE_SECONDS
    ) -> AgentTask | None:
        """领取一枚待执行任务;队列空返回 None。"""
        return await self._call(self._claim_next_sync, worker_id, lease_seconds)

    def _claim_next_sync(self, worker_id: str, lease_seconds: int) -> AgentTask | None:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(
                _CLAIM_SQL, (TASK_RUNNING, worker_id, lease_seconds, TASK_QUEUED)
            )
            row = result.fetchone()
        return _row_to_task(row) if row else None

    async def heartbeat(
        self, *, task_id: str, worker_id: str, lease_seconds: int = DEFAULT_LEASE_SECONDS
    ) -> bool:
        """续租。返回 True 表示仍由本人持有;False 表示已被回收/换手。"""
        return await self._call(self._heartbeat_sync, task_id, worker_id, lease_seconds)

    def _heartbeat_sync(self, task_id: str, worker_id: str, lease_seconds: int) -> bool:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(
                _HEARTBEAT_SQL, (lease_seconds, task_id, TASK_RUNNING, worker_id)
            )
            return bool(result.rowcount)

    async def finish(
        self,
        *,
        task_id: str,
        worker_id: str,
        state: str,
        result: dict[str, Any] | None = None,
        error_code: str | None = None,
        error_message: str | None = None,
    ) -> bool:
        """收尾(CAS:仍是 running 且仍是本人)。False = 回执过期,调用方不得当成功。"""
        if state not in TERMINAL_STATES:
            raise ValueError(f"finish 只接受终态,得到 {state!r}")
        return await self._call(
            self._finish_sync, task_id, worker_id, state, result, error_code, error_message
        )

    def _finish_sync(
        self,
        task_id: str,
        worker_id: str,
        state: str,
        result: dict[str, Any] | None,
        error_code: str | None,
        error_message: str | None,
    ) -> bool:
        pool = self._pool_sync()
        payload = (
            json.dumps(result, ensure_ascii=False) if result is not None else None
        )
        with pool.connection() as conn:
            res = conn.execute(
                _FINISH_SQL,
                (
                    state, payload, error_code, error_message,
                    task_id, TASK_RUNNING, worker_id,
                ),
            )
            return bool(res.rowcount)

    # ---------------- 巡检 ----------------

    async def cancel(
        self, task_id: str, *, owner_id: str | None = None, reason: str = ""
    ) -> AgentTask | None:
        """撤销一枚任务。返回被撤销的票据;不存在、已结束、或不属于该归属人返回 None。

        `owner_id` 传 None 表示内部调用不校验归属(运维通道用);传具体值则只撤
        该归属人自己的任务,防止越权撤别人的活。
        """
        return await self._call(self._cancel_sync, task_id, owner_id, reason)

    def _cancel_sync(
        self, task_id: str, owner_id: str | None, reason: str
    ) -> AgentTask | None:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(
                _CANCEL_SQL,
                (
                    TASK_CANCELLED, "USER_CANCELLED", reason[:300],
                    task_id, TASK_QUEUED, TASK_RUNNING, owner_id, owner_id,
                ),
            )
            row = result.fetchone()
        return _row_to_task(row) if row else None

    async def reap_orphans(self) -> list[AgentTask]:
        """把租约过期的运行中任务标 orphaned,返回被回收的清单。"""
        return await self._call(self._reap_orphans_sync)

    def _reap_orphans_sync(self) -> list[AgentTask]:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(_REAP_SQL, (TASK_ORPHANED, TASK_RUNNING))
            rows = result.fetchall()
        return [_row_to_task(r) for r in rows]

    async def requeue(self, task_id: str) -> AgentTask | None:
        """orphaned 且还有尝试次数 ⇒ 回队列;次数用尽返回 None(由 exhaust 判死)。"""
        return await self._call(self._requeue_sync, task_id)

    def _requeue_sync(self, task_id: str) -> AgentTask | None:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(
                _REQUEUE_SQL, (TASK_QUEUED, task_id, TASK_ORPHANED)
            )
            row = result.fetchone()
        return _row_to_task(row) if row else None

    async def retry_failure(
        self,
        *,
        task_id: str,
        worker_id: str,
        error_code: str,
        error_message: str,
    ) -> AgentTask | None:
        """把执行体自己报的**可重试失败**退回队列。

        返回新行 = 已退回,下次领取会再试一次;返回 None = 退不成,调用方必须落终态。
        None 的三种成因都在 SQL 的 CAS 里:不是本人持有、任务已不在 running、次数已用尽。
        调用方不要区分成因再决定,一律按"退不成 ⇒ 判死"处理 —— 否则会漏掉一个僵尸。
        """
        return await self._call(
            self._retry_failure_sync, task_id, worker_id, error_code, error_message
        )

    def _retry_failure_sync(
        self, task_id: str, worker_id: str, error_code: str, error_message: str
    ) -> AgentTask | None:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(
                _RETRY_SQL,
                (TASK_QUEUED, error_code, error_message, task_id, TASK_RUNNING, worker_id),
            )
            row = result.fetchone()
        return _row_to_task(row) if row else None

    async def exhaust(
        self,
        task_id: str,
        *,
        error_code: str = "ATTEMPTS_EXHAUSTED",
        error_message: str = "",
    ) -> bool:
        """orphaned 且尝试次数用尽 ⇒ 判死。返回是否真的落了终态。"""
        return await self._call(self._exhaust_sync, task_id, error_code, error_message)

    def _exhaust_sync(self, task_id: str, error_code: str, error_message: str) -> bool:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(
                _EXHAUST_SQL,
                (TASK_FAILED, error_code, error_message, task_id, TASK_ORPHANED),
            )
            return bool(result.rowcount)

    # ---------------- 查询 ----------------

    async def get(self, task_id: str) -> AgentTask | None:
        return await self._call(self._get_sync, task_id)

    def _get_sync(self, task_id: str) -> AgentTask | None:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(_GET_SQL, (task_id,))
            row = result.fetchone()
        return _row_to_task(row) if row else None

    async def list_by_owner(self, owner_id: str, limit: int = 50) -> list[AgentTask]:
        return await self._call(self._list_by_owner_sync, owner_id, limit)

    def _list_by_owner_sync(self, owner_id: str, limit: int) -> list[AgentTask]:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(_LIST_BY_OWNER_SQL, (owner_id, limit))
            rows = result.fetchall()
        return [_row_to_task(r) for r in rows]

    async def stats(self) -> dict[str, int]:
        return await self._call(self._stats_sync)

    def _stats_sync(self) -> dict[str, int]:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(_STATS_SQL)
            rows = result.fetchall()
        return {str(dict(r)["state"]): int(dict(r)["n"]) for r in rows}

    async def retrying_count(self) -> int:
        """队列里"已经重试过至少一次、还没结束"的活单数。给人看的健康指标。"""
        return await self._call(self._retrying_count_sync)

    def _retrying_count_sync(self) -> int:
        pool = self._pool_sync()
        with pool.connection() as conn:
            result = conn.execute(_STATS_RETRYING_SQL)
            row = result.fetchone()
        return int(dict(row)["n"]) if row else 0


agent_task_store = AgentTaskStore()

__test__ = {
    "AgentTaskStore": AgentTaskStore,
    "AgentTask": AgentTask,
    "TaskStoreUnavailable": TaskStoreUnavailable,
    "TASK_STATES": (
        TASK_QUEUED, TASK_RUNNING, TASK_SUCCEEDED, TASK_FAILED,
        TASK_TIMEOUT, TASK_CANCELLED, TASK_ORPHANED, TASK_WAITING_APPROVAL,
    ),
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
