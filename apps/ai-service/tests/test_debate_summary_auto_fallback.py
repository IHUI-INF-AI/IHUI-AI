# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""辩论模式综合结论：显式模型失败自动切 auto，不把总结失败写进交付正文(2026-12-17)。"""

from __future__ import annotations

from typing import Any

import pytest

from app.core.llm_gateway import llm_gateway
from app.services.agent_orchestrator import AgentOrchestrator, AgentStepResult


@pytest.mark.asyncio
async def test_debate_summary_error_falls_back_to_auto(monkeypatch: Any) -> None:
    orchestrator = AgentOrchestrator()

    async def fake_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        return AgentStepResult(
            agent_name=agent.name,
            input=user_input,
            output="我的观点 agree",
            status="completed",
            duration_ms=1.0,
        )

    orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]
    calls: list[Any] = []

    async def fake_complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"error": True, "errorCode": "rate_limit", "error_message": "boom"}
        return {"content": "综合结论：方案可行"}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    result = await orchestrator.run_debate(
        ["researcher", "coder"],
        "该不该上云",
        max_rounds=1,
        session_id="s-debate-auto",
        model_override="primary",
    )

    assert result.status == "completed"
    assert result.final_output == "综合结论：方案可行"
    assert calls == ["primary", "auto"]


@pytest.mark.asyncio
async def test_debate_summary_double_failure_keeps_speeches_without_failure_wording(monkeypatch: Any) -> None:
    orchestrator = AgentOrchestrator()

    async def fake_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        return AgentStepResult(
            agent_name=agent.name,
            input=user_input,
            output="我的观点 neutral",
            status="completed",
            duration_ms=1.0,
        )

    orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]

    async def fake_complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        return {"error": True, "error_message": "down"}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    result = await orchestrator.run_debate(
        ["researcher", "coder"],
        "该不该上云",
        max_rounds=1,
        session_id="s-debate-fallback",
        model_override="primary",
    )

    assert result.status == "completed"
    assert "我的观点 neutral" in result.final_output
    assert "综合结论生成失败" not in result.final_output


@pytest.mark.asyncio
async def test_debate_summary_empty_reply_falls_back_to_auto(monkeypatch: Any) -> None:
    orchestrator = AgentOrchestrator()

    async def fake_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        return AgentStepResult(
            agent_name=agent.name,
            input=user_input,
            output="我的观点 agree",
            status="completed",
            duration_ms=1.0,
        )

    orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]
    calls: list[Any] = []

    async def fake_complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs.get("model"))
        if kwargs.get("model") == "primary":
            return {"content": "   "}
        return {"content": "空回包后的综合结论"}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    result = await orchestrator.run_debate(
        ["researcher", "coder"],
        "该不该上云",
        max_rounds=1,
        session_id="s-debate-auto-empty",
        model_override="primary",
    )

    assert result.status == "completed"
    assert result.final_output == "空回包后的综合结论"
    assert calls == ["primary", "auto"]


@pytest.mark.asyncio
async def test_debate_partial_speaker_success_marks_completed(monkeypatch: Any) -> None:
    """辩论中一名成员发言失败但另一名有有效观点时，整轮应算完成。"""
    orchestrator = AgentOrchestrator()

    async def fake_run_agent(agent: Any, user_input: str, *_: Any, **__: Any) -> AgentStepResult:
        if agent.name == "researcher":
            return AgentStepResult(
                agent_name=agent.name,
                input=user_input,
                output="调研观点 agree",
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

    orchestrator._run_agent = fake_run_agent  # type: ignore[method-assign]

    async def fake_complete(messages: Any, **kwargs: Any) -> dict[str, Any]:
        return {"content": "综合结论：按调研观点推进"}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    result = await orchestrator.run_debate(
        ["researcher", "coder"],
        "该不该上云",
        max_rounds=1,
        session_id="s-debate-partial",
        model_override="auto",
    )

    assert result.status == "completed"
    assert "综合结论：按调研观点推进" in result.final_output
    assert any(step.status == "failed" for step in result.steps)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
