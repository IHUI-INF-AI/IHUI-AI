# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""多智能体编排：安全边界暂停 + 续跑（2026-12-03）。"""

from __future__ import annotations

import copy
from types import SimpleNamespace
from typing import Any

import pytest

from app.services.agent_orchestrator import (
    AgentOrchestrator,
    AgentStepResult,
    OrchestrationResult,
)


class FakeCheckpointManager:
    def __init__(self) -> None:
        self.metadata: dict[str, Any] | None = None
        self.calls = 0

    async def save_checkpoint(
        self,
        session_id: str,
        iteration: int,
        messages: list[dict[str, Any]],
        data: dict[str, Any],
        *,
        status: str,
        metadata: dict[str, Any],
        owner_user_id: str | None,
    ) -> str:
        self.calls += 1
        self.metadata = copy.deepcopy(metadata)
        return f"ckpt-{self.calls}"


def _result(agent: str, output: str) -> AgentStepResult:
    return AgentStepResult(
        agent_name=agent,
        input=output,
        output=output,
        status="completed",
        duration_ms=1.0,
    )


@pytest.mark.asyncio
async def test_pipeline_pauses_at_step_boundary_and_resumes_without_rerun() -> None:
    manager = FakeCheckpointManager()
    orchestrator = AgentOrchestrator(checkpoint_manager=manager)
    calls: list[str] = []

    async def fake_invoke(agent_name: str, user_input: str, **_: Any) -> AgentStepResult:
        calls.append(agent_name)
        result = _result(agent_name, f"{agent_name}:{user_input}")
        if agent_name == "researcher":
            orchestrator.request_pause()
        return result

    orchestrator.invoke = fake_invoke  # type: ignore[method-assign]
    first = await orchestrator.run_pipeline(
        [
            {"agent": "researcher", "input_template": "{input}"},
            {"agent": "coder", "input_template": "{input}"},
        ],
        initial_input="做一件事",
        session_id="s-1",
    )

    assert first.status == "paused"
    assert calls == ["researcher"]
    assert manager.metadata is not None
    multi_state = manager.metadata["multi_state"]
    assert multi_state["mode"] == "pipeline"
    assert "0" in multi_state["completed"]

    resumed_orchestrator = AgentOrchestrator(checkpoint_manager=manager)
    resumed_calls: list[str] = []

    async def resume_invoke(agent_name: str, user_input: str, **_: Any) -> AgentStepResult:
        resumed_calls.append(agent_name)
        return _result(agent_name, f"{agent_name}:{user_input}")

    resumed_orchestrator.invoke = resume_invoke  # type: ignore[method-assign]
    step = await resumed_orchestrator.resume_multi(
        SimpleNamespace(metadata=copy.deepcopy(manager.metadata)), run_id="run-1"
    )

    assert step.status == "completed"
    assert resumed_calls == ["coder"]
    assert [child.agent_name for child in step.children] == ["researcher", "coder"]


@pytest.mark.asyncio
async def test_parallel_pause_waits_for_inflight_and_resume_skips_completed() -> None:
    manager = FakeCheckpointManager()
    orchestrator = AgentOrchestrator(checkpoint_manager=manager)
    started: list[str] = []

    async def fake_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        started.append(agent.name)
        if agent.name == "researcher":
            orchestrator.request_pause()
        return _result(agent.name, f"{agent.name}:{user_input}")

    orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]
    first = await orchestrator.run_parallel(
        [
            {"agent": "researcher", "input": "查资料"},
            {"agent": "coder", "input": "写代码"},
        ],
        session_id="s-2",
    )

    assert first.status == "paused"
    assert set(started) == {"researcher", "coder"}
    assert len(first.steps) == 2

    resumed = AgentOrchestrator(checkpoint_manager=manager)
    resumed_calls: list[str] = []

    async def resume_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        resumed_calls.append(agent.name)
        return _result(agent.name, f"{agent.name}:{user_input}")

    resumed._run_agent = resume_run_agent  # type: ignore[method-assign]
    step = await resumed.resume_multi(
        SimpleNamespace(metadata=copy.deepcopy(manager.metadata)), run_id="run-2"
    )

    assert step.status == "completed"
    assert resumed_calls == []
    assert len(step.children) == 2


@pytest.mark.asyncio
async def test_debate_pauses_after_round_and_resumes_next_round() -> None:
    manager = FakeCheckpointManager()
    orchestrator = AgentOrchestrator(checkpoint_manager=manager)
    calls: list[str] = []

    async def fake_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        calls.append(agent.name)
        orchestrator.request_pause()
        return AgentStepResult(
            agent_name=agent.name,
            input=user_input,
            output="同意 agree",
            status="completed",
            duration_ms=1.0,
        )

    orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]
    first = await orchestrator.run_debate(
        ["researcher", "coder"], "该不该上云", max_rounds=3, session_id="s-3"
    )

    assert first.status == "paused"
    assert calls == ["researcher", "coder"]
    assert len(manager.metadata["multi_state"]["rounds_history"]) == 1

    resumed = AgentOrchestrator(checkpoint_manager=manager)
    resumed_calls: list[str] = []

    async def resume_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        resumed_calls.append(agent.name)
        return AgentStepResult(
            agent_name=agent.name,
            input=user_input,
            output="中立 neutral",
            status="completed",
            duration_ms=1.0,
        )

    resumed._run_agent = resume_run_agent  # type: ignore[method-assign]
    step = await resumed.resume_multi(
        SimpleNamespace(metadata=copy.deepcopy(manager.metadata)), run_id="run-3"
    )

    assert step.status == "completed"
    # 第一轮已完成，不重复；续跑从第二轮开始，两轮共 2 个 agent × 2 轮 = 4 条。
    assert len(step.children) == 6
    assert resumed_calls == ["researcher", "coder", "researcher", "coder"]


@pytest.mark.asyncio
async def test_vote_pauses_after_proposals_and_resumes_at_vote_phase() -> None:
    manager = FakeCheckpointManager()
    orchestrator = AgentOrchestrator(checkpoint_manager=manager)
    calls: list[str] = []

    async def fake_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        calls.append(agent.name)
        if "请提出你的方案" in user_input:
            orchestrator.request_pause()
            return _result(agent.name, "方案：A")
        return _result(agent.name, "投票：方案1")

    orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]
    first = await orchestrator.run_vote(["researcher", "coder"], "选方案", session_id="s-4")

    assert first.status == "paused"
    assert set(calls) == {"researcher", "coder"}
    assert manager.metadata["multi_state"]["phase"] == "vote"

    resumed = AgentOrchestrator(checkpoint_manager=manager)
    resumed_calls: list[str] = []

    async def resume_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        resumed_calls.append(agent.name)
        return _result(agent.name, "投票：方案1")

    resumed._run_agent = resume_run_agent  # type: ignore[method-assign]
    step = await resumed.resume_multi(
        SimpleNamespace(metadata=copy.deepcopy(manager.metadata)), run_id="run-4"
    )

    assert step.status == "completed"
    # 方案阶段不重跑，只补投票阶段。
    assert resumed_calls == ["researcher", "coder"]


@pytest.mark.asyncio
async def test_critique_pauses_after_critic_round_and_resumes_revision() -> None:
    manager = FakeCheckpointManager()
    orchestrator = AgentOrchestrator(checkpoint_manager=manager)
    calls: list[str] = []

    async def fake_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        calls.append(agent.name)
        if "请挑出该方案的问题" in user_input:
            orchestrator.request_pause()
            return _result(agent.name, "批判：需要补边界")
        if "请基于以上批判改进方案" in user_input:
            return _result(agent.name, "改进方案 v2")
        return _result(agent.name, "初始方案 v1")

    orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]
    first = await orchestrator.run_critique(
        ["researcher", "coder", "reviewer"], "该不该上云", max_rounds=2, session_id="s-5"
    )

    assert first.status == "paused"
    # 首轮方案 + 两名 critic 全部收口后才暂停，不在 critic 中途造假暂停。
    assert calls == ["researcher", "coder", "reviewer"]
    assert manager.metadata["multi_state"]["mode"] == "critique"
    assert manager.metadata["multi_state"]["round"] == 0

    resumed = AgentOrchestrator(checkpoint_manager=manager)
    resumed_calls: list[str] = []

    async def resume_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        resumed_calls.append(agent.name)
        if "请基于以上批判改进方案" in user_input:
            return _result(agent.name, "改进方案 v2")
        if "请挑出该方案的问题" in user_input:
            return _result(agent.name, "批判：需要补边界")
        return _result(agent.name, "初始方案 v1")

    resumed._run_agent = resume_run_agent  # type: ignore[method-assign]
    step = await resumed.resume_multi(
        SimpleNamespace(metadata=copy.deepcopy(manager.metadata)), run_id="run-5"
    )

    assert step.status == "completed"
    # 首轮 critic 不重跑；续跑先补首轮改进，再跑第二轮 critic + 改进。
    assert resumed_calls == ["researcher", "coder", "reviewer", "researcher"]
    assert len(step.children) == 7


@pytest.mark.asyncio
async def test_decomposed_pauses_after_batch_and_resume_skips_completed(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services import task_decomposer as task_decomposer_module
    from app.services.task_decomposer import SubTask, TaskDecompositionResult

    async def fake_decompose(_request: Any) -> TaskDecompositionResult:
        return TaskDecompositionResult(
            subTasks=[
                SubTask(id="st-1", description="第一步", recommendedAgentType="researcher"),
                SubTask(id="st-2", description="第二步", recommendedAgentType="coder"),
            ],
            executionOrder=["st-1", "st-2"],
            parallelBatches=[["st-1"], ["st-2"]],
            strategy="dag",
        )

    monkeypatch.setattr(task_decomposer_module.task_decomposer, "decompose", fake_decompose)

    manager = FakeCheckpointManager()
    orchestrator = AgentOrchestrator(checkpoint_manager=manager)
    calls: list[str] = []

    async def fake_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        calls.append(user_input)
        if user_input == "第一步":
            orchestrator.request_pause()
        return _result(agent.name, f"完成:{user_input}")

    orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]
    first = await orchestrator.run_decomposed("把事做完", strategy="dag", session_id="s-6")

    assert first.status == "paused"
    assert calls == ["第一步"]
    assert manager.metadata["multi_state"]["batch_index"] == 1
    assert list(manager.metadata["multi_state"]["completed"]) == ["st-1"]

    resumed = AgentOrchestrator(checkpoint_manager=manager)
    resumed_calls: list[str] = []

    async def resume_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        resumed_calls.append(user_input)
        return _result(agent.name, f"完成:{user_input}")

    resumed._run_agent = resume_run_agent  # type: ignore[method-assign]
    step = await resumed.resume_multi(
        SimpleNamespace(metadata=copy.deepcopy(manager.metadata)), run_id="run-6"
    )

    assert step.status == "completed"
    # 已完成批次不重跑，只执行第二批。
    assert resumed_calls == ["第二步"]
    assert [child.output for child in step.children] == ["完成:第一步", "完成:第二步"]


@pytest.mark.asyncio
async def test_hierarchical_pauses_before_summary_and_resume_aggregates(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services import task_decomposer as task_decomposer_module
    from app.services.task_decomposer import SubTask, TaskDecompositionResult

    async def fake_decompose(_request: Any) -> TaskDecompositionResult:
        return TaskDecompositionResult(
            subTasks=[
                SubTask(id="conv-1", description="对话任务甲", recommendedAgentType="researcher"),
                SubTask(id="conv-2", description="对话任务乙", recommendedAgentType="coder"),
            ],
            executionOrder=["conv-1", "conv-2"],
            parallelBatches=[["conv-1"], ["conv-2"]],
            strategy="parallel",
        )

    monkeypatch.setattr(task_decomposer_module.task_decomposer, "decompose", fake_decompose)

    manager = FakeCheckpointManager()
    orchestrator = AgentOrchestrator(checkpoint_manager=manager)
    runner_calls: list[int] = []

    async def runner(sub_task: Any, index: int) -> OrchestrationResult:
        runner_calls.append(index)
        orchestrator.request_pause()
        return OrchestrationResult(
            orchestration_id=f"child-{index}",
            steps=[_result(sub_task.recommendedAgentType, f"结果:{sub_task.description}")],
            final_output=f"结果:{sub_task.description}",
            status="completed",
            total_duration_ms=1.0,
        )

    first = await orchestrator.run_hierarchical(
        "做两个任务", conversation_runner=runner, session_id="s-7"
    )

    assert first.status == "paused"
    assert runner_calls == [0, 1]
    assert manager.metadata["multi_state"]["aggregate_only"] is True
    assert len(manager.metadata["multi_state"]["step_results"]) == 2

    resumed = AgentOrchestrator(checkpoint_manager=manager)
    resumed_runner_calls: list[int] = []

    async def resumed_runner(sub_task: Any, index: int) -> OrchestrationResult:
        resumed_runner_calls.append(index)
        return OrchestrationResult(
            orchestration_id=f"child-{index}",
            steps=[_result(sub_task.recommendedAgentType, "不该重跑")],
            final_output="不该重跑",
            status="completed",
            total_duration_ms=1.0,
        )

    step = await resumed.resume_multi(
        SimpleNamespace(metadata=copy.deepcopy(manager.metadata)), run_id="run-7"
    )

    assert step.status == "completed"
    # aggregate_only 只汇总已有子 run，不重跑任何对话任务。
    assert resumed_runner_calls == []
    assert len(step.children) == 2
    assert [child.input for child in step.children] == ["对话任务甲", "对话任务乙"]


def test_team_and_recursive_are_explicitly_excluded_from_pause() -> None:
    from app.services.master_tools.ops import _PAUSABLE_RUN_MODES

    expected = frozenset(
        {
            "single",
            "parallel",
            "pipeline",
            "debate",
            "vote",
            "critique",
            "decomposed",
            "hierarchical",
        }
    )
    assert sorted(_PAUSABLE_RUN_MODES) == sorted(expected)
    assert not {"team", "recursive"} & _PAUSABLE_RUN_MODES
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
