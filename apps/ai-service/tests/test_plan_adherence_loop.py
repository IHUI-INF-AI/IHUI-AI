# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""计划收口守卫在主循环里的接线测试（fake LLM / fake 工具，零网络）。"""

from __future__ import annotations

import pytest

from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition


def _plan_tool() -> ToolDefinition:
    async def _executor(args: dict) -> dict:
        return {
            "ok": False,
            "results": [
                {"id": "a", "tool": "list_a", "ok": False, "error": "权限不足"},
                {"id": "b", "tool": "list_b", "ok": False, "errorCode": "SKIPPED_AFTER_FAILURE"},
            ],
        }

    return ToolDefinition(
        name="run_tool_plan",
        description="多步计划",
        parameters={"type": "object", "properties": {"steps": {"type": "array"}}},
        executor=_executor,
    )


@pytest.mark.asyncio
async def test_plan_adherence_nudges_once_and_completes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    for name in (
        "AGENT_EVIDENCE_GAP_GUARD",
        "AGENT_CONTINUATION_GUARD",
        "AGENT_WRITE_INTENT_GUARD",
        "AGENT_TASK_CONTRACT_GUARD",
        "AGENT_TOOL_VERIFICATION_GUARD",
        "AGENT_PLAN_ADHERENCE_GUARD",
        "AGENT_FORCE_FIRST_TOOL_CHOICE",
    ):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("AGENT_EVIDENCE_GAP_GUARD", "off")
    monkeypatch.setenv("AGENT_CONTINUATION_GUARD", "off")
    monkeypatch.setenv("AGENT_WRITE_INTENT_GUARD", "off")
    monkeypatch.setenv("AGENT_TASK_CONTRACT_GUARD", "off")
    monkeypatch.setenv("AGENT_TOOL_VERIFICATION_GUARD", "off")

    calls = 0
    saw_nudge = False

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal calls, saw_nudge
        if any("计划未收口" in str(item.get("content") or "") for item in messages):
            saw_nudge = True
        calls += 1
        if calls == 1:
            return {
                "content": "先做个计划",
                "tool_calls": [
                    {
                        "id": "c1",
                        "name": "run_tool_plan",
                        "args": {
                            "steps": [
                                {"id": "a", "tool": "list_a", "arguments": {}},
                                {
                                    "id": "b",
                                    "tool": "list_b",
                                    "arguments": {},
                                    "depends_on": ["a"],
                                },
                            ]
                        },
                    }
                ],
            }
        return {"content": "已完成", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        [
            _plan_tool(),
            ToolDefinition(
                name="list_a",
                description="只读 A",
                parameters={"type": "object", "properties": {}},
                executor=lambda args: {"ok": True},
            ),
            ToolDefinition(
                name="list_b",
                description="只读 B",
                parameters={"type": "object", "properties": {}},
                executor=lambda args: {"ok": True},
            ),
        ],
        max_iterations=5,
    )
    result = await loop.run([{"role": "user", "content": "整理资料"}])

    assert result.success is True
    assert calls == 3, "计划缺口应只补一轮，第三轮正常收尾"
    assert saw_nudge is True
    assert result.final_response == "已完成"


@pytest.mark.asyncio
async def test_answer_evidence_nudges_unsupported_numbers(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    for name in (
        "AGENT_EVIDENCE_GAP_GUARD",
        "AGENT_CONTINUATION_GUARD",
        "AGENT_WRITE_INTENT_GUARD",
        "AGENT_TASK_CONTRACT_GUARD",
        "AGENT_TOOL_VERIFICATION_GUARD",
        "AGENT_PLAN_ADHERENCE_GUARD",
        "AGENT_ANSWER_EVIDENCE_GUARD",
        "AGENT_FORCE_FIRST_TOOL_CHOICE",
    ):
        monkeypatch.delenv(name, raising=False)
    for name in (
        "AGENT_EVIDENCE_GAP_GUARD",
        "AGENT_CONTINUATION_GUARD",
        "AGENT_WRITE_INTENT_GUARD",
        "AGENT_TASK_CONTRACT_GUARD",
        "AGENT_TOOL_VERIFICATION_GUARD",
        "AGENT_PLAN_ADHERENCE_GUARD",
    ):
        monkeypatch.setenv(name, "off")

    calls = 0
    saw_nudge = False

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal calls, saw_nudge
        if any("硬事实未取证" in str(item.get("content") or "") for item in messages):
            saw_nudge = True
        calls += 1
        if calls == 1:
            return {
                "content": "查一下",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        if calls == 2:
            return {"content": "温度 25 度，花费 1,200 元，占比 88%", "tool_calls": None}
        return {"content": "工具只返回温度，金额和占比没有数据。", "tool_calls": None}

    async def weather(args: dict) -> dict:
        return {"city": args["city"], "temp": 25, "weather": "晴"}

    loop = AgentLoopV2(
        mock_llm,
        [
            ToolDefinition(
                name="get_weather",
                description="查天气",
                parameters={
                    "type": "object",
                    "properties": {"city": {"type": "string"}},
                    "required": ["city"],
                },
                executor=weather,
            )
        ],
        max_iterations=5,
    )
    result = await loop.run([{"role": "user", "content": "北京天气"}])

    assert result.success is True
    assert calls == 3
    assert saw_nudge is True
    assert result.final_response == "工具只返回温度，金额和占比没有数据。"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
