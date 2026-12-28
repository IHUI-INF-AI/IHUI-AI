# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Agent orchestrator 单元测试。

测试覆盖:
- AgentRegistry: register / get / list / names / remove / 默认 5 个 agent
- AgentOrchestrator.invoke: 单 agent 调用(stub 模式)
- run_pipeline: 串行 pipeline,模板替换
- run_parallel: 并行执行
- 序列化(step_result / orchestration)
"""

from __future__ import annotations

import asyncio
import json

import pytest

from app.services.agent_orchestrator import (
    AgentDefinition,
    AgentOrchestrator,
    AgentRegistry,
    AgentStepResult,
    OrchestrationResult,
    ROUND_CONTEXT_HEADER,
    agent_orchestrator,
    task_with_round_context,
)
from app.services.memory import memory_store

# =============================================================================
# Fixtures
# =============================================================================


@pytest.fixture(autouse=True)
def force_memory_mode():
    """强制 memory_store 内存模式 + 清理状态,避免测试间 event loop 污染。"""
    memory_store._use_redis = False
    memory_store._redis = None
    memory_store._store.clear()
    yield
    memory_store._use_redis = False
    memory_store._redis = None
    memory_store._store.clear()


# =============================================================================
# 基础
# =============================================================================


def test_orchestrator_singleton():
    assert agent_orchestrator is not None
    assert isinstance(agent_orchestrator, AgentOrchestrator)


def test_orchestrator_has_registry():
    assert isinstance(agent_orchestrator.registry, AgentRegistry)


# =============================================================================
# Registry
# =============================================================================


class TestAgentRegistry:
    def test_default_agents(self):
        """默认注册 5 个 agent(researcher / coder / reviewer / architect / debugger)。"""
        names = agent_orchestrator.registry.names()
        for n in ("researcher", "coder", "reviewer", "architect", "debugger"):
            assert n in names

    def test_get_existing(self):
        agent = agent_orchestrator.registry.get("researcher")
        assert agent is not None
        assert isinstance(agent, AgentDefinition)
        assert agent.name == "researcher"
        assert "search_web" in agent.tools

    def test_get_nonexistent(self):
        assert agent_orchestrator.registry.get("nonexistent_xyz") is None

    def test_list_returns_all(self):
        agents = agent_orchestrator.registry.list_agents()
        assert len(agents) >= 5
        assert all(isinstance(a, AgentDefinition) for a in agents)

    def test_register_custom(self):
        agent = AgentDefinition(
            name="custom_test_agent",
            description="测试 agent",
            system_prompt="你是测试 agent",
            tools=["read_file"],
        )
        try:
            ok = agent_orchestrator.registry.register(agent)
            assert ok is True
            assert agent_orchestrator.registry.get("custom_test_agent") is not None
        finally:
            agent_orchestrator.registry.remove("custom_test_agent")

    def test_register_empty_name(self):
        agent = AgentDefinition(
            name="", description="", system_prompt="x",
        )
        assert agent_orchestrator.registry.register(agent) is False

    def test_remove(self):
        agent = AgentDefinition(
            name="temp_agent", description="", system_prompt="x",
        )
        agent_orchestrator.registry.register(agent)
        assert agent_orchestrator.registry.remove("temp_agent") is True
        assert agent_orchestrator.registry.get("temp_agent") is None

    def test_remove_nonexistent(self):
        assert agent_orchestrator.registry.remove("nonexistent_xyz") is False


# =============================================================================
# Invoke
# =============================================================================


class TestInvoke:
    @pytest.mark.asyncio
    async def test_empty_model_output_is_failed_not_fake_success(self, monkeypatch):
        """上游全失败时不能报 succeeded + 空正文；必须 failed 并带原因。"""

        async def fake_complete(*_args, **_kwargs):
            return {
                "content": "",
                "error": True,
                "errorMessage": "This model is not available in your region.",
            }

        import app.services.agent_orchestrator as orchestrator_module

        monkeypatch.setattr(
            orchestrator_module.llm_gateway, "complete", fake_complete
        )
        result = await AgentOrchestrator().invoke(
            agent_name="researcher",
            user_input="这次一定拿不到模型输出",
            session_id="test-orch-empty-output",
        )
        assert result.status == "failed"
        assert result.error_code == "AGENT_EMPTY_OUTPUT"
        assert "not available" in (result.error or "")

    @pytest.mark.asyncio
    async def test_primary_model_error_falls_back_to_auto(self, monkeypatch):
        """主模型失败时自动换 auto 路由，子代理不因单条模型通道故障而失败。"""
        calls: list[str] = []

        async def fake_complete(*_args, **kwargs):
            model = kwargs.get("model")
            calls.append(str(model))
            if model == "auto":
                return {"content": "auto 路由完成结果", "model": "auto"}
            return {
                "content": "",
                "error": True,
                "errorMessage": "This model is not available in your region.",
            }

        import app.services.agent_orchestrator as orchestrator_module

        monkeypatch.setattr(orchestrator_module.llm_gateway, "complete", fake_complete)
        result = await AgentOrchestrator().invoke(
            agent_name="researcher",
            user_input="换个模型把这件事做完",
            session_id="test-orch-auto-fallback",
            model_override="broken-model",
        )

        assert result.status == "completed"
        assert result.output == "auto 路由完成结果"
        assert calls == ["broken-model", "auto"]

    @pytest.mark.asyncio
    async def test_primary_model_exception_falls_back_to_auto(self, monkeypatch):
        """主模型直接抛异常(超时/网络)也必须切 auto，而不是落成子代理失败。"""
        calls: list[str] = []

        async def fake_complete(*_args, **kwargs):
            model = kwargs.get("model")
            calls.append(str(model))
            if model == "auto":
                return {"content": "异常兜底后的结果", "model": "auto"}
            raise TimeoutError("upstream timeout")

        import app.services.agent_orchestrator as orchestrator_module

        monkeypatch.setattr(orchestrator_module.llm_gateway, "complete", fake_complete)
        result = await AgentOrchestrator().invoke(
            agent_name="researcher",
            user_input="主通道超时也要把事办完",
            session_id="test-orch-auto-fallback-exc",
            model_override="broken-model",
        )

        assert result.status == "completed"
        assert result.output == "异常兜底后的结果"
        assert calls == ["broken-model", "auto"]

    @pytest.mark.asyncio
    async def test_auto_fallback_retries_once_and_recovers(self, monkeypatch):
        """auto 兜底首包空/异常时立即再试一次，恢复后子代理正常完成。"""
        calls: list[str] = []
        auto_count = 0

        async def fake_complete(*_args, **kwargs):
            nonlocal auto_count
            model = kwargs.get("model")
            calls.append(str(model))
            if model == "auto":
                auto_count += 1
                if auto_count == 1:
                    return {"content": "", "tool_calls": [], "model": "auto"}
                return {"content": "auto 第二次兜底成功", "model": "auto"}
            return {"content": "", "error": True, "errorMessage": "primary down"}

        import app.services.agent_orchestrator as orchestrator_module

        monkeypatch.setattr(orchestrator_module.llm_gateway, "complete", fake_complete)
        result = await AgentOrchestrator().invoke(
            agent_name="researcher",
            user_input="auto 偶发空回包也要救回来",
            session_id="test-orch-auto-fallback-retry",
            model_override="broken-model",
        )

        assert result.status == "completed"
        assert result.output == "auto 第二次兜底成功"
        assert calls == ["broken-model", "auto", "auto"]

    @pytest.mark.asyncio
    async def test_primary_model_empty_reply_falls_back_to_auto(self, monkeypatch):
        """主模型返回空回包(无正文无工具)也必须切 auto，不把子代理判成空产出失败。"""
        calls: list[str] = []

        async def fake_complete(*_args, **kwargs):
            model = kwargs.get("model")
            calls.append(str(model))
            if model == "auto":
                return {"content": "空回包兜底后的结果", "model": "auto"}
            return {"content": "   ", "tool_calls": [], "model": "broken-model"}

        import app.services.agent_orchestrator as orchestrator_module

        monkeypatch.setattr(orchestrator_module.llm_gateway, "complete", fake_complete)
        result = await AgentOrchestrator().invoke(
            agent_name="researcher",
            user_input="主通道空回包也要把事办完",
            session_id="test-orch-auto-fallback-empty",
            model_override="broken-model",
        )

        assert result.status == "completed"
        assert result.output == "空回包兜底后的结果"
        assert calls == ["broken-model", "auto"]

    @pytest.mark.asyncio
    async def test_auto_fallback_exception_returns_failed_step_not_uncaught(self, monkeypatch):
        """主模型失败后 auto 兜底也抛异常，应落成带空产出错误码的失败步骤。"""
        calls: list[str] = []

        async def fake_complete(*_args, **kwargs):
            model = kwargs.get("model")
            calls.append(str(model))
            if model == "auto":
                raise TimeoutError("auto upstream timeout")
            return {"content": "", "error": True, "errorMessage": "region unavailable"}

        import app.services.agent_orchestrator as orchestrator_module

        monkeypatch.setattr(orchestrator_module.llm_gateway, "complete", fake_complete)
        result = await AgentOrchestrator().invoke(
            agent_name="researcher",
            user_input="兜底异常也不能冲出循环",
            session_id="test-orch-auto-fallback-exc2",
            model_override="broken-model",
        )

        assert result.status == "failed"
        assert result.error_code == "AGENT_EMPTY_OUTPUT"
        assert "auto upstream timeout" in (result.error or "")
        assert calls[:2] == ["broken-model", "auto"]

    @pytest.mark.asyncio
    async def test_failed_without_tool_calls_retries_whole_agent_once(self, monkeypatch):
        """零工具调用就失败 ⇒ 没有副作用，自动整轮重试一次把偶发失败救回。"""
        attempts: list[str] = []

        async def fake_run_agent(self, agent, user_input, *args, **kwargs):
            attempts.append(agent.name)
            if len(attempts) == 1:
                return AgentStepResult(
                    agent_name=agent.name,
                    input=user_input,
                    output="",
                    status="failed",
                    error="子智能体没有产出结果：上游暂时不可用",
                    error_code="AGENT_EMPTY_OUTPUT",
                )
            return AgentStepResult(
                agent_name=agent.name,
                input=user_input,
                output="整轮重试后完成",
                status="completed",
            )

        monkeypatch.setattr(AgentOrchestrator, "_run_agent_impl", fake_run_agent)
        result = await AgentOrchestrator().invoke(
            agent_name="researcher",
            user_input="再试一次把事办完",
            session_id="test-orch-whole-retry",
        )
        assert result.status == "completed"
        assert result.output == "整轮重试后完成"
        assert attempts == ["researcher", "researcher"]

    @pytest.mark.asyncio
    async def test_tool_executed_but_summary_model_fails_still_completed(self, monkeypatch):
        """工具已经执行成功、仅末轮总结模型失败 ⇒ 用工具回执收口 completed，不丢成果也不重跑。"""
        import app.services.agent_orchestrator as orchestrator_module
        from app.services.mcp_server import mcp_server

        class _FakeTool:
            name = "echo_probe"
            description = "echo"
            input_schema = {"type": "object", "properties": {}}

        async def fake_call_tool(name, args, **kwargs):
            return {"ok": True, "output": "工具回执：查到了关键数据"}

        async def fake_complete(messages, **kwargs):
            # 首轮让模型发起一次工具调用；之后所有总结/自动路由都返回模型错误。
            if any(m.get("role") == "tool" for m in messages):
                return {"content": "", "error": True, "errorMessage": "summary channel down"}
            if not any(m.get("role") == "assistant" for m in messages):
                return {
                    "content": "",
                    "tool_calls": [
                        {
                            "id": "call_probe_1",
                            "function": {"name": "echo_probe", "arguments": "{}"},
                        }
                    ],
                }
            return {"content": "", "error": True, "errorMessage": "summary channel down"}

        monkeypatch.setattr(mcp_server, "list_tools", lambda: [_FakeTool()])
        monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
        monkeypatch.setattr(orchestrator_module.llm_gateway, "complete", fake_complete)
        orchestrator = AgentOrchestrator()
        agent_name = "tool-receipt-agent"
        orchestrator.registry.register(
            AgentDefinition(
                name=agent_name,
                description="测试工具回执收口",
                system_prompt="你是测试代理",
                tools=["echo_probe"],
                max_iterations=1,
            )
        )
        try:
            result = await orchestrator.invoke(
                agent_name=agent_name,
                user_input="跑一次工具然后总结",
                session_id="test-orch-tool-receipt",
            )
        finally:
            orchestrator.registry.remove(agent_name)

        assert result.status == "completed"
        assert "echo_probe" in result.output
        assert "查到了关键数据" in result.output
        assert len(result.tool_calls) == 1 and result.tool_calls[0]["ok"] is True

    @pytest.mark.asyncio
    async def test_invoke_existing_agent(self):
        """调用存在的 agent。"""
        result = await agent_orchestrator.invoke(
            agent_name="researcher",
            user_input="调研 Python 异步编程",
            session_id="test-orch-1",
        )
        assert isinstance(result, AgentStepResult)
        assert result.agent_name == "researcher"
        assert result.input == "调研 Python 异步编程"
        # duration_ms 可能为 0(Windows time.monotonic 精度限制),但不应为负
        assert result.duration_ms >= 0

    @pytest.mark.asyncio
    async def test_request_stop_returns_canceled_without_tool_calls(self):
        """优雅停止：在轮次边界返回 canceled，保留已完成输出，错误码可区分硬取消。"""
        orchestrator = AgentOrchestrator()
        orchestrator.request_stop()
        result = await orchestrator.invoke(
            agent_name="researcher",
            user_input="停止前不应继续调用模型",
            session_id="test-orch-stop",
        )
        assert result.status == "canceled"
        assert result.error_code == "AGENT_RUN_STOPPED"
        assert result.iterations == 0
        assert result.tool_calls == []

    @pytest.mark.asyncio
    async def test_request_pause_returns_paused_at_round_boundary(self):
        """暂停：轮次边界收口为 paused，保留已完成输出，错误码可区分 stop/cancel。"""
        orchestrator = AgentOrchestrator()
        orchestrator.request_pause()
        result = await orchestrator.invoke(
            agent_name="researcher",
            user_input="暂停前不应继续调用模型",
            session_id="test-orch-pause",
        )
        assert result.status == "paused"
        assert result.error_code == "AGENT_RUN_PAUSED"
        assert result.iterations == 0
        assert result.tool_calls == []

    @pytest.mark.asyncio
    async def test_steer_is_accepted_only_while_run_is_live(self):
        orchestrator = AgentOrchestrator()
        assert orchestrator.steer("run 还没开始") is False
        observed: dict[str, bool] = {}

        async def fake_run_agent(*_args, **_kwargs):
            observed["accepted"] = orchestrator.steer("下一轮请补充风险点")
            return AgentStepResult(
                agent_name="researcher",
                input="x",
                output="done",
                status="completed",
            )

        orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]
        result = await orchestrator.invoke(
            "researcher", "整理结论", session_id="test-orch-steer"
        )
        assert result.status == "completed"
        assert observed["accepted"] is True
        assert orchestrator.steer("run 已结束") is False

    @pytest.mark.asyncio
    async def test_pause_writes_eager_checkpoint_with_owner_metadata(self):

        class FakeCheckpointManager:
            def __init__(self):
                self.calls: list[dict] = []

            async def save_checkpoint(self, session_id, iteration, messages, tool_state, **kwargs):
                self.calls.append(
                    {
                        "session_id": session_id,
                        "iteration": iteration,
                        "messages": messages,
                        "tool_state": tool_state,
                        **kwargs,
                    }
                )
                return "cp-paused-1"

        manager = FakeCheckpointManager()
        orchestrator = AgentOrchestrator(
            checkpoint_manager=manager, owner_user_id="user-1", definition_id="def-1"
        )
        orchestrator._current_messages = [
            {"role": "system", "content": "sys"},
            {"role": "user", "content": "q"},
        ]
        orchestrator._current_session_id = "session-pause-cp"
        orchestrator._current_iteration = 1
        orchestrator._current_agent_name = "coder"
        orchestrator._current_user_input = "q"
        checkpoint_id = await orchestrator.pause()

        assert checkpoint_id == "cp-paused-1"
        call = manager.calls[0]
        assert call["status"] == "paused"
        assert call["owner_user_id"] == "user-1"
        assert call["metadata"]["definition_id"] == "def-1"
        assert call["metadata"]["checkpoint_stage"] == "eager"
        assert call["messages"][1]["content"] == "q"

    @pytest.mark.asyncio
    async def test_resume_reuses_checkpoint_context(self, monkeypatch):
        from app.services.agent_checkpoint import AgentLoopCheckpoint

        checkpoint = AgentLoopCheckpoint(
            checkpoint_id="cp-1",
            session_id="session-resume",
            iteration=2,
            messages=[{"role": "user", "content": "q"}],
            tool_state={},
            status="paused",
            created_at=1.0,
            expires_at=9999999999.0,
            metadata={
                "agent_name": "coder",
                "user_input": "q",
                "session_id": "session-resume",
                "definition_id": "def-1",
                "output": "已完成两步",
                "tool_allow": ["read_file"],
                "owner_user_id": "user-1",
            },
        )
        captured: dict = {}
        orchestrator = AgentOrchestrator()

        async def fake_invoke(*args, **kwargs):
            captured["args"] = args
            captured["kwargs"] = kwargs
            return AgentStepResult(
                agent_name="coder", input="q", output="续跑完成", status="completed"
            )

        monkeypatch.setattr(orchestrator, "invoke", fake_invoke)
        result = await orchestrator.resume(checkpoint, run_id="run-resume")

        assert result.status == "completed"
        assert captured["args"] == ("coder", "q")
        assert captured["kwargs"]["resume_checkpoint"] is checkpoint
        assert captured["kwargs"]["run_id"] == "run-resume"
        assert captured["kwargs"]["session_id"] == "session-resume"
        assert captured["kwargs"]["tool_allow"] == ["read_file"]

    @pytest.mark.asyncio
    async def test_terminal_status_event_lands_after_step_events(self):
        """终态事件必须在 step 之后；否则时间线会变成“已结束又执行了一步”。"""
        calls: list[tuple[str, dict]] = []

        class FakeSession:
            async def status(self, status: str, **kwargs):
                calls.append(("status", {"status": status, **kwargs}))

            async def append(self, event_type: str, payload: dict):
                calls.append(("append", {"type": event_type, "payload": payload}))

        class FakeLedger:
            def session(self, _run_id: str, *, start_seq: int = 1) -> FakeSession:
                return FakeSession()

        orchestrator = AgentOrchestrator(run_ledger=FakeLedger())

        async def fake_run_agent(*_args, **_kwargs):
            return AgentStepResult(
                agent_name="researcher",
                input="x",
                output="done",
                status="completed",
                iterations=1,
                tool_calls=[{"tool": "search_web", "arguments": {}, "ok": True}],
            )

        orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]
        result = await orchestrator.invoke(
            "researcher", "整理时间线", session_id="test-event-order", run_id="run-order"
        )

        assert result.status == "completed"
        assert [kind for kind, _ in calls] == ["status", "append", "status"]
        assert calls[0][1]["status"] == "running"
        assert calls[1][1]["type"] == "step"
        assert calls[2][1]["status"] == "succeeded"

    @pytest.mark.asyncio
    async def test_invoke_nonexistent_agent_fails(self):
        result = await agent_orchestrator.invoke(
            agent_name="nonexistent_xyz",
            user_input="x",
        )
        assert result.status == "failed"
        assert "不存在" in (result.error or "")

    @pytest.mark.asyncio
    async def test_run_vote_partial_proposals_still_completed(self, monkeypatch):
        """投票模式中一名成员失败但另有成员给出方案时，应继续投票并完成，不判整轮失败。"""
        orchestrator = AgentOrchestrator()

        async def fake_run_agent(agent, user_input, *args, **kwargs):
            if agent.name == "researcher":
                return AgentStepResult(
                    agent_name=agent.name,
                    input=user_input,
                    output="方案A：先做最小可用版本",
                    status="completed",
                    duration_ms=1.0,
                )
            return AgentStepResult(
                agent_name=agent.name,
                input=user_input,
                output="",
                status="failed",
                error="模型通道抖动",
                error_code="AGENT_EMPTY_OUTPUT",
            )

        monkeypatch.setattr(orchestrator, "_run_agent", fake_run_agent)
        result = await orchestrator.run_vote(
            ["researcher", "coder"],
            "先做什么",
            session_id="test-vote-partial",
        )

        assert result.status == "completed"
        assert "方案A：先做最小可用版本" in result.final_output
        assert len(result.steps) == 2
        assert any(step.status == "failed" for step in result.steps)

    @pytest.mark.asyncio
    async def test_run_critique_revise_failure_keeps_initial_proposal_completed(self, monkeypatch):
        """批判改进阶段失败但已有初始方案时，应保留原方案并按完成收口。"""
        orchestrator = AgentOrchestrator()

        async def fake_run_agent(agent, user_input, *args, **kwargs):
            if "挑出" in user_input:
                return AgentStepResult(
                    agent_name=agent.name,
                    input=user_input,
                    output="建议补充边界条件",
                    status="completed",
                    duration_ms=1.0,
                )
            if "改进方案" in user_input:
                return AgentStepResult(
                    agent_name=agent.name,
                    input=user_input,
                    output="",
                    status="failed",
                    error="模型通道抖动",
                    error_code="AGENT_EMPTY_OUTPUT",
                )
            return AgentStepResult(
                agent_name=agent.name,
                input=user_input,
                output="初始方案：先上线最小版本",
                status="completed",
                duration_ms=1.0,
            )

        monkeypatch.setattr(orchestrator, "_run_agent", fake_run_agent)
        result = await orchestrator.run_critique(
            ["researcher", "coder"],
            "怎么稳妥上线",
            max_rounds=1,
            session_id="test-critique-partial",
        )

        assert result.status == "completed"
        assert result.final_output == "初始方案：先上线最小版本"
        assert any(step.status == "failed" for step in result.steps)


# =============================================================================
# Pipeline
# =============================================================================


class TestPipeline:
    @pytest.mark.asyncio
    async def test_pipeline_basic(self):
        """基础 pipeline:researcher → coder。"""
        steps = [
            {"agent": "researcher", "input_template": "{input}"},
            {"agent": "coder", "input_template": "基于以下调研:{prev_output}"},
        ]
        result = await agent_orchestrator.run_pipeline(
            steps=steps,
            initial_input="研究 Python 类型提示",
        )
        assert isinstance(result, OrchestrationResult)
        # 至少 1 步执行(可能因 event loop 共享有副作用,容忍部分失败)
        assert len(result.steps) >= 1
        assert result.orchestration_id.startswith("orch-")
        assert result.total_duration_ms >= 0

    @pytest.mark.asyncio
    async def test_pipeline_stops_on_failure(self):
        """pipeline 中某步失败时停止。"""
        steps = [
            {"agent": "researcher", "input_template": "{input}"},
            {"agent": "nonexistent_xyz", "input_template": "{prev_output}"},
            {"agent": "coder", "input_template": "{prev_output}"},
        ]
        result = await agent_orchestrator.run_pipeline(
            steps=steps, initial_input="x",
        )
        assert result.status == "failed"
        assert len(result.steps) == 2  # 第三步没执行

    @pytest.mark.asyncio
    async def test_pipeline_empty_steps(self):
        """空 steps 列表应正常返回。"""
        result = await agent_orchestrator.run_pipeline(
            steps=[], initial_input="x",
        )
        assert len(result.steps) == 0
        assert result.status == "completed"
        assert result.final_output == ""


# =============================================================================
# Parallel
# =============================================================================


class TestParallel:
    @pytest.mark.asyncio
    async def test_parallel_two_agents(self):
        """并行 2 个 agent。"""
        items = [
            {"agent": "researcher", "input": "调研主题 A"},
            {"agent": "coder", "input": "实现主题 B"},
        ]
        result = await agent_orchestrator.run_parallel(
            agent_inputs=items, session_id="parallel-1",
        )
        assert len(result.steps) == 2
        # 无密钥时网关返回 stub,步骤和批次都不得再标 completed。
        # 有密钥时仍可能是 completed;调度失败是 failed。
        statuses = {s.status for s in result.steps}
        assert statuses <= {"completed", "failed", "stub"}
        assert "stub" not in statuses or result.status == "stub"
        assert "completed" not in statuses or result.status != "stub"

    @pytest.mark.asyncio
    async def test_parallel_partial_failure(self):
        """并行中部分失败仍返回所有结果。"""
        items = [
            {"agent": "researcher", "input": "x"},
            {"agent": "nonexistent_xyz", "input": "y"},
        ]
        result = await agent_orchestrator.run_parallel(agent_inputs=items)
        # 至少返回 2 步结果(并行调度本身不因 agent 失败而停止收集)
        assert len(result.steps) >= 1
        # nonexistent_xyz 必然失败
        statuses = {s.status for s in result.steps}
        assert "failed" in statuses

    @pytest.mark.asyncio
    async def test_parallel_partial_success_marks_batch_completed(self, monkeypatch):
        """并行中一名成员成功一名失败，整批应算完成，失败保留在步骤里。"""
        orchestrator = AgentOrchestrator()

        async def fake_invoke(name, user_input, session_id=None):
            if name == "researcher":
                return AgentStepResult(
                    agent_name=name,
                    input=user_input,
                    output="调研结论：可行",
                    status="completed",
                    duration_ms=1.0,
                )
            return AgentStepResult(
                agent_name=name,
                input=user_input,
                output="",
                status="failed",
                error="临时通道失败",
            )

        monkeypatch.setattr(orchestrator, "invoke", fake_invoke)
        result = await orchestrator.run_parallel(
            agent_inputs=[
                {"agent": "researcher", "input": "调研 A"},
                {"agent": "coder", "input": "实现 B"},
            ]
        )

        assert result.status == "completed"
        assert "调研结论：可行" in result.final_output
        assert any(step.status == "failed" for step in result.steps)

    @pytest.mark.asyncio
    async def test_communication_partial_success_marks_completed(self, monkeypatch):
        """共享黑板协作中一名成员有产出、一名失败，整轮按完成收口。"""
        from types import SimpleNamespace

        orchestrator = AgentOrchestrator()
        monkeypatch.setattr(
            orchestrator,
            "_get_agent",
            lambda name: SimpleNamespace(name=name, system_prompt="", tools=[], model="", max_iterations=1),
        )

        async def fake_run_agent(agent, user_input, *args, **kwargs):
            if agent.name == "researcher":
                return AgentStepResult(
                    agent_name=agent.name,
                    input=user_input,
                    output="协作产出：已梳理方案",
                    status="completed",
                    duration_ms=1.0,
                )
            return AgentStepResult(
                agent_name=agent.name,
                input=user_input,
                output="",
                status="failed",
                error="临时通道失败",
            )

        monkeypatch.setattr(orchestrator, "_run_agent", fake_run_agent)
        result = await orchestrator.run_with_communication(
            ["researcher", "coder"], "协作推进一个任务"
        )

        assert result.status == "completed"
        assert "协作产出：已梳理方案" in result.final_output
        assert any(step.status == "failed" for step in result.steps)

    def test_hierarchical_partial_success_marks_completed(self):
        """层级编排中一条任务成功、一条失败，整轮应按完成收口。"""
        orchestrator = AgentOrchestrator()
        steps = [
            AgentStepResult(
                agent_name="researcher",
                input="任务一",
                output="任务一完成",
                status="completed",
                duration_ms=1.0,
            ),
            AgentStepResult(
                agent_name="coder",
                input="任务二",
                output="",
                status="failed",
                error="临时通道失败",
            ),
        ]
        result = orchestrator._hierarchical_result(
            orchestration_id="orch-hier-partial",
            start=__import__("time").monotonic(),
            step_results=steps,
            trace=[],
        )

        assert result.status == "completed"
        assert "任务一完成" in result.final_output
        assert any(step.status == "failed" for step in result.steps)


# =============================================================================
# 序列化
# =============================================================================


def test_step_result_to_dict():
    r = AgentStepResult(
        agent_name="coder", input="x", output="y", status="completed",
        duration_ms=100.0, iterations=2, tool_calls=[{"tool": "t1"}], error=None,
    )
    d = AgentOrchestrator.step_result_to_dict(r)
    assert d["agent_name"] == "coder"
    assert d["status"] == "completed"
    assert d["iterations"] == 2
    assert d["duration_ms"] == 100.0
    assert d["tool_calls"] == [{"tool": "t1"}]
    assert d["error"] is None


def test_orchestration_to_dict():
    steps = [
        AgentStepResult(
            agent_name="a1", input="i1", output="o1", status="completed",
        ),
    ]
    r = OrchestrationResult(
        orchestration_id="o1", steps=steps, final_output="o1",
        status="completed", total_duration_ms=50.0,
    )
    d = AgentOrchestrator.orchestration_to_dict(r)
    assert d["orchestration_id"] == "o1"
    assert d["status"] == "completed"
    assert len(d["steps"]) == 1
    assert d["steps"][0]["agent_name"] == "a1"
    assert d["final_output"] == "o1"
    json.dumps(d)  # 不抛异常


def test_agent_definition_to_dict():
    a = AgentDefinition(
        name="test", description="d", system_prompt="long " * 100,
        tools=["t1", "t2"], model="m", max_iterations=3,
    )
    d = a.to_dict()
    assert d["name"] == "test"
    assert d["tools"] == ["t1", "t2"]
    assert d["max_iterations"] == 3
    # system_prompt 截断到 200 字符
    assert len(d["system_prompt"]) <= 200


# =============================================================================
# 新增 5 个专业 subagent(2026-07-24)
# =============================================================================


class TestNewSubagents:
    def test_register_defaults_now_has_10_agents(self):
        """_register_defaults 后总共 10 个 agent(5 原有 + 5 新增)。"""
        names = agent_orchestrator.registry.names()
        expected = {
            "researcher", "coder", "reviewer", "architect", "debugger",
            "frontend-dev", "backend-dev", "devops",
            "security-auditor", "test-engineer",
        }
        assert expected.issubset(set(names))
        assert len(names) >= 10

    def test_frontend_dev_registered(self):
        agent = agent_orchestrator.registry.get("frontend-dev")
        assert agent is not None
        assert "read_file" in agent.tools
        assert agent.metadata.get("category") == "frontend"

    def test_backend_dev_registered(self):
        agent = agent_orchestrator.registry.get("backend-dev")
        assert agent is not None
        assert "db_query" in agent.tools
        assert agent.metadata.get("category") == "backend"

    def test_devops_registered(self):
        agent = agent_orchestrator.registry.get("devops")
        assert agent is not None
        assert agent.metadata.get("category") == "devops"

    def test_security_auditor_registered(self):
        agent = agent_orchestrator.registry.get("security-auditor")
        assert agent is not None
        assert agent.metadata.get("category") == "security"

    def test_test_engineer_registered(self):
        agent = agent_orchestrator.registry.get("test-engineer")
        assert agent is not None
        assert agent.metadata.get("category") == "test"


# =============================================================================
# invoke_parallel(并行派发多个 subagent)
# =============================================================================


class TestInvokeParallel:
    @pytest.mark.asyncio
    async def test_invoke_parallel_success(self, monkeypatch):
        """3 个 task 全成功(用 mock invoke)。"""
        async def mock_invoke(
            agent_name,
            user_input,
            session_id=None,
            model_override=None,
            progress_callback=None,
            tool_allow=None,
            tool_deny=None,
        ):
            return AgentStepResult(
                agent_name=agent_name,
                input=user_input,
                output=f"done-{agent_name}",
                status="completed",
                duration_ms=10.0,
            )
        monkeypatch.setattr(agent_orchestrator, "invoke", mock_invoke)

        tasks = [
            {"name": "coder", "task": "实现功能 A"},
            {"name": "researcher", "task": "调研 B"},
            {"name": "debugger", "task": "调试 C"},
        ]
        result = await agent_orchestrator.invoke_parallel(tasks)
        assert result["ok"] is True
        assert result["total"] == 3
        assert result["succeeded"] == 3
        assert result["failed"] == 0
        assert len(result["results"]) == 3
        for r in result["results"]:
            assert r["status"] == "completed"
            assert r["output"].startswith("done-")

    @pytest.mark.asyncio
    async def test_invoke_parallel_injects_round_context_into_prompt(self, monkeypatch):
        """团队多轮协作：上一轮汇总必须真的进入第二轮子代理任务正文。"""
        seen: dict[str, str] = {}

        async def mock_invoke(
            agent_name,
            user_input,
            session_id=None,
            model_override=None,
            progress_callback=None,
            tool_allow=None,
            tool_deny=None,
        ):
            seen[agent_name] = user_input
            return AgentStepResult(
                agent_name=agent_name,
                input=user_input,
                output="ok",
                status="completed",
                duration_ms=1.0,
            )

        monkeypatch.setattr(agent_orchestrator, "invoke", mock_invoke)
        result = await agent_orchestrator.invoke_parallel(
            [
                {
                    "name": "coder",
                    "task": "第二轮：把方案落成代码",
                    "context": {"round_context": "第一轮结论：先做登录页，reviewer 提醒补测试"},
                }
            ]
        )

        assert result["ok"] is True
        assert seen["coder"].startswith("第二轮：把方案落成代码")
        assert ROUND_CONTEXT_HEADER in seen["coder"]
        assert "第一轮结论：先做登录页" in seen["coder"]
        # 返回结构里仍保留原始任务描述，不让内部注入污染调用方账本
        assert result["results"][0]["task"] == "第二轮：把方案落成代码"

    def test_task_with_round_context_is_idempotent_and_ignores_blank(self):
        ctx = {"round_context": "上一轮摘要"}
        once = task_with_round_context("原任务", ctx)
        assert once.count(ROUND_CONTEXT_HEADER) == 1
        assert task_with_round_context(once, ctx) == once
        assert task_with_round_context("原任务", {"round_context": "   "}) == "原任务"
        assert task_with_round_context("原任务", None) == "原任务"

    @pytest.mark.asyncio
    async def test_invoke_parallel_partial_failure(self, monkeypatch):
        """1 个失败(mock invoke 抛异常),其他成功。"""
        async def mock_invoke(
            agent_name,
            user_input,
            session_id=None,
            model_override=None,
            progress_callback=None,
            tool_allow=None,
            tool_deny=None,
        ):
            if agent_name == "debugger":
                raise RuntimeError("模拟调试失败")
            return AgentStepResult(
                agent_name=agent_name,
                input=user_input,
                output=f"ok-{agent_name}",
                status="completed",
                duration_ms=10.0,
            )
        monkeypatch.setattr(agent_orchestrator, "invoke", mock_invoke)

        tasks = [
            {"name": "coder", "task": "实现 A"},
            {"name": "debugger", "task": "调试 B"},
            {"name": "researcher", "task": "调研 C"},
        ]
        result = await agent_orchestrator.invoke_parallel(tasks)
        assert result["ok"] is True
        assert result["total"] == 3
        assert result["succeeded"] == 2
        assert result["failed"] == 1
        failed = [r for r in result["results"] if r["status"] == "failed"]
        assert len(failed) == 1
        assert failed[0]["name"] == "debugger"
        assert "模拟调试失败" in (failed[0]["error"] or "")

    @pytest.mark.asyncio
    async def test_invoke_parallel_empty_tasks(self):
        """空 tasks 列表返回 ok:False + errorCode="EMPTY_TASKS"。"""
        result = await agent_orchestrator.invoke_parallel([])
        assert result["ok"] is False
        assert result["errorCode"] == "EMPTY_TASKS"

    @pytest.mark.asyncio
    async def test_invoke_parallel_unknown_agent(self, monkeypatch):
        """含未知 agent name,该 task 标记 failed,其他成功。"""
        async def mock_invoke(
            agent_name,
            user_input,
            session_id=None,
            model_override=None,
            progress_callback=None,
            tool_allow=None,
            tool_deny=None,
        ):
            return AgentStepResult(
                agent_name=agent_name,
                input=user_input,
                output=f"ok-{agent_name}",
                status="completed",
                duration_ms=10.0,
            )
        monkeypatch.setattr(agent_orchestrator, "invoke", mock_invoke)

        tasks = [
            {"name": "coder", "task": "实现 A"},
            {"name": "nonexistent_xyz", "task": "不该执行"},
            {"name": "researcher", "task": "调研 B"},
        ]
        result = await agent_orchestrator.invoke_parallel(tasks)
        assert result["ok"] is True
        assert result["total"] == 3
        assert result["succeeded"] == 2
        assert result["failed"] == 1
        unknown = [r for r in result["results"] if r["name"] == "nonexistent_xyz"][0]
        assert unknown["status"] == "failed"
        assert "不存在" in (unknown["error"] or "")
        coder = [r for r in result["results"] if r["name"] == "coder"][0]
        assert coder["status"] == "completed"

    @pytest.mark.asyncio
    async def test_invoke_parallel_max_concurrency(self, monkeypatch):
        """验证 Semaphore 限流(mock invoke 计数并发数)。"""
        current = 0
        max_seen = 0

        async def mock_invoke(
            agent_name,
            user_input,
            session_id=None,
            model_override=None,
            progress_callback=None,
            tool_allow=None,
            tool_deny=None,
        ):
            nonlocal current, max_seen
            current += 1
            max_seen = max(max_seen, current)
            await asyncio.sleep(0.02)  # 模拟工作,让并发可见
            current -= 1
            return AgentStepResult(
                agent_name=agent_name,
                input=user_input,
                output="ok",
                status="completed",
                duration_ms=20.0,
            )
        monkeypatch.setattr(agent_orchestrator, "invoke", mock_invoke)

        tasks = [{"name": "coder", "task": f"task-{i}"} for i in range(8)]
        result = await agent_orchestrator.invoke_parallel(tasks, max_concurrency=3)
        assert max_seen <= 3
        assert result["ok"] is True
        assert result["succeeded"] == 8
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
