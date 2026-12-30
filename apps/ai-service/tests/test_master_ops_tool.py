# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P3-05 agent_ops：只读面、未实现动作明确拒绝、HTTP 错误封闭。"""

from __future__ import annotations

import json
from typing import Any
from unittest.mock import AsyncMock

import httpx
import pytest

import app.services.master_tools.ops as ops_module
from app.services.master_tools.ops import AgentOpsTool


@pytest.fixture(autouse=True)
def _isolate_registry_snapshot(monkeypatch: pytest.MonkeyPatch) -> None:
    """真库探针会在 data/ 留快照；本文件全部用 mock transport，必须关掉磁盘缓存。"""
    monkeypatch.setenv("AGENT_REGISTRY_DISABLE_DISK_CACHE", "1")


def _tool(handler) -> AgentOpsTool:  # type: ignore[no-untyped-def]
    return AgentOpsTool(base_url="http://test", transport=httpx.MockTransport(handler))


@pytest.mark.asyncio
async def test_ops_retries_once_after_timeout() -> None:
    """超时一次不算失败：第二轮拿到结果就照常返回。

    实测（2026-12-15）：同一条 run_list 会「15.3s 失败、紧接着 281ms 成功」——
    dev 下 API 首次编译内部路由经常超过 15s。把首编当故障，用户只能自己重问一遍。
    """
    calls: list[int] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(1)
        if len(calls) == 1:
            raise httpx.ReadTimeout("timed out", request=request)
        return httpx.Response(
            200,
            json={"code": 0, "data": {"action": "run_list", "result": {"items": [], "total": 0}}},
        )

    tool = _tool(handler)
    tool.retry_backoff_s = 0
    envelope = await tool.handle({"action": "run_list", "limit": 5}, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"]["total"] == 0
    assert len(calls) == 2


@pytest.mark.asyncio
async def test_ops_gives_up_after_second_timeout() -> None:
    """连续两次超时才算真失败，且错误要标明可重试（总管据此决定怎么说）。"""

    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    tool = _tool(handler)
    tool.retry_backoff_s = 0
    envelope = await tool.handle({"action": "run_list", "limit": 5}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "STORAGE_UNAVAILABLE"
    assert envelope["error"]["retryable"] is True


@pytest.mark.asyncio
async def test_ops_rate_limited_is_its_own_code() -> None:
    """429 必须单列 RATE_LIMITED，不能混进「服务不可用」（2026-12-15 实测）。

    病灶：API 全局限流是 IP 维度的 100/分钟，浏览器面板 5 秒一轮轮询就能打满，
    服务间调用被连带挤成 429。旧代码把它归到 AGENT_API_ERROR，模型于是对用户说
    「运行记录服务暂时不可用（后端存储连不上）」—— 账本完全正常，这句是假故障，
    还会把排查方向一路带偏。
    """

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            429,
            headers={"x-ratelimit-reset": "37"},
            json={"code": 42900, "message": "操作失败,请稍后重试"},
        )

    envelope = await _tool(handler).handle({"action": "run_list", "limit": 5}, user_id="user-1")

    assert envelope["ok"] is False
    error = envelope["error"]
    assert error["code"] == "RATE_LIMITED"
    assert error["retryable"] is True
    assert error["details"]["httpStatus"] == 429
    assert error["details"]["retryAfterSec"] == 37
    assert "限流" in error["message"]
    assert "37 秒后恢复" in error["message"]
    # 不许再出现「存储连不上」这类会误导排查的措辞
    assert "存储" not in error["message"]


@pytest.mark.asyncio
async def test_run_list_empty_carries_next_steps() -> None:
    """空账本必须把下一步递到模型手边（2026-12-15 实测两次）。

    病灶：master.md 已经写了「空结果也要给下一步」，模型仍退化成一个读数就收尾
    （「今天还没有跑任何任务（账本里 0 条）。」）。纪律管不住就靠回执：nextSteps
    就摆在模型手边，几乎必定被引用，而不是让它自己想该说什么。
    """

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"code": 0, "data": {"action": "run_list", "result": {"items": [], "total": 0}}},
        )

    envelope = await _tool(handler).handle({"action": "run_list", "limit": 5}, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"]["empty"] is True
    assert len(envelope["data"]["nextSteps"]) == 3


@pytest.mark.asyncio
async def test_run_list_with_rows_has_no_empty_hint() -> None:
    """查到记录时不许带 empty/nextSteps —— 那会把「确实查到了」写成「没查到」。"""

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {"action": "run_list", "result": {"items": [{"id": "run-1"}], "total": 1}},
            },
        )

    envelope = await _tool(handler).handle({"action": "run_list", "limit": 5}, user_id="user-1")

    assert envelope["ok"] is True
    assert "empty" not in envelope["data"]
    assert "nextSteps" not in envelope["data"]


@pytest.mark.asyncio
async def test_run_get_reads_result() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={"code": 0, "data": {"action": "run_get", "result": {"id": "run-1", "status": "running"}}},
        )

    envelope = await _tool(handler).handle({"action": "run_get", "runId": "run-1"}, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"]["status"] == "running"
    assert captured == {"action": "run_get", "runId": "run-1"}


@pytest.mark.asyncio
async def test_unknown_mode_still_explicitly_rejected() -> None:
    envelope = await _tool(lambda _r: httpx.Response(200, json={"code": 0})).handle(
        {"action": "dispatch", "definitionId": "def-1", "goal": "拆掉它", "mode": "unknown"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_MODE_NOT_IMPLEMENTED"


@pytest.mark.asyncio
async def test_dispatch_debate_wires_agents_and_rounds(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.agent_orchestrator import (
        AgentOrchestrator,
        AgentStepResult,
        OrchestrationResult,
    )

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "debater-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "debater-b"),
    ]
    calls: list[tuple[str, str, dict[str, Any]]] = []
    captured: dict[str, Any] = {}

    async def fake_debate(self, agents, topic, *args, **kwargs):  # type: ignore[no-untyped-def]
        captured.update({"agents": agents, "topic": topic, **kwargs})
        return OrchestrationResult(
            orchestration_id="orch-test",
            steps=[
                AgentStepResult(
                    agent_name=agents[0], input=topic, output="正方", status="completed"
                ),
                AgentStepResult(
                    agent_name=agents[1], input=topic, output="反方", status="completed"
                ),
            ],
            final_output="综合：两边都有理",
            status="completed",
            total_duration_ms=12.0,
        )

    monkeypatch.setattr(AgentOrchestrator, "run_debate", fake_debate)
    envelope = await _tool(_run_handler(definitions, calls)).handle(
        {
            "action": "dispatch",
            "mode": "debate",
            "definitionId": definitions[0]["id"],
            "goal": "要不要上四天工作制",
            "maxRounds": 2,
            "agents": [{"definitionId": d["id"]} for d in definitions],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert captured["agents"] == [d["id"] for d in definitions]
    assert captured["topic"] == "要不要上四天工作制"
    assert captured["max_rounds"] == 2
    assert len(envelope["data"]["steps"]) == 2
    envelope = await _tool(lambda _r: httpx.Response(200, json={"code": 0})).handle(
        {"action": "dispatch", "definitionId": "def-1", "goal": "做一件小事", "mode": "parallel"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_DISPATCH_INPUT_MISSING"


def _raw_definition(def_id: str, name: str) -> dict[str, Any]:
    return {
        "id": def_id,
        "version": 4,
        "name": name,
        "displayName": name,
        "description": "测试",
        "role": "reviewer",
        "systemPrompt": "只读评审",
        "tools": ["read_file"],
        "skills": [],
        "model": None,
        "temperature": "0.2",
        "maxTokens": None,
        "maxIterations": 5,
        "permissions": {},
        "memoryPolicy": {},
        "budget": {},
        "concurrencyLimit": 1,
        "isBuiltin": False,
        "isDispatchable": True,
        "ownerUserId": "user-1",
        "teamId": None,
        "scope": "personal",
        "status": "active",
        "marketAgentId": None,
        "metadata": {},
        "updatedAt": "2026-11-28T10:00:00.000Z",
    }


def _run_handler(definitions: list[dict[str, Any]], calls: list[tuple[str, str, dict[str, Any]]]):
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content) if request.content else {}
        calls.append((request.method, request.url.path, payload))
        if request.url.path.endswith("/snapshot"):
            return httpx.Response(
                200,
                json={"code": 0, "data": {"items": definitions, "version": 1732788000000}},
            )
        if request.url.path.endswith("/runs") and request.method == "POST":
            return httpx.Response(
                201, json={"code": 0, "data": {"run": {"id": payload["runId"]}, "created": True}}
            )
        if "/runs/" in request.url.path:
            return httpx.Response(200, json={"code": 0, "data": {"ok": True}})
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    return handler


@pytest.mark.asyncio
async def test_dispatch_team_aggregates_contributors(monkeypatch: pytest.MonkeyPatch) -> None:
    from types import SimpleNamespace

    from app.services.agent_teams import TeamContributor, TeamOrchestrator

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "team-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "team-b"),
    ]
    calls: list[tuple[str, str, dict[str, Any]]] = []
    captured: dict[str, Any] = {}

    async def fake_round(self, **kwargs):  # type: ignore[no-untyped-def]
        captured.update(kwargs)
        return SimpleNamespace(
            round_id="round-test",
            round_index=0,
            round_count=1,
            strategy=kwargs["strategy"],
            succeeded=2,
            failed=0,
            contributors=[
                TeamContributor(name=kwargs["tasks"][0]["name"], task="a", status="completed", output="甲完成"),
                TeamContributor(name=kwargs["tasks"][1]["name"], task="b", status="completed", output="乙完成"),
            ],
            aggregate={"merged_text": "甲完成\n乙完成", "recommendation": "可以合并"},
            summary_context="summary",
        )

    monkeypatch.setattr(TeamOrchestrator, "run_round", fake_round)
    envelope = await _tool(_run_handler(definitions, calls)).handle(
        {
            "action": "dispatch",
            "mode": "team",
            "definitionId": definitions[0]["id"],
            "goal": "一起完成方案",
            "strategy": "consensus",
            "agents": [{"definitionId": d["id"]} for d in definitions],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["runStatus"] == "succeeded"
    assert captured["strategy"] == "consensus"
    assert [task["name"] for task in captured["tasks"]] == [d["name"] for d in definitions]
    assert len(envelope["data"]["steps"]) == 2


@pytest.mark.asyncio
async def test_dispatch_team_max_rounds_runs_multi_round_discussion(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """team 模式给 maxRounds=2 时走 run_multi_rounds，trace 逐轮留存。"""
    from app.services.agent_teams import TeamOrchestrator

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "team-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "team-b"),
    ]
    calls: list[tuple[str, str, dict[str, Any]]] = []
    captured: dict[str, Any] = {}

    async def fake_round(self, **kwargs):  # type: ignore[no-untyped-def]
        raise AssertionError("maxRounds=2 不应只跑单轮 run_round")

    async def fake_multi(self, **kwargs):  # type: ignore[no-untyped-def]
        captured.update(kwargs)
        names = [task["name"] for task in kwargs["rounds"][0]["tasks"]]
        return {
            "objective": kwargs["objective"],
            "rounds": [
                {
                    "round_id": f"round-{index}",
                    "round_index": index,
                    "strategy": kwargs["rounds"][index]["strategy"],
                    "succeeded": 2,
                    "failed": 0,
                    "contributors": [
                        {
                            "name": names[0],
                            "task": "a",
                            "status": "completed",
                            "output": f"甲-第{index + 1}轮",
                            "error": None,
                            "duration_ms": 1.0,
                        },
                        {
                            "name": names[1],
                            "task": "b",
                            "status": "completed",
                            "output": f"乙-第{index + 1}轮",
                            "error": None,
                            "duration_ms": 1.0,
                        },
                    ],
                    "aggregate": {
                        "merged_text": f"第{index + 1}轮汇总结论",
                        "recommendation": "第二轮补测试",
                    },
                    "summary_context": f"第{index + 1}轮摘要",
                }
                for index in range(2)
            ],
            "final_summary_context": "第2轮摘要",
        }

    monkeypatch.setattr(TeamOrchestrator, "run_round", fake_round)
    monkeypatch.setattr(TeamOrchestrator, "run_multi_rounds", fake_multi)
    envelope = await _tool(_run_handler(definitions, calls)).handle(
        {
            "action": "dispatch",
            "mode": "team",
            "definitionId": definitions[0]["id"],
            "goal": "一起完成方案",
            "maxRounds": 2,
            "agents": [{"definitionId": d["id"]} for d in definitions],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert len(captured["rounds"]) == 2
    assert captured["rounds"][0]["tasks"][0]["name"] == "team-a"
    data = envelope["data"]
    assert data["runStatus"] == "succeeded"
    assert "第2轮汇总结论" in data["output"]
    assert "第二轮补测试" in data["output"]
    assert [step["agent"] for step in data["steps"]] == ["team-a", "team-b"]


@pytest.mark.asyncio
async def test_dispatch_team_partial_success_still_completed(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """团队里一名成员失败但有成员交付成果时，整轮应算完成并把失败留在步骤里。"""
    from types import SimpleNamespace

    from app.services.agent_teams import TeamContributor, TeamOrchestrator

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "team-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "team-b"),
    ]

    async def fake_round(self, **kwargs):  # type: ignore[no-untyped-def]
        return SimpleNamespace(
            round_id="round-partial",
            round_index=0,
            round_count=1,
            strategy=kwargs["strategy"],
            succeeded=1,
            failed=1,
            contributors=[
                TeamContributor(name=kwargs["tasks"][0]["name"], task="a", status="completed", output="甲方案完成"),
                TeamContributor(
                    name=kwargs["tasks"][1]["name"],
                    task="b",
                    status="failed",
                    output="",
                    error="模型通道抖动",
                ),
            ],
            aggregate={"merged_text": "甲方案完成"},
            summary_context="summary",
        )

    monkeypatch.setattr(TeamOrchestrator, "run_round", fake_round)
    envelope = await _tool(_run_handler(definitions, [])).handle(
        {
            "action": "dispatch",
            "mode": "team",
            "definitionId": definitions[0]["id"],
            "goal": "一起完成方案",
            "strategy": "consensus",
            "agents": [{"definitionId": d["id"]} for d in definitions],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["runStatus"] == "succeeded"
    assert "甲方案完成" in envelope["data"]["output"]
    assert envelope["data"].get("error") is None
    assert envelope["data"].get("errorCode") is None


@pytest.mark.asyncio
async def test_dispatch_decomposed_restricts_to_given_agents(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.agent_orchestrator import (
        AgentOrchestrator,
        AgentStepResult,
        OrchestrationResult,
    )

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "dec-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "dec-b"),
    ]
    captured: dict[str, Any] = {}

    async def fake_decomposed(self, task, strategy="dag", session_id=None, agent_refs=None):  # type: ignore[no-untyped-def]
        captured.update(
            {"task": task, "strategy": strategy, "agent_refs": agent_refs, "session_id": session_id}
        )
        return OrchestrationResult(
            orchestration_id="orch-dec",
            steps=[
                AgentStepResult(agent_name="dec-a", input="子任务1", output="甲产出", status="completed"),
                AgentStepResult(agent_name="dec-b", input="子任务2", output="乙产出", status="completed"),
            ],
            final_output="分解执行完成",
            status="completed",
            total_duration_ms=10.0,
        )

    monkeypatch.setattr(AgentOrchestrator, "run_decomposed", fake_decomposed)
    envelope = await _tool(_run_handler(definitions, [])).handle(
        {
            "action": "dispatch",
            "mode": "decomposed",
            "definitionId": definitions[0]["id"],
            "goal": "把这件事拆成子任务",
            "decomposeStrategy": "sequential",
            "agents": [{"definitionId": d["id"]} for d in definitions],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["runStatus"] == "succeeded"
    assert captured["strategy"] == "sequential"
    assert sorted(captured["agent_refs"]) == sorted(d["id"] for d in definitions)
    assert len(envelope["data"]["steps"]) == 2


@pytest.mark.asyncio
async def test_dispatch_hierarchical_maps_two_levels(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.agent_orchestrator import (
        AgentOrchestrator,
        AgentStepResult,
        OrchestrationResult,
    )

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "dec-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "dec-b"),
    ]
    calls: list[tuple[str, str, dict[str, Any]]] = []
    captured: dict[str, Any] = {}

    async def fake_hierarchical(
        self,
        task,
        *,
        agent_refs=None,
        max_conversation_tasks=4,
        max_sub_tasks=5,
        session_id=None,
        conversation_runner=None,
    ):  # type: ignore[no-untyped-def]
        captured.update(
            {
                "task": task,
                "agent_refs": agent_refs,
                "max_conversation_tasks": max_conversation_tasks,
                "max_sub_tasks": max_sub_tasks,
                "session_id": session_id,
                "has_runner": callable(conversation_runner),
            }
        )
        return OrchestrationResult(
            orchestration_id="hier-test",
            steps=[
                AgentStepResult(
                    agent_name="dec-a",
                    input="对话任务1",
                    output="甲产出",
                    status="completed",
                    run_id="child-run-1",
                    children=[
                        AgentStepResult(
                            agent_name="child-a",
                            input="子任务1",
                            output="子产出1",
                            status="completed",
                        )
                    ],
                ),
                AgentStepResult(
                    agent_name="dec-b",
                    input="对话任务2",
                    output="乙产出",
                    status="completed",
                    run_id="child-run-2",
                    children=[
                        AgentStepResult(
                            agent_name="child-b",
                            input="子任务2",
                            output="子产出2",
                            status="completed",
                        )
                    ],
                ),
            ],
            final_output="两级完成",
            status="completed",
            total_duration_ms=30.0,
        )

    monkeypatch.setattr(AgentOrchestrator, "run_hierarchical", fake_hierarchical)
    envelope = await _tool(_run_handler(definitions, calls)).handle(
        {
            "action": "dispatch",
            "mode": "hierarchical",
            "definitionId": definitions[0]["id"],
            "goal": "先拆两个对话任务，再各自拆 subagent",
            "maxConversationTasks": 2,
            "maxSubTasks": 3,
            "agents": [{"definitionId": d["id"]} for d in definitions],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True, envelope
    assert captured["max_conversation_tasks"] == 2
    assert captured["max_sub_tasks"] == 3
    assert captured["has_runner"] is True
    assert sorted(captured["agent_refs"]) == sorted(d["id"] for d in definitions)
    assert [step["runId"] for step in envelope["data"]["steps"]] == [
        "child-run-1",
        "child-run-2",
    ]
    assert [
        child["agent"]
        for step in envelope["data"]["steps"]
        for child in step["children"]
    ] == ["child-a", "child-b"]

    parent_payload = next(
        payload
        for method, path, payload in calls
        if method == "POST" and path.endswith("/runs")
    )
    assert parent_payload["mode"] == "decomposed"
    assert parent_payload["metadata"]["requestedMode"] == "hierarchical"
    assert parent_payload["metadata"]["hierarchy"] == "conversation_tasks"


@pytest.mark.asyncio
async def test_dispatch_hierarchical_creates_child_runs(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.agent_orchestrator import (
        AgentOrchestrator,
        AgentStepResult,
        OrchestrationResult,
    )
    from app.services.task_decomposer import SubTask

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "dec-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "dec-b"),
    ]
    calls: list[tuple[str, str, dict[str, Any]]] = []
    child_calls: list[dict[str, Any]] = []

    async def fake_run_decomposed(
        self,
        task,
        strategy="dag",
        session_id=None,
        agent_refs=None,
        *,
        max_sub_tasks=10,
        namespace=None,
    ):  # type: ignore[no-untyped-def]
        child_calls.append(
            {
                "task": task,
                "session_id": session_id,
                "max_sub_tasks": max_sub_tasks,
                "namespace": namespace,
            }
        )
        return OrchestrationResult(
            orchestration_id=f"child-{namespace}",
            steps=[
                AgentStepResult(
                    agent_name="child",
                    input=task,
                    output=f"{task}-产出",
                    status="completed",
                )
            ],
            final_output=f"{task}-产出",
            status="completed",
            total_duration_ms=1.0,
        )

    async def fake_hierarchical(
        self,
        task,
        *,
        agent_refs=None,
        max_conversation_tasks=4,
        max_sub_tasks=5,
        session_id=None,
        conversation_runner=None,
    ):  # type: ignore[no-untyped-def]
        assert conversation_runner is not None
        sub_tasks = [
            SubTask(id="st-1", description="对话任务1", recommendedAgentType="dec-a"),
            SubTask(id="st-2", description="对话任务2", recommendedAgentType="dec-b"),
        ]
        child_results = [
            await conversation_runner(sub_task, index)
            for index, sub_task in enumerate(sub_tasks)
        ]
        return OrchestrationResult(
            orchestration_id="hier-child-runs",
            steps=[
                AgentStepResult(
                    agent_name=sub_task.recommendedAgentType,
                    input=sub_task.description,
                    output=child.final_output,
                    status=child.status,
                    run_id=getattr(sub_task, "child_run_id", None),
                    children=child.steps,
                )
                for sub_task, child in zip(sub_tasks, child_results, strict=True)
            ],
            final_output="两级完成",
            status="completed",
            total_duration_ms=10.0,
        )

    monkeypatch.setattr(AgentOrchestrator, "run_decomposed", fake_run_decomposed)
    monkeypatch.setattr(AgentOrchestrator, "run_hierarchical", fake_hierarchical)
    envelope = await _tool(_run_handler(definitions, calls)).handle(
        {
            "action": "dispatch",
            "mode": "hierarchical",
            "definitionId": definitions[0]["id"],
            "goal": "两级任务",
            "maxConversationTasks": 2,
            "maxSubTasks": 3,
            "agents": [{"definitionId": d["id"]} for d in definitions],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True, envelope
    run_payloads = [
        payload
        for method, path, payload in calls
        if method == "POST" and path.endswith("/runs")
    ]
    assert len(run_payloads) == 3
    parent_payload = run_payloads[0]
    child_payloads = run_payloads[1:]
    assert parent_payload["metadata"]["requestedMode"] == "hierarchical"
    assert [payload["parentRunId"] for payload in child_payloads] == [
        parent_payload["runId"],
        parent_payload["runId"],
    ]
    assert all(payload["mode"] == "decomposed" for payload in child_payloads)
    assert [payload["goal"] for payload in child_payloads] == ["对话任务1", "对话任务2"]
    assert [call["namespace"] for call in child_calls] == ["conv-1", "conv-2"]
    assert all(call["max_sub_tasks"] == 3 for call in child_calls)
    assert [step["runId"] for step in envelope["data"]["steps"]] == [
        payload["runId"] for payload in child_payloads
    ]


@pytest.mark.asyncio
async def test_dispatch_decomposed_requires_goal() -> None:
    definitions = [_raw_definition("11111111-1111-4111-8111-111111111111", "dec-a")]
    envelope = await _tool(_run_handler(definitions, [])).handle(
        {
            "action": "dispatch",
            "mode": "decomposed",
            "definitionId": definitions[0]["id"],
            "agents": [{"definitionId": definitions[0]["id"]}],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_DISPATCH_INPUT_MISSING"


@pytest.mark.asyncio
async def test_dispatch_recursive_maps_chunks_to_agents(monkeypatch: pytest.MonkeyPatch) -> None:
    from types import SimpleNamespace

    from app.services.agent_orchestrator import AgentOrchestrator
    from app.services.agent_teams import TeamOrchestrator

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "rec-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "rec-b"),
    ]
    calls: list[tuple[str, str, str]] = []
    invoke_calls: list[tuple[str, str, str]] = []
    captured: dict[str, Any] = {}

    async def fake_invoke(self, agent_id, input_text, **kwargs):  # type: ignore[no-untyped-def]
        invoke_calls.append((agent_id, input_text, kwargs.get("session_id", "")))
        return SimpleNamespace(
            status="completed",
            final_output=f"{agent_id}:{input_text}",
            total_duration_ms=4.0,
        )

    async def fake_recursive(self, objective, chunks, **kwargs):  # type: ignore[no-untyped-def]
        captured["objective"] = objective
        captured["chunks"] = chunks
        captured["depth"] = kwargs.get("depth")
        captured["runner"] = kwargs.get("runner")
        contributors = await kwargs["runner"](
            [
                {"name": f"part-{index}", "task": f"{objective}::{chunk}"}
                for index, chunk in enumerate(chunks, start=1)
            ],
            2,
        )
        return {
            "ok": True,
            "objective": objective,
            "depth": kwargs.get("depth"),
            "levels": [
                {
                    "round_index": 0,
                    "strategy": "merge",
                    "succeeded": 2,
                    "failed": 0,
                    "contributors": [c.to_dict() for c in contributors],
                }
            ],
            "merged_text": "两片结论合并",
            "final_summary_context": "summary",
        }

    monkeypatch.setattr(AgentOrchestrator, "invoke", fake_invoke)
    monkeypatch.setattr(TeamOrchestrator, "run_recursive", fake_recursive)
    envelope = await _tool(_run_handler(definitions, calls)).handle(
        {
            "action": "dispatch",
            "mode": "recursive",
            "definitionId": definitions[0]["id"],
            "goal": "读完整份材料",
            "chunks": ["前半", "后半"],
            "depth": 2,
            "agents": [{"definitionId": d["id"]} for d in definitions],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["runStatus"] == "succeeded"
    assert captured["objective"] == "读完整份材料"
    assert captured["chunks"] == ["前半", "后半"]
    assert captured["depth"] == 2
    assert len(invoke_calls) == 2
    assert invoke_calls[0][0] == definitions[0]["id"] and "前半" in invoke_calls[0][1]
    assert invoke_calls[1][0] == definitions[1]["id"] and "后半" in invoke_calls[1][1]
    assert envelope["data"]["output"] == "两片结论合并"


@pytest.mark.asyncio
async def test_dispatch_recursive_requires_chunks() -> None:
    definitions = [_raw_definition("11111111-1111-4111-8111-111111111111", "rec-a")]
    envelope = await _tool(_run_handler(definitions, [])).handle(
        {
            "action": "dispatch",
            "mode": "recursive",
            "definitionId": definitions[0]["id"],
            "goal": "读完整份材料",
            "agents": [{"definitionId": definitions[0]["id"]}],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_DISPATCH_INPUT_MISSING"


@pytest.mark.asyncio
async def test_parallel_requires_participants() -> None:
    envelope = await _tool(lambda _r: httpx.Response(200, json={"code": 0})).handle(
        {"action": "dispatch", "definitionId": "def-1", "goal": "做一件小事", "mode": "parallel"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_DISPATCH_INPUT_MISSING"


@pytest.mark.asyncio
async def test_dispatch_parallel_runs_two_agents(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "reviewer-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "reviewer-b"),
    ]
    calls: list[tuple[str, str, dict[str, Any]]] = []

    async def fake_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output=f"{agent.name} 完成", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", fake_run)
    envelope = await _tool(_run_handler(definitions, calls)).handle(
        {
            "action": "dispatch",
            "mode": "parallel",
            "definitionId": definitions[0]["id"],
            "goal": "分别检查前端与后端",
            "agents": [
                {"definitionId": definitions[0]["id"], "goal": "检查前端"},
                {"definitionId": definitions[1]["id"], "goal": "检查后端"},
            ],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["runStatus"] == "succeeded"
    assert len(envelope["data"]["steps"]) == 2
    create_call = next(c for c in calls if c[0] == "POST" and c[1].endswith("/runs"))
    assert create_call[2]["mode"] == "parallel"
    assert create_call[2]["metadata"]["participants"] == [d["id"] for d in definitions]


@pytest.mark.asyncio
async def test_dispatch_pipeline_passes_previous_output(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "drafter"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "reviewer-b"),
    ]
    calls: list[tuple[str, str, dict[str, Any]]] = []
    inputs: list[str] = []

    async def fake_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        inputs.append(user_input)
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output=f"{agent.name}:{user_input}", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", fake_run)
    envelope = await _tool(_run_handler(definitions, calls)).handle(
        {
            "action": "dispatch",
            "mode": "pipeline",
            "definitionId": definitions[0]["id"],
            "goal": "写一段介绍",
            "steps": [
                {"definitionId": definitions[0]["id"], "inputTemplate": "{input}"},
                {
                    "definitionId": definitions[1]["id"],
                    "inputTemplate": "请评审：{prev_output}",
                },
            ],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["runStatus"] == "succeeded"
    assert inputs[0] == "写一段介绍"
    assert "drafter:写一段介绍" in inputs[1]


@pytest.mark.asyncio
async def test_http_error_maps_code_and_retryable() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, json={"code": 503, "message": "库挂了", "errorCode": "STORAGE_UNAVAILABLE"})

    envelope = await _tool(handler).handle(
        {
            "action": "run_list",
            "definitionId": "11111111-1111-4111-8111-111111111111",
        },
        user_id="user-1",
    )

    assert envelope["error"]["code"] == "STORAGE_UNAVAILABLE"
    assert envelope["error"]["retryable"] is True


@pytest.mark.asyncio
async def test_local_pause_requires_run_id() -> None:
    envelope = await _tool(lambda _r: httpx.Response(200, json={"code": 0})).handle(
        {"action": "run_pause"}, user_id="user-1"
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_RUN_ID_REQUIRED"


@pytest.mark.asyncio
async def test_dispatch_single_creates_run_and_executes(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    raw_definition = {
        "id": "11111111-1111-4111-8111-111111111111",
        "version": 4,
        "name": "reviewer-readonly",
        "displayName": "只读评审",
        "description": "测试",
        "role": "reviewer",
        "systemPrompt": "只读评审",
        "tools": ["read_file"],
        "skills": [],
        "model": None,
        "temperature": "0.2",
        "maxTokens": None,
        "maxIterations": 5,
        "permissions": {},
        "memoryPolicy": {},
        "budget": {},
        "concurrencyLimit": 1,
        "isBuiltin": False,
        "isDispatchable": True,
        "ownerUserId": "user-1",
        "teamId": None,
        "scope": "personal",
        "status": "active",
        "marketAgentId": None,
        "metadata": {},
        "updatedAt": "2026-11-28T10:00:00.000Z",
    }
    calls: list[tuple[str, str, dict[str, Any]]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content) if request.content else {}
        calls.append((request.method, request.url.path, payload))
        if request.url.path.endswith("/snapshot"):
            return httpx.Response(
                200,
                json={"code": 0, "data": {"items": [raw_definition], "version": 1732788000000}},
            )
        if request.url.path.endswith("/runs") and request.method == "POST":
            return httpx.Response(
                201, json={"code": 0, "data": {"run": {"id": payload["runId"]}, "created": True}}
            )
        if "/runs/" in request.url.path:
            return httpx.Response(200, json={"code": 0, "data": {"ok": True}})
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    async def fake_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output="评审通过", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", fake_run)
    envelope = await _tool(handler).handle(
        {
            "action": "dispatch",
            "definitionId": "11111111-1111-4111-8111-111111111111",
            "goal": "检查这次改动",
            "mode": "single",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["status"] == "completed"
    assert envelope["data"]["agent"] == "reviewer-readonly"
    create_call = next(c for c in calls if c[0] == "POST" and c[1].endswith("/runs"))
    assert create_call[2]["definitionVersion"] == 4
    assert create_call[2]["mode"] == "single"
    assert create_call[2]["goal"] == "检查这次改动"


@pytest.mark.asyncio
async def test_dispatch_single_accepts_one_participant_in_agents(monkeypatch: pytest.MonkeyPatch) -> None:
    """2026-11-30 真实豆包派发复测：模型会把 single 的 agent 放进 agents[0]。"""
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    raw_definition = _raw_definition("11111111-1111-4111-8111-111111111111", "single-agent")
    calls: list[tuple[str, str, dict[str, Any]]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content) if request.content else {}
        calls.append((request.method, request.url.path, payload))
        if request.url.path.endswith("/snapshot"):
            return httpx.Response(
                200,
                json={"code": 0, "data": {"items": [raw_definition], "version": 1732788000000}},
            )
        if request.url.path.endswith("/runs") and request.method == "POST":
            return httpx.Response(
                201, json={"code": 0, "data": {"run": {"id": payload["runId"]}, "created": True}}
            )
        if "/runs/" in request.url.path:
            return httpx.Response(200, json={"code": 0, "data": {"ok": True}})
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    async def fake_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output="完成", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", fake_run)
    envelope = await _tool(handler).handle(
        {
            "action": "dispatch",
            "mode": "single",
            "goal": "$1做一个单点检查",
            "agents": [{"definitionId": raw_definition["id"]}],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["status"] == "completed"
    create_call = next(c for c in calls if c[0] == "POST" and c[1].endswith("/runs"))
    assert create_call[2]["mode"] == "single"
    assert create_call[2]["goal"] == "做一个单点检查"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "payload_extra",
    [
        {"message": "用一句话介绍你自己，不超过30字。"},
        {"agents": [{"definitionId": "11111111-1111-4111-8111-111111111111", "goal": "从参与者里取任务"}]},
    ],
)
async def test_dispatch_single_accepts_message_or_participant_goal(
    monkeypatch: pytest.MonkeyPatch, payload_extra: dict[str, Any]
) -> None:
    """2026-12-30 真实派活复测：模型把 single 任务写成 message 会先白失败一轮。"""
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    raw_definition = _raw_definition("11111111-1111-4111-8111-111111111111", "single-agent")
    calls: list[tuple[str, str, dict[str, Any]]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content) if request.content else {}
        calls.append((request.method, request.url.path, payload))
        if request.url.path.endswith("/snapshot"):
            return httpx.Response(
                200,
                json={"code": 0, "data": {"items": [raw_definition], "version": 1732788000000}},
            )
        if request.url.path.endswith("/runs") and request.method == "POST":
            return httpx.Response(
                201, json={"code": 0, "data": {"run": {"id": payload["runId"]}, "created": True}}
            )
        if "/runs/" in request.url.path:
            return httpx.Response(200, json={"code": 0, "data": {"ok": True}})
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    async def fake_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output="完成", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", fake_run)
    payload: dict[str, Any] = {"action": "dispatch", "mode": "single", **payload_extra}
    if "agents" not in payload_extra:
        payload["definitionId"] = raw_definition["id"]
    envelope = await _tool(handler).handle(payload, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"]["status"] == "completed"
    create_call = next(c for c in calls if c[0] == "POST" and c[1].endswith("/runs"))
    assert create_call[2]["mode"] == "single"
    expected = payload_extra.get("message") or payload_extra["agents"][0]["goal"]
    assert create_call[2]["goal"] == expected


@pytest.mark.asyncio
async def test_run_pause_routes_multi_mode_to_safe_boundary(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """multi 不再一刀切拒绝：pause_session 交给编排器的安全边界检查点。"""
    import app.services.agent_run_control as run_control

    seen: list[tuple[str, str]] = []

    async def fake_pause_session(session_id: str, user_id: str):
        seen.append((session_id, user_id))
        return run_control.PauseResult(
            outcome=run_control.PauseOutcome.PAUSED,
            changed=True,
            checkpoint_id="ckpt-multi",
            detail="multi boundary",
        )

    async def fake_await_paused(self, *, run_id: str, user_id: str, data: dict):
        data["runStatus"] = "paused"
        return data

    monkeypatch.setattr(run_control, "pause_session", fake_pause_session)
    monkeypatch.setattr(
        type(_tool(httpx.MockTransport(lambda _r: httpx.Response(200, json={})))),
        "_await_paused",
        fake_await_paused,
    )

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "run_get",
                    "result": {
                        "id": "run-multi",
                        "status": "running",
                        "sessionId": "session-multi",
                        "mode": "parallel",
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "run_pause", "runId": "run-multi"}, user_id="user-1"
    )

    assert seen == [("session-multi", "user-1")]
    assert envelope["ok"] is True
    assert envelope["data"]["checkpointId"] == "ckpt-multi"


@pytest.mark.asyncio
async def test_run_resume_rejects_non_paused_run() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "run_get",
                    "result": {
                        "id": "run-running",
                        "status": "running",
                        "sessionId": "session-running",
                        "mode": "single",
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "run_resume", "runId": "run-running"}, user_id="user-1"
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_RUN_NOT_PAUSED"


@pytest.mark.asyncio
async def test_run_pause_checkpoint_unavailable_still_waits_for_pause(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import app.services.agent_run_control as run_control

    async def fake_pause_session(_session_id: str, _user_id: str):
        return run_control.PauseResult(
            outcome=run_control.PauseOutcome.CHECKPOINT_UNAVAILABLE,
            changed=True,
            detail="暂停标志已置位但检查点未落盘",
        )

    monkeypatch.setattr(run_control, "pause_session", fake_pause_session)
    get_calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        if body.get("action") == "run_get":
            get_calls["n"] += 1
            status = "paused" if get_calls["n"] >= 2 else "running"
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "action": "run_get",
                        "result": {
                            "id": "run-early",
                            "status": status,
                            "sessionId": "session-early",
                            "mode": "single",
                        },
                    },
                },
            )
        raise AssertionError(f"unexpected action: {body}")

    envelope = await _tool(handler).handle(
        {"action": "run_pause", "runId": "run-early"}, user_id="user-1"
    )

    assert envelope["ok"] is True
    assert envelope["data"]["outcome"] == "paused"
    assert envelope["data"]["runStatus"] == "paused"
    assert envelope["data"]["checkpointPending"] is True


@pytest.mark.asyncio
async def test_run_talk_prefers_local_steer(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(ops_module, "request_local_steer", lambda _run_id, _text: True)

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "run_get",
                    "result": {
                        "id": "run-live",
                        "status": "running",
                        "sessionId": "session-live",
                        "mode": "single",
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "run_talk", "runId": "run-live", "message": "补充风险点"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["outcome"] == "steered"
    assert envelope["data"]["delivery"] == "next_iteration"


@pytest.mark.asyncio
async def test_run_talk_queues_remote_steer_when_local_miss(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(ops_module, "request_local_steer", lambda _run_id, _text: False)
    queued: list[tuple[str, str]] = []

    async def fake_remote(run_id: str, text: str) -> bool:
        queued.append((run_id, text))
        return True

    monkeypatch.setattr(ops_module, "request_remote_steer", fake_remote)

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "run_get",
                    "result": {
                        "id": "run-remote",
                        "status": "running",
                        "sessionId": "session-remote",
                        "mode": "single",
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "run_talk", "runId": "run-remote", "message": "补充风险点"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["outcome"] == "queued"
    assert envelope["data"]["remote"] is True
    assert envelope["data"]["delivery"] == "next_iteration"
    assert queued == [("run-remote", "补充风险点")]


@pytest.mark.asyncio
async def test_health_is_passthrough() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"code": 0, "data": {"action": "health", "result": {"ok": True}}})

    envelope = await _tool(handler).handle({"action": "health"}, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"] == {"ok": True}


@pytest.mark.asyncio
async def test_run_cancel_without_local_task_is_not_local(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def no_remote_cancel(*_args: Any, **_kwargs: Any) -> bool:
        return False

    monkeypatch.setattr(ops_module, "request_remote_cancel", no_remote_cancel)

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/ops"):
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": "run-remote",
                            "status": "running",
                            "sessionId": "session-remote",
                            "mode": "single",
                        }
                    },
                },
            )
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    envelope = await _tool(handler).handle(
        {"action": "run_cancel", "runId": "run-remote"}, user_id="user-1"
    )

    assert envelope["ok"] is True
    assert envelope["data"]["outcome"] == "not_local"
    assert envelope["data"]["runStatus"] == "running"
    assert "跨实例取消位不可用" in envelope["data"]["reason"]


@pytest.mark.asyncio
async def test_run_cancel_remote_waits_for_ledger_terminal(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = {"run_get": 0}

    async def remote_task(*_args: Any, **_kwargs: Any) -> bool:
        return True

    async def append_event(**_kwargs: Any) -> bool:
        return True

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content) if request.content else {}
        if request.url.path.endswith("/ops") and payload.get("action") == "run_get":
            calls["run_get"] += 1
            status = "running" if calls["run_get"] == 1 else "canceled"
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": "run-remote",
                            "status": status,
                            "sessionId": "session-remote",
                        }
                    },
                },
            )
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    monkeypatch.setattr(ops_module, "request_remote_cancel", remote_task)
    monkeypatch.setattr(ops_module, "_REMOTE_CANCEL_TIMEOUT_SECONDS", 1.0)
    monkeypatch.setattr(ops_module, "_REMOTE_CANCEL_POLL_SECONDS", 0.01)
    tool = _tool(handler)
    tool._append_cancel_event = AsyncMock(side_effect=append_event)  # type: ignore[method-assign]

    envelope = await tool.handle({"action": "run_cancel", "runId": "run-remote"}, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"]["outcome"] == "cancelled"
    assert envelope["data"]["runStatus"] == "canceled"
    assert envelope["data"]["remoteRequested"] is True
    assert envelope["data"]["cancelEventWritten"] is True


@pytest.mark.asyncio
async def test_run_stop_requests_local_graceful_stop_without_hard_cancel(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.agent_task_registry import (
        register_run_control,
        unregister_run_control,
    )

    class Control:
        def __init__(self) -> None:
            self.stop_requested = False

        def request_stop(self) -> None:
            self.stop_requested = True

    control = Control()
    register_run_control("run-stop", control)
    calls = {"run_get": 0}

    async def append_event(**_kwargs: Any) -> bool:
        return True

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content) if request.content else {}
        if request.url.path.endswith("/ops") and payload.get("action") == "run_get":
            calls["run_get"] += 1
            status = "running" if calls["run_get"] == 1 else "canceled"
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": "run-stop",
                            "status": status,
                            "sessionId": "session-stop",
                        }
                    },
                },
            )
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    monkeypatch.setattr(ops_module, "_GRACEFUL_STOP_TIMEOUT_SECONDS", 1.0)
    monkeypatch.setattr(ops_module, "_REMOTE_CANCEL_POLL_SECONDS", 0.01)
    tool = _tool(handler)
    tool._append_cancel_event = AsyncMock(side_effect=append_event)  # type: ignore[method-assign]

    try:
        envelope = await tool.handle(
            {"action": "run_stop", "runId": "run-stop"}, user_id="user-1"
        )
    finally:
        unregister_run_control("run-stop", control)

    assert envelope["ok"] is True
    assert control.stop_requested is True
    assert envelope["data"]["outcome"] == "stopped"
    assert envelope["data"]["stopRequested"] is True
    assert envelope["data"]["remoteRequested"] is False
    assert envelope["data"]["cancelEventWritten"] is True
    assert tool._append_cancel_event.await_args.kwargs["error_code"] == "AGENT_RUN_STOPPED"


@pytest.mark.asyncio
async def test_run_stop_remote_waits_for_ledger_terminal(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    requests: list[dict[str, Any]] = []
    calls = {"run_get": 0}

    async def remote_task(*_args: Any, **kwargs: Any) -> bool:
        requests.append(kwargs)
        return True

    async def append_event(**_kwargs: Any) -> bool:
        return True

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content) if request.content else {}
        if request.url.path.endswith("/ops") and payload.get("action") == "run_get":
            calls["run_get"] += 1
            status = "running" if calls["run_get"] == 1 else "canceled"
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": "run-remote-stop",
                            "status": status,
                            "sessionId": "session-remote-stop",
                        }
                    },
                },
            )
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    monkeypatch.setattr(ops_module, "request_remote_cancel", remote_task)
    monkeypatch.setattr(ops_module, "_GRACEFUL_STOP_TIMEOUT_SECONDS", 1.0)
    monkeypatch.setattr(ops_module, "_REMOTE_CANCEL_POLL_SECONDS", 0.01)
    tool = _tool(handler)
    tool._append_cancel_event = AsyncMock(side_effect=append_event)  # type: ignore[method-assign]

    envelope = await tool.handle(
        {"action": "run_stop", "runId": "run-remote-stop"}, user_id="user-1"
    )

    assert envelope["ok"] is True
    assert requests and requests[0]["action"] == "run_stop"
    assert envelope["data"]["outcome"] == "stopped"
    assert envelope["data"]["remoteRequested"] is True


@pytest.mark.asyncio
async def test_run_retry_replays_dispatch_snapshot(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    definition = _raw_definition("11111111-1111-4111-8111-111111111111", "retry-agent")
    calls: list[tuple[str, str, dict[str, Any]]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content) if request.content else {}
        calls.append((request.method, request.url.path, payload))
        if request.url.path.endswith("/ops"):
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": "run-old",
                            "definitionId": definition["id"],
                            "definitionName": "retry-agent",
                            "mode": "single",
                            "goal": "重试任务",
                            "status": "failed",
                            "metadata": {
                                "dispatchPayload": {
                                    "mode": "single",
                                    "definitionId": definition["id"],
                                    "goal": "重试任务",
                                }
                            },
                        }
                    },
                },
            )
        if request.url.path.endswith("/snapshot"):
            return httpx.Response(
                200, json={"code": 0, "data": {"items": [definition], "version": 3}}
            )
        if request.url.path.endswith("/runs") and request.method == "POST":
            return httpx.Response(201, json={"code": 0, "data": {"created": True}})
        if "/runs/" in request.url.path:
            return httpx.Response(200, json={"code": 0, "data": {"ok": True}})
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    async def fake_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output="重试完成", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", fake_run)
    envelope = await _tool(handler).handle(
        {"action": "run_retry", "runId": "run-old"}, user_id="user-1"
    )

    assert envelope["ok"] is True
    assert envelope["data"]["retriedFrom"] == "run-old"
    assert envelope["data"]["requestedMode"] == "single"
    assert envelope["data"]["run"]["status"] == "completed"
    assert envelope["data"]["run"]["runStatus"] == "succeeded"
    create_call = next(c for c in calls if c[0] == "POST" and c[1].endswith("/runs"))
    assert create_call[2]["sessionId"].endswith("-session")


@pytest.mark.asyncio
async def test_dispatch_cloud_forwards_with_local_target_and_returns_remote_run(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["body"] = json.loads(request.content)
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "runId": "run-cloud",
                    "status": "completed",
                    "runStatus": "succeeded",
                    "output": "云端做完了",
                },
            },
        )

    monkeypatch.setenv("CLOUD_EXECUTOR_URL", "http://cloud.test")
    monkeypatch.setenv("AI_CALLBACK_SECRET", "internal-service")
    monkeypatch.delenv("JWT_SECRET", raising=False)

    envelope = await _tool(handler).handle(
        {
            "action": "dispatch",
            "mode": "single",
            "executionTarget": "cloud",
            "definitionId": "00000000-0000-4000-8000-000000000001",
            "goal": "在云上跑",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True, envelope
    assert envelope["data"]["runId"] == "run-cloud"
    assert envelope["data"]["executionTarget"] == "cloud"
    assert seen["url"] == "http://cloud.test/api/v1/ai/master/remote-dispatch"
    assert seen["body"]["payload"]["executionTarget"] == "local"
    assert seen["body"]["ownerUserId"] == "user-1"


@pytest.mark.asyncio
async def test_dispatch_cloud_without_url_is_explicitly_rejected(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("CLOUD_EXECUTOR_URL", raising=False)

    envelope = await _tool(lambda _r: httpx.Response(200, json={})).handle(
        {
            "action": "dispatch",
            "mode": "single",
            "executionTarget": "cloud",
            "definitionId": "00000000-0000-4000-8000-000000000001",
            "goal": "在云上跑",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "CLOUD_EXECUTOR_NOT_CONFIGURED"


@pytest.mark.asyncio
async def test_dispatch_plan_only_single_returns_plan_without_run() -> None:
    """planOnly：校验与真派一致，但不建 run、不落账本、不调模型。"""
    definition = _raw_definition("11111111-1111-4111-8111-111111111111", "planner")
    calls: list[tuple[str, str, dict[str, Any]]] = []

    envelope = await _tool(_run_handler([definition], calls)).handle(
        {
            "action": "dispatch",
            "mode": "single",
            "definitionId": definition["id"],
            "goal": "检查这次改动",
            "planOnly": True,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True, envelope
    data = envelope["data"]
    assert data["planOnly"] is True
    assert data["plan"]["mode"] == "single"
    assert data["plan"]["modeLabel"] == "单人执行"
    assert data["plan"]["estimatedRuns"] == 1
    assert data["plan"]["participants"][0]["displayName"] == "planner"
    assert not [call for call in calls if call[0] == "POST" and call[1].endswith("/runs")]


@pytest.mark.asyncio
async def test_dispatch_admin_resolves_other_owner_personal_agent() -> None:
    """管理员按列表可见面解析他人个人智能体（2026-12-30 AGENT_NOT_FOUND 回归）。"""
    definition = _raw_definition("11111111-1111-4111-8111-111111111111", "other-owner-agent")
    definition["ownerUserId"] = "other-user"
    calls: list[tuple[str, str, dict[str, Any]]] = []
    args = {
        "action": "dispatch",
        "mode": "single",
        "name": "other-owner-agent",
        "goal": "管理员代派任务",
        "planOnly": True,
    }

    admin = await _tool(_run_handler([definition], calls)).handle(
        args, user_id="admin-1", user_role=1
    )
    assert admin["ok"] is True, admin
    assert admin["data"]["plan"]["participants"][0]["displayName"] == "other-owner-agent"

    outsider = await _tool(_run_handler([definition], calls)).handle(
        args, user_id="other-user-2", user_role=0
    )
    assert outsider["ok"] is False
    assert outsider["error"]["code"] == "AGENT_NOT_FOUND"


@pytest.mark.asyncio
async def test_dispatch_plan_only_hierarchical_estimates_without_runs() -> None:
    definitions = [
        _raw_definition("11111111-1111-4111-8111-111111111111", "dec-a"),
        _raw_definition("22222222-2222-4222-8222-222222222222", "dec-b"),
    ]
    calls: list[tuple[str, str, dict[str, Any]]] = []

    envelope = await _tool(_run_handler(definitions, calls)).handle(
        {
            "action": "dispatch",
            "mode": "hierarchical",
            "definitionId": definitions[0]["id"],
            "goal": "两级任务",
            "maxConversationTasks": 2,
            "maxSubTasks": 3,
            "agents": [{"definitionId": d["id"]} for d in definitions],
            "planOnly": True,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True, envelope
    plan = envelope["data"]["plan"]
    assert plan["modeLabel"] == "两级分层"
    assert plan["estimatedRuns"] == 6
    assert [row["name"] for row in plan["participants"]] == ["dec-a", "dec-b"]
    assert not [call for call in calls if call[0] == "POST" and call[1].endswith("/runs")]


@pytest.mark.asyncio
async def test_dispatch_plan_only_still_rejects_missing_participants() -> None:
    envelope = await _tool(lambda _r: httpx.Response(200, json={"code": 0})).handle(
        {
            "action": "dispatch",
            "mode": "parallel",
            "definitionId": "def-1",
            "goal": "做一件小事",
            "planOnly": True,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_DISPATCH_INPUT_MISSING"


@pytest.mark.asyncio
async def test_run_history_reads_subagent_conversation(monkeypatch: pytest.MonkeyPatch) -> None:
    """O75：总管按 runId 调阅子智能体对话，只取 user/assistant 原话，跳过标题/工具/空行。"""
    from app.services import memory as memory_module

    captured: dict[str, Any] = {}

    async def fake_get(session_id: str, limit: int = 100, *, user_id: str | None = None):
        captured["session_id"] = session_id
        captured["limit"] = limit
        captured["user_id"] = user_id
        return [
            {"role": "session_title", "content": "改名标题", "timestamp": "t0"},
            {"role": "user", "content": "帮我查竞品", "timestamp": "t1"},
            {"role": "tool", "content": "调用搜索", "timestamp": "t2"},
            {"role": "assistant", "content": "竞品有三家", "timestamp": "t3"},
            {"role": "assistant", "content": "", "timestamp": "t4"},
        ]

    monkeypatch.setattr(memory_module.memory_store, "get", fake_get)

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "run_get",
                    "result": {
                        "id": "run-h",
                        "status": "succeeded",
                        "sessionId": "session-h",
                        "mode": "single",
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "run_history", "runId": "run-h", "limit": 30}, user_id="user-1"
    )

    assert envelope["ok"] is True, envelope
    data = envelope["data"]
    assert data["runId"] == "run-h"
    assert data["sessionId"] == "session-h"
    assert data["count"] == 2
    assert [m["role"] for m in data["messages"]] == ["user", "assistant"]
    assert data["messages"][0]["content"] == "帮我查竞品"
    assert captured["session_id"] == "session-h"
    assert captured["limit"] == 30
    # 与 orchestrator 写入同键：不带 user_id 前缀
    assert captured["user_id"] is None


@pytest.mark.asyncio
async def test_run_history_requires_session() -> None:
    """O75：run 没有 sessionId 时明确报错，不静默返回空历史。"""

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {"action": "run_get", "result": {"id": "run-x", "status": "running"}},
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "run_history", "runId": "run-x"}, user_id="user-1"
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_RUN_SESSION_MISSING"


@pytest.mark.asyncio
async def test_chat_list_lists_own_agent_sessions(monkeypatch: pytest.MonkeyPatch) -> None:
    """2026-12-19：总管列单聊会话——只认 agent- 前缀、按更新时间倒序、可按 query 过滤。"""
    from app.services import memory as memory_module

    sessions = {
        "agent-11111111-1111-1111-1111-111111111111-1700000000000": [
            {"role": "session_title", "content": "接口方案", "timestamp": "2026-12-18T09:00:00"},
            {"role": "user", "content": "帮我设计登录接口", "timestamp": "2026-12-18T08:00:00"},
            {"role": "assistant", "content": "先定鉴权方式", "timestamp": "2026-12-18T08:00:05"},
        ],
        "agent-11111111-1111-1111-1111-111111111111-1700000001000": [
            {"role": "user", "content": "写个周报", "timestamp": "2026-12-17T08:00:00"},
            {"role": "assistant", "content": "好的", "timestamp": "2026-12-17T08:00:05"},
        ],
        "master-abc": [{"role": "user", "content": "总管会话", "timestamp": "2026-12-18T10:00:00"}],
    }
    list_users: list[str | None] = []

    async def fake_list(user_id: str | None = None) -> list[str]:
        list_users.append(user_id)
        return list(sessions)

    async def fake_get(session_id: str, limit: int = 100, *, user_id: str | None = None):
        return sessions[session_id]

    monkeypatch.setattr(memory_module.memory_store, "list_sessions", fake_list)
    monkeypatch.setattr(memory_module.memory_store, "get", fake_get)

    handler = lambda _request: httpx.Response(200, json={"code": 0})  # noqa: E731
    envelope = await _tool(handler).handle({"action": "chat_list", "limit": 10}, user_id="user-1")

    assert envelope["ok"] is True, envelope
    data = envelope["data"]
    assert data["total"] == 2
    assert list_users == ["user-1"]
    first = data["sessions"][0]
    assert first["sessionId"].endswith("-1700000000000")
    assert first["title"] == "接口方案"
    assert first["lastMessage"] == "先定鉴权方式"
    assert first["definitionId"] == "11111111-1111-1111-1111-111111111111"
    assert first["updatedAt"] == "2026-12-18T08:00:05Z"

    filtered = await _tool(handler).handle(
        {"action": "chat_list", "query": "周报"}, user_id="user-1"
    )
    assert filtered["ok"] is True
    assert filtered["data"]["total"] == 1
    assert filtered["data"]["sessions"][0]["title"] == "写个周报"


@pytest.mark.asyncio
async def test_chat_list_resolves_name_passed_as_definition_id(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """模型把中文名填进 definitionId 时，按名字解析回真实 id，不能静默返回空列表。"""
    from types import SimpleNamespace

    import app.services.agent_definition_provider as provider_module
    from app.services import memory as memory_module

    definition_id = "22222222-2222-4222-8222-222222222222"
    sessions = {
        f"agent-{definition_id}-1700000000000": [
            {"role": "user", "content": "整理本周周报", "timestamp": "2026-12-18T08:00:00"},
            {"role": "assistant", "content": "好的", "timestamp": "2026-12-18T08:00:05"},
        ]
    }
    resolved: list[str] = []

    class FakeProvider:
        def __init__(self, *_args: Any, **_kwargs: Any) -> None:
            pass

        async def prepare(self) -> None:
            return None

        def resolve(self, ref: str) -> Any:
            resolved.append(ref)
            return SimpleNamespace(id=definition_id)

    async def fake_list(user_id: str | None = None) -> list[str]:
        return list(sessions)

    async def fake_get(session_id: str, limit: int = 100, *, user_id: str | None = None):
        return sessions[session_id]

    monkeypatch.setattr(provider_module, "AgentDefinitionProvider", FakeProvider)
    monkeypatch.setattr(memory_module.memory_store, "list_sessions", fake_list)
    monkeypatch.setattr(memory_module.memory_store, "get", fake_get)

    handler = lambda _request: httpx.Response(200, json={"code": 0})  # noqa: E731
    envelope = await _tool(handler).handle(
        {"action": "chat_list", "definitionId": "周报整理员"}, user_id="user-1"
    )

    assert envelope["ok"] is True, envelope
    assert resolved == ["周报整理员"]
    assert envelope["data"]["total"] == 1
    assert envelope["data"]["sessions"][0]["definitionId"] == definition_id


@pytest.mark.asyncio
async def test_run_list_resolves_name_passed_as_definition_id(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """run_list 的 definitionId 被模型填成中文名时，先解析成真实 UUID 再查。"""
    from types import SimpleNamespace

    import app.services.agent_definition_provider as provider_module

    definition_id = "33333333-3333-4333-8333-333333333333"
    resolved: list[str] = []
    captured: dict[str, Any] = {}

    class FakeProvider:
        def __init__(self, *_args: Any, **_kwargs: Any) -> None:
            pass

        async def prepare(self) -> None:
            return None

        def resolve(self, ref: str) -> Any:
            resolved.append(ref)
            return SimpleNamespace(id=definition_id)

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={"code": 0, "data": {"action": "run_list", "result": {"items": [], "total": 0}}},
        )

    monkeypatch.setattr(provider_module, "AgentDefinitionProvider", FakeProvider)
    envelope = await _tool(handler).handle(
        {"action": "run_list", "definitionId": "周报整理员"}, user_id="user-1"
    )

    assert envelope["ok"] is True, envelope
    assert resolved == ["周报整理员"]
    assert captured["definitionId"] == definition_id


@pytest.mark.asyncio
async def test_chat_history_reads_agent_single_chat(monkeypatch: pytest.MonkeyPatch) -> None:
    """2026-12-19：总管按 sessionId 调阅单聊原话；非 agent- 前缀或缺 id 都明确拒绝。"""
    from app.services import memory as memory_module

    captured: dict[str, Any] = {}

    async def fake_get(session_id: str, limit: int = 100, *, user_id: str | None = None):
        captured.update(session_id=session_id, limit=limit, user_id=user_id)
        return [
            {"role": "session_title", "content": "改名标题", "timestamp": "t0"},
            {"role": "user", "content": "上次说的方案继续", "timestamp": "t1"},
            {"role": "tool", "content": "检索", "timestamp": "t2"},
            {"role": "assistant", "content": "好，接着改鉴权", "timestamp": "t3"},
        ]

    monkeypatch.setattr(memory_module.memory_store, "get", fake_get)

    handler = lambda _request: httpx.Response(200, json={"code": 0})  # noqa: E731
    envelope = await _tool(handler).handle(
        {"action": "chat_history", "sessionId": "agent-abc-1", "limit": 20}, user_id="user-1"
    )
    assert envelope["ok"] is True, envelope
    assert envelope["data"]["count"] == 2
    assert [m["role"] for m in envelope["data"]["messages"]] == ["user", "assistant"]
    assert captured["session_id"] == "agent-abc-1"
    assert captured["limit"] == 20
    assert captured["user_id"] == "user-1"

    bad = await _tool(handler).handle(
        {"action": "chat_history", "sessionId": "master-1"}, user_id="user-1"
    )
    assert bad["ok"] is False
    assert bad["error"]["code"] == "AGENT_CHAT_SESSION_INVALID"

    missing = await _tool(handler).handle({"action": "chat_history"}, user_id="user-1")
    assert missing["ok"] is False
    assert missing["error"]["code"] == "AGENT_CHAT_SESSION_REQUIRED"


@pytest.mark.asyncio
async def test_chat_send_new_session_uses_same_single_chat_chain(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """2026-12-20：总管给某只智能体单聊发消息，走同一条人格/边界/出口安全链。"""
    from types import SimpleNamespace

    import app.services.agent_definition_provider as provider_module
    from app.services.conversation import conversation_service

    definition_id = "11111111-1111-1111-1111-111111111111"
    resolved_refs: list[str] = []
    captured: dict[str, Any] = {}

    class FakeProvider:
        def __init__(self, *_args: Any, **_kwargs: Any) -> None:
            pass

        async def prepare(self) -> None:
            return None

        def resolve(self, ref: str) -> Any:
            resolved_refs.append(ref)
            return SimpleNamespace(
                id=definition_id,
                name="weekly",
                display_name="周报整理员",
                description="整理周报",
                system_prompt="你负责把周报整理成表格。",
                role="assistant",
                status="active",
                model="test-model",
            )

    async def fake_chat(**kwargs: Any) -> object:
        captured.update(kwargs)
        return object()

    monkeypatch.setattr(provider_module, "AgentDefinitionProvider", FakeProvider)
    monkeypatch.setattr(conversation_service, "chat", fake_chat)
    monkeypatch.setattr(
        conversation_service,
        "result_to_dict",
        lambda _result: {"final_response": "已记下，以后统一用表格输出。"},
    )

    handler = lambda _request: httpx.Response(200, json={"code": 0})  # noqa: E731
    envelope = await _tool(handler).handle(
        {"action": "chat_send", "definitionId": definition_id, "message": "以后周报统一用表格输出"},
        user_id="user-1",
        user_role=7,
    )

    assert envelope["ok"] is True, envelope
    data = envelope["data"]
    assert resolved_refs == [definition_id]
    assert data["name"] == "周报整理员"
    assert data["newSession"] is True
    assert data["sessionId"].startswith(f"agent-{definition_id}-")
    assert data["reply"] == "已记下，以后统一用表格输出。"
    assert captured["user_input"] == "以后周报统一用表格输出"
    assert captured["session_id"] == data["sessionId"]
    assert captured["user_id"] == "user-1"
    assert captured["user_role"] == 7
    assert captured["allowed_tools"] == ["subagent_tools"]
    assert captured["max_iterations"] == 4
    assert "你负责把周报整理成表格。" in captured["system_prompt"]
    assert "不是总管" in captured["system_prompt"]


@pytest.mark.asyncio
async def test_chat_send_continues_session_and_guards_target(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """带 sessionId 就接续原对话；别的智能体的会话、空消息、非单聊会话都明确拒绝。"""
    from types import SimpleNamespace

    import app.services.agent_definition_provider as provider_module
    from app.services.conversation import conversation_service

    definition_id = "11111111-1111-1111-1111-111111111111"
    existing_session = f"agent-{definition_id}-1700000000000"
    resolved_refs: list[str] = []
    chat_calls: list[dict[str, Any]] = []

    class FakeProvider:
        def __init__(self, *_args: Any, **_kwargs: Any) -> None:
            pass

        async def prepare(self) -> None:
            return None

        def resolve(self, ref: str) -> Any:
            resolved_refs.append(ref)
            return SimpleNamespace(
                id=definition_id,
                name="weekly",
                display_name="周报整理员",
                description="整理周报",
                system_prompt="你负责整理周报。",
                role="assistant",
                status="active",
                model=None,
            )

    async def fake_chat(**kwargs: Any) -> object:
        chat_calls.append(kwargs)
        return object()

    monkeypatch.setattr(provider_module, "AgentDefinitionProvider", FakeProvider)
    monkeypatch.setattr(conversation_service, "chat", fake_chat)
    monkeypatch.setattr(
        conversation_service,
        "result_to_dict",
        lambda _result: {"final_response": "接着上次的方案继续。"},
    )

    handler = lambda _request: httpx.Response(200, json={"code": 0})  # noqa: E731
    tool = _tool(handler)
    continued = await tool.handle(
        {"action": "chat_send", "sessionId": existing_session, "message": "按上次说的继续"},
        user_id="user-1",
    )
    assert continued["ok"] is True, continued
    assert resolved_refs[-1] == definition_id
    assert continued["data"]["newSession"] is False
    assert continued["data"]["sessionId"] == existing_session
    assert chat_calls[-1]["session_id"] == existing_session

    mismatch = await tool.handle(
        {
            "action": "chat_send",
            "definitionId": definition_id,
            "sessionId": "agent-22222222-2222-2222-2222-222222222222-1700000000000",
            "message": "在吗",
        },
        user_id="user-1",
    )
    assert mismatch["ok"] is False
    assert mismatch["error"]["code"] == "AGENT_CHAT_SESSION_MISMATCH"
    assert len(chat_calls) == 1

    bad_session = await tool.handle(
        {"action": "chat_send", "sessionId": "master-1", "message": "在吗"}, user_id="user-1"
    )
    assert bad_session["ok"] is False
    assert bad_session["error"]["code"] == "AGENT_CHAT_SESSION_INVALID"

    missing_message = await tool.handle(
        {"action": "chat_send", "definitionId": definition_id}, user_id="user-1"
    )
    assert missing_message["ok"] is False
    assert missing_message["error"]["code"] == "AGENT_MESSAGE_REQUIRED"


@pytest.mark.asyncio
async def test_chat_delete_clears_own_session_and_rejects_foreign(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """2026-12-20：总管删除单聊会话——只删自己账号下目标智能体的，找不到如实报未删。"""
    from types import SimpleNamespace

    import app.services.agent_definition_provider as provider_module
    from app.services import memory as memory_module

    definition_id = "11111111-1111-1111-1111-111111111111"
    existing_session = f"agent-{definition_id}-1700000000000"
    empty_session = f"agent-{definition_id}-1700000009999"
    cleared: list[tuple[str, str | None]] = []

    class FakeProvider:
        def __init__(self, *_args: Any, **_kwargs: Any) -> None:
            pass

        async def prepare(self) -> None:
            return None

        def resolve(self, _ref: str) -> Any:
            return SimpleNamespace(
                id=definition_id,
                name="weekly",
                display_name="周报整理员",
                description="整理周报",
                system_prompt="你负责整理周报。",
                role="assistant",
                status="active",
                model=None,
            )

    async def fake_get(session_id: str, limit: int = 100, *, user_id: str | None = None):
        return [{"role": "user", "content": "在吗"}] if session_id == existing_session else []

    async def fake_clear(session_id: str, *, user_id: str | None = None) -> None:
        cleared.append((session_id, user_id))

    monkeypatch.setattr(provider_module, "AgentDefinitionProvider", FakeProvider)
    monkeypatch.setattr(memory_module.memory_store, "get", fake_get)
    monkeypatch.setattr(memory_module.memory_store, "clear", fake_clear)

    handler = lambda _request: httpx.Response(200, json={"code": 0})  # noqa: E731
    tool = _tool(handler)
    deleted = await tool.handle(
        {"action": "chat_delete", "sessionId": existing_session, "confirm": True}, user_id="user-1"
    )
    assert deleted["ok"] is True, deleted
    assert deleted["data"]["found"] is True
    assert deleted["data"]["deleted"] is True
    assert deleted["data"]["name"] == "周报整理员"
    assert cleared == [(existing_session, "user-1")]

    # 缺少 confirm 时先拒绝、不删；服务端确认硬门会在调用链上进一步校验用户消息
    unconfirmed_session = f"agent-{definition_id}-1700000001111"
    unconfirmed = await tool.handle(
        {"action": "chat_delete", "sessionId": unconfirmed_session}, user_id="user-1"
    )
    assert unconfirmed["ok"] is False
    assert unconfirmed["error"]["code"] == "AGENT_CHAT_DELETE_CONFIRM_REQUIRED"
    assert cleared == [(existing_session, "user-1")]

    missing = await tool.handle(
        {"action": "chat_delete", "sessionId": empty_session, "confirm": True}, user_id="user-1"
    )
    assert missing["ok"] is True, missing
    assert missing["data"]["found"] is False
    assert missing["data"]["deleted"] is False
    assert cleared[-1] == (empty_session, "user-1")

    mismatch = await tool.handle(
        {
            "action": "chat_delete",
            "sessionId": "agent-22222222-2222-2222-2222-222222222222-1700000000000",
        },
        user_id="user-1",
    )
    assert mismatch["ok"] is False
    assert mismatch["error"]["code"] == "AGENT_CHAT_SESSION_MISMATCH"
    assert len(cleared) == 2

    invalid = await tool.handle(
        {"action": "chat_delete", "sessionId": "master-1"}, user_id="user-1"
    )
    assert invalid["ok"] is False
    assert invalid["error"]["code"] == "AGENT_CHAT_SESSION_INVALID"

    missing_id = await tool.handle({"action": "chat_delete"}, user_id="user-1")
    assert missing_id["ok"] is False
    assert missing_id["error"]["code"] == "AGENT_CHAT_SESSION_REQUIRED"


async def test_chat_rename_updates_own_title_and_rejects_blank_or_foreign(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """2026-12-20：总管给单聊改名——空白归一、超长截 60、空标题拒绝、找不到不写幽灵行。"""
    from types import SimpleNamespace

    import app.services.agent_definition_provider as provider_module
    from app.services import memory as memory_module

    definition_id = "11111111-1111-1111-1111-111111111111"
    existing_session = f"agent-{definition_id}-1700000000000"
    missing_session = f"agent-{definition_id}-1700000008888"
    added: list[tuple[str, str, str, str | None]] = []

    class FakeProvider:
        def __init__(self, *_args: Any, **_kwargs: Any) -> None:
            pass

        async def prepare(self) -> None:
            return None

        def resolve(self, _ref: str) -> Any:
            return SimpleNamespace(
                id=definition_id,
                name="weekly",
                display_name="周报整理员",
                description="整理周报",
                system_prompt="你负责整理周报。",
                role="assistant",
                status="active",
                model=None,
            )

    async def fake_get(session_id: str, limit: int = 100, *, user_id: str | None = None):
        return [{"role": "user", "content": "在吗"}] if session_id == existing_session else []

    async def fake_add(
        session_id: str,
        role: str,
        content: str,
        metadata: dict[str, Any] | None = None,
        *,
        user_id: str | None = None,
    ) -> None:
        added.append((session_id, role, content, user_id))

    monkeypatch.setattr(provider_module, "AgentDefinitionProvider", FakeProvider)
    monkeypatch.setattr(memory_module.memory_store, "get", fake_get)
    monkeypatch.setattr(memory_module.memory_store, "add", fake_add)

    handler = lambda _request: httpx.Response(200, json={"code": 0})  # noqa: E731
    tool = _tool(handler)

    renamed = await tool.handle(
        {
            "action": "chat_rename",
            "sessionId": existing_session,
            "title": "  周报  整理  新标题  ",
        },
        user_id="user-1",
    )
    assert renamed["ok"] is True, renamed
    assert renamed["data"]["renamed"] is True
    assert renamed["data"]["title"] == "周报 整理 新标题"
    assert renamed["data"]["name"] == "周报整理员"
    assert added == [(existing_session, "session_title", "周报 整理 新标题", "user-1")]

    long_title = await tool.handle(
        {"action": "chat_rename", "sessionId": existing_session, "title": "长" * 70},
        user_id="user-1",
    )
    assert long_title["ok"] is True, long_title
    assert len(long_title["data"]["title"]) == 60
    assert added[-1][2] == "长" * 60

    blank = await tool.handle(
        {"action": "chat_rename", "sessionId": existing_session, "title": "   "},
        user_id="user-1",
    )
    assert blank["ok"] is False
    assert blank["error"]["code"] == "AGENT_CHAT_TITLE_REQUIRED"

    missing = await tool.handle(
        {"action": "chat_rename", "sessionId": missing_session, "title": "新标题"},
        user_id="user-1",
    )
    assert missing["ok"] is True, missing
    assert missing["data"]["found"] is False
    assert missing["data"]["renamed"] is False
    assert len(added) == 2

    mismatch = await tool.handle(
        {
            "action": "chat_rename",
            "sessionId": "agent-22222222-2222-2222-2222-222222222222-1700000000000",
            "title": "新标题",
        },
        user_id="user-1",
    )
    assert mismatch["ok"] is False
    assert mismatch["error"]["code"] == "AGENT_CHAT_SESSION_MISMATCH"

    invalid = await tool.handle(
        {"action": "chat_rename", "sessionId": "master-1", "title": "新标题"},
        user_id="user-1",
    )
    assert invalid["ok"] is False
    assert invalid["error"]["code"] == "AGENT_CHAT_SESSION_INVALID"

    missing_title = await tool.handle(
        {"action": "chat_rename", "sessionId": existing_session}, user_id="user-1"
    )
    assert missing_title["ok"] is False
    assert missing_title["error"]["code"] == "AGENT_CHAT_TITLE_REQUIRED"


def test_effective_max_turns_prefers_budget_then_falls_back() -> None:
    """O73 预算维:budget.maxTurns 真覆盖轮次上限;缺省/bool/越界/非整数一律回落默认。"""
    from app.services.master_tools.ops import _effective_max_turns

    assert _effective_max_turns({"maxTurns": 12}, 5) == 12
    assert _effective_max_turns({"maxTurns": 1}, 5) == 1
    assert _effective_max_turns({"maxTurns": 100}, 5) == 100
    assert _effective_max_turns({}, 5) == 5
    assert _effective_max_turns({"maxTurns": 0}, 5) == 5
    assert _effective_max_turns({"maxTurns": 101}, 5) == 5
    assert _effective_max_turns({"maxTurns": True}, 5) == 5
    assert _effective_max_turns({"maxTurns": "12"}, 5) == 5
    assert _effective_max_turns({"timeout_s": 30}, 7) == 7


def test_dispatch_view_hides_internal_ids_and_translates_status() -> None:
    """真实派活暴露：模型会把 runId / succeeded 原样抄进答复。

    dispatch 回执只留人能读的智能体名、中文状态、结果正文；没有正文时
    明确提示「没有返回结果」，避免模型反复 run_get。
    2026-12-14 修订：runId 必须留在回执里 —— 模型失败后想 run_retry 时只能拿
    requestId 去试，会被 400 拒掉（实测 req_xxx 不是 runId）。是否写进答复由
    master.md 的硬约束管（只用于重试/查账）。
    """
    from app.services.master_tools.ops import _dispatch_view

    view = _dispatch_view(
        {
            "runId": "9cc064ca-607d-41a8-bee9-25cd4b340d10",
            "traceId": "tr_x",
            "agent": "meeting-minutes-assistant",
            "status": "succeeded",
            "runStatus": "succeeded",
            "output": "",
            "durationMs": 6200,
            "iterations": 1,
        },
        display_name="会议纪要助手",
    )

    assert view["agent"] == "会议纪要助手"
    assert view["statusLabel"] == "已完成"
    assert view["output"] == ""
    assert "没有返回正文结果" in view["outputNote"]
    assert "不能当成办成了" in view["outputNote"]
    assert view["runId"] == "9cc064ca-607d-41a8-bee9-25cd4b340d10"
    assert "traceId" not in view

    plan = _dispatch_view({"planOnly": True, "plan": {"mode": "single"}})
    assert plan["planOnly"] is True


def test_dispatch_tier_metadata_marks_only_explicit_tiers() -> None:
    """派活卡片要能看出「这件按哪档跑」（2026-12-14）。

    auto 是部署默认，写进每条 run 只会制造噪音；只在用户真选了快/强档时落
    metadata，回执侧 `_dispatch_view` 也按同一口径回显 modelTier。
    """
    from app.services.master_model_tier import reset_current_tier, set_current_tier
    from app.services.master_tools.ops import _dispatch_tier_metadata, _dispatch_view

    token = set_current_tier("auto")
    try:
        assert _dispatch_tier_metadata() == {}
        assert "modelTier" not in _dispatch_view({"status": "succeeded", "agent": "a"})
    finally:
        reset_current_tier(token)

    token = set_current_tier("fast")
    try:
        assert _dispatch_tier_metadata() == {"modelTier": "fast"}
        assert _dispatch_view({"status": "succeeded", "agent": "a"})["modelTier"] == "fast"
    finally:
        reset_current_tier(token)


def test_definition_ref_falls_back_to_name_on_placeholder_uuid() -> None:
    """LLM 传占位 UUID 时必须让位给 name（2026-12-14 实测 agent_ops.dispatch）。

    总管已经把内置智能体的名字写对了，但模型同时抄了一个全零 UUID 当 definitionId；
    旧实现让 id 先行命中解析、裸名永远轮不到，落成 AGENT_NOT_FOUND，用户只看到
    「这次操作没有跑通」。占位 id 必须当「没给」看待。
    """
    nil = "00000000-0000-0000-0000-000000000000"
    assert ops_module._definition_ref({"definitionId": nil, "name": "devops"}) == "devops"
    assert ops_module._definition_ref({"definitionId": nil.upper(), "name": "devops"}) == "devops"
    assert (
        ops_module._definition_ref(
            {"definitionId": "ffffffff-ffff-ffff-ffff-ffffffffffff", "name": "devops"}
        )
        == "devops"
    )
    # 真 id 仍然优先；占位 id 又不能凭空变成目标。
    assert ops_module._definition_ref({"definitionId": "def-1", "name": "devops"}) == "def-1"
    assert ops_module._definition_ref({"definitionId": nil}) == ""
    # 上游把没给的可选参数补成**字符串** None/null/undefined —— 同样必须让位给 name。
    assert ops_module._definition_ref({"definitionId": "None", "name": "devops"}) == "devops"
    assert ops_module._definition_ref({"definitionId": "null", "name": "devops"}) == "devops"
    assert ops_module._definition_ref({"definitionId": "undefined", "name": "devops"}) == "devops"
    assert ops_module._definition_ref({"definitionId": "None", "name": "None"}) == ""


@pytest.mark.asyncio
async def test_run_list_and_summary_forward_session_scope() -> None:
    """运行列表/汇总必须把会话范围原样送到 api，currentSession 换成当前总管会话 id。"""
    seen: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        seen.append(body)
        action = body["action"]
        result = {"items": [], "total": 0} if action == "run_list" else {"days": body.get("days", 7)}
        return httpx.Response(200, json={"code": 0, "data": {"action": action, "result": result}})

    tool = _tool(handler)

    listed = await tool.handle(
        {"action": "run_list", "currentSession": True},
        user_id="user-1",
        master_session_id="master-abc",
    )
    assert listed["ok"] is True
    assert seen[-1] == {"action": "run_list", "sessionId": "master-abc"}

    summary = await tool.handle(
        {"action": "run_summary", "days": 14, "sessionId": "master-explicit"},
        user_id="user-1",
    )
    assert summary["ok"] is True
    assert seen[-1] == {"action": "run_summary", "days": 14, "sessionId": "master-explicit"}

    current = await tool.handle(
        {"action": "run_summary", "days": 7, "currentSession": True},
        user_id="user-1",
        master_session_id="master-abc",
    )
    assert current["ok"] is True
    assert seen[-1] == {"action": "run_summary", "days": 7, "sessionId": "master-abc"}


@pytest.mark.asyncio
async def test_current_session_requires_master_context() -> None:
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(json.loads(request.content))
        return httpx.Response(200, json={"code": 0, "data": {"action": "run_list", "result": {}}})

    tool = _tool(handler)
    envelope = await tool.handle(
        {"action": "run_list", "currentSession": True}, user_id="user-1"
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_SESSION_REQUIRED"
    assert calls == []


@pytest.mark.asyncio
async def test_run_list_cursor_uses_offset_and_returns_next_cursor() -> None:
    """run_list 的 cursor 必须翻译成 api 的 offset，回执要给出可继续翻页的 nextCursor。"""
    seen: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        seen.append(body)
        offset = int(body.get("offset") or 0)
        total = 5
        items = [
            {"id": f"run-{index}", "status": "succeeded"}
            for index in range(offset, min(offset + int(body.get("limit") or 20), total))
        ]
        return httpx.Response(
            200,
            json={"code": 0, "data": {"action": "run_list", "result": {"items": items, "total": total}}},
        )

    tool = _tool(handler)

    page1 = await tool.handle({"action": "run_list", "limit": 2}, user_id="user-1")
    assert page1["ok"] is True
    assert seen[-1] == {"action": "run_list", "limit": 2}
    assert page1["data"]["count"] == 2
    assert page1["data"]["offset"] == 0
    assert page1["data"]["hasMore"] is True
    assert page1["data"]["nextCursor"] == "2"

    page2 = await tool.handle(
        {"action": "run_list", "limit": 2, "cursor": "2"}, user_id="user-1"
    )
    assert page2["ok"] is True
    assert seen[-1] == {"action": "run_list", "limit": 2, "offset": 2}
    assert [item["id"] for item in page2["data"]["items"]] == ["run-2", "run-3"]
    assert page2["data"]["nextCursor"] == "4"

    page3 = await tool.handle(
        {"action": "run_list", "limit": 2, "cursor": "4"}, user_id="user-1"
    )
    assert page3["ok"] is True
    assert page3["data"]["count"] == 1
    assert page3["data"]["hasMore"] is False
    assert page3["data"]["nextCursor"] is None


@pytest.mark.asyncio
async def test_run_list_invalid_cursor_rejected_before_api_call() -> None:
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(json.loads(request.content))
        return httpx.Response(200, json={"code": 0, "data": {"action": "run_list", "result": {}}})

    tool = _tool(handler)
    envelope = await tool.handle(
        {"action": "run_list", "cursor": "not-a-cursor"}, user_id="user-1"
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_RUN_CURSOR_INVALID"
    assert calls == []


def test_ops_schema_properties_all_reachable_by_action() -> None:
    """INPUT_SCHEMA 里声明的字段必须至少被一个动作白名单接住，防止再出现静默丢参。"""
    from app.services.master_tools import ops

    union = set().union(*ops._ACTION_ARGS.values())
    declared = set(ops.INPUT_SCHEMA["properties"]) - {"action"}
    assert declared <= union, f"schema 声明了但没有任何动作接收: {sorted(declared - union)}"


def test_build_payload_drops_args_owned_by_other_actions() -> None:
    """按 action 收口:查账本时带上 dispatch 的键必须就地丢掉(2026-12-15 实测)。

    8877 页同源 fetch「今天跑了哪些任务」的原始回执:模型给 run_list 同时传了
    `async=false` / `mode="None"` / `goal="None"` / `cursor="None"` 十几个键。
    api 侧 `registryOpsSchema` 是 `.strict()`,多一个键整单 400,且只回「参数错误」,
    模型只能盲试 —— 一次问答 4 轮迭代里 2 轮白跑。占位串已被 `is_blank_tool_value`
    挡掉,但 `async=false` 是合法布尔值,只能靠这张按 action 的白名单挡住。
    """
    tool = AgentOpsTool(base_url="http://127.0.0.1:9")
    payload = tool._build_payload(
        {
            "action": "run_list",
            "async": False,
            "planOnly": False,
            "mode": "single",
            "goal": "看看今天",
            "cursor": "None",
            "runStatus": "None",
            "definitionId": "None",
            "limit": 50,
        }
    )
    assert payload == {"action": "run_list", "limit": 50}

    # dispatch 该有的键一个都不能少:白名单只收窄"别的动作的键"。
    dispatch_payload = tool._build_payload(
        {
            "action": "dispatch",
            "name": "devops",
            "goal": "把 CI 修好",
            "async": True,
            "mode": "single",
            "runStatus": "failed",
            "limit": 20,
        }
    )
    assert dispatch_payload == {
        "action": "dispatch",
        "name": "devops",
        "goal": "把 CI 修好",
        "async": True,
        "mode": "single",
    }

    # 每个实现的 action 都要在表里,否则白名单静默失效(新加 action 时这条会红)。
    assert set(ops_module._IMPLEMENTED) == set(ops_module._ACTION_ARGS)


def test_build_payload_coerces_string_scalars_and_cleans_nested_placeholders() -> None:
    """弱模型把数字/布尔写成字符串时按 schema 无损还原(2026-12-20)。

    API `registryOpsSchema` 的 `days` / `afterSeq` 是严格 number，模型传 `"7"`
    会被 zod 整单拒绝；`agents` 里残留 `definitionId="None"` 还会抢先命中坏引用。
    """
    tool = AgentOpsTool(base_url="http://127.0.0.1:9")

    list_payload = tool._build_payload(
        {
            "action": "run_list",
            "limit": "50",
            "sessionId": "s1",
            "currentSession": "true",
        }
    )
    assert list_payload == {
        "action": "run_list",
        "limit": 50,
        "sessionId": "s1",
        "currentSession": True,
    }

    logs_payload = tool._build_payload(
        {"action": "run_logs", "runId": "r1", "afterSeq": "12", "limit": "5"}
    )
    assert logs_payload == {"action": "run_logs", "runId": "r1", "afterSeq": 12, "limit": 5}

    summary_payload = tool._build_payload(
        {"action": "run_summary", "days": "7", "sessionId": "s1"}
    )
    assert summary_payload == {"action": "run_summary", "days": 7, "sessionId": "s1"}

    dispatch_payload = tool._build_payload(
        {
            "action": "dispatch",
            "goal": "试点",
            "async": "false",
            "planOnly": "true",
            "agents": '[{"name":"dev","definitionId":"None","goal":"跑通"}]',
        }
    )
    assert dispatch_payload == {
        "action": "dispatch",
        "goal": "试点",
        "async": False,
        "planOnly": True,
        "agents": [{"name": "dev", "goal": "跑通"}],
    }


def test_agent_ops_description_guides_health_action_choice() -> None:
    """「检查总管运行控制面健康状态」必须明确指向 action=health，不能含糊成 run_list。"""
    desc = ops_module.DESCRIPTION
    assert "action=health" in desc
    assert "不要用 run_list 代替" in desc
    action_desc = ops_module.INPUT_SCHEMA["properties"]["action"]["description"]
    assert "health=检查总管运行控制面自身健康状态" in action_desc
    assert "health" in ops_module.ACTION_VALUES
    # 2026-12-21 实测:health 排在枚举末尾时 DeepSeek/Qwen/豆包都把健康查询选成 run_list;
    # 提到枚举首位后三系都正确选 health。枚举必须去重且首位固定为 health。
    enum = ops_module.INPUT_SCHEMA["properties"]["action"]["enum"]
    assert enum[0] == "health"
    assert enum[1] == "run_summary"
    assert enum[2] == "chat_list"
    assert "run_summary=按天汇总运行" in action_desc
    assert "不要用 run_list 或 run_history 代替" in action_desc
    assert "chat_list=列出与智能体的单聊会话" in action_desc
    assert len(enum) == len(set(enum))


def test_reconcile_action_rewrites_failed_run_list_summary_to_run_list() -> None:
    """用户明确要失败运行列表而模型误选 run_summary 时，执行前改成 run_list + failed。"""
    args = {"action": "run_summary", "days": 7, "limit": 15, "sessionId": "s1"}
    out = ops_module.reconcile_action_for_prompt(
        args, "列一下最近失败的运行有哪些。直接查，不要编造。"
    )
    assert out == {
        "action": "run_list",
        "runStatus": "failed",
        "limit": 15,
        "sessionId": "s1",
    }
    # 不改入参，调用方原参数保留
    assert args["action"] == "run_summary"


def test_reconcile_action_keeps_real_summary_request() -> None:
    """真正要汇总统计时不能误改成列表。"""
    for prompt in (
        "最近 7 天运行情况汇总一下，成功率多少？",
        "最近一共运行了多少次，失败率怎么样？",
        "最近干得怎么样，平均耗时多少？",
    ):
        args = {"action": "run_summary", "days": 7}
        assert ops_module.reconcile_action_for_prompt(args, prompt) == args


def test_reconcile_action_adds_single_status_to_existing_run_list() -> None:
    """模型已选对 run_list 但漏了状态筛选时，按原话补 runStatus；歧义不猜。"""
    assert ops_module.reconcile_action_for_prompt(
        {"action": "run_list"}, "列出最近取消的运行"
    ) == {"action": "run_list", "runStatus": "canceled"}
    assert ops_module.reconcile_action_for_prompt(
        {"action": "run_list"}, "列出最近成功和失败的运行"
    ) == {"action": "run_list"}


def test_reconcile_action_rewrites_summary_request_misread_as_run_list() -> None:
    """2026-12-28 全量实测 read-run-summary：模型选了 run_list，但原话明确要汇总。

    提示词里「如果没有运行记录就如实说明」的兜底从句不能被当成列表意图。
    """
    prompt = (
        "请实际调用工具汇总最近 7 天我派给子智能体的运行情况，告诉我一共有多少次运行、"
        "成功和失败情况如何；如果没有运行记录就如实说明，没有数据也要基于工具回执回答。"
    )
    out = ops_module.reconcile_action_for_prompt(
        {"action": "run_list", "limit": 20, "sessionId": "s1", "runStatus": "failed"}, prompt
    )
    assert out == {"action": "run_summary", "days": 7, "sessionId": "s1"}
    assert out is not None
    # 中文天数也按原话取范围，避免回落的默认 7 天答错区间。
    assert ops_module.reconcile_action_for_prompt(
        {"action": "run_list"}, "帮我汇总最近三十天的运行情况，成功率怎么样"
    ) == {"action": "run_summary", "days": 30}


def test_reconcile_action_keeps_run_list_when_prompt_really_wants_list() -> None:
    """原话真在要列表时不能被反向纠偏成 run_summary（含无记录兜底句的混合请求）。"""
    prompt = "如果没有运行记录就如实说明；另外列出最近失败的运行明细。"
    out = ops_module.reconcile_action_for_prompt({"action": "run_list", "limit": 10}, prompt)
    assert out == {"action": "run_list", "limit": 10, "runStatus": "failed"}
    # 真有列表诉求再加汇总意图时保持 run_list，不猜用户更想要哪份。
    assert ops_module.reconcile_action_for_prompt(
        {"action": "run_list"}, "汇总一下最近 7 天的运行情况，再列出失败的运行记录"
    ) == {"action": "run_list", "runStatus": "failed"}



# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
