# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""agent_task_worker 单测(2026-12-01)。

测试隔离(AGENTS §5):不连库、不起真执行器;存储换成内存假体,
断言的是"租约丢即停手 / 异常必落终态 / 收尾 CAS 失败不计成功"这三条语义。
"""

from __future__ import annotations

import asyncio

import pytest

import app.services.agent_task_worker as w
from app.services.agent_task_store import TASK_QUEUED, AgentTask


def _task(task_id: str = "t-1", **overrides) -> AgentTask:
    base = {
        "task_id": task_id,
        "owner_id": "u-1",
        "goal": "整理资料出一份报告",
        "session_id": "s-1",
        "state": TASK_QUEUED,
        "attempt": 0,
        "max_attempts": 3,
        "task_type": "echo",
        "task_args": {"message": "ok"},
    }
    base.update(overrides)
    return AgentTask(**base)


class _FakeStore:
    """内存版任务存储(只实现 worker 用到的 6 个方法)。"""

    def __init__(self, queued: list[AgentTask] | None = None) -> None:
        self.queued = list(queued or [])
        self.orphans: list[AgentTask] = []
        self.finished: list[dict] = []
        self.heartbeats = 0
        self.lose_after: int | None = None
        self.finish_result = True
        self.requeue_result = True
        self.exhaust_result = True
        # 第二期第一刀:失败归因后的退回通道
        self.retried: list[dict] = []
        self.retry_result = True
        self.retry_raises: Exception | None = None

    async def claim_next(self, *, worker_id: str, lease_seconds: int):
        if not self.queued:
            return None
        task = self.queued.pop(0)
        task.state = "running"
        task.lease_owner = worker_id
        return task

    async def heartbeat(self, *, task_id: str, worker_id: str, lease_seconds: int) -> bool:
        self.heartbeats += 1
        return not (
            self.lose_after is not None and self.heartbeats >= self.lose_after
        )

    async def finish(self, *, task_id, worker_id, state, result=None,
                     error_code=None, error_message=None) -> bool:
        self.finished.append({
            "task_id": task_id, "state": state, "result": result,
            "error_code": error_code, "error_message": error_message,
        })
        return self.finish_result

    async def reap_orphans(self) -> list[AgentTask]:
        return list(self.orphans)

    async def requeue(self, task_id: str):
        return _task(task_id) if self.requeue_result else None

    async def exhaust(self, task_id: str, *, error_code="", error_message="") -> bool:
        return self.exhaust_result

    async def retry_failure(self, *, task_id, worker_id, error_code, error_message):
        self.retried.append({
            "task_id": task_id, "worker_id": worker_id,
            "error_code": error_code, "error_message": error_message,
        })
        if self.retry_raises is not None:
            raise self.retry_raises
        return _task(task_id) if self.retry_result else None


# ---------------- 正常路径 ----------------

async def test_run_once_executes_and_finishes_succeeded():
    store = _FakeStore([_task()])
    seen: list[AgentTask] = []

    async def executor(task: AgentTask) -> dict:
        seen.append(task)
        return {"artifact": "https://x/report.md"}

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    task = await worker.run_once()

    assert task is not None and task.task_id == "t-1"
    assert seen and seen[0].task_id == "t-1"
    assert store.finished[0]["state"] == "succeeded"
    assert store.finished[0]["result"] == {"artifact": "https://x/report.md"}
    assert worker.stats["claimed"] == 1 and worker.stats["succeeded"] == 1


async def test_run_once_returns_none_on_empty_queue():
    worker = w.AgentTaskWorker(_FakeStore(), lambda t: None, heartbeat_interval=0.01)
    assert await worker.run_once() is None


async def test_non_dict_result_is_wrapped_not_lost():
    store = _FakeStore([_task()])

    async def executor(task: AgentTask):
        return "纯文本产物"

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    await worker.run_once()
    assert store.finished[0]["result"] == {"output": "纯文本产物"}


# ---------------- 失败路径 ----------------

async def test_permanent_executor_error_lands_failed_terminal_state():
    # 换成 ValueError(参数类)而不是 RuntimeError:后者由分类器判为可重试、会先回队列,
    # 本条要验的是"**永久类**错误必落终态、不留僵尸"这个不变量,不是"任何异常都落终态"。
    store = _FakeStore([_task()])

    async def executor(task: AgentTask) -> dict:
        raise ValueError("模型返回空内容")

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    await worker.run_once()

    assert store.finished[0]["state"] == "failed"
    assert store.finished[0]["error_code"] == "EXECUTOR_ERROR"
    assert "模型返回空内容" in store.finished[0]["error_message"]
    assert worker.stats["failed"] == 1


async def test_finish_cas_miss_is_not_counted_as_success():
    store = _FakeStore([_task()])
    store.finish_result = False

    async def executor(task: AgentTask) -> dict:
        return {"ok": True}

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    await worker.run_once()

    assert store.finished[0]["state"] == "succeeded"  # 写了,但 CAS 没命中
    assert worker.stats["succeeded"] == 0            # 记账不认它


# ---------------- 租约语义 ----------------

async def test_lease_lost_aborts_and_writes_no_terminal_state():
    store = _FakeStore([_task()])
    store.lose_after = 1

    started = asyncio.Event()

    async def slow_executor(task: AgentTask) -> dict:
        started.set()
        await asyncio.sleep(10)  # 足够长,必然被心跳取消
        return {"never": True}

    worker = w.AgentTaskWorker(store, slow_executor, heartbeat_interval=0.01)
    task = await asyncio.wait_for(worker.run_once(), timeout=5)

    assert started.is_set()
    assert task is not None
    assert store.finished == []                    # 不写终态:已被换手或回收
    assert worker.stats["lease_lost"] == 1


async def test_heartbeat_keeps_renewing_while_long_task_runs():
    store = _FakeStore([_task()])

    async def slow_executor(task: AgentTask) -> dict:
        await asyncio.sleep(0.25)
        return {"ok": True}

    worker = w.AgentTaskWorker(store, slow_executor, heartbeat_interval=0.05)
    await worker.run_once()

    assert store.heartbeats >= 2                   # 长任务期间确实在续租
    assert store.finished[0]["state"] == "succeeded"


async def test_executor_timeout_lands_timeout_terminal_state():
    # 超时现在先走"可重试"退回;这条验的是**次数用尽的那一次**必须落 timeout 终态。
    # 因此显式把 retry_result 关掉,模拟 CAS 不命中(attempt 已到 max_attempts)。
    store = _FakeStore([_task(budget={"timeout_s": 0.2})])
    store.retry_result = False

    async def stuck_executor(task: AgentTask) -> dict:
        await asyncio.sleep(5)          # 远超 budget 上限
        return {"never": True}

    worker = w.AgentTaskWorker(store, stuck_executor, heartbeat_interval=0.01)
    await asyncio.wait_for(worker.run_once(), timeout=3)

    assert store.finished[0]["state"] == "timeout"
    assert store.finished[0]["error_code"] == "TASK_TIMEOUT"
    assert worker.stats["timeout"] == 1
    assert worker.stats["succeeded"] == 0


def test_task_timeout_seconds_reads_budget_and_falls_back():
    assert w.task_timeout_seconds(_task(budget={"timeout_s": 42})) == 42.0
    assert w.task_timeout_seconds(_task(budget=None)) == 300.0
    assert w.task_timeout_seconds(_task(budget={"timeout_s": "bad"})) == 300.0
    assert w.task_timeout_seconds(_task(budget={"timeout_s": 0})) == 1.0


def test_task_timeout_grows_with_attempt_but_never_exceeds_cap():
    # 同一个 300 秒预算,三次重试都是 300 秒 -> 三次全超,白烧 900 秒。
    # 放大让"慢但能成"的任务有机会跑完,封顶防止它长期占住 worker。
    assert w.task_timeout_seconds(_task(budget={"timeout_s": 100}, attempt=1)) == 100.0
    assert w.task_timeout_seconds(_task(budget={"timeout_s": 100}, attempt=2)) == 150.0
    assert w.task_timeout_seconds(_task(budget={"timeout_s": 100}, attempt=3)) == 225.0
    assert w.task_timeout_seconds(_task(budget={"timeout_s": 3000}, attempt=3)) == 3600.0
    # 用户显式给了超过封顶的预算,不能被"封顶"缩短成 3600 —— 那是篡改明确指令
    assert w.task_timeout_seconds(_task(budget={"timeout_s": 86400}, attempt=2)) == 86400.0


# ---------------- 巡检 ----------------

async def test_reap_once_requeues_then_exhausts():
    store = _FakeStore()
    store.orphans = [_task("t-ok", attempt=1), _task("t-dead", attempt=3)]
    store.requeue_result = True

    # 第二枚:requeue 返回 None(次数用尽),走 exhaust
    original = store.requeue

    async def requeue(task_id: str):
        if task_id == "t-dead":
            return None
        return await original(task_id)

    store.requeue = requeue  # type: ignore[method-assign]

    worker = w.AgentTaskWorker(store, lambda t: None, heartbeat_interval=0.01)
    stats = await worker.reap_once()

    assert stats == {"orphaned": 2, "requeued": 1, "exhausted": 1}


async def test_reap_once_no_orphans_is_noop():
    worker = w.AgentTaskWorker(_FakeStore(), lambda t: None, heartbeat_interval=0.01)
    assert await worker.reap_once() == {"orphaned": 0, "requeued": 0, "exhausted": 0}


# ---------------- 默认执行器 ----------------

async def test_registry_executor_requires_task_type():
    with pytest.raises(ValueError):
        await w.execute_by_registry(_task(task_type=None))


async def test_subprocess_type_rejected_when_loop_cannot_spawn(monkeypatch):
    # worker 在 Windows 上跑 Selector(为了 psycopg),它不支持 asyncio 子进程;
    # 这类任务必须在领取时就明确拒绝,而不是执行到一半抛 NotImplementedError
    monkeypatch.setattr(w, "loop_supports_subprocess", lambda: False)
    with pytest.raises(RuntimeError) as ctx:
        await w.execute_by_registry(_task(task_type="long_running_command"))
    assert "不支持" in str(ctx.value)


async def test_subprocess_guard_does_not_block_other_types(monkeypatch):
    monkeypatch.setattr(w, "loop_supports_subprocess", lambda: False)
    # echo 不在子进程清单里,不能被误伤(它要走真正的注册表分派)
    result = await w.execute_by_registry(_task(task_type="echo"))
    assert result["ok"] is True


async def test_worker_id_is_stable_per_instance():
    worker = w.AgentTaskWorker(_FakeStore(), lambda t: None, worker_id="w-test")
    assert worker.worker_id == "w-test"
    assert worker.worker_id == "w-test"


# ---------------- 失败归因与重排(第二期第一刀) ----------------

async def test_retryable_failure_requeues_without_touching_terminal_state():
    store = _FakeStore([_task()])

    async def executor(task: AgentTask) -> dict:
        raise ConnectionError("connection reset by peer")

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    await worker.run_once()

    assert store.finished == []  # 可重试 ⇒ 不落终态
    assert store.retried and store.retried[0]["error_code"] == "EXECUTOR_ERROR_RETRYABLE"
    assert worker.stats["retried"] == 1
    assert worker.stats["failed"] == 0


async def test_permanent_failure_finishes_failed_without_spending_attempts():
    store = _FakeStore([_task()])

    async def executor(task: AgentTask) -> dict:
        raise ValueError("root 参数非法")

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    await worker.run_once()

    assert store.retried == []  # 参数类错误不该浪费重试次数
    assert len(store.finished) == 1
    row = store.finished[0]
    assert row["state"] == "failed"
    assert row["error_code"] == "EXECUTOR_ERROR"
    assert "归因" in row["error_message"]
    assert worker.stats["failed"] == 1


async def test_retryable_failure_with_no_attempts_left_finishes_failed():
    store = _FakeStore([_task()])
    store.retry_result = False  # 模拟 CAS 不命中(次数用尽或已换手)

    async def executor(task: AgentTask) -> dict:
        raise ConnectionError("connection refused")

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    await worker.run_once()

    assert len(store.finished) == 1
    assert store.finished[0]["state"] == "failed"
    assert worker.stats["retried"] == 0
    assert worker.stats["failed"] == 1


async def test_timeout_is_retried_before_giving_up():
    store = _FakeStore([_task()])

    async def executor(task: AgentTask) -> dict:
        raise TimeoutError("模拟外部依赖超时")

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    await worker.run_once()

    assert store.finished == []
    assert store.retried[0]["error_code"] == "TASK_TIMEOUT"
    assert worker.stats["retried"] == 1
    assert worker.stats["timeout"] == 0  # 退回了就不该记成一次超时终态


async def test_timeout_falls_back_to_terminal_when_store_refuses():
    store = _FakeStore([_task()])
    store.retry_result = False

    async def executor(task: AgentTask) -> dict:
        raise TimeoutError("最后一轮仍超时")

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    await worker.run_once()

    assert store.finished[0]["state"] == "timeout"
    assert worker.stats["timeout"] == 1


async def test_store_failure_during_requeue_still_settles_task():
    store = _FakeStore([_task()])
    store.retry_raises = RuntimeError("库连接断了")

    async def executor(task: AgentTask) -> dict:
        raise ConnectionError("connection reset")

    worker = w.AgentTaskWorker(store, executor, heartbeat_interval=0.01)
    await worker.run_once()

    # 退队列本身失败也必须落终态:否则任务停在 running,只有巡检能发现
    assert len(store.finished) == 1
    assert store.finished[0]["state"] == "failed"
    assert worker.stats["failed"] == 1
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
