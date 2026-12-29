# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""持久化任务提交入口(2026-12-01 立,7×24 交付第三刀)。

它补的是最关键的缺口:
`background_tasks.submit()` 的注册表是**进程内字典**,进程一退,运行中的任务全部蒸发;
它的并发上限满了还会**直接拒绝**(too_many_background_tasks),连排队都不会。

本模块把"提交"改成两段:写一行 `agent_tasks` 就返回,真正的执行交给常驻 worker。
于是三条语义成立:
1. **进程死任务不死**:单据在 PG,谁来都能领;API 进程重启不影响已入队任务。
2. **超上限不拒绝只排队**:队列在库里,天然排队;并发上限只约束 worker 手里同时几个。
3. **提交即持久**:返回的 task_id 可以隔天再查,不是"只在这次对话里算数"。

不做的事(刻意留白):
- 不做内存回落。存储不可用就明确报错(durable_store_unavailable),绝不伪装成
  "提交成功但其实在内存里跑"——那是把可靠性问题藏起来,比直接失败更坏。
- 不做取消。取消需要 CAS 改状态 + 让 worker 感知,单独立一刀(见 store 的
  finish/waiting_approval 已经预留了状态位),不混在这刀里半生不熟地交付。
"""

from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Any

from .agent_task_store import (
    DEFAULT_MAX_ATTEMPTS,
    DEFAULT_TASK_TIMEOUT_SECONDS,
    TASK_QUEUED,
    AgentTask,
    AgentTaskStore,
    TaskStoreUnavailable,
    agent_task_store,
)
from .storage_guard import describe, disk_state

logger = logging.getLogger(__name__)


def _supported_types() -> list[str]:
    """当前可执行的任务类型。延迟导入以避免与执行器模块形成循环。"""
    from .task_executors import supported_task_types

    return supported_task_types()


def _default_goal(task_type: str, arguments: dict[str, Any]) -> str:
    """没给目标时用类型 + 参数摘要拼一个人看得懂的单据标题。"""
    try:
        tail = json.dumps(arguments, ensure_ascii=False, sort_keys=True)
    except (TypeError, ValueError):
        tail = str(arguments)
    if len(tail) > 120:
        tail = tail[:117] + "..."
    return f"{task_type}: {tail}" if tail and tail != "{}" else task_type


async def submit_durable(
    task_type: str,
    arguments: dict[str, Any] | None = None,
    *,
    owner_id: str,
    session_id: str | None = None,
    goal: str | None = None,
    priority: int = 0,
    max_attempts: int = DEFAULT_MAX_ATTEMPTS,
    timeout_s: float = DEFAULT_TASK_TIMEOUT_SECONDS,
    deadline: datetime | None = None,
    task_id: str | None = None,
    store: AgentTaskStore | None = None,
) -> dict[str, Any]:
    """把一个可序列化的任务写进持久队列,立即返回。不在这里执行。

    Returns:
        dict: 成功 `{"task_id", "state": "queued", "durable": True, "task_type", ...}`;
              类型不支持 `{"error": "unsupported_task_type", "supported": [...]}`;
              存储不可用 `{"error": "durable_store_unavailable", "detail": "..."}`;
              磁盘不足 `{"error": "insufficient_disk", "free_gb": ..., "min_free_gb": ...}`。
    """
    args = dict(arguments or {})
    supported = _supported_types()
    if task_type not in supported:
        logger.warning("[durable-submit] 未知任务类型 task_type=%s", task_type)
        return {
            "error": "unsupported_task_type",
            "task_type": task_type,
            "supported": supported,
        }

    target = store if store is not None else agent_task_store
    timeout_value = max(1.0, float(timeout_s))

    # 磁盘水位前置检查(2026-12-01 存储韧性刀)。
    # 放在"类型已确认"之后、"写库"之前:类型错属于调用方错误,先报它更直接;
    # 而写库本身要落 WAL,正是会被 ENOSPC 打死的那一步,必须在它前面拦。
    # 量不到水位时 disk_state 返回 ok=True,不会因为一次读盘抖动误伤提交。
    disk = disk_state()
    if not disk["ok"]:
        detail = describe(disk)
        logger.error("[durable-submit] 磁盘水位不足,拒绝入队: %s", detail)
        return {
            "error": "insufficient_disk",
            "detail": detail,
            "free_gb": disk["free_gb"],
            "min_free_gb": disk["min_free_gb"],
        }

    try:
        task = await target.enqueue(
            owner_id=owner_id,
            goal=goal or _default_goal(task_type, args),
            session_id=session_id,
            task_type=task_type,
            task_args=args,
            # 执行上限随单据走:worker 领取后按这个值掐表,不依赖进程内默认
            budget={"timeout_s": timeout_value},
            priority=priority,
            max_attempts=max(1, int(max_attempts)),
            deadline=deadline,
            task_id=task_id,
        )
    except TaskStoreUnavailable as exc:
        # 明确失败,不回落内存 —— 见模块说明"不做的事"
        logger.error("[durable-submit] 持久队列不可用: %s", exc)
        return {"error": "durable_store_unavailable", "detail": str(exc)}

    logger.info(
        "[durable-submit] 已入队 task_id=%s type=%s owner=%s priority=%s",
        task.task_id, task_type, owner_id, priority,
    )
    return {
        "task_id": task.task_id,
        "state": task.state or TASK_QUEUED,
        "durable": True,
        "task_type": task_type,
        "timeout_s": timeout_value,
        "max_attempts": task.max_attempts,
    }


async def get_durable(
    task_id: str, *, store: AgentTaskStore | None = None
) -> dict[str, Any] | None:
    """按 task_id 查一枚持久任务;不存在返回 None,存储不可用向上抛。"""
    target = store if store is not None else agent_task_store
    task: AgentTask | None = await target.get(task_id)
    return task.to_dict() if task is not None else None


async def list_durable(
    owner_id: str, *, limit: int = 50, store: AgentTaskStore | None = None
) -> list[dict[str, Any]]:
    """按归属人列出最近的持久任务(新的在前)。"""
    target = store if store is not None else agent_task_store
    tasks = await target.list_by_owner(owner_id, limit=max(1, int(limit)))
    return [task.to_dict() for task in tasks]


async def cancel_durable(
    task_id: str,
    *,
    owner_id: str | None = None,
    reason: str = "",
    store: AgentTaskStore | None = None,
) -> dict[str, Any]:
    """撤一枚持久任务(2026-12-01 撤销刀)。

    `owner_id` 传空表示内部/运维通道,不校验归属;给了值就只允许撤自己的活。

    返回四种结果,必须分得清,否则调用方会把"撤不动"误当"撤成功":
      · cancelled=True                     —— 真撤了
      · reason=not_found                   —— 库里没这枚
      · reason=owner_mismatch              —— 有这枚,但不是你的
      · reason=not_cancellable             —— 有这枚也是你的,但已经是终态

    为什么先 get 再 cancel:store 的 CAS 把"不存在"和"归属人不符"吞成同一个
    None,对外就分不清是越权还是没这活。两句话换一个明确的三态,值。
    """
    target = store if store is not None else agent_task_store
    existing: AgentTask | None = await target.get(task_id)
    if existing is None:
        return {"cancelled": False, "task_id": task_id, "reason": "not_found"}
    if owner_id is not None and existing.owner_id != owner_id:
        return {"cancelled": False, "task_id": task_id, "reason": "owner_mismatch"}
    cancelled: AgentTask | None = await target.cancel(
        task_id, owner_id=owner_id, reason=reason
    )
    if cancelled is None:
        return {
            "cancelled": False,
            "task_id": task_id,
            "reason": "not_cancellable",
            "state": existing.state,
        }
    return {
        "cancelled": True,
        "task_id": cancelled.task_id,
        "state": cancelled.state,
    }


async def durable_stats(*, store: AgentTaskStore | None = None) -> dict[str, int]:
    """按状态统计队列水位(供健康检查与看板用)。

    2026-12-01 第三刀追加 `retrying`:重试中的任务状态仍是 queued/running,
    只看状态计数看不出"有活在反复试"。这个数单独量,不混进状态封闭集。
    """
    target = store if store is not None else agent_task_store
    counts = await target.stats()
    try:
        counts["retrying"] = await target.retrying_count()
    except Exception:  # noqa: BLE001 - 水位读数不能因为附加指标把主指标带崩
        counts["retrying"] = -1
    return counts


__test__ = {
    "submit_durable": submit_durable,
    "get_durable": get_durable,
    "list_durable": list_durable,
    "cancel_durable": cancel_durable,
    "durable_stats": durable_stats,
    "_default_goal": _default_goal,
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
