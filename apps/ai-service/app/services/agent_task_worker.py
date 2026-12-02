# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Agent 任务执行 worker(2026-12-01 立,7×24 交付第二刀)。

它解决的是什么:
`agent_task_store` 只负责"单据存得住、领得到、续得上";本模块负责"有人真的去干"。
两者合起来,杀掉 API 进程后任务仍在另一个进程里继续跑 —— 这是七×二十四的第一条硬验收。

职责边界(不越界):
- 领取、心跳续租、收尾、巡检回收 —— 本模块管;
- 具体怎么干 —— 交给注入的 executor;默认 executor 走 `task_executors.execute_task`
  按 `task_type` 分派,与 `background_tasks` 用的同一张注册表,不另写一套执行逻辑;
- 通知、预算、审批 —— 不在这里,沿用 `message_bus` / `cost_ledger` / 四档审批。

三条不能含糊的语义:
1. **租约丢即停手**:心跳续不上说明任务已被回收或被别人接管,此时执行必须中止,
   且**不再写终态**(CAS 会失败)—— 绝不出现"两个 worker 都报告成功"。
2. **执行失败要落终态**:异常统一转 `failed` + error_code,不允许任务停在 running 变成
   只有巡检器才能发现的僵尸。
3. **收尾 CAS 失败不算成功**:`finish` 返回 False 表示这枚回执已过期,worker 记账时
   不得计入 succeeded。
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import os
import socket
import uuid
from collections.abc import Awaitable, Callable
from typing import Any

from .agent_task_store import (
    DEFAULT_LEASE_SECONDS,
    DEFAULT_TASK_TIMEOUT_SECONDS,
    TASK_CANCELLED,
    TASK_FAILED,
    TASK_SUCCEEDED,
    TASK_TIMEOUT,
    AgentTask,
    AgentTaskStore,
    agent_task_store,
)
from .storage_guard import describe, disk_state
from .task_failure_classifier import (
    FailureVerdict,
    classify_exception,
    classify_timeout,
)

logger = logging.getLogger(__name__)

# 执行器签名:拿到单据,返回结果字典(落进 result jsonb)
Executor = Callable[[AgentTask], Awaitable[dict[str, Any]]]


# 超时预算的自适应规则(2026-12-01 第三刀)。
#
# 为什么必须放大:第一次 300 秒不够的任务,第二次还给 300 秒只会再超一次 ——
# 三次重试白烧 900 秒,还把 worker 占着。放大让"慢但能成"的任务有机会跑完。
# 为什么必须封顶:没有上限等于允许一条任务永久占住 worker,
# "7×24 交付"就退化成"7×24 只跑一条"。
TIMEOUT_GROWTH_FACTOR: float = 1.5
MAX_TASK_TIMEOUT_SECONDS: float = 3600.0


def task_timeout_seconds(task: AgentTask) -> float:
    """单枚任务的执行上限:基值读 budget.timeout_s,每次重试按 attempt 放大。

    放大只在第 2 次及以后生效(attempt 在领取时自增,首次为 1):
      attempt=1 -> base · attempt=2 -> base×1.5 · attempt=3 -> base×2.25
    封顶取 `max(base, MAX_TASK_TIMEOUT_SECONDS)`:用户显式要求 86400 秒时不能被
    "封顶"缩短成 3600 —— 那等于篡改他明确下过的预算。

    这套规则刻意**不写库**:它完全能由 attempt 推出来,一旦落成字段就要背迁移成本,
    还会出现"库里的值"和"推出来的值"两套真相打架。
    """
    raw = (task.budget or {}).get("timeout_s") if isinstance(task.budget, dict) else None
    try:
        base = float(raw) if raw is not None else DEFAULT_TASK_TIMEOUT_SECONDS
    except (TypeError, ValueError):
        base = DEFAULT_TASK_TIMEOUT_SECONDS
    base = max(1.0, base)

    attempt = task.attempt if isinstance(task.attempt, int) and task.attempt > 0 else 1
    if attempt <= 1:
        return base
    scaled = base * (TIMEOUT_GROWTH_FACTOR ** (attempt - 1))
    return min(scaled, max(base, MAX_TASK_TIMEOUT_SECONDS))


# 需要 asyncio 子进程的任务类型。运行时按"当前循环能不能起子进程"判定:
# Proactor(2026-12-01 起 worker 的默认策略)支持,Selector 不支持。
# 不支持时显式拒绝并给可诊断错误码,不让它变成一条 NotImplementedError
# 被当成"执行器偶发故障"反复重试。
SUBPROCESS_TASK_TYPES: frozenset[str] = frozenset({"long_running_command"})


def loop_supports_subprocess() -> bool:
    """当前事件循环能否起 asyncio 子进程(Windows Selector 下为 False)。"""
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return True
    return not isinstance(loop, asyncio.SelectorEventLoop)


def default_worker_id() -> str:
    """worker 身份:主机 + 进程号 + 随机后缀,便于日志里认人。"""
    return f"{socket.gethostname()}-{os.getpid()}-{uuid.uuid4().hex[:8]}"


async def execute_by_registry(task: AgentTask) -> dict[str, Any]:
    """默认执行器:按 task_type 走既有注册表(与 background_tasks 同一张)。"""
    if not task.task_type:
        raise ValueError(f"任务 {task.task_id} 缺少 task_type,无法交给注册表")
    if task.task_type in SUBPROCESS_TASK_TYPES and not loop_supports_subprocess():
        # 早失败、说清楚:换到 API 进程(Proactor)去跑,别在这里硬试
        raise RuntimeError(
            f"任务类型 {task.task_type} 需要 asyncio 子进程,当前事件循环"
            f"({type(asyncio.get_running_loop()).__name__})不支持;"
            "请把该类型交给 API 进程的 background_tasks 执行"
        )
    # 延迟导入:避免模块级循环依赖,也让单测可以整体替换执行器而不拉起执行器全家桶
    from .task_args_healer import heal_task_args
    from .task_executors import execute_task

    # 执行前体检(2026-12-01 第三刀补):root 指向一个已被删掉/改名的目录时,
    # 直接交下去只会白跑一次然后被当作"永久参数错误"判死。这里把它拉回最近存在的
    # 祖先,并把纠正留痕进结果 —— 谁改的、改成了什么,事后必须查得到。
    args, repairs = heal_task_args(task.task_args)
    for repair in repairs:
        logger.warning(
            "[agent-task-worker] 参数已纠正 task_id=%s field=%s %s -> %s (%s)",
            task.task_id,
            repair.field,
            repair.original,
            repair.repaired,
            repair.reason,
        )

    result = await execute_task(
        task.task_type,
        args,
        task_id=task.task_id,
        checkpoint_key=task.task_id,
        user_id=task.owner_id,
        session_id=task.session_id,
    )
    if repairs and isinstance(result, dict):
        result.setdefault("arg_repairs", [r.as_dict() for r in repairs])
    return result


class AgentTaskWorker:
    """领取-执行-续租-收尾-巡检的闭环。不依赖 API 进程存活。"""

    def __init__(
        self,
        store: AgentTaskStore | None = None,
        executor: Executor | None = None,
        *,
        worker_id: str | None = None,
        lease_seconds: int = DEFAULT_LEASE_SECONDS,
        heartbeat_interval: float | None = None,
        poll_interval: float = 1.0,
    ) -> None:
        self._store = store if store is not None else agent_task_store
        self._executor: Executor = executor or execute_by_registry
        self._worker_id = worker_id or default_worker_id()
        self._lease_seconds = max(1, int(lease_seconds))
        # 默认三分之一个租约续一次:留足两次重试窗口,不会因为一次抖动就被判失联
        self._heartbeat_interval = float(
            heartbeat_interval or max(5, self._lease_seconds // 3)
        )
        self._poll_interval = max(0.1, float(poll_interval))
        self.stats: dict[str, int] = {
            "claimed": 0, "succeeded": 0, "failed": 0, "cancelled": 0,
            "lease_lost": 0, "timeout": 0, "retried": 0, "skip_disk_pressure": 0,
        }
        # 磁盘不足连续跳过的轮数,只用于日志节流,不进 stats(不进是因为
        # 它每秒涨一格,做成计数器只会把指标噪声放大)
        self._disk_skips: int = 0

    @property
    def worker_id(self) -> str:
        return self._worker_id

    # ---------------- 单轮 ----------------

    async def run_once(self) -> AgentTask | None:
        """领一枚并执行完;队列空返回 None(调用方决定睡多久)。"""
        # 磁盘水位不足就不领新活(2026-12-01 存储韧性刀)。
        # 只拦"领取"、不拦"在手任务":已经领下并持有租约的照常跑完 ——
        # 磁盘一紧就把写到一半的任务丢掉,比不领新的更坏。
        disk = disk_state(quiet=True)
        if not disk["ok"]:
            self.stats["skip_disk_pressure"] += 1
            self._disk_skips += 1
            # 轮询每秒一次,不能每次都打:首次立刻报,之后每 60 次报一条
            if self._disk_skips == 1 or self._disk_skips % 60 == 0:
                logger.error(
                    "[agent-task-worker] 磁盘水位不足,暂停领取新任务(累计跳过 %s 轮) %s",
                    self._disk_skips, describe(disk),
                )
            return None
        # 过了守卫就说明水位已恢复,跳过计数在这里清零 ——
        # 必须放在领取之前:若放在"领到任务之后",队列恰好为空时计数会一直挂着,
        # 下次再遇磁盘紧张,告警节流窗口从旧值续算,第一条告警直接被吞掉。
        self._disk_skips = 0
        task = await self._store.claim_next(
            worker_id=self._worker_id, lease_seconds=self._lease_seconds
        )
        if task is None:
            return None
        self.stats["claimed"] += 1
        logger.info(
            "[agent-task-worker] 领取 task_id=%s type=%s attempt=%s",
            task.task_id, task.task_type, task.attempt,
        )
        await self._execute(task)
        return task

    async def _execute(self, task: AgentTask) -> None:
        """执行一枚任务:执行体与心跳并行,谁先出结果谁说了算。"""
        lease_state: dict[str, bool] = {"lost": False}
        exec_task = asyncio.create_task(self._run_executor(task))
        hb_task = asyncio.create_task(
            self._heartbeat_loop(task, exec_task, lease_state)
        )
        try:
            result = await exec_task
        except asyncio.CancelledError:
            if lease_state["lost"]:
                # 已被回收/换手:不写终态,CAS 本来也会失败
                self.stats["lease_lost"] += 1
                logger.warning(
                    "[agent-task-worker] 租约丢失已停手 task_id=%s worker=%s",
                    task.task_id, self._worker_id,
                )
                return
            self.stats["cancelled"] += 1
            await self._finish_safely(
                task, TASK_CANCELLED, error_code="WORKER_CANCELLED",
                error_message="worker 被停止",
            )
            return
        except TimeoutError as exc:
            # 超时以前直接判死。现在按"临时性故障"处置:卡住的多半是外部依赖慢,
            # 换一轮跑有实质概率过;但次数用尽仍然判死,不会卡在队列里空转。
            logger.warning(
                "[agent-task-worker] 执行超时 task_id=%s timeout_s=%s",
                task.task_id, task_timeout_seconds(task),
            )
            await self._settle_failure(
                task,
                verdict=classify_timeout(timeout_seconds=task_timeout_seconds(task)),
                terminal_state=TASK_TIMEOUT,
                detail=str(exc)[:300] or "任务超时",
            )
            return
        except Exception as exc:  # noqa: BLE001 - 执行体任何异常都要有去处,不能留僵尸
            logger.exception(
                "[agent-task-worker] 执行失败 task_id=%s", task.task_id
            )
            await self._settle_failure(
                task,
                verdict=classify_exception(exc),
                terminal_state=TASK_FAILED,
                detail=f"{type(exc).__name__}: {exc}"[:300],
            )
            return
        else:
            if lease_state["lost"]:
                self.stats["lease_lost"] += 1
                return
            ok = await self._finish_safely(task, TASK_SUCCEEDED, result=result)
            if ok:
                self.stats["succeeded"] += 1
            else:
                logger.warning(
                    "[agent-task-worker] 收尾回执过期,不计成功 task_id=%s", task.task_id
                )
        finally:
            hb_task.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await hb_task

    async def _run_executor(self, task: AgentTask) -> dict[str, Any]:
        # 超时必须有上限:只靠心跳续租的话,一个卡死的执行体会把任务钉在 running
        # 永不回收 —— 那是"七天二十四"最隐蔽的假象。上限来自 budget.timeout_s。
        try:
            raw_result = await asyncio.wait_for(
                self._executor(task), timeout=task_timeout_seconds(task)
            )
        except TimeoutError:
            raise
        result = raw_result
        if not isinstance(result, dict):
            # 执行器返回非 dict 时包一层,不丢结果也不假定形状
            return {"output": result}
        return result

    async def _heartbeat_loop(
        self,
        task: AgentTask,
        exec_task: asyncio.Task[Any],
        lease_state: dict[str, bool],
    ) -> None:
        """持续续租;续不上就中止执行体。"""
        while True:
            await asyncio.sleep(self._heartbeat_interval)
            try:
                held = await self._store.heartbeat(
                    task_id=task.task_id,
                    worker_id=self._worker_id,
                    lease_seconds=self._lease_seconds,
                )
            except Exception:  # noqa: BLE001 - 续租抖动不立刻判死,下一轮再试
                logger.warning(
                    "[agent-task-worker] 续租异常 task_id=%s,下一轮重试", task.task_id,
                    exc_info=True,
                )
                continue
            if not held:
                lease_state["lost"] = True
                exec_task.cancel()
                return

    async def _finish_safely(
        self,
        task: AgentTask,
        state: str,
        *,
        result: dict[str, Any] | None = None,
        error_code: str | None = None,
        error_message: str | None = None,
    ) -> bool:
        """收尾失败不抛给调用方(但也不谎报成功),返回 CAS 是否命中。"""
        try:
            return await self._store.finish(
                task_id=task.task_id,
                worker_id=self._worker_id,
                state=state,
                result=result,
                error_code=error_code,
                error_message=error_message,
            )
        except Exception:  # noqa: BLE001
            logger.exception(
                "[agent-task-worker] 收尾写库失败 task_id=%s state=%s",
                task.task_id, state,
            )
            return False

    async def _settle_failure(
        self,
        task: AgentTask,
        *,
        verdict: FailureVerdict,
        terminal_state: str,
        detail: str,
    ) -> None:
        """一次失败只有两个去处:可重试且有剩余次数 ⇒ 回队列;其余一律落终态。

        为什么把判定与收尾收在一处:分开写时最容易出的两个 bug 恰好互为镜像 ——
        "判了可重试但忘了查次数"会让任务在队列里无限打转;"落了终态但忘了记账"
        会让 stats 与库里对不上。这里两个分支各自只有一条出口。
        """
        if verdict.retryable:
            requeued: AgentTask | None = None
            try:
                requeued = await self._store.retry_failure(
                    task_id=task.task_id,
                    worker_id=self._worker_id,
                    error_code=verdict.error_code,
                    error_message=(detail or verdict.reason)[:500],
                )
            except Exception:  # noqa: BLE001 - 退队列本身失败绝不能把任务留成僵尸
                logger.exception(
                    "[agent-task-worker] 退回队列失败,改落终态 task_id=%s", task.task_id
                )
            if requeued is not None:
                self.stats["retried"] += 1
                logger.warning(
                    "[agent-task-worker] 可重试失败已回队列 task_id=%s attempt=%s/%s "
                    "code=%s 归因=%s",
                    task.task_id, task.attempt, task.max_attempts,
                    verdict.error_code, verdict.reason,
                )
                return
            # 走到这里 = 次数用尽或已被换手,必须落终态,不能让它悬着等下一轮
            logger.warning(
                "[agent-task-worker] 可重试失败但未退回(次数用尽或已换手),按终态收尾 "
                "task_id=%s attempt=%s/%s",
                task.task_id, task.attempt, task.max_attempts,
            )

        if terminal_state == TASK_TIMEOUT:
            self.stats["timeout"] += 1
        else:
            self.stats["failed"] += 1
        # 归因写进 error_message 而不是丢掉:后来查这条 failed 的任务时,
        # 要能一眼看出"为什么没再试",而不是只留一个异常类名。
        message = f"{detail or '执行失败'} ｜归因: {verdict.reason}"
        await self._finish_safely(
            task,
            terminal_state,
            error_code=verdict.error_code,
            error_message=message[:500],
        )

    # ---------------- 巡检 ----------------

    async def reap_once(self) -> dict[str, int]:
        """回收租约过期的任务:还有次数就回队列,次数用尽判死。"""
        orphans = await self._store.reap_orphans()
        requeued = exhausted = 0
        for task in orphans:
            if await self._store.requeue(task.task_id):
                requeued += 1
                continue
            if await self._store.exhaust(task.task_id):
                exhausted += 1
        if orphans:
            logger.warning(
                "[agent-task-worker] 巡检回收 %d 枚(重投 %d / 判死 %d)",
                len(orphans), requeued, exhausted,
            )
        return {"orphaned": len(orphans), "requeued": requeued, "exhausted": exhausted}

    # ---------------- 常驻 ----------------

    async def run_forever(self, stop_event: asyncio.Event | None = None) -> None:
        """常驻循环:有活就干,没活就巡检 + 睡一会。"""
        stop = stop_event or asyncio.Event()
        logger.info("[agent-task-worker] 启动 worker=%s", self._worker_id)
        try:
            while not stop.is_set():
                try:
                    task = await self.run_once()
                except Exception:  # noqa: BLE001 - 领取异常不退出常驻,睡后重试
                    logger.exception("[agent-task-worker] 领取失败,稍后重试")
                    task = None
                if task is None:
                    try:
                        await self.reap_once()
                    except Exception:  # noqa: BLE001
                        logger.exception("[agent-task-worker] 巡检失败")
                    with contextlib.suppress(TimeoutError):
                        await asyncio.wait_for(
                            stop.wait(), timeout=self._poll_interval
                        )
        finally:
            logger.info(
                "[agent-task-worker] 退出 worker=%s stats=%s",
                self._worker_id, self.stats,
            )


def build_worker_from_env() -> AgentTaskWorker:
    """按环境变量构造一个 worker(供独立进程入口调用)。"""
    lease = int(os.environ.get("AGENT_TASK_LEASE_SECONDS", DEFAULT_LEASE_SECONDS))
    poll = float(os.environ.get("AGENT_TASK_POLL_INTERVAL", "1.0"))
    return AgentTaskWorker(
        worker_id=os.environ.get("AGENT_TASK_WORKER_ID") or None,
        lease_seconds=lease,
        poll_interval=poll,
    )


__test__ = {
    "AgentTaskWorker": AgentTaskWorker,
    "execute_by_registry": execute_by_registry,
    "default_worker_id": default_worker_id,
    "task_timeout_seconds": task_timeout_seconds,
    "loop_supports_subprocess": loop_supports_subprocess,
    "SUBPROCESS_TASK_TYPES": SUBPROCESS_TASK_TYPES,
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
