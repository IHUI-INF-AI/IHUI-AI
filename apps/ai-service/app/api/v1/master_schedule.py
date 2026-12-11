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
from pydantic import BaseModel, Field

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
    # 参数类错误统一 400：缺必填、值非法、两种形态互斥、配额满。
    # 判据沿用工具层错误码命名（单一真相源），这里只做状态码映射。
    if code.startswith("SCHEDULE_") and (
        code.endswith("_REQUIRED") or code.endswith("_INVALID") or code.endswith("_CONFLICT")
    ):
        return 400
    if code == "SCHEDULE_QUOTA_REACHED":
        return 400
    return 409


class ScheduleCreateBody(BaseModel):
    """建一条定时任务的入参（与 master_schedule 工具 create 同形）。

    字段级校验只防明显脏数据（空文本、超长、分钟数越界），
    「触发条件必须三选一」「dispatchTo 与工作流互斥」等语义校验
    全部留在工具层单点实现，避免两处判据漂移。
    """

    text: str = Field(min_length=1, max_length=500)
    title: str | None = Field(default=None, max_length=80)
    dailyAt: str | None = Field(default=None, max_length=8)
    everyMinutes: int | None = Field(default=None, ge=5, le=1440)
    at: str | None = Field(default=None, max_length=40)
    dispatchTo: str | None = Field(default=None, max_length=120)
    task: str | None = Field(default=None, max_length=500)
    mode: str | None = Field(default=None, max_length=32)
    agents: list[dict[str, Any]] | None = None
    steps: list[dict[str, Any]] | None = None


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


@router.post("/schedule")
async def create_master_schedule(body: ScheduleCreateBody, request: Request) -> dict[str, Any]:
    """建一条定时任务（提醒 / 到点自动派活 / 定时工作流）。

    与总管对话里说一句「每天九点提醒我……」等价：同一份 MasterScheduleTool、
    同一套配额与归属规则。表单只是把确定性字段显式化，不新增执行语义。
    """
    user_id = await _principal_user_id(request)
    if not user_id:
        # 未登录（DEV_ANONYMOUS_PRINCIPAL）不写库：定时任务按人归属，匿名建的单无法再被撤销。
        raise HTTPException(
            status_code=401,
            detail={"code": "SCHEDULE_LOGIN_REQUIRED", "message": "建定时任务需要先登录"},
        )
    payload: dict[str, Any] = {"action": "create"}
    for key, value in body.model_dump(exclude_none=True).items():
        if isinstance(value, str):
            value = value.strip()
            if not value:
                continue
        payload[key] = value
    result = await master_schedule_tool.handle(payload, user_id=user_id)
    if not result.get("ok"):
        _fail(result)
    return {"code": 0, "message": "ok", "data": result.get("data")}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
