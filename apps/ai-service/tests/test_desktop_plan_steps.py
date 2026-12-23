# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


"""desktop_act 的 steps 小计划:全有或全无校验、逐条过安全门、失败即停(2026-12-23)。"""

from __future__ import annotations

import asyncio


def test_validate_desktop_plan_accepts_small_plan() -> None:
    from app.services.mcp_server import _validate_desktop_plan

    plan, err = _validate_desktop_plan(
        [
            {"action": "mouse_click", "x": 10, "y": 20, "delayMs": 120, "expectWindow": "记事本", "waitWindowMs": 2500},
            {"action": "keyboard_type", "text": "你好"},
        ]
    )
    assert err == ""
    assert [item["action"] for item in plan] == ["mouse_click", "keyboard_type"]
    assert plan[0]["delayMs"] == 120
    assert plan[0]["args"] == {"x": 10, "y": 20, "expectWindow": "记事本", "waitWindowMs": 2500}
    assert plan[1]["delayMs"] == 0


def test_validate_desktop_plan_rejects_bad_input_all_or_nothing() -> None:
    from app.services.mcp_server import _validate_desktop_plan

    too_many = [{"action": "mouse_click", "x": i, "y": 1} for i in range(9)]
    cases = [
        (None, "非空数组"),
        ([], "非空数组"),
        (too_many, "最多 8 步"),
        (["mouse_click"], "必须是对象"),
        ([{"action": "format_disk"}], "动作不支持"),
        ([{"action": "mouse_click", "steps": []}], "嵌套 steps"),
        ([{"action": "mouse_click", "delayMs": True}], "整数毫秒"),
        ([{"action": "mouse_click", "delayMs": -1}], "0-3000"),
        ([{"action": "mouse_click", "delayMs": 3001}], "0-3000"),
        ([{"action": "mouse_click", "delayMs": 3000}] * 4, "合计不能超过 10000"),
    ]
    for raw, needle in cases:
        plan, err = _validate_desktop_plan(raw)
        assert plan == [], f"无效计划不应产出任何步骤: {raw!r}"
        assert needle in err, f"错误信息应包含 {needle}: {err}"


def test_desktop_act_routes_steps_and_stops_on_failure(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[dict] = []
    sleeps: list[float] = []

    async def fake_act(arguments: dict) -> dict:
        calls.append(dict(arguments))
        if arguments.get("action") == "keyboard_type":
            return {"ok": False, "error": "动作重复太多次，已拦下", "errorCode": "LOOP_DETECTED"}
        return {"ok": True, "result": {"x": arguments.get("x")}}

    async def fake_sleep(seconds: float) -> None:
        sleeps.append(seconds)

    original_act = mcp_server._tool_desktop_act
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    monkeypatch.setattr(mcp_server.asyncio, "sleep", fake_sleep)
    result = asyncio.run(
        original_act(
            {
                "steps": [
                    {"action": "mouse_click", "x": 1, "y": 2, "delayMs": 100},
                    {"action": "keyboard_type", "text": "你好"},
                    {"action": "mouse_scroll", "deltaY": -3},
                ]
            }
        )
    )
    assert [call["action"] for call in calls] == ["mouse_click", "keyboard_type"]
    assert sleeps == [0.1], "只有成功且后面还有步骤时才等待"
    assert result["ok"] is False and result["mode"] == "steps"
    assert result["totalSteps"] == 3 and result["completedSteps"] == 1
    assert result["partial"] is True and result["failedStep"] == 2
    assert result["failedAction"] == "keyboard_type" and result["errorCode"] == "LOOP_DETECTED"
    assert [step["ok"] for step in result["steps"]] == [True, False]
    assert result["steps"][0]["result"] == {"x": 1}


def test_desktop_act_steps_success_and_input_guards(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[str] = []

    async def fake_act(arguments: dict) -> dict:
        calls.append(arguments["action"])
        return {"ok": True, "result": {"ok": 1}}

    original_act = mcp_server._tool_desktop_act
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    ok_result = asyncio.run(
        original_act(
            {
                "steps": [
                    {"action": "mouse_click", "x": 5, "y": 6, "delayMs": 50},
                    {"action": "keyboard_press", "key": "Enter", "delayMs": 50},
                ]
            }
        )
    )
    assert ok_result["ok"] is True and ok_result["completedSteps"] == 2
    assert ok_result["partial"] is False and len(ok_result["steps"]) == 2
    assert calls == ["mouse_click", "keyboard_press"]

    both = asyncio.run(
        original_act(
            {"action": "mouse_click", "steps": [{"action": "mouse_click"}]}
        )
    )
    assert both["ok"] is False and both["errorCode"] == "PARAM_INVALID"
    missing = asyncio.run(original_act({}))
    assert missing["ok"] is False and missing["errorCode"] == "PARAM_INVALID"
    assert calls == ["mouse_click", "keyboard_press"], "参数校验失败不得转发任何步骤"


def test_desktop_act_schema_exposes_steps() -> None:
    from app.services.mcp_server import _TOOLS

    tool = next(item for item in _TOOLS if item.name == "desktop_act")
    props = tool.input_schema["properties"]
    assert "steps" in props and props["steps"]["maxItems"] == 8
    assert "expectWindow" in props
    assert "waitWindowMs" in props
    assert "expectWindow" in props["steps"]["items"]["properties"]
    assert "waitWindowMs" in props["steps"]["items"]["properties"]
    assert "action" in tool.input_schema["anyOf"][0]["required"]
    assert "steps" in tool.input_schema["anyOf"][1]["required"]
