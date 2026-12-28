# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Forge 流水线 / 常驻团队 / 独立工作区 能力自测（2026-12-03 立）。

不连生产、不调真实模型、不建真实团队：
  · 沙箱注入 tmp 目录，执行器与团队轮次用替身；
  · 覆盖“审查打回→重做→通过”“连续未通过→阻塞”“无显式结论按未通过”；
  · 覆盖工作区快照/克隆隔离与产物落盘；
  · 覆盖 HTTP 出口的鉴权替身与台账指标。
"""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers import forge_api
from app.services.agent_workspace import (
    AgentWorkspaceRegistry,
    set_workspace_registry,
)
from app.services.forge_pipeline import (
    ForgePipeline,
    evaluate_gate,
    set_forge_pipeline,
)
from app.services.sandbox_lifecycle import SandboxLifecycleStore
from app.services.team_session import TeamSessionStore, set_team_store


def _sandbox(tmp_path: Path) -> SandboxLifecycleStore:
    return SandboxLifecycleStore(tmp_path / "sandbox-state")


# =============================================================================
# 工作区
# =============================================================================


def test_workspace_is_idempotent_and_artifacts_are_isolated(tmp_path: Path) -> None:
    store = _sandbox(tmp_path)
    registry = AgentWorkspaceRegistry(store, file_path=tmp_path / "workspaces.json")
    first = registry.ensure("agent:coder", label="编码")
    again = registry.ensure("agent:coder")
    assert first["workspace_id"] == again["workspace_id"]
    assert "sandbox_id" not in first  # 对外不暴露内部句柄

    written = registry.write_artifact(first["workspace_id"], "stages/plan.md", "计划正文")
    assert written["bytes"] == len("计划正文".encode())
    assert registry.read_artifact(first["workspace_id"], "stages/plan.md")["content"] == "计划正文"

    clone = registry.clone(first["workspace_id"], n=1)[0]
    assert clone["workspace_id"] != first["workspace_id"]
    assert clone["parent_workspace_id"] == first["workspace_id"]
    registry.write_artifact(first["workspace_id"], "stages/plan.md", "改过的正文")
    assert registry.read_artifact(clone["workspace_id"], "stages/plan.md")["content"] == "计划正文"

    paused = registry.pause(first["workspace_id"])
    assert paused["state"] == "paused"
    resumed = registry.resume(first["workspace_id"])
    assert resumed["state"] == "running"

    # 重新加载登记表：工作区 id、产物清单都要还在
    reloaded = AgentWorkspaceRegistry(store, file_path=tmp_path / "workspaces.json")
    assert reloaded.get(first["workspace_id"])["owner"] == "agent:coder"
    assert "stages/plan.md" in reloaded.get(first["workspace_id"])["artifacts"]


def test_workspace_snapshot_rolls_back(tmp_path: Path) -> None:
    store = _sandbox(tmp_path)
    registry = AgentWorkspaceRegistry(store, file_path=tmp_path / "workspaces.json")
    workspace = registry.ensure("agent:reviewer")
    registry.write_artifact(workspace["workspace_id"], "review.md", "v1")
    snap = registry.snapshot(workspace["workspace_id"])
    registry.write_artifact(workspace["workspace_id"], "review.md", "v2")
    assert registry.read_artifact(workspace["workspace_id"], "review.md")["content"] == "v2"
    restored = registry.restore(workspace["workspace_id"], snap["snapshot_id"])
    assert restored["workspace_id"] == workspace["workspace_id"]
    assert registry.read_artifact(workspace["workspace_id"], "review.md")["content"] == "v1"


# =============================================================================
# 团队
# =============================================================================


async def _team_runner(
    *, objective: str, tasks: list[dict[str, str]], strategy: str
) -> dict[str, Any]:
    return {
        "round_id": "round-test",
        "objective": objective,
        "strategy": strategy,
        "succeeded": len(tasks),
        "failed": 0,
        "partial": False,
        "aggregate": {"summary": "聚合完成"},
        "summary_context": "团队结论：可以继续。",
        "contributors": [
            {
                "name": task["agent"],
                "task": task["input"],
                "status": "completed",
                "output": f"{task['agent']} 的产出",
                "conclusion": "通过",
            }
            for task in tasks
        ],
    }


def test_team_create_invite_inbox_and_round(tmp_path: Path) -> None:
    store = _sandbox(tmp_path)
    registry = AgentWorkspaceRegistry(store, file_path=tmp_path / "workspaces.json")
    team_store = TeamSessionStore(
        file_path=tmp_path / "teams.json",
        workspace_registry=registry,
        runner=_team_runner,
        agent_exists=lambda name: True,
    )
    team = team_store.create(
        name="发布小队",
        objective="判断能否发布",
        lead="reviewer",
        members=[{"agent": "coder", "role": "实现"}, {"agent": "test-engineer", "role": "测试"}],
    )
    assert team["member_count"] == 3
    assert all(member["workspace_id"] for member in team["members"])

    invited = team_store.invite(team["team_id"], agent="security-auditor", role="安全")
    assert invited["added"] is True
    assert team_store.invite(team["team_id"], agent="security-auditor")["added"] is False

    sent = team_store.send(
        team["team_id"],
        sender="reviewer",
        recipient="coder",
        content="把边界用例补上",
        message_type="request",
    )
    assert sent["message"]["type"] == "request"
    inbox = team_store.inbox(team["team_id"], agent="coder")
    assert any(item["content"] == "把边界用例补上" for item in inbox["messages"])
    marked = team_store.inbox(team["team_id"], agent="coder", mark_read=True)
    assert marked["count"] >= 1
    assert team_store.inbox(team["team_id"], agent="coder", unread_only=True)["count"] == 0

    result = asyncio.run(
        team_store.run_round(
            team["team_id"],
            tasks=[
                {"agent": "coder", "input": "实现改动"},
                {"agent": "test-engineer", "input": "跑测试"},
            ],
        )
    )
    assert result["round_index"] == 1
    assert result["result"]["succeeded"] == 2
    # 每个贡献者的产出落进自己的工作区
    coder = next(m for m in team["members"] if m["agent"] == "coder")
    assert (
        registry.read_artifact(coder["workspace_id"], "rounds/round-1/coder.md")["content"]
        == "coder 的产出"
    )

    reloaded = TeamSessionStore(
        file_path=tmp_path / "teams.json",
        workspace_registry=registry,
        runner=_team_runner,
        agent_exists=lambda name: True,
    )
    assert reloaded.get(team["team_id"])["member_count"] == 4


# =============================================================================
# Forge 流水线
# =============================================================================


def test_gate_is_fail_closed() -> None:
    assert evaluate_gate("review", "结论: approve").ok is True
    assert evaluate_gate("review", "结论: revise").ok is False
    assert evaluate_gate("review", "看起来不错").ok is False
    assert evaluate_gate("review", "看起来不错").verdict == "missing"
    # 同时出现时以最后一次为准
    assert evaluate_gate("test", "结论: fail\n结论: pass").ok is True
    assert evaluate_gate("test", "结论: pass\n结论: fail").ok is False


class _ScriptedRunner:
    """按阶段名回放结论；测试用的确定性替身。"""

    def __init__(self) -> None:
        self.calls: dict[str, int] = {}

    async def __call__(self, agent: str, prompt: str, session_id: str) -> dict[str, Any]:
        stage = ""
        for name in ("计划", "设计", "实现", "测试", "审查", "合并"):
            if f"「{name}」" in prompt:
                stage = name
                break
        self.calls[stage] = self.calls.get(stage, 0) + 1
        output = f"{stage}完成"
        if stage == "测试":
            output += "\n结论: pass" if self.calls[stage] >= 2 else "\n结论: fail"
        elif stage == "审查":
            output += "\n结论: approve" if self.calls[stage] >= 2 else "\n结论: revise"
        else:
            output += "\n结论: done"
        return {"output": output, "status": "completed", "error": "", "duration_ms": 1.0}


def test_forge_rework_then_complete_and_metrics(tmp_path: Path) -> None:
    sandbox = _sandbox(tmp_path)
    registry = AgentWorkspaceRegistry(sandbox, file_path=tmp_path / "workspaces.json")
    pipeline = ForgePipeline(
        file_path=tmp_path / "runs.json",
        workspace_registry=registry,
        team_store=TeamSessionStore(
            file_path=tmp_path / "teams.json",
            workspace_registry=registry,
            agent_exists=lambda name: True,
        ),
        runner=_ScriptedRunner(),
    )
    run = pipeline.create_run(objective="修好登录页", template="standard", max_rounds=3)
    assert run["team_id"]
    executed = asyncio.run(pipeline.execute(run["run_id"]))
    assert executed["status"] == "completed"
    assert executed["round"] == 3  # 测试打回一次、审查打回一次
    assert executed["progress"]["percent"] == 100.0

    metrics = pipeline.metrics()
    assert metrics["completed"] == 1
    assert metrics["delivery_rate"] == 1.0
    assert metrics["avg_rounds"] == 3.0
    assert metrics["rework_count"] == 2
    assert metrics["stage_failures"]["test"] == 1
    assert metrics["stage_failures"]["review"] == 1

    # 轮次产物可追溯：失败轮的测试报告仍在，最终轮的报告也在
    coder_ws = executed["workspaces"]["test-engineer"]
    assert "结论: fail" in registry.read_artifact(coder_ws, "stages/test-r1.md")["content"]
    assert "结论: pass" in registry.read_artifact(coder_ws, "stages/test-r3.md")["content"]


def test_forge_blocks_when_rounds_are_exhausted(tmp_path: Path) -> None:
    sandbox = _sandbox(tmp_path)
    registry = AgentWorkspaceRegistry(sandbox, file_path=tmp_path / "workspaces.json")

    async def always_revise(agent: str, prompt: str, session_id: str) -> dict[str, Any]:
        return {"output": "结论: revise", "status": "completed", "duration_ms": 1.0}

    pipeline = ForgePipeline(
        file_path=tmp_path / "runs.json",
        workspace_registry=registry,
        runner=always_revise,
    )
    run = pipeline.create_run(objective="改一个按钮", template="quick", max_rounds=1, use_team=False)
    executed = asyncio.run(pipeline.execute(run["run_id"]))
    assert executed["status"] == "blocked"
    assert "已达最大轮次" in executed["error"]
    assert pipeline.metrics()["delivery_rate"] == 0.0


# =============================================================================
# HTTP 出口
# =============================================================================


@pytest.fixture()
def api_client(tmp_path: Path) -> Any:
    sandbox = _sandbox(tmp_path)
    registry = AgentWorkspaceRegistry(sandbox, file_path=tmp_path / "workspaces.json")
    team_store = TeamSessionStore(
        file_path=tmp_path / "teams.json",
        workspace_registry=registry,
        runner=_team_runner,
        agent_exists=lambda name: True,
    )
    pipeline = ForgePipeline(
        file_path=tmp_path / "runs.json",
        workspace_registry=registry,
        team_store=team_store,
        runner=_ScriptedRunner(),
    )
    set_workspace_registry(registry)
    set_team_store(team_store)
    set_forge_pipeline(pipeline)

    app = FastAPI()
    app.include_router(forge_api.router, prefix="/api")
    app.dependency_overrides[forge_api.require_admin] = lambda: "tester"
    with TestClient(app) as client:
        yield client

    set_workspace_registry(None)
    set_team_store(None)
    set_forge_pipeline(None)


def test_http_forge_team_workspace_flow(api_client: TestClient) -> None:
    created = api_client.post(
        "/api/forge/runs",
        json={"objective": "修好登录页", "title": "登录页", "max_rounds": 3},
    ).json()
    assert created["code"] == 0
    run_id = created["data"]["run_id"]
    executed = api_client.post(
        f"/api/forge/runs/{run_id}/execute", json={"wait": True}
    ).json()
    assert executed["data"]["status"] == "completed"
    metrics = api_client.get("/api/forge/metrics").json()["data"]
    assert metrics["delivery_rate"] == 1.0

    team = api_client.post(
        "/api/agent-teams",
        json={
            "name": "发布小队",
            "objective": "判断能否发布",
            "lead": "reviewer",
            "members": [{"agent": "coder", "role": "实现"}],
        },
    ).json()
    assert team["code"] == 0
    team_id = team["data"]["team_id"]
    assert api_client.get(f"/api/agent-teams/{team_id}").json()["data"]["member_count"] == 2

    workspace = api_client.post(
        "/api/agent-workspaces", json={"owner": "agent:coder", "label": "编码"}
    ).json()
    assert workspace["code"] == 0
    workspace_id = workspace["data"]["workspace_id"]
    artifact = api_client.post(
        f"/api/agent-workspaces/{workspace_id}/artifacts",
        json={"path": "notes.md", "content": "工作区正文"},
    ).json()
    assert artifact["code"] == 0
    read_back = api_client.get(
        f"/api/agent-workspaces/{workspace_id}/artifact", params={"path": "notes.md"}
    ).json()
    assert read_back["data"]["content"] == "工作区正文"


def test_http_rejects_non_admin() -> None:
    app = FastAPI()
    app.include_router(forge_api.router, prefix="/api")
    # 不覆盖依赖：默认身份/角色闸应拒绝
    with TestClient(app) as client:
        response = client.get("/api/forge/runs")
    assert response.status_code in {401, 403}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
