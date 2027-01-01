# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管项目档案 HTTP 面（2026-12-19）：把 `master_memory` 的 project_brief 与项目白名单暴露为同源 API。

为什么要有这一层：
    `project_brief` 原本只活在总管的 LLM 工具调用面，Web 驾驶舱要做「项目档案 / 项目切换」
    只能绕一圈让模型理解意图。读项目摘要与列白名单根是确定性只读动作，直接给显式端点；
    路径白名单（MASTER_PROJECT_ROOTS）、只读文件清单与摘要生成仍只在
    `services/master_tools/memory.py` 一份实现，本层只做鉴权、参数校验与错误码→HTTP 状态映射。

鉴权：
    只认请求 principal（JWT/cookie），不接受 query/body 自报 user_id。
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from ...core.jwt_auth import require_request_user_id, resolve_request_role_id
from ...services.master_tools import memory as memory_tool
from ...services.master_tools.project import project_ops_tool

router = APIRouter()


def _status_for_error(code: str) -> int:
    if code in {"MEMORY_PROJECT_PATH_REQUIRED", "MEMORY_PROJECT_PATH_INVALID"}:
        return 400
    if code == "MEMORY_PROJECT_NOT_FOUND":
        return 404
    if code == "MEMORY_PROJECT_FORBIDDEN":
        return 403
    return 500


@router.get("/projects")
async def list_master_projects(request: Request) -> dict[str, Any]:
    """列出白名单根内可被总管读取的项目（名称、路径、Git、包、计划计数）。"""
    await require_request_user_id(request)
    return {"code": 0, "message": "ok", "data": memory_tool.project_catalog()}


@router.get("/projects/brief")
async def get_master_project_brief(
    request: Request,
    project_path: str = Query(..., alias="projectPath", min_length=1, max_length=512),
) -> dict[str, Any]:
    """读取一个白名单项目的只读档案（与总管 project_brief 工具同一份摘要）。"""
    await require_request_user_id(request)
    try:
        data = memory_tool.project_brief_for_path(project_path)
    except memory_tool.MemoryToolError as error:
        raise HTTPException(
            status_code=_status_for_error(error.code),
            detail={"code": error.code, "message": error.message},
        ) from error
    return {"code": 0, "message": "ok", "data": data}


class ProjectOpsBody(BaseModel):
    """总管 project_ops 的 HTTP 入参：字段与工具 INPUT_SCHEMA 对齐。"""

    action: str = Field(..., min_length=1, max_length=32)
    confirm: bool = False
    reason: str = Field(default="", max_length=300)
    lines: int = Field(default=40, ge=1, le=200)
    keyword: str = Field(default="", max_length=100)


def _ops_status_for_error(code: str) -> int:
    if code == "PROJECT_OPS_ADMIN_REQUIRED":
        return 403
    if code in {
        "PROJECT_OPS_ACTION_INVALID",
        "PROJECT_OPS_CONFIRM_REQUIRED",
        "PROJECT_OPS_REASON_REQUIRED",
        "PROJECT_OPS_DEPLOY_UNAVAILABLE",
    }:
        return 400
    return 400


@router.post("/projects/ops")
async def run_master_project_ops(request: Request, body: ProjectOpsBody) -> dict[str, Any]:
    """执行 project_ops 动作（status/health/deploy_logs/deploy），与总管工具同一实现。"""
    user_id = await require_request_user_id(request)
    role_id = resolve_request_role_id(request)
    result = await project_ops_tool.handle(
        body.model_dump(),
        user_id=str(user_id),
        user_role=role_id,
    )
    if not result.get("ok"):
        error_obj = result.get("error") if isinstance(result.get("error"), dict) else {}
        code = str(error_obj.get("code") or "PROJECT_OPS_FAILED")
        message = str(error_obj.get("message") or "项目运维操作失败")
        raise HTTPException(
            status_code=_ops_status_for_error(code),
            detail={"code": code, "message": message},
        )
    return {"code": 0, "message": "ok", "data": result}