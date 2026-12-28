# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""流式预执行与单工具完成事件的行为测试（2026-12-07，任务 #4/#9）。

判据：
- 只读工具在参数完整时进预取表；写工具不进；
- 同一 call_id 只预取一次；取走即从表里消失；
- 下一轮 LLM 调用前未消费的预取任务被取消（不跨轮残留）；
- 单工具事件开关 off 时零发射；on 时带 status/duration 且不带结果正文。

不连库、不起服务：只构造 `__new__` 实例并注入替身。
"""

from __future__ import annotations

import asyncio

import pytest

from app.services import agent_loop_v2 as al


class FakeEvents:
    def __init__(self) -> None:
        self.emitted: list[tuple[str, dict]] = []

    async def emit(self, event: str, payload: dict) -> None:
        self.emitted.append((event, payload))

    async def emit_thinking_delta(self, *args, **kwargs) -> None:  # noqa: D401, ANN002
        return None


def make_agent(*, prefetch: bool = True, approval: bool = False) -> al.AgentLoopV2:
    agent = al.AgentLoopV2.__new__(al.AgentLoopV2)
    agent._session_id = "s-test"
    agent._prefetched_tool_results = {}
    agent._tool_prefetch_enabled = prefetch
    agent._approval_enabled = approval
    agent._events = FakeEvents()
    return agent


@pytest.mark.asyncio
async def test_readonly_tool_is_prefetched(monkeypatch: pytest.MonkeyPatch) -> None:
    agent = make_agent()

    async def fake_execute(tool_call):
        return {"ok": True}

    monkeypatch.setattr(agent, "_execute_single", fake_execute, raising=False)
    await agent._handle_tool_args_ready("read_file", {"path": "AGENTS.md"}, "call-1")
    assert "call-1" in agent._prefetched_tool_results


@pytest.mark.asyncio
async def test_write_tool_is_not_prefetched(monkeypatch: pytest.MonkeyPatch) -> None:
    agent = make_agent()

    async def fake_execute(tool_call):
        return {"ok": True}

    monkeypatch.setattr(agent, "_execute_single", fake_execute, raising=False)
    await agent._handle_tool_args_ready("write_file", {"path": "x", "content": "y"}, "call-2")
    assert "call-2" not in agent._prefetched_tool_results


@pytest.mark.asyncio
async def test_prefetch_disabled_does_nothing(monkeypatch: pytest.MonkeyPatch) -> None:
    agent = make_agent(prefetch=False)

    async def fake_execute(tool_call):
        return {"ok": True}

    monkeypatch.setattr(agent, "_execute_single", fake_execute, raising=False)
    await agent._handle_tool_args_ready("read_file", {"path": "x"}, "call-3")
    assert agent._prefetched_tool_results == {}


@pytest.mark.asyncio
async def test_take_prefetched_is_single_use(monkeypatch: pytest.MonkeyPatch) -> None:
    agent = make_agent()

    async def fake_execute(tool_call):
        await asyncio.sleep(0)
        return {"ok": True}

    monkeypatch.setattr(agent, "_execute_single", fake_execute, raising=False)
    await agent._handle_tool_args_ready("read_file", {"path": "x"}, "call-4")
    tool_call = al.ToolCall(id="call-4", name="read_file", args={"path": "x"})
    first = agent._take_prefetched(tool_call)
    second = agent._take_prefetched(tool_call)
    assert first is not None
    assert second is None
    await first


@pytest.mark.asyncio
async def test_reset_prefetch_cancels_pending(monkeypatch: pytest.MonkeyPatch) -> None:
    agent = make_agent()

    async def slow_execute(tool_call):
        await asyncio.sleep(30)
        return {"ok": True}

    monkeypatch.setattr(agent, "_execute_single", slow_execute, raising=False)
    await agent._handle_tool_args_ready("read_file", {"path": "x"}, "call-5")
    task = agent._prefetched_tool_results["call-5"]
    agent._reset_prefetch()
    assert agent._prefetched_tool_results == {}
    with pytest.raises(asyncio.CancelledError):
        await task


@pytest.mark.asyncio
async def test_emit_tool_result_off_switch(monkeypatch: pytest.MonkeyPatch) -> None:
    agent = make_agent()
    monkeypatch.setattr(al, "AGENT_TOOL_RESULT_STREAM", False)
    tool_call = al.ToolCall(id="call-6", name="read_file", args={})
    await agent._emit_tool_result_one(tool_call, {"ok": True})
    assert agent._events.emitted == []


@pytest.mark.asyncio
async def test_emit_tool_result_carries_status(monkeypatch: pytest.MonkeyPatch) -> None:
    agent = make_agent()
    monkeypatch.setattr(al, "AGENT_TOOL_RESULT_STREAM", True)
    tool_call = al.ToolCall(id="call-7", name="read_file", args={})

    class Item:
        name = "read_file"
        tool_call_id = "call-7"
        error = None
        duration_ms = 12.5

    await agent._emit_tool_result_one(tool_call, Item())
    assert len(agent._events.emitted) == 1
    event, payload = agent._events.emitted[0]
    assert event == "tool.result"
    assert payload["status"] == "ok"
    assert payload["duration_ms"] == 12.5
    assert payload["streamed"] is True
    # 结果正文不走这条事件：不应出现 content/result 键
    assert "content" not in payload and "result" not in payload
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
