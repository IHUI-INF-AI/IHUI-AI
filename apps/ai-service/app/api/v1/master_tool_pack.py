# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


"""总管工具包显式 HTTP 面（2027-01-02 Y1-Q4-01 补）。

为什么要有这一层：
    `tool_pack` 的 list/search/schema/call 原本只活在总管对话的 LLM 工具调用面，
    Web 控制台与移动端工作台要做「工具包目录 / 查 schema / 显式调用」只能绕一圈让模型
    理解意图。本层只做鉴权、参数校验与错误码→HTTP 状态映射，目录、包归属、角色门槛与
    调用转发全部复用 `services/master_tools/tool_pack.py` 同一份实现。

鉴权：
    只认请求 principal（JWT/cookie），不接受 body 自报 user_id。
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from ...core.jwt_auth import (
    DEV_ANONYMOUS_PRINCIPAL,
    require_request_user_id,
    resolve_request_role_id,
)
from ...services.master_tools.tool_pack import master_tool_pack

router = APIRouter()


class ToolPackBody(BaseModel):
    """工具包 HTTP 入参：字段与 tool_pack INPUT_SCHEMA 对齐（camelCase 透传会话号）。"""

    action: str = Field(..., min_length=1, max_length=32)
    pack: str | None = Field(default=None, max_length=64)
    query: str | None = Field(default=None, max_length=500)
    tool: str | None = Field(default=None, max_length=128)
    arguments: Any = None
    limit: int | None = Field(default=None, ge=1, le=100)
    sessionId: str | None = Field(default=None, max_length=128)
    masterSessionId: str | None = Field(default=None, max_length=128)


def _status_for_error(code: str) -> int:
    if code == "TOOL_PACK_USER_REQUIRED":
        return 401
    if code in {"TOOL_PACK_ADMIN_REQUIRED", "TOOL_PACK_TOOL_NOT_ALLOWED"}:
        return 403
    if code == "TOOL_PACK_TOOL_NOT_FOUND":
        return 404
    if code == "TOOL_PACK_CALL_FAILED":
        return 502
    return 400


@router.post("/tool-pack")
async def run_master_tool_pack(request: Request, body: ToolPackBody) -> dict[str, Any]:
    """执行 tool_pack 的 list/search/schema/call，与总管工具同一实现。"""
    principal = await require_request_user_id(request)
    user_id = "" if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    arguments: dict[str, Any] = {"action": body.action.strip()}
    if body.pack is not None:
        arguments["pack"] = body.pack
    if body.query is not None:
        arguments["query"] = body.query
    if body.tool is not None:
        arguments["tool"] = body.tool
    if body.arguments is not None:
        arguments["arguments"] = body.arguments
    if body.limit is not None:
        arguments["limit"] = body.limit
    result = await master_tool_pack.handle(
        arguments,
        user_id=user_id,
        user_role=resolve_request_role_id(request),
        session_id=(body.sessionId or "").strip() or None,
        master_session_id=(body.masterSessionId or "").strip() or None,
    )
    if not result.get("ok"):
        error = result.get("error") if isinstance(result.get("error"), dict) else {}
        code = str(error.get("code") or "TOOL_PACK_FAILED")
        message = str(error.get("message") or "工具包操作失败")
        detail: dict[str, Any] = {"code": code, "message": message}
        if isinstance(error.get("details"), dict):
            detail["details"] = error["details"]
        raise HTTPException(status_code=_status_for_error(code), detail=detail)
    return {"code": 0, "message": "ok", "data": result}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
