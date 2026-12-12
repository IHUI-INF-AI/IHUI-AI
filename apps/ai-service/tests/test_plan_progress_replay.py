# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""计划逐步进度上报与断点续跑回放测试（零网络）。"""

from __future__ import annotations

import asyncio
from types import SimpleNamespace

import pytest

from app.routers.agents import _build_run_tool_plan_tool
from app.services.agent_loop_v2 import AgentLoopV2
from app.services.mcp_server import mcp_server
from app.services.task_reasoning import PlanLedger


def _executor():
    by_name = {
        "list_a": SimpleNamespace(input_schema={"type": "object", "properties": {}}),
        "list_b": SimpleNamespace(input_schema={"type": "object", "properties": {}}),
    }
    tool = _build_run_tool_plan_tool(
        scope={"list_a", "list_b"},
        by_name=by_name,
        user_role=1,
        user_id="00000000-0000-0000-0000-000000000001",
        session_key="test-progress",
    )
    return tool.executor


def _two_steps() -> dict:
    return {
        "fail_fast": False,
        "steps": [
            {"id": "a", "tool": "list_a", "arguments": {}},
            {"id": "b", "tool": "list_b", "arguments": {}, "depends_on": ["a"]},
        ],
    }


@pytest.mark.asyncio
async def test_plan_executor_reports_begin_and_each_step(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"ok": True, "data": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    executor = _executor()
    phases: list[tuple[str, object]] = []

    async def progress(phase: str, payload: object) -> None:
        phases.append((phase, payload))

    executor._plan_progress_ref = progress
    result = await executor(_two_steps())

    assert result["ok"] is True
    assert [phase for phase, _ in phases] == ["begin", "step", "step"]
    assert [item["id"] for item in phases[0][1]] == ["a", "b"]
    assert phases[1][1]["id"] == "a"
    assert phases[2][1]["id"] == "b"


@pytest.mark.asyncio
async def test_resume_replay_skips_succeeded_step(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[str] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        calls.append(name)
        return {"ok": True, "data": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    executor = _executor()
    ledger = PlanLedger()
    assert ledger.register(
        [
            {"id": "a", "tool": "list_a", "arguments": {}},
            {"id": "b", "tool": "list_b", "arguments": {}},
        ],
        generation=1,
    ) == []
    ledger.mark_result_items(
        [
            {"id": "a", "tool": "list_a", "ok": True, "result": {"data": "cached-a"}},
            {"id": "b", "tool": "list_b", "ok": True, "result": {"data": "cached-b"}},
        ]
    )
    executor._plan_ledger_ref = ledger
    executor._plan_resume_replay = True

    result = await executor(_two_steps())

    assert calls == []
    assert result["ok"] is True
    assert all(item.get("resumed_previously_executed") for item in result["results"])
    assert result["results"][0]["result"] == {"data": "cached-a"}


def test_mark_result_items_can_refresh_without_attempt_bump() -> None:
    ledger = PlanLedger()
    ledger.register(
        [{"id": "a", "tool": "list_a", "arguments": {}}],
        generation=1,
    )
    ledger.mark_result_items(
        [{"id": "a", "tool": "list_a", "ok": False, "error": "boom"}]
    )
    assert ledger.steps[0].attempts == 1

    ledger.mark_result_items(
        [{"id": "a", "tool": "list_a", "ok": True, "result": {"data": 1}}],
        count_attempts=False,
    )
    assert ledger.steps[0].attempts == 1
    assert ledger.steps[0].status == "succeeded"


@pytest.mark.asyncio
async def test_observe_plan_does_not_double_count_progress() -> None:
    loop = object.__new__(AgentLoopV2)
    loop._plan_ledger = PlanLedger()
    loop._plan_progress_used = False
    loop._plan_progress_lock = asyncio.Lock()
    loop._run_goal = "把两个清单合并"
    loop._messages = None
    steps = [
        {"id": "a", "tool": "list_a", "arguments": {}},
        {"id": "b", "tool": "list_b", "arguments": {}},
    ]

    await loop._on_plan_progress("begin", steps)
    await loop._on_plan_progress(
        "step", {"id": "a", "tool": "list_a", "ok": True, "result": {"data": 1}}
    )
    await loop._on_plan_progress(
        "step", {"id": "b", "tool": "list_b", "ok": True, "result": {"data": 2}}
    )
    assert [step.attempts for step in loop._plan_ledger.steps] == [1, 1]

    loop._observe_plan(
        [SimpleNamespace(id="t1", args={"steps": steps})],
        [
            SimpleNamespace(
                name="run_tool_plan",
                tool_call_id="t1",
                result={
                    "results": [
                        {"id": "a", "tool": "list_a", "ok": True, "result": {"data": 1}},
                        {"id": "b", "tool": "list_b", "ok": True, "result": {"data": 2}},
                    ]
                },
            )
        ],
    )
    assert [step.attempts for step in loop._plan_ledger.steps] == [1, 1]
    assert [step.status for step in loop._plan_ledger.steps] == ["succeeded", "succeeded"]
    assert loop._plan_progress_used is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
