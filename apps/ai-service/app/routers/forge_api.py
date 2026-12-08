# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Forge 流水线 / 常驻团队 / 独立工作区 HTTP 出口。

挂载：``app.include_router(forge_api.router, prefix="/api", tags=["forge"])``。
身份：统一走管理员闸（与 ``/sandbox/instances`` 同口径）；非管理员 403，不执行。

响应沿用本仓 ``{code, message, data}`` 口径；业务拒绝用 ``code=400/404/409``，
不把可判的拒绝包成 500。
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from app.core.jwt_auth import get_current_user_id, resolve_request_role_id
from app.services.agent_workspace import get_workspace_registry
from app.services.forge_pipeline import get_forge_pipeline
from app.services.sandbox_lifecycle import SandboxLifecycleError
from app.services.team_session import get_team_store

router = APIRouter()
logger = logging.getLogger(__name__)


class _StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


def require_admin(
    request: Request,
    user_id: str = Depends(get_current_user_id),
) -> str:
    """管理员闸：非管理员不执行任何流水线/团队/工作区写操作。"""
    if resolve_request_role_id(request) < 1:
        logger.warning("[forge_api] 非管理员被拒 actor=%s", user_id)
        raise HTTPException(status_code=403, detail="该能力仅管理员可用")
    return user_id


def _ok(data: Any) -> dict[str, Any]:
    return {"code": 0, "message": "success", "data": data}


def _fail(exc: SandboxLifecycleError) -> dict[str, Any]:
    return {"code": exc.status, "message": str(exc), "data": None}


def _raise_or_500(exc: Exception) -> dict[str, Any]:
    if isinstance(exc, SandboxLifecycleError):
        return _fail(exc)
    logger.exception("[forge_api] 未预期异常")
    return {"code": 500, "message": str(exc), "data": None}


# ---------------------------------------------------------------------------
# Forge 流水线
# ---------------------------------------------------------------------------


class ForgeRunBody(_StrictModel):
    objective: str = Field(..., min_length=1, max_length=8000)
    title: str = Field("", max_length=80)
    template: str = Field("standard", min_length=1, max_length=40)
    max_rounds: int = Field(3, ge=1, le=6)
    team_id: str = Field("", max_length=80)
    use_team: bool = True


class ForgeExecuteBody(_StrictModel):
    wait: bool = False


@router.post("/forge/runs")
async def create_forge_run(body: ForgeRunBody, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        data = get_forge_pipeline().create_run(
            objective=body.objective,
            title=body.title,
            template=body.template,
            max_rounds=body.max_rounds,
            team_id=body.team_id,
            use_team=body.use_team,
        )
        return _ok(data)
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/forge/runs")
async def list_forge_runs(
    status: str | None = Query(None, max_length=40),
    limit: int = Query(30, ge=1, le=100),
    _: str = Depends(require_admin),
) -> dict[str, Any]:
    try:
        return _ok(get_forge_pipeline().list(status=status, limit=limit))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/forge/runs/{run_id}")
async def get_forge_run(run_id: str, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_forge_pipeline().get(run_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/forge/runs/{run_id}/execute")
async def execute_forge_run(
    run_id: str,
    body: ForgeExecuteBody,
    background: BackgroundTasks,
    _: str = Depends(require_admin),
) -> dict[str, Any]:
    """``wait=true`` 同步跑完（测试/CLI）；默认后台跑，前端轮询 ``GET``。"""
    try:
        pipeline = get_forge_pipeline()
        if body.wait:
            return _ok(await pipeline.execute(run_id))
        background.add_task(pipeline.execute, run_id)
        return _ok({"run_id": run_id, "accepted": True})
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/forge/runs/{run_id}/cancel")
async def cancel_forge_run(run_id: str, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_forge_pipeline().cancel(run_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/forge/metrics")
async def forge_metrics(_: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_forge_pipeline().metrics())
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/forge/templates")
async def forge_templates(_: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_forge_pipeline().templates())
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


# ---------------------------------------------------------------------------
# 常驻团队
# ---------------------------------------------------------------------------


class TeamMemberBody(_StrictModel):
    agent: str = Field(..., min_length=1, max_length=60)
    role: str = Field("成员", max_length=40)


class TeamCreateBody(_StrictModel):
    name: str = Field(..., min_length=1, max_length=80)
    objective: str = Field(..., min_length=1, max_length=4000)
    lead: str = Field(..., min_length=1, max_length=60)
    members: list[TeamMemberBody] = Field(default_factory=list, max_length=24)


class TeamMessageBody(_StrictModel):
    sender: str = Field(..., min_length=1, max_length=60)
    recipient: str = Field(..., min_length=1, max_length=60)
    content: str = Field(..., min_length=1, max_length=2000)
    message_type: str = Field("notification", pattern="^(notification|request|handoff)$")


class TeamTaskBody(_StrictModel):
    agent: str = Field(..., min_length=1, max_length=60)
    input: str = Field(..., min_length=1, max_length=8000)


class TeamRoundBody(_StrictModel):
    tasks: list[TeamTaskBody] = Field(..., min_length=1, max_length=24)
    strategy: str = Field("merge", pattern="^(merge|best_of|consensus)$")


@router.get("/agent-teams/stats")
async def team_stats(_: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_team_store().stats())
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-teams")
async def create_team(body: TeamCreateBody, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        data = get_team_store().create(
            name=body.name,
            objective=body.objective,
            lead=body.lead,
            members=[item.model_dump() for item in body.members],
        )
        return _ok(data)
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/agent-teams")
async def list_teams(
    include_archived: bool = Query(False),
    _: str = Depends(require_admin),
) -> dict[str, Any]:
    try:
        return _ok(get_team_store().list(include_archived=include_archived))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/agent-teams/{team_id}")
async def get_team(team_id: str, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_team_store().get(team_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-teams/{team_id}/members")
async def invite_member(
    team_id: str, body: TeamMemberBody, _: str = Depends(require_admin)
) -> dict[str, Any]:
    try:
        return _ok(get_team_store().invite(team_id, agent=body.agent, role=body.role))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-teams/{team_id}/messages")
async def send_team_message(
    team_id: str, body: TeamMessageBody, _: str = Depends(require_admin)
) -> dict[str, Any]:
    try:
        return _ok(
            get_team_store().send(
                team_id,
                sender=body.sender,
                recipient=body.recipient,
                content=body.content,
                message_type=body.message_type,
            )
        )
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/agent-teams/{team_id}/inbox")
async def team_inbox(
    team_id: str,
    agent: str = Query(..., min_length=1, max_length=60),
    unread_only: bool = Query(False),
    mark_read: bool = Query(False),
    _: str = Depends(require_admin),
) -> dict[str, Any]:
    try:
        return _ok(
            get_team_store().inbox(
                team_id,
                agent=agent,
                unread_only=unread_only,
                mark_read=mark_read,
            )
        )
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-teams/{team_id}/rounds")
async def run_team_round(
    team_id: str, body: TeamRoundBody, _: str = Depends(require_admin)
) -> dict[str, Any]:
    try:
        data = await get_team_store().run_round(
            team_id,
            tasks=[item.model_dump() for item in body.tasks],
            strategy=body.strategy,
        )
        return _ok(data)
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-teams/{team_id}/archive")
async def archive_team(team_id: str, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_team_store().archive(team_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


# ---------------------------------------------------------------------------
# 独立工作区
# ---------------------------------------------------------------------------


class WorkspaceCreateBody(_StrictModel):
    owner: str = Field(..., min_length=1, max_length=120)
    label: str = Field("", max_length=80)


class WorkspaceCloneBody(_StrictModel):
    n: int = Field(1, ge=1, le=8)


class WorkspaceRestoreBody(_StrictModel):
    snapshot_id: str = Field(..., min_length=1, max_length=80)


class ArtifactWriteBody(_StrictModel):
    path: str = Field(..., min_length=1, max_length=240)
    content: str = Field(..., max_length=200_000)


@router.get("/agent-workspaces/stats")
async def workspace_stats(_: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().stats())
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-workspaces")
async def ensure_workspace(
    body: WorkspaceCreateBody, _: str = Depends(require_admin)
) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().ensure(body.owner, label=body.label))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/agent-workspaces")
async def list_workspaces(
    owner: str | None = Query(None, max_length=120),
    _: str = Depends(require_admin),
) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().list_workspaces(owner=owner))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/agent-workspaces/{workspace_id}")
async def get_workspace(workspace_id: str, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().get(workspace_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-workspaces/{workspace_id}/pause")
async def pause_workspace(workspace_id: str, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().pause(workspace_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-workspaces/{workspace_id}/resume")
async def resume_workspace(workspace_id: str, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().resume(workspace_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-workspaces/{workspace_id}/snapshot")
async def snapshot_workspace(workspace_id: str, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().snapshot(workspace_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-workspaces/{workspace_id}/clone")
async def clone_workspace(
    workspace_id: str, body: WorkspaceCloneBody, _: str = Depends(require_admin)
) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().clone(workspace_id, n=body.n))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-workspaces/{workspace_id}/restore")
async def restore_workspace(
    workspace_id: str, body: WorkspaceRestoreBody, _: str = Depends(require_admin)
) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().restore(workspace_id, body.snapshot_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.post("/agent-workspaces/{workspace_id}/artifacts")
async def write_artifact(
    workspace_id: str, body: ArtifactWriteBody, _: str = Depends(require_admin)
) -> dict[str, Any]:
    try:
        return _ok(
            get_workspace_registry().write_artifact(workspace_id, body.path, body.content)
        )
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.get("/agent-workspaces/{workspace_id}/artifact")
async def read_artifact(
    workspace_id: str,
    path: str = Query(..., min_length=1, max_length=240),
    _: str = Depends(require_admin),
) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().read_artifact(workspace_id, path))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)


@router.delete("/agent-workspaces/{workspace_id}")
async def delete_workspace(workspace_id: str, _: str = Depends(require_admin)) -> dict[str, Any]:
    try:
        return _ok(get_workspace_registry().delete(workspace_id))
    except Exception as exc:  # noqa: BLE001
        return _raise_or_500(exc)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
