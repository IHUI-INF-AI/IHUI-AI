# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""durable_submit 单测(2026-12-01)。

不连库:存储换内存假体,断言"提交参数落对、失败不伪装成功、查询透传"三条。
"""

from __future__ import annotations

from datetime import UTC, datetime

import app.services.durable_submit as m
from app.services.agent_task_store import TASK_QUEUED, AgentTask, TaskStoreUnavailable


class _FakeStore:
    def __init__(self) -> None:
        self.enqueue_kwargs: dict | None = None
        self.task: AgentTask | None = None
        self.raise_on_enqueue: Exception | None = None

    async def enqueue(self, **kwargs) -> AgentTask:
        if self.raise_on_enqueue is not None:
            raise self.raise_on_enqueue
        self.enqueue_kwargs = kwargs
        self.task = AgentTask(
            task_id=kwargs.get("task_id") or "t-new",
            owner_id=kwargs["owner_id"],
            goal=kwargs["goal"],
            session_id=kwargs.get("session_id"),
            task_type=kwargs.get("task_type"),
            task_args=kwargs.get("task_args"),
            budget=kwargs.get("budget"),
            priority=kwargs.get("priority", 0),
            max_attempts=kwargs.get("max_attempts", 3),
            state=TASK_QUEUED,
        )
        return self.task

    async def get(self, task_id: str):
        return self.task

    async def list_by_owner(self, owner_id: str, limit: int = 50):
        return [self.task] if self.task else []

    async def stats(self):
        return {"queued": 1}

    async def retrying_count(self) -> int:
        return 0


# ---------------- 正常提交 ----------------

async def test_submit_writes_type_args_and_timeout_budget():
    store = _FakeStore()

    result = await m.submit_durable(
        "echo",
        {"message": "你好"},
        owner_id="u-1",
        session_id="s-1",
        priority=5,
        timeout_s=600,
        store=store,
    )

    assert result["durable"] is True
    assert result["state"] == TASK_QUEUED
    assert result["task_type"] == "echo"
    assert result["timeout_s"] == 600.0

    kwargs = store.enqueue_kwargs
    assert kwargs["owner_id"] == "u-1"
    assert kwargs["task_type"] == "echo"
    assert kwargs["task_args"] == {"message": "你好"}
    assert kwargs["budget"] == {"timeout_s": 600.0}   # 执行上限随单据走
    assert kwargs["priority"] == 5


async def test_default_goal_is_readable_summary():
    store = _FakeStore()
    await m.submit_durable("echo", {"message": "hi"}, owner_id="u-1", store=store)
    goal = store.enqueue_kwargs["goal"]
    assert goal.startswith("echo:")
    assert "hi" in goal


async def test_goal_without_args_is_task_type_alone():
    assert m._default_goal("patrol", {}) == "patrol"


async def test_unknown_task_type_is_rejected_before_enqueue():
    store = _FakeStore()

    result = await m.submit_durable("no_such_type", {}, owner_id="u-1", store=store)

    assert result["error"] == "unsupported_task_type"
    assert "echo" in result["supported"]
    assert store.enqueue_kwargs is None          # 绝不先把脏类型写进库


# ---------------- 失败不伪装 ----------------

async def test_store_unavailable_returns_error_not_fake_success():
    store = _FakeStore()
    store.raise_on_enqueue = TaskStoreUnavailable("dsn 未配置")

    result = await m.submit_durable("echo", {}, owner_id="u-1", store=store)

    assert result["error"] == "durable_store_unavailable"
    assert "dsn 未配置" in result["detail"]
    assert "task_id" not in result                # 不伪装成已入队


async def test_timeout_is_floored_at_one_second():
    store = _FakeStore()
    result = await m.submit_durable("echo", {}, owner_id="u-1", timeout_s=0, store=store)
    assert result["timeout_s"] == 1.0
    assert store.enqueue_kwargs["budget"] == {"timeout_s": 1.0}


async def test_max_attempts_floored_at_one():
    store = _FakeStore()
    result = await m.submit_durable("echo", {}, owner_id="u-1", max_attempts=0, store=store)
    assert result["max_attempts"] == 1


# ---------------- 查询透传 ----------------

async def test_get_durable_returns_dict_or_none():
    store = _FakeStore()
    await m.submit_durable("echo", {}, owner_id="u-1", store=store)
    got = await m.get_durable("t-new", store=store)
    assert got is not None and got["task_id"] == "t-new"

    store.task = None
    assert await m.get_durable("missing", store=store) is None


async def test_list_durable_and_stats_pass_through():
    store = _FakeStore()
    await m.submit_durable("echo", {}, owner_id="u-1", store=store)
    rows = await m.list_durable("u-1", limit=10, store=store)
    assert len(rows) == 1 and rows[0]["owner_id"] == "u-1"
    # 水位 = 状态计数 + 重试中计数(后者是横切面,不是一种状态)
    assert await m.durable_stats(store=store) == {"queued": 1, "retrying": 0}


async def test_durable_stats_degrades_when_retrying_count_fails():
    # 附加指标读不到时不能把主水位带崩,也不能伪装成 0 —— 用 -1 明示"没量到"
    class _Broken(_FakeStore):
        async def retrying_count(self) -> int:
            raise RuntimeError("库连接断了")

    store = _Broken()
    stats = await m.durable_stats(store=store)
    assert stats["queued"] == 1
    assert stats["retrying"] == -1


async def test_deadline_is_forwarded():
    store = _FakeStore()
    when = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)
    await m.submit_durable("echo", {}, owner_id="u-1", deadline=when, store=store)
    assert store.enqueue_kwargs["deadline"] == when
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
