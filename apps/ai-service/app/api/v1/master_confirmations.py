# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管待拍板队列的显式 HTTP 面（Y1-Q2-01，2027-01-01）。

把总管两段式破坏性动作预检（记忆改写/遗忘、取消定时、删除智能体/团队/角色）
从「只能在对话里等用户下一条文字消息」升级为可列举、可一键确认的待办：
- GET  /api/v1/ai/master/confirmations             列出当前用户待拍板项
- POST /api/v1/ai/master/confirmations/{id}/confirm 核验预检未漂移后执行
- POST /api/v1/ai/master/confirmations/{id}/reject  驳回（不执行并让预检凭证失效）

安全边界：
- 只认请求 principal，不接受 body/query 自带 user_id；
- 确认走 `master_tool_confirmation.confirm_pending`：先重跑预检对比摘要，
  再用受限 ContextVar 令牌执行原预检参数；模型对话永远无法拿到该令牌；
- 预检记录丢失/过期/目标变化一律拒绝，不会退化成「点击即绕过」。
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from ...core.jwt_auth import DEV_ANONYMOUS_PRINCIPAL, require_request_user_id
from ...services.master_tool_confirmation import (
    confirm_pending,
    list_pending_items,
    reject_pending,
)

router = APIRouter()


async def _principal_user_id(request: Request) -> str:
    principal = await require_request_user_id(request)
    return "" if principal == DEV_ANONYMOUS_PRINCIPAL else principal


def _error_response(code: str, message: str, status: int = 409) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"code": status, "message": message, "data": {"errorCode": code}},
    )


@router.get("/confirmations")
async def list_master_confirmations(request: Request) -> dict[str, Any]:
    user_id = await _principal_user_id(request)
    if not user_id:
        return _error_response("CONFIRMATION_LOGIN_REQUIRED", "查看待确认需要先登录", 401)
    items = await list_pending_items(user_id)
    return {"code": 0, "message": "ok", "data": {"items": items, "total": len(items)}}


@router.post("/confirmations/{confirmation_id}/confirm")
async def confirm_master_confirmation(confirmation_id: str, request: Request) -> Any:
    user_id = await _principal_user_id(request)
    if not user_id:
        return _error_response("CONFIRMATION_LOGIN_REQUIRED", "确认操作需要先登录", 401)
    result = await confirm_pending(user_id, confirmation_id)
    if result.get("ok") is True:
        return {"code": 0, "message": "ok", "data": result.get("result") or {}}
    error = result.get("error")
    err = error if isinstance(error, dict) else {}
    code = str(err.get("code") or "CONFIRMATION_FAILED")
    message = str(err.get("message") or "操作未完成")
    if code == "CONFIRMATION_NOT_FOUND":
        return _error_response(code, message, 404)
    if code == "UNAUTHORIZED":
        return _error_response(code, message, 401)
    return _error_response(code, message, 409)


@router.post("/confirmations/{confirmation_id}/reject")
async def reject_master_confirmation(confirmation_id: str, request: Request) -> Any:
    user_id = await _principal_user_id(request)
    if not user_id:
        return _error_response("CONFIRMATION_LOGIN_REQUIRED", "驳回操作需要先登录", 401)
    result = await reject_pending(user_id, confirmation_id)
    if result.get("ok") is True:
        return {"code": 0, "message": "ok", "data": result}
    error = result.get("error")
    err = error if isinstance(error, dict) else {}
    code = str(err.get("code") or "CONFIRMATION_FAILED")
    message = str(err.get("message") or "驳回未完成")
    if code == "CONFIRMATION_NOT_FOUND":
        return _error_response(code, message, 404)
    if code == "UNAUTHORIZED":
        return _error_response(code, message, 401)
    return _error_response(code, message, 409)
