# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管定时任务 HTTP 面：把 master_schedule 的 list / cancel 暴露为同源 API（2026-12-11）。

为什么要有这一层：
    `master_schedule` 原本只存在于总管的 LLM 工具调用面。Web 控制台要展示「我建了
    哪些定时提醒/自动派活」并允许撤销时，不该再绕一圈让模型理解意图 —— 列表与撤销
    是确定性动作，直接提供显式端点，与工具面共用同一份 MasterScheduleTool 实现，
    不产生第二条执行语义（归属过滤、stub 防御、配额都在工具里，这一层零复算）。

鉴权：
    只认请求 principal（JWT/cookie），不接受 body/query 自报 user_id；
    MasterScheduleTool 继续按 owner_user_id 做归属收口。
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request

from ...core.jwt_auth import DEV_ANONYMOUS_PRINCIPAL, require_request_user_id
from ...services.master_tools.schedule import master_schedule_tool

router = APIRouter()


def _status_for_error(code: str) -> int:
    if code in {"SCHEDULE_ACTION_INVALID", "SCHEDULE_TASK_ID_REQUIRED"}:
        return 400
    if code in {"SCHEDULE_TASK_NOT_FOUND", "NOT_FOUND"}:
        return 404
    if code == "TASK_FORBIDDEN":
        return 403
    if code == "SCHEDULER_UNAVAILABLE":
        return 503
    return 409


async def _principal_user_id(request: Request) -> str:
    principal = await require_request_user_id(request)
    return "" if principal == DEV_ANONYMOUS_PRINCIPAL else principal


def _fail(result: dict[str, Any]) -> None:
    error = result.get("error") if isinstance(result.get("error"), dict) else {}
    code = str(error.get("code") or "SCHEDULE_REQUEST_FAILED")
    raise HTTPException(
        status_code=_status_for_error(code),
        detail={"code": code, "message": str(error.get("message") or code)},
    )


@router.get("/schedule")
async def list_master_schedule(request: Request) -> dict[str, Any]:
    """列出当前账号建的定时提醒/自动派活（只列自己的）。"""
    user_id = await _principal_user_id(request)
    result = await master_schedule_tool.handle({"action": "list", "limit": 50}, user_id=user_id)
    if not result.get("ok"):
        _fail(result)
    return {"code": 0, "message": "ok", "data": result.get("data")}


@router.delete("/schedule/{task_id}")
async def cancel_master_schedule(task_id: str, request: Request) -> dict[str, Any]:
    """撤销一条定时任务（只能撤自己的，别人的一律 403）。"""
    user_id = await _principal_user_id(request)
    result = await master_schedule_tool.handle(
        {"action": "cancel", "taskId": task_id},
        user_id=user_id,
    )
    if not result.get("ok"):
        _fail(result)
    return {"code": 0, "message": "ok", "data": result.get("data")}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
