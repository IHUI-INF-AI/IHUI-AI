# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type"

"""云端执行器入口（总管 `agent_ops.dispatch(executionTarget=cloud)` 的落点）。

这不是一个公开 API：只接受内部服务票；`CLOUD_EXECUTOR_ENABLED=true` 才挂载执行面。
远端强制把 `executionTarget` 改回 `local`，防止 A 云把任务再转给 B 云形成递归。
"""

from __future__ import annotations

import os
from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from ...core.internal_secret_auth import (
    INTERNAL_TICKET_HEADER,
    TicketRejected,
    verify_internal_ticket,
)

router = APIRouter()


class RemoteDispatchRequest(BaseModel):
    payload: dict[str, Any] = Field(..., description="与 agent_ops.dispatch 相同的入参")
    ownerUserId: str | None = Field(None, description="透传提示；身份以内部票主体为准")
    masterSessionId: str | None = None


def _enabled() -> bool:
    return os.environ.get("CLOUD_EXECUTOR_ENABLED", "").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }


async def _authenticate(request: Request) -> tuple[str | None, dict[str, Any] | None]:
    """只认 `master-cloud-dispatch` 内部票；普通用户 JWT 不能当云端执行凭据。"""
    raw = request.headers.get(INTERNAL_TICKET_HEADER)
    if not raw:
        return None, {
            "code": 401,
            "message": "云端执行器只接受内部服务票",
            "errorCode": "CLOUD_EXECUTOR_UNAUTHORIZED",
        }
    try:
        user_id = await verify_internal_ticket(raw, "master-cloud-dispatch")
    except TicketRejected:
        return None, {
            "code": 401,
            "message": "云端执行票据无效或已使用",
            "errorCode": "CLOUD_EXECUTOR_UNAUTHORIZED",
        }
    return user_id, None


@router.post("/remote-dispatch")
async def remote_dispatch(req: RemoteDispatchRequest, request: Request) -> dict[str, Any]:
    if not _enabled():
        return {
            "code": 403,
            "message": "云端执行器未启用（CLOUD_EXECUTOR_ENABLED=false）",
            "errorCode": "CLOUD_EXECUTOR_DISABLED",
        }
    user_id, deny = await _authenticate(request)
    if deny:
        return deny
    payload = dict(req.payload or {})
    payload["action"] = "dispatch"
    # 防递归：远端只能在本机执行；云端再往云端转会形成无界转发。
    payload["executionTarget"] = "local"

    from ...services.master_tools.ops import AgentOpsTool

    tool = AgentOpsTool()
    envelope = await tool.handle(
        payload,
        user_id=user_id,
        master_session_id=req.masterSessionId,
    )
    if not envelope.get("ok"):
        error = envelope.get("error") or {}
        return {
            "code": 400,
            "message": str(error.get("message") or "云端执行失败"),
            "errorCode": str(error.get("code") or "CLOUD_EXECUTOR_ERROR"),
            "data": {"details": error.get("details") or {}},
        }
    return {"code": 0, "message": "ok", "data": envelope.get("data")}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
