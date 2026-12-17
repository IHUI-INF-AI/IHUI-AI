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