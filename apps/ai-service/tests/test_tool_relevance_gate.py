"""工具调用相关性确认闸测试（2026-12-23 立）。零网络、零 DB，复核走注入 judge。"""

from __future__ import annotations

import asyncio
import json

import pytest

from app.services import tool_relevance_gate as gate
from app.services.completion_verification import JudgeResponse

TOOL = {
    "name": "get_stock_price",
    "description": "Get the current stock price for a ticker symbol.",
    "parameters": {
        "type": "object",
        "properties": {"ticker": {"type": "string", "description": "Stock ticker"}},
        "required": ["ticker"],
    },
}


@pytest.fixture(autouse=True)
def _clean_env(monkeypatch):
    monkeypatch.delenv("TOOL_RELEVANCE_GATE_ENABLED", raising=False)
    monkeypatch.delenv("TOOL_RELEVANCE_GATE_TRIGGER_COVERAGE", raising=False)
    monkeypatch.delenv("TOOL_RELEVANCE_GATE_TIMEOUT_S", raising=False)
    yield


def _judge(content: str, calls: list[int] | None = None):
    async def _call(messages):
        if calls is not None:
            calls.append(1)
        assert messages[0]["role"] == "system"
        return JudgeResponse(content=content, model="reviewer-1")

    return _call


def test_disabled_by_default_skips_without_judge_call():
    calls: list[int] = []
    result = asyncio.run(
        gate.verify_tool_calls_relevant(
            "What is AAPL stock price?",
            [TOOL],
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge('{"decision":"NO_CALL"}', calls),
            trigger_threshold=-1,
        )
    )
    assert result.decision == "SKIPPED"
    assert result.blocked is False
    assert calls == []


def test_high_coverage_skips_when_threshold_zero():
    calls: list[int] = []
    result = asyncio.run(
        gate.verify_tool_calls_relevant(
            "Get the stock price for AAPL ticker",
            [TOOL],
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge('{"decision":"NO_CALL"}', calls),
            enabled=True,
        )
    )
    assert result.decision == "SKIPPED"
    assert "coverage" in result.reason
    assert calls == []


def test_zero_coverage_no_call_blocks():
    calls: list[int] = []
    result = asyncio.run(
        gate.verify_tool_calls_relevant(
            "给花浇水",
            [TOOL],
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge('{"decision":"NO_CALL","reason":"not a stock question"}', calls),
            enabled=True,
            trigger_threshold=0.0,
        )
    )
    assert result.blocked is True
    assert result.checked is True
    assert result.decision == "NO_CALL"
    assert "not a stock question" in result.reason
    assert calls == [1]


def test_call_decision_allows():
    result = asyncio.run(
        gate.verify_tool_calls_relevant(
            "给花浇水",
            [TOOL],
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge('{"decision":"CALL","reason":"ok"}'),
            enabled=True,
            trigger_threshold=0.0,
        )
    )
    assert result.blocked is False
    assert result.checked is True
    assert result.decision == "CALL"


def test_malformed_response_fails_open():
    result = asyncio.run(
        gate.verify_tool_calls_relevant(
            "给花浇水",
            [TOOL],
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge("I am not sure"),
            enabled=True,
            trigger_threshold=0.0,
        )
    )
    assert result.blocked is False
    assert result.checked is False
    assert result.decision == "ERROR"


def test_judge_exception_fails_open():
    async def _boom(messages):
        raise RuntimeError("gateway down")

    result = asyncio.run(
        gate.verify_tool_calls_relevant(
            "给花浇水",
            [TOOL],
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_boom,
            enabled=True,
            trigger_threshold=0.0,
        )
    )
    assert result.blocked is False
    assert result.decision == "ERROR"


def test_parse_no_call_not_confused_with_call():
    decision, _ = gate.parse_gate_response('{"decision":"NO_CALL","reason":"x"}')
    assert decision == "NO_CALL"
    decision, _ = gate.parse_gate_response("```json\n{\"decision\":\"CALL\"}\n```")
    assert decision == "CALL"


def test_messages_include_only_proposed_tool_and_user_request():
    messages = gate.build_gate_messages(
        "今天天气怎么样",
        [TOOL, {"name": "other_tool", "description": "unused"}],
        [{"get_stock_price": {"ticker": "AAPL"}}],
    )
    payload = json.loads(messages[1]["content"])
    assert payload["user_request"] == "今天天气怎么样"
    assert len(payload["proposed_calls"]) == 1
    assert payload["proposed_calls"][0]["function"]["name"] == "get_stock_price"
    assert "other_tool" not in messages[1]["content"]


def test_agent_loop_wiring_blocks_only_when_enabled_and_no_call(monkeypatch):
    from app.services.agent_loop_v2 import AgentLoopV2, ToolCall, ToolDefinition

    loop = object.__new__(AgentLoopV2)
    loop._messages = [{"role": "user", "content": "给花浇水"}]
    loop._tools = {
        "get_stock_price": ToolDefinition(
            name="get_stock_price",
            description="Get the current stock price for a ticker symbol.",
            parameters={
                "type": "object",
                "properties": {"ticker": {"type": "string"}},
            },
            executor=lambda args: None,
        )
    }
    loop._session_id = "test-session"
    loop._decision_hints = {}
    loop._report_tool_error = lambda *args, **kwargs: None
    tc = ToolCall(id="call-1", name="get_stock_price", args={"ticker": "AAPL"})

    # 默认关闭：不拦
    assert asyncio.run(loop._tool_relevance_gate_check(tc)) is None

    monkeypatch.setenv("TOOL_RELEVANCE_GATE_ENABLED", "on")
    monkeypatch.setenv("TOOL_RELEVANCE_GATE_TRIGGER_COVERAGE", "0")
    monkeypatch.setattr(
        gate, "default_guardian_judge", _judge('{"decision":"NO_CALL","reason":"与股票无关"}')
    )
    blocked = asyncio.run(loop._tool_relevance_gate_check(tc))
    assert blocked is not None
    assert blocked.error_type == "tool_irrelevant"
    assert blocked.result["blocked"] is True
    assert loop._decision_hints["call-1"][0] == "relevance_blocked"