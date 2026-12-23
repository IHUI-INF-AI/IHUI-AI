# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
"""桌面操作独立快判模型 + 流式规划:模型选择、逐行解析、安全门接线与失败即停(2026-12-24)。"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from typing import Any

import pytest


def _chunk_stream(parts: list[str], seen: dict[str, Any] | None = None):
    async def gen(messages: list[dict[str, Any]], model: str) -> AsyncIterator[dict[str, Any]]:
        if seen is not None:
            seen["messages"] = messages
            seen["model"] = model
        for part in parts:
            yield {"type": "chunk", "content": part}
        yield {"type": "done", "model": model}

    return gen


def _collect(stream: AsyncIterator[dict[str, Any]]) -> list[dict[str, Any]]:
    async def run() -> list[dict[str, Any]]:
        return [event async for event in stream]

    return asyncio.run(run())


def test_fast_plan_uses_master_fast_model_and_streams_lines(monkeypatch) -> None:
    import app.services.desktop_fast_plan as fast_plan
    from app.core.config import settings

    monkeypatch.setattr(settings, "master_fast_model", "pool/glm-fast", raising=False)
    seen: dict[str, Any] = {}
    stream = _chunk_stream(
        [
            '{"action":"launch_app","name":"记',
            '事本"}\n{"action":"keyboard_type","text":"你好"}\n',
        ],
        seen,
    )
    events = _collect(
        fast_plan.stream_desktop_plan("打开记事本并输入你好", observation="记事本已打开", stream_fn=stream)
    )
    assert events[0] == {"type": "start", "model": "pool/glm-fast"}
    steps = [event["step"] for event in events if event["type"] == "step"]
    assert steps == [
        {"action": "launch_app", "name": "记事本"},
        {"action": "keyboard_type", "text": "你好"},
    ]
    assert seen["model"] == "pool/glm-fast", "快判必须走独立快档腿,不能吃主模型"
    user_msg = seen["messages"][1]["content"]
    assert "打开记事本并输入你好" in user_msg and "记事本已打开" in user_msg
    assert "只输出 JSON 行" in seen["messages"][0]["content"]


def test_fast_plan_rejects_non_desktop_bad_lines_and_too_many_steps() -> None:
    import app.services.desktop_fast_plan as fast_plan

    def run_error(parts: list[str]):
        stream = _chunk_stream(parts)
        with pytest.raises(fast_plan.DesktopPlanError) as caught:
            _collect(fast_plan.stream_desktop_plan("目标", stream_fn=stream))
        return caught.value

    not_desktop = run_error(['{"desktop":false,"reason":"只是聊天"}\n'])
    assert isinstance(not_desktop, fast_plan.NotDesktopGoal)
    assert not_desktop.code == "NOT_DESKTOP_GOAL" and "只是聊天" in not_desktop.message

    bad_json = run_error(["not json\n"])
    assert bad_json.code == "PLAN_FORMAT_INVALID"

    unsupported = run_error(['{"action":"format_disk"}\n'])
    assert unsupported.code == "PLAN_ACTION_UNSUPPORTED"

    blocked = run_error(['{"action":"session_stop"}\n'])
    assert blocked.code == "PLAN_ACTION_BLOCKED"

    nested = run_error(['{"action":"mouse_click","steps":[]}\n'])
    assert nested.code == "PLAN_FORMAT_INVALID"

    too_many = run_error(['{"action":"screenshot_screen"}\n'] * 9)
    assert too_many.code == "PLAN_TOO_MANY_STEPS"

    empty = run_error([])
    assert empty.code == "PLAN_EMPTY"

    flag_only = run_error(['{"desktop":true}\n'])
    assert flag_only.code == "PLAN_EMPTY"


def test_desktop_act_goal_streams_through_existing_safety_gate_and_stops_on_failure(monkeypatch) -> None:
    import app.services.desktop_fast_plan as fast_plan
    import app.services.mcp_server as mcp_server

    calls: list[dict[str, Any]] = []
    fail_action: dict[str, str | None] = {"action": None}

    async def fake_act(arguments: dict[str, Any]) -> dict[str, Any]:
        calls.append(dict(arguments))
        if arguments.get("action") == fail_action["action"]:
            return {"ok": False, "error": "目标窗口不对，已停手", "errorCode": "WINDOW_MISMATCH"}
        return {"ok": True, "result": {"action": arguments.get("action")}}

    async def fake_stream(goal: str, *, observation: str = "", **kwargs):
        yield {"type": "start", "model": "pool/glm-fast"}
        yield {"type": "step", "index": 1, "step": {"action": "launch_app", "name": "记事本"}}
        yield {"type": "step", "index": 2, "step": {"action": "keyboard_type", "text": "你好"}}

    original_act = mcp_server._tool_desktop_act
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    monkeypatch.setattr(fast_plan, "stream_desktop_plan", fake_stream)

    ok_result = asyncio.run(original_act({"goal": "打开记事本并输入你好", "observation": "桌面空闲"}))
    assert ok_result["ok"] is True and ok_result["mode"] == "goal"
    assert ok_result["plannedBy"] == "fast" and ok_result["model"] == "pool/glm-fast"
    assert ok_result["totalSteps"] == 2 and ok_result["completedSteps"] == 2
    assert ok_result["partial"] is False
    assert [call["action"] for call in calls] == ["launch_app", "keyboard_type"]
    assert calls[0]["name"] == "记事本" and calls[1]["text"] == "你好"

    calls.clear()
    fail_action["action"] = "keyboard_type"
    failed = asyncio.run(original_act({"goal": "打开记事本并输入你好"}))
    assert failed["ok"] is False and failed["mode"] == "goal"
    assert failed["partial"] is True and failed["completedSteps"] == 1
    assert failed["failedStep"] == 2 and failed["failedAction"] == "keyboard_type"
    assert failed["errorCode"] == "WINDOW_MISMATCH" and failed["steps"][1]["ok"] is False
    assert [call["action"] for call in calls] == ["launch_app", "keyboard_type"]

    conflict = asyncio.run(original_act({"goal": "截图", "action": "screenshot_screen"}))
    assert conflict["ok"] is False and conflict["errorCode"] == "PARAM_INVALID"
    assert len(calls) == 2, "参数冲突不得执行任何动作"
    too_long = asyncio.run(original_act({"goal": "很" * (fast_plan.MAX_GOAL_CHARS + 1)}))
    assert too_long["ok"] is False and too_long["errorCode"] == "PARAM_INVALID"


def test_desktop_act_goal_reports_not_desktop_and_invalid_step(monkeypatch) -> None:
    import app.services.desktop_fast_plan as fast_plan
    import app.services.mcp_server as mcp_server

    async def not_desktop(goal: str, *, observation: str = "", **kwargs):
        raise fast_plan.NotDesktopGoal("这是普通聊天")
        yield  # pragma: no cover - 仅让函数成为异步生成器

    async def bad_step(goal: str, *, observation: str = "", **kwargs):
        yield {"type": "start", "model": "pool/glm-fast"}
        yield {"type": "step", "index": 1, "step": {"action": "mouse_click", "delayMs": 9999}}

    async def should_not_run(arguments: dict[str, Any]) -> dict[str, Any]:
        raise AssertionError("非法步骤不得转发到端侧")

    original_act = mcp_server._tool_desktop_act
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", should_not_run)
    monkeypatch.setattr(fast_plan, "stream_desktop_plan", not_desktop)
    rejected = asyncio.run(original_act({"goal": "今天天气怎么样"}))
    assert rejected["ok"] is False and rejected["errorCode"] == "NOT_DESKTOP_GOAL"
    assert "普通聊天" in rejected["error"]

    monkeypatch.setattr(fast_plan, "stream_desktop_plan", bad_step)
    invalid = asyncio.run(original_act({"goal": "点一下"}))
    assert invalid["ok"] is False and invalid["errorCode"] == "PARAM_INVALID"
    assert invalid["failedStep"] == 1 and "delayMs" in invalid["error"]


def test_desktop_act_schema_exposes_goal_and_default_stream_reuses_gateway(monkeypatch) -> None:
    import app.services.desktop_fast_plan as fast_plan
    import app.services.mcp_server as mcp_server
    from app.core.llm_gateway import llm_gateway

    tool = next(item for item in mcp_server._TOOLS if item.name == "desktop_act")
    props = tool.input_schema["properties"]
    assert "goal" in props and "observation" in props
    assert {"required": ["goal"]} in tool.input_schema["anyOf"]
    assert "goal" in tool.description

    seen: dict[str, Any] = {}

    async def fake_astream(messages, model=None, **kwargs):
        seen["messages"] = messages
        seen["model"] = model
        seen["kwargs"] = kwargs
        yield {"type": "chunk", "content": '{"action":"screenshot_screen"}\n'}
        yield {"type": "done", "model": model}

    monkeypatch.setattr(llm_gateway, "astream", fake_astream)
    events = _collect(fast_plan._default_stream([{"role": "user", "content": "截图"}], "pool/glm-fast"))
    assert events[0] == {"type": "chunk", "content": '{"action":"screenshot_screen"}\n'}
    assert seen["model"] == "pool/glm-fast"
    assert seen["kwargs"]["temperature"] == 0 and seen["kwargs"]["max_tokens"] == 700