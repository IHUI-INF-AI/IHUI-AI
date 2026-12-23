"""工具调用计划复核测试（2026-12-23 立）。零网络、零 DB，复核走注入 judge。"""

from __future__ import annotations

import asyncio
from types import SimpleNamespace

import pytest

from app.services import tool_relevance_gate as gate
from app.services.agent_loop_v2 import AgentLoopV2, ToolCall
from app.services.completion_verification import JudgeResponse

TOOLS = [
    {
        "name": "get_stock_price",
        "description": "Get current stock price.",
        "parameters": {
            "type": "object",
            "properties": {"ticker": {"type": "string"}},
            "required": ["ticker"],
        },
    },
    {
        "name": "get_company_news",
        "description": "Get company news.",
        "parameters": {
            "type": "object",
            "properties": {"company": {"type": "string"}},
            "required": ["company"],
        },
    },
]


@pytest.fixture(autouse=True)
def _clean_env(monkeypatch):
    monkeypatch.delenv("TOOL_PLAN_REVIEW_ENABLED", raising=False)
    monkeypatch.delenv("TOOL_PLAN_REVIEW_TIMEOUT_S", raising=False)
    monkeypatch.delenv("TOOL_PLAN_REVIEW_MAX_TOOLS", raising=False)
    yield


def _judge(content: str, calls: list[int] | None = None):
    async def _call(messages):
        if calls is not None:
            calls.append(1)
        assert messages[0]["role"] == "system"
        return JudgeResponse(content=content, model="reviewer-1")

    return _call


def test_plan_review_disabled_by_default_skips_without_judge():
    calls: list[int] = []
    result = asyncio.run(
        gate.review_tool_plan(
            "what is AAPL price",
            TOOLS,
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge('{"decision":"REVISE","calls":[]}', calls),
        )
    )
    assert result.decision == "SKIPPED"
    assert result.checked is False
    assert calls == []


def test_plan_review_keep_returns_keep():
    result = asyncio.run(
        gate.review_tool_plan(
            "what is AAPL price",
            TOOLS,
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge('{"decision":"KEEP"}'),
            enabled=True,
        )
    )
    assert result.decision == "KEEP"
    assert result.checked is True
    assert result.calls is None


def test_plan_review_revise_with_multiple_calls():
    payload = (
        '{"decision":"REVISE","calls":['
        '{"name":"get_stock_price","arguments":{"ticker":"AAPL"}},'
        '{"name":"get_company_news","arguments":{"company":"Apple"}}]}'
    )
    result = asyncio.run(
        gate.review_tool_plan(
            "AAPL price and Apple news",
            TOOLS,
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge(payload),
            enabled=True,
        )
    )
    assert result.decision == "REVISE"
    assert result.calls == (
        {"get_stock_price": {"ticker": "AAPL"}},
        {"get_company_news": {"company": "Apple"}},
    )


def test_plan_review_empty_calls_clears_proposal():
    result = asyncio.run(
        gate.review_tool_plan(
            "你好，今天天气怎么样",
            TOOLS,
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge('{"decision":"REVISE","calls":[]}'),
            enabled=True,
        )
    )
    assert result.decision == "REVISE"
    assert result.calls == ()


def test_plan_review_unknown_function_fails_open():
    result = asyncio.run(
        gate.review_tool_plan(
            "AAPL price",
            TOOLS,
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge(
                '{"decision":"REVISE","calls":[{"name":"rm_rf","arguments":{}}]}'
            ),
            enabled=True,
        )
    )
    assert result.decision == "ERROR"
    assert result.checked is False
    assert result.calls is None


def test_plan_review_malformed_or_arguments_invalid_fails_open():
    for content in (
        "not json",
        '{"decision":"REVISE","calls":"bad"}',
        '{"decision":"REVISE","calls":[{"name":"get_stock_price","arguments":"[]"}]}',
        '{"decision":"SOMETHING"}',
    ):
        result = asyncio.run(
            gate.review_tool_plan(
                "AAPL price",
                TOOLS,
                [{"get_stock_price": {"ticker": "AAPL"}}],
                judge=_judge(content),
                enabled=True,
            )
        )
        assert result.decision == "ERROR"
        assert result.checked is False


def test_plan_review_too_many_tools_skips():
    result = asyncio.run(
        gate.review_tool_plan(
            "AAPL price",
            TOOLS,
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_judge('{"decision":"REVISE","calls":[]}'),
            enabled=True,
            max_tools=1,
        )
    )
    assert result.decision == "SKIPPED"
    assert "too_many_tools" in result.reason


def test_plan_review_judge_exception_fails_open():
    async def _boom(_messages):
        raise RuntimeError("judge down")

    result = asyncio.run(
        gate.review_tool_plan(
            "AAPL price",
            TOOLS,
            [{"get_stock_price": {"ticker": "AAPL"}}],
            judge=_boom,
            enabled=True,
        )
    )
    assert result.decision == "ERROR"
    assert result.checked is False


def _dummy_loop() -> AgentLoopV2:
    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._messages = [{"role": "user", "content": "AAPL price and Apple news"}]
    loop._tools = {tool["name"]: SimpleNamespace(**tool) for tool in TOOLS}
    return loop


def test_loop_plan_review_disabled_does_not_call_judge(monkeypatch):
    async def _boom(*_args, **_kwargs):
        raise AssertionError("disabled hook must not invoke reviewer")

    monkeypatch.setattr(gate, "review_tool_plan", _boom)
    calls = [ToolCall(id="call_keep", name="get_stock_price", args={"ticker": "AAPL"})]
    out = asyncio.run(_dummy_loop()._tool_plan_review(calls))
    assert out is calls


def test_loop_plan_review_revise_reuses_ids_and_accepts_expansion(monkeypatch):
    async def _revise(*_args, **_kwargs):
        return gate.PlanReviewResult(
            True,
            "REVISE",
            (
                {"get_stock_price": {"ticker": "AAPL"}},
                {"get_company_news": {"company": "Apple"}},
            ),
        )

    monkeypatch.setenv("TOOL_PLAN_REVIEW_ENABLED", "1")
    monkeypatch.setattr(gate, "review_tool_plan", _revise)
    calls = [ToolCall(id="call_orig", name="get_stock_price", args={"ticker": "AAPL"})]
    out = asyncio.run(_dummy_loop()._tool_plan_review(calls))
    assert [(c.name, c.args) for c in out] == [
        ("get_stock_price", {"ticker": "AAPL"}),
        ("get_company_news", {"company": "Apple"}),
    ]
    assert out[0].id == "call_orig"
    assert out[1].id.startswith("call_") and out[1].id != "call_orig"


def test_loop_plan_review_empty_revision_clears_calls(monkeypatch):
    async def _clear(*_args, **_kwargs):
        return gate.PlanReviewResult(True, "REVISE", ())

    monkeypatch.setenv("TOOL_PLAN_REVIEW_ENABLED", "1")
    monkeypatch.setattr(gate, "review_tool_plan", _clear)
    calls = [ToolCall(id="call_orig", name="get_stock_price", args={"ticker": "AAPL"})]
    assert asyncio.run(_dummy_loop()._tool_plan_review(calls)) == []


def test_loop_plan_review_exception_keeps_original_calls(monkeypatch):
    async def _boom(*_args, **_kwargs):
        raise RuntimeError("reviewer down")

    monkeypatch.setenv("TOOL_PLAN_REVIEW_ENABLED", "1")
    monkeypatch.setattr(gate, "review_tool_plan", _boom)
    calls = [ToolCall(id="call_orig", name="get_stock_price", args={"ticker": "AAPL"})]
    out = asyncio.run(_dummy_loop()._tool_plan_review(calls))
    assert out is calls