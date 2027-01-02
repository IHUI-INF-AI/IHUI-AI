# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="union-attr"

"""总管运行控制 HTTP 面：把 agent_ops 的 pause/resume/talk 暴露为同源 API。

为什么要有这一层：
    pause/resume/talk 原本只存在于 master 的 LLM 工具调用里。Web 控制台或其它
    服务要操作一个已知 runId 时，不该再绕一圈让模型“理解意图再调工具”——
    控制动作是确定性的，直接提供显式端点，模型与 UI 共用同一套 AgentOpsTool，
    不产生第二条执行语义。

鉴权：
    只认请求 principal（JWT/cookie），不接受 body 自报 user_id；AgentOpsTool
    继续按 principal 做 run 属主校验。
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from ...core.jwt_auth import (
    DEV_ANONYMOUS_PRINCIPAL,
    require_request_user_id,
    resolve_request_role_id,
)
from ...services.master_tools.ops import agent_ops_tool

router = APIRouter()


class RunTalkRequest(BaseModel):
    """向正在跑的 run 注入一条中途提示。"""

    message: str = Field(..., min_length=1, max_length=8000)


class RunRetryRequest(BaseModel):
    """失败/取消/超时运行的原样重试；可选 reassignTo 只对单智能体运行生效。"""

    reassignTo: str | None = Field(default=None, max_length=128)


class RunDispatchRequest(BaseModel):
    """手机工作台派发单个智能体（Q4-01 直连入口，等价 agent_ops.dispatch single）。"""

    goal: str = Field(..., min_length=1, max_length=8000)
    definitionId: str | None = Field(default=None, max_length=64)
    name: str | None = Field(default=None, max_length=80)


def _status_for_error(code: str) -> int:
    if code in {"AGENT_RUN_ID_REQUIRED", "AGENT_RUN_SESSION_MISSING", "AGENT_DISPATCH_INPUT_MISSING"}:
        return 400
    if code in {"AGENT_RUN_NOT_FOUND", "AGENT_DEFINITION_NOT_FOUND", "AGENT_NOT_FOUND", "NOT_FOUND"}:
        return 404
    if code == "STORAGE_UNAVAILABLE":
        return 503
    return 409


async def _handle_run_action(
    request: Request,
    run_id: str,
    action: str,
    extra: dict[str, Any] | None = None,
) -> dict[str, Any]:
    principal = await require_request_user_id(request)
    user_id = "" if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    arguments = {"action": action, "runId": run_id, **(extra or {})}
    result = await agent_ops_tool.handle(
        arguments,
        user_id=user_id,
        user_role=resolve_request_role_id(request),
    )
    if not result.get("ok"):
        error = result.get("error") if isinstance(result.get("error"), dict) else {}
        code = str(error.get("code") or "AGENT_RUN_CONTROL_FAILED")
        raise HTTPException(
            status_code=_status_for_error(code),
            detail={"code": code, "message": str(error.get("message") or code)},
        )
    return {"code": 0, "message": "ok", "data": result.get("data")}


@router.get("/runs")
async def list_runs(
    request: Request,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0, le=10000),
    status: str | None = Query(None, max_length=16),
    session_id: str | None = Query(None, alias="sessionId", max_length=64),
) -> dict[str, Any]:
    """列出当前账号派出去的任务。

    为什么要有这条：移动端（RN / 小程序）的任务屏只关心"我派出去的事现在怎么样了"，
    但它拿不到 definitionId —— 那是注册表控制台的口径。Web 的「我的任务」原先由
    `MasterMyTasksPanel` 内部按会话拼路径去取，没有独立端点，移动端照猜拼一个就是假数据。
    这里把口径固定下来：不传 definitionId 一律按 owner 列，读的是同一本运行账本，
    与 Web 看到的是同一批记录，不产生第二套数据源。
    """
    principal = await require_request_user_id(request)
    user_id = "" if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    arguments: dict[str, Any] = {"action": "run_list", "limit": limit, "offset": offset}
    if status:
        arguments["runStatus"] = status
    if session_id:
        arguments["sessionId"] = session_id
    result = await agent_ops_tool.handle(
        arguments,
        user_id=user_id,
        user_role=resolve_request_role_id(request),
    )
    if not result.get("ok"):
        error = result.get("error") if isinstance(result.get("error"), dict) else {}
        code = str(error.get("code") or "AGENT_RUN_LIST_FAILED")
        raise HTTPException(
            status_code=_status_for_error(code),
            detail={"code": code, "message": str(error.get("message") or code)},
        )
    return {"code": 0, "message": "ok", "data": result.get("data")}


@router.post("/runs/{run_id}/pause")
async def pause_run(run_id: str, request: Request) -> dict[str, Any]:
    return await _handle_run_action(request, run_id, "run_pause")


@router.post("/runs/{run_id}/resume")
async def resume_run(run_id: str, request: Request) -> dict[str, Any]:
    return await _handle_run_action(request, run_id, "run_resume")


@router.post("/runs/{run_id}/talk")
async def talk_run(
    run_id: str, body: RunTalkRequest, request: Request
) -> dict[str, Any]:
    return await _handle_run_action(
        request, run_id, "run_talk", {"message": body.message}
    )


@router.post("/runs/{run_id}/retry")
async def retry_run(
    run_id: str, request: Request, body: RunRetryRequest | None = None
) -> dict[str, Any]:
    """失败/取消/超时运行的原样重试；与 agent_ops.run_retry 同一条快照重放语义。

    HTTP 控制面一律 background=True：立刻返回 queued runId，后台 task 继续跑；
    旧 run 快照可能没有 async 标志，同步跑完整循环会被网关 8 秒截成 504。
    """
    extra: dict[str, Any] = {"background": True}
    reassign_to = (body.reassignTo or "").strip() if body else ""
    if reassign_to:
        extra["reassignTo"] = reassign_to
    return await _handle_run_action(request, run_id, "run_retry", extra)


@router.post("/runs/{run_id}/stop")
async def stop_run(run_id: str, request: Request) -> dict[str, Any]:
    return await _handle_run_action(request, run_id, "run_stop")


@router.post("/runs/{run_id}/cancel")
async def cancel_run(run_id: str, request: Request) -> dict[str, Any]:
    """与 agent_ops.run_cancel 同一条硬取消语义（Q4-01 给移动端补直连入口）。"""
    return await _handle_run_action(request, run_id, "run_cancel")


@router.post("/runs/dispatch")
async def dispatch_run(body: RunDispatchRequest, request: Request) -> dict[str, Any]:
    """单智能体异步派发：与 agent_ops.dispatch(mode=single, async=true) 共用同一个工具实例。"""
    principal = await require_request_user_id(request)
    user_id = "" if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    goal = body.goal.strip()
    if not goal:
        raise HTTPException(
            status_code=400,
            detail={"code": "AGENT_DISPATCH_INPUT_MISSING", "message": "派发目标不能为空"},
        )
    arguments: dict[str, Any] = {
        "action": "dispatch",
        "mode": "single",
        "goal": goal,
        "async": True,
    }
    if body.definitionId and body.definitionId.strip():
        arguments["definitionId"] = body.definitionId.strip()
    if body.name and body.name.strip():
        arguments["name"] = body.name.strip()
    result = await agent_ops_tool.handle(
        arguments,
        user_id=user_id,
        user_role=resolve_request_role_id(request),
    )
    if not result.get("ok"):
        error = result.get("error") if isinstance(result.get("error"), dict) else {}
        code = str(error.get("code") or "AGENT_DISPATCH_FAILED")
        status_code = 404 if code in {"AGENT_DEFINITION_NOT_FOUND", "AGENT_NOT_FOUND", "NOT_FOUND"} else 400
        if code == "STORAGE_UNAVAILABLE":
            status_code = 503
        raise HTTPException(
            status_code=status_code,
            detail={"code": code, "message": str(error.get("message") or code)},
        )
    return {"code": 0, "message": "ok", "data": result.get("data")}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
