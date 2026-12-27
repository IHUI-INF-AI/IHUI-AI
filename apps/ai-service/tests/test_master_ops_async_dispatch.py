# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""agent_ops 异步派发（2026-12-05 立）。

派活的 single dispatch 原本是同步等待：子智能体跑五分钟，总管这一轮就挂五分钟，
SSE 连接先被网关掐断，用户什么也拿不到。异步档要求：建好 run 就返回 runId，
执行交给后台 task，账本照旧可查、可暂停、可停止。
"""

from __future__ import annotations

import asyncio
import json
import time
from typing import Any

import httpx
import pytest

from app.services.master_tools.ops import AgentOpsTool


@pytest.fixture(autouse=True)
def _isolate_registry_snapshot(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AGENT_REGISTRY_DISABLE_DISK_CACHE", "1")


@pytest.fixture(autouse=True)
def _mute_acceptance_judge(monkeypatch: pytest.MonkeyPatch) -> None:
    """老用例只验写回主文案与时机：对账模型调用在这里静音（对账由 test_master_acceptance 覆盖）。"""

    async def _no_judge(**_kwargs: Any) -> None:
        return None

    monkeypatch.setattr(
        "app.services.master_acceptance.judge_dispatch_acceptance", _no_judge
    )


def _tool(handler) -> AgentOpsTool:  # type: ignore[no-untyped-def]
    return AgentOpsTool(base_url="http://test", transport=httpx.MockTransport(handler))


def _raw_definition() -> dict[str, Any]:
    return {
        "id": "11111111-1111-4111-8111-111111111111",
        "version": 4,
        "name": "slow-writer",
        "displayName": "慢写手",
        "description": "测试",
        "role": "writer",
        "systemPrompt": "写",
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
        "updatedAt": "2026-12-05T10:00:00.000Z",
    }


def _handler(request: httpx.Request) -> httpx.Response:
    payload = json.loads(request.content) if request.content else {}
    if request.url.path.endswith("/snapshot"):
        return httpx.Response(
            200,
            json={"code": 0, "data": {"items": [_raw_definition()], "version": 1732788000000}},
        )
    if request.url.path.endswith("/runs") and request.method == "POST":
        return httpx.Response(
            201, json={"code": 0, "data": {"run": {"id": payload["runId"]}, "created": True}}
        )
    if "/runs/" in request.url.path:
        return httpx.Response(200, json={"code": 0, "data": {"ok": True}})
    return httpx.Response(404, json={"code": 404, "message": "not found"})


@pytest.mark.asyncio
async def test_async_dispatch_returns_before_agent_finishes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    release = asyncio.Event()

    async def slow_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        await release.wait()
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output="写完了", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", slow_run)

    started = time.monotonic()
    envelope = await _tool(_handler).handle(
        {
            "action": "dispatch",
            "definitionId": "11111111-1111-4111-8111-111111111111",
            "goal": "写一份长报告",
            "async": True,
        },
        user_id="user-1",
    )
    elapsed = time.monotonic() - started

    # 子智能体还挂在 Event 上，调用方必须先拿到 runId 回来。
    assert elapsed < 1.0
    assert envelope["ok"] is True
    assert envelope["data"]["async"] is True
    assert envelope["data"]["status"] == "queued"
    assert envelope["data"]["runId"]

    release.set()
    await asyncio.sleep(0.05)  # 让后台 task 收口，避免测试结束时留下未完成任务


@pytest.mark.asyncio
async def test_without_async_flag_still_waits_for_result(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    async def quick_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output="做完了", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", quick_run)

    envelope = await _tool(_handler).handle(
        {
            "action": "dispatch",
            "definitionId": "11111111-1111-4111-8111-111111111111",
            "goal": "做一件小事",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["status"] == "completed"
    assert "async" not in envelope["data"]


@pytest.mark.asyncio
async def test_async_accepts_string_true(monkeypatch: pytest.MonkeyPatch) -> None:
    """模型偶尔把布尔写成字符串；"true" 必须和 True 同效，不能静默退化成同步等待。"""
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    release = asyncio.Event()

    async def slow_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        await release.wait()
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output="ok", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", slow_run)

    envelope = await _tool(_handler).handle(
        {
            "action": "dispatch",
            "definitionId": "11111111-1111-4111-8111-111111111111",
            "goal": "写长文",
            "async": "true",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["async"] is True

    release.set()
    await asyncio.sleep(0.05)


@pytest.mark.asyncio
async def test_multi_mode_async_returns_queued_and_runs_in_background(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """O70：multi 模式的 async 也必须立刻返回 queued runId，编排在后台跑。"""
    from types import SimpleNamespace

    from app.services.agent_orchestrator import AgentOrchestrator

    release = asyncio.Event()
    finished = {"done": False}

    def _fake_result() -> Any:
        return SimpleNamespace(
            status="completed",
            final_output="并行完成",
            total_duration_ms=0.2,
            steps=[
                SimpleNamespace(
                    agent_name="slow-writer",
                    status="completed",
                    duration_ms=0.1,
                    output="A/B 完成",
                    run_id=None,
                    error=None,
                    error_code=None,
                    children=[],
                )
            ],
        )

    async def slow_parallel(self, agent_inputs, *args, **kwargs):  # type: ignore[no-untyped-def]
        await release.wait()
        finished["done"] = True
        return _fake_result()

    monkeypatch.setattr(AgentOrchestrator, "run_parallel", slow_parallel)

    definition_id = "11111111-1111-4111-8111-111111111111"
    started = time.monotonic()
    envelope = await _tool(_handler).handle(
        {
            "action": "dispatch",
            "mode": "parallel",
            "goal": "并行写两份",
            "agents": [
                {"definitionId": definition_id, "goal": "A"},
                {"definitionId": definition_id, "goal": "B"},
            ],
            "async": True,
        },
        user_id="user-1",
    )
    elapsed = time.monotonic() - started

    # 编排还挂在 Event 上，调用方必须先拿到 runId 回来。
    assert elapsed < 1.0
    assert envelope["ok"] is True
    assert envelope["data"]["async"] is True
    assert envelope["data"]["status"] == "queued"
    assert envelope["data"]["mode"] == "parallel"
    assert envelope["data"]["runId"]
    assert finished["done"] is False

    release.set()
    await asyncio.sleep(0.1)
    assert finished["done"] is True


@pytest.fixture()
def notified(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    calls: list[dict[str, Any]] = []

    async def _fake_notify(**kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs)
        return {"ok": True}

    monkeypatch.setattr("app.services.master_notify.notify_master", _fake_notify)
    return calls


async def _wait_for(calls: list[dict[str, Any]]) -> None:
    for _ in range(50):
        if calls:
            return
        await asyncio.sleep(0.01)


@pytest.mark.asyncio
async def test_async_single_reports_result_back_to_master_session(
    monkeypatch: pytest.MonkeyPatch,
    notified: list[dict[str, Any]],
) -> None:
    """2026-12-17：后台派发收口后要把结果写回发起它的总管会话（跑完我回来汇报）。"""
    from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult

    async def quick_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        return AgentStepResult(
            agent_name=agent.name, input=user_input, output="报告写完了", status="completed"
        )

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", quick_run)

    envelope = await _tool(_handler).handle(
        {
            "action": "dispatch",
            "definitionId": "11111111-1111-4111-8111-111111111111",
            "goal": "写一份长报告",
            "async": True,
        },
        user_id="user-1",
        master_session_id="master-abc",
    )
    # 带 master_session_id 时回执被收成 readable view：状态是中文标签 + runId。
    assert envelope["data"]["runId"]
    assert envelope["data"]["statusLabel"] == "已排队"

    await _wait_for(notified)
    assert len(notified) == 1
    call = notified[0]
    assert call["session_id"] == "master-abc"
    assert call["user_id"] == "user-1"
    assert call["source"] == "agent_ops_async"
    assert "报告写完了" in call["text"]
    assert "长报告" in call["text"]


@pytest.mark.asyncio
async def test_async_multi_reports_result_back_to_master_session(
    monkeypatch: pytest.MonkeyPatch,
    notified: list[dict[str, Any]],
) -> None:
    """并行/分层这类编排的 async 同样要在收口后写回会话。"""
    from types import SimpleNamespace

    from app.services.agent_orchestrator import AgentOrchestrator

    def _fake_result() -> Any:
        return SimpleNamespace(
            status="completed",
            final_output="两份都写完了",
            total_duration_ms=0.2,
            steps=[
                SimpleNamespace(
                    agent_name="slow-writer",
                    status="completed",
                    duration_ms=0.1,
                    output="A/B 完成",
                    run_id=None,
                    error=None,
                    error_code=None,
                    children=[],
                )
            ],
        )

    async def quick_parallel(self, agent_inputs, *args, **kwargs):  # type: ignore[no-untyped-def]
        return _fake_result()

    monkeypatch.setattr(AgentOrchestrator, "run_parallel", quick_parallel)

    definition_id = "11111111-1111-4111-8111-111111111111"
    envelope = await _tool(_handler).handle(
        {
            "action": "dispatch",
            "mode": "parallel",
            "goal": "并行写两份",
            "agents": [
                {"definitionId": definition_id, "goal": "A"},
                {"definitionId": definition_id, "goal": "B"},
            ],
            "async": True,
        },
        user_id="user-1",
        master_session_id="master-xyz",
    )
    assert envelope["data"]["runId"]
    assert envelope["data"]["statusLabel"] == "已排队"

    await _wait_for(notified)
    assert len(notified) == 1
    call = notified[0]
    assert call["session_id"] == "master-xyz"
    assert "两份都写完了" in call["text"]


@pytest.mark.asyncio
async def test_async_failure_reports_plain_reason(
    monkeypatch: pytest.MonkeyPatch,
    notified: list[dict[str, Any]],
) -> None:
    """后台任务抛错也要写回会话：说清没跑成，不装成功。"""
    from app.services.agent_orchestrator import AgentOrchestrator

    async def broken_run(self, agent, user_input, *args, **kwargs):  # type: ignore[no-untyped-def]
        raise RuntimeError("boom")

    monkeypatch.setattr(AgentOrchestrator, "_run_agent", broken_run)

    await _tool(_handler).handle(
        {
            "action": "dispatch",
            "definitionId": "11111111-1111-4111-8111-111111111111",
            "goal": "写一份长报告",
            "async": True,
        },
        user_id="user-1",
        master_session_id="master-bad",
    )

    await _wait_for(notified)
    assert len(notified) == 1
    call = notified[0]
    assert call["session_id"] == "master-bad"
    assert "没跑成" in call["text"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
