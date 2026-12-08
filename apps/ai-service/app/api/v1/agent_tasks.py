# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type"

"""持久任务队列对外入口(挂载在 /api/v1/ai/agent-tasks 前缀;2026-12-01 立)。

为什么非要有这一层:服务内部的 `submit_durable` 再正确,没有 HTTP 门就是"只有冒烟脚本用过"。
上游(api 侧、桌面端、定时任务)要能提交一条"隔天还能查到"的长任务,必须有一个稳定地址。

四条语义,与 services/durable_submit.py 严格同源,本路由零复制判定:
1. 提交只写库立即返回,执行交给常驻 worker——**提交成功不等于跑完**,state 一定是 queued;
2. 存储不可用返回 503 + durable_store_unavailable,不回落内存(不伪装成功);
3. 查询看得到 status/attempt/error_code,失败原因不糊;
4. stats 是队列水位,给健康检查与看板用。

身份纪律:归属型能力,主体只认已验签凭据(内网签名头 / JWT),
不接受明文 X-User-Id;取不到身份直接 401,与 knowledge_write 同一把尺子。
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, Field

from ...core.inbound_identity import inbound_actor_or_401
from ...services.durable_submit import (
    cancel_durable,
    durable_stats,
    get_durable,
    list_durable,
    submit_durable,
)
from ...services.task_executors import supported_task_types

router = APIRouter()


class SubmitTaskRequest(BaseModel):
    """一张可序列化的任务单据。参数必须能 JSON 化,worker 才认得。"""

    task_type: str = Field(..., min_length=1, max_length=64)
    arguments: dict[str, Any] = Field(default_factory=dict)
    goal: str | None = Field(default=None, max_length=2000)
    session_id: str | None = Field(default=None, max_length=128)
    priority: int = Field(default=0, ge=-100, le=100)
    max_attempts: int = Field(default=3, ge=1, le=10)
    timeout_s: float = Field(default=300.0, gt=0, le=86400)


def _actor(request: Request) -> tuple[str | None, dict[str, Any]]:
    return inbound_actor_or_401(request)


@router.post("")
async def submit_task(req: SubmitTaskRequest, request: Request) -> dict[str, Any]:
    """提交一条持久任务。返回 task_id 后即可用 GET 查它,不依赖当前连接。"""
    user_id, deny = _actor(request)
    if deny:
        return deny

    out = await submit_durable(
        req.task_type,
        req.arguments,
        owner_id=user_id,
        session_id=req.session_id,
        goal=req.goal,
        priority=req.priority,
        max_attempts=req.max_attempts,
        timeout_s=req.timeout_s,
    )

    error = out.get("error")
    if error == "unsupported_task_type":
        return {
            "code": 422,
            "message": "任务类型不受支持",
            "data": {**out, "supported": supported_task_types()},
        }
    if error == "durable_store_unavailable":
        # 明确失败:队列没落地就绝不假装提交成功
        return {"code": 503, "message": "持久任务队列不可用", "data": out}
    return {"code": 0, "message": "queued", "data": out}


@router.get("/stats")
async def queue_stats(request: Request) -> dict[str, Any]:
    """队列水位(各状态计数)。放在 /{task_id} 之前注册,否则会被当成一个名为 stats 的任务。"""
    user_id, deny = _actor(request)
    if deny:
        return deny
    try:
        stats = await durable_stats()
    except Exception as exc:  # noqa: BLE001 - 存储不可用要给人看得懂的原因
        return {
            "code": 503,
            "message": "持久任务队列不可用",
            "data": {"error": "durable_store_unavailable", "detail": str(exc)},
        }
    return {"code": 0, "message": "ok", "data": stats}


@router.get("")
async def list_tasks(
    request: Request,
    limit: int = Query(default=50, ge=1, le=200),
) -> dict[str, Any]:
    """列出当前主体的持久任务(新的在前)。"""
    user_id, deny = _actor(request)
    if deny:
        return deny
    try:
        tasks = await list_durable(user_id, limit=limit)
    except Exception as exc:  # noqa: BLE001
        return {
            "code": 503,
            "message": "持久任务队列不可用",
            "data": {"error": "durable_store_unavailable", "detail": str(exc)},
        }
    return {"code": 0, "message": "ok", "data": {"tasks": tasks, "count": len(tasks)}}


@router.get("/{task_id}")
async def get_task(task_id: str, request: Request) -> dict[str, Any]:
    """按 task_id 查一条任务。不存在返回 404,不返回空壳。"""
    user_id, deny = _actor(request)
    if deny:
        return deny
    try:
        task = await get_durable(task_id)
    except Exception as exc:  # noqa: BLE001
        return {
            "code": 503,
            "message": "持久任务队列不可用",
            "data": {"error": "durable_store_unavailable", "detail": str(exc)},
        }
    if task is None:
        return {"code": 404, "message": "任务不存在", "data": None}
    # 只看自己的单子:别人的 task_id 不该被拿来当"查得到=存在"的探针
    if task.get("owner_id") != user_id:
        return {"code": 404, "message": "任务不存在", "data": None}
    return {"code": 0, "message": task.get("state", ""), "data": task}


@router.post("/{task_id}/cancel")
async def cancel_task(
    task_id: str,
    request: Request,
    reason: str = Query(default="", max_length=300),
) -> dict[str, Any]:
    """撤回一条还没结束的持久任务(2026-12-01 撤销刀)。

    三种"撤不动"必须给不同的码,不能一律 200:
      · 没这枚 / 不是你的  → 404,与 get_task 同口径,不拿 task_id 当存在性探针
      · 已经是终态        → 409

    撤销对 running 的任务同样生效:状态一改,worker 下一次续租就续不上,
    心跳循环判「租约丢失」并掐掉执行体——不需要单独的"停止"信号通道。
    """
    user_id, deny = _actor(request)
    if deny:
        return deny
    try:
        out = await cancel_durable(task_id, owner_id=user_id, reason=reason)
    except Exception as exc:  # noqa: BLE001 - 存储不可用要给人看得懂的原因
        return {
            "code": 503,
            "message": "持久任务队列不可用",
            "data": {"error": "durable_store_unavailable", "detail": str(exc)},
        }
    if out.get("cancelled"):
        return {"code": 0, "message": "cancelled", "data": out}
    if out.get("reason") in {"not_found", "owner_mismatch"}:
        return {"code": 404, "message": "任务不存在", "data": None}
    return {"code": 409, "message": "任务已结束,无法撤回", "data": out}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
