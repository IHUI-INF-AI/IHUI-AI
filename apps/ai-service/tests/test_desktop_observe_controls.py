# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""desktop_observe 附带可点控件列表:只透传给 active_window,不污染截屏参数(2026-12-24)。"""

from __future__ import annotations

import asyncio


def test_desktop_observe_include_controls_forwarding(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        if action == "screenshot_screen":
            return {"ok": True, "result": {"data": {"width": 100, "height": 100}}}
        return {
            "ok": True,
            "result": {
                "data": {
                    "title": "无标题 - 记事本",
                    "controls": [{"index": 1, "name": "确定", "type": "按钮", "center": {"x": 40, "y": 35}}],
                    "controlsCount": 1,
                }
            },
        }

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    result = asyncio.run(
        mcp_server._tool_desktop_observe(
            {"includeControls": True, "maxWidth": 800, "timeout": 12000}
        )
    )
    assert calls[0] == ("computer", "screenshot_screen", {"maxWidth": 800, "timeout": 12000})
    assert calls[1] == ("computer", "active_window", {"timeout": 12000, "includeControls": True})
    assert result["activeWindow"]["controls"][0]["name"] == "确定"


def test_desktop_observe_default_does_not_request_controls(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        if action == "screenshot_screen":
            return {"ok": True, "result": {"data": {}}}
        return {"ok": True, "result": {"data": {"title": "记事本"}}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    result = asyncio.run(mcp_server._tool_desktop_observe({}))
    assert calls[1] == ("computer", "active_window", {})
    assert "includeControls" not in calls[0][2]
    assert result["activeWindow"]["title"] == "记事本"


def test_desktop_act_routes_control_clicks(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"clicked": arguments.get("label") or f"#{arguments.get('index')}"}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    label_result = asyncio.run(
        mcp_server._tool_desktop_act({"action": "click_label", "label": "确定", "expectWindow": "记事本"})
    )
    index_result = asyncio.run(
        mcp_server._tool_desktop_act({"action": "click_index", "index": 2, "double": True})
    )
    assert calls[0] == ("computer", "click_label", {"label": "确定", "expectWindow": "记事本"})
    assert calls[1] == ("computer", "click_index", {"index": 2, "double": True})
    assert label_result["ok"] and label_result["requestedAction"] == "click_label"
    assert index_result["ok"] and index_result["requestedAction"] == "click_index"


def test_desktop_plan_accepts_control_click_steps() -> None:
    from app.services.mcp_server import _validate_desktop_plan

    plan, err = _validate_desktop_plan(
        [
            {"action": "click_label", "label": "确定", "expectWindow": "记事本", "waitControlMs": 2500},
            {"action": "click_index", "index": 1},
        ]
    )
    assert err == ""
    assert [item["action"] for item in plan] == ["click_label", "click_index"]
    assert plan[0]["args"] == {"label": "确定", "expectWindow": "记事本", "waitControlMs": 2500}
    assert plan[1]["args"] == {"index": 1}


def test_desktop_act_launch_app_forces_strict_whitelist(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"launched": arguments.get("name"), "windowReady": True}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    single = asyncio.run(
        mcp_server._tool_desktop_act(
            {"action": "launch_app", "name": "记事本", "strictApp": False}
        )
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {"steps": [{"action": "launch_app", "name": "计算器"}, {"action": "keyboard_type", "text": "1"}]}
        )
    )
    assert calls[0] == ("computer", "launch_app", {"name": "记事本", "strictApp": True})
    assert calls[1] == ("computer", "launch_app", {"name": "计算器", "strictApp": True})
    assert calls[2] == ("computer", "keyboard_type", {"text": "1"})
    assert single["ok"] and single["requestedAction"] == "launch_app"
    assert plan["ok"] and plan["completedSteps"] == 2


def test_desktop_act_activate_window_routes_single_and_steps(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"activated": arguments.get("window"), "foreground": True}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    single = asyncio.run(
        mcp_server._tool_desktop_act({"action": "activate_window", "window": "记事本"})
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {
                "steps": [
                    {"action": "activate_window", "window": "notepad", "delayMs": 200},
                    {"action": "keyboard_type", "text": "你好", "expectWindow": "记事本"},
                ]
            }
        )
    )
    assert calls[0] == ("computer", "activate_window", {"window": "记事本"})
    assert calls[1] == ("computer", "activate_window", {"window": "notepad"})
    assert calls[2] == ("computer", "keyboard_type", {"text": "你好", "expectWindow": "记事本"})
    assert single["ok"] and single["requestedAction"] == "activate_window"
    assert plan["ok"] and plan["completedSteps"] == 2


def test_desktop_observe_include_windows_forwarding(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        if action == "screenshot_screen":
            return {"ok": True, "result": {"data": {"width": 100, "height": 100}}}
        return {
            "ok": True,
            "result": {
                "data": {
                    "title": "记事本",
                    "openWindows": [
                        {"title": "记事本", "appName": "notepad", "windowId": "101"},
                        {"title": "计算器", "appName": "calc", "windowId": "202"},
                    ],
                    "openWindowsCount": 2,
                    "openWindowsTruncated": False,
                }
            },
        }

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    result = asyncio.run(
        mcp_server._tool_desktop_observe({"includeWindows": True, "maxWidth": 800})
    )
    assert calls[0] == ("computer", "screenshot_screen", {"maxWidth": 800})
    assert calls[1] == ("computer", "active_window", {"includeWindows": True})
    assert result["activeWindow"]["openWindows"][1]["appName"] == "calc"
    assert result["activeWindow"]["openWindowsCount"] == 2


def test_desktop_observe_keeps_window_list_when_screenshot_shielded(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        if action == "screenshot_screen":
            return {"ok": False, "error": "隐私保护，已拦下这次截屏", "errorCode": "PRIVACY_SHIELDED"}
        return {
            "ok": True,
            "result": {
                "data": {
                    "title": "1Password",
                    "openWindows": [{"title": "1Password", "appName": "1Password", "windowId": "9"}],
                    "openWindowsCount": 1,
                }
            },
        }

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    result = asyncio.run(mcp_server._tool_desktop_observe({"includeWindows": True}))
    assert result["ok"] is False and result["errorCode"] == "PRIVACY_SHIELDED"
    assert result["activeWindow"]["title"] == "1Password"
    assert calls[1] == ("computer", "active_window", {"includeWindows": True})


def test_desktop_act_routes_window_management_actions(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"windowAction": action}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    for action in ("minimize_window", "maximize_window", "close_window", "show_desktop"):
        result = asyncio.run(
            mcp_server._tool_desktop_act(
                {"action": action, "expectWindow": "记事本" if action != "show_desktop" else "桌面"}
            )
        )
        assert result["ok"] and result["requestedAction"] == action
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {"steps": [{"action": "minimize_window", "delayMs": 150}, {"action": "show_desktop"}]}
        )
    )
    assert plan["ok"] and plan["completedSteps"] == 2
    assert [c[1] for c in calls] == [
        "minimize_window",
        "maximize_window",
        "close_window",
        "show_desktop",
        "minimize_window",
        "show_desktop",
    ]
    assert calls[2][2] == {"expectWindow": "记事本"}
    assert calls[4][2] == {}
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    single = props["action"]["enum"]
    steps = props["steps"]["items"]["properties"]["action"]["enum"]
    for action in ("minimize_window", "maximize_window", "close_window", "show_desktop"):
        assert action in single and action in steps


def test_desktop_act_routes_mouse_drag_and_schema(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"dragged": True}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    single = asyncio.run(
        mcp_server._tool_desktop_act(
            {"action": "mouse_drag", "x": 100, "y": 200, "toX": 500, "toY": 200, "durationMs": 600}
        )
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {
                "steps": [
                    {
                        "action": "mouse_drag",
                        "x": 1,
                        "y": 2,
                        "toX": 3,
                        "toY": 4,
                        "button": "right",
                        "delayMs": 100,
                    }
                ]
            }
        )
    )
    assert calls[0] == (
        "computer",
        "mouse_drag",
        {"x": 100, "y": 200, "toX": 500, "toY": 200, "durationMs": 600},
    )
    assert calls[1] == (
        "computer",
        "mouse_drag",
        {"x": 1, "y": 2, "toX": 3, "toY": 4, "button": "right"},
    )
    assert single["ok"] and single["requestedAction"] == "mouse_drag"
    assert plan["ok"] and plan["completedSteps"] == 1
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    assert {"toX", "toY", "durationMs"} <= set(props)
    assert "mouse_drag" in props["action"]["enum"]
    step_props = props["steps"]["items"]["properties"]
    assert {"toX", "toY", "durationMs"} <= set(step_props)
    assert "mouse_drag" in step_props["action"]["enum"]
    assert "拖拽" in props["button"]["description"]
    assert "拖拽" in step_props["button"]["description"]


def test_desktop_act_routes_hover_label_and_schema(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"hovered": "保存"}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    single = asyncio.run(
        mcp_server._tool_desktop_act(
            {"action": "hover_label", "label": "保存", "waitControlMs": 1200}
        )
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {
                "steps": [
                    {"action": "hover_index", "index": 2, "waitControlMs": 800},
                    {"action": "hover_label", "label": "文件", "delayMs": 100},
                    {"action": "click_label", "label": "保存"},
                ]
            }
        )
    )
    assert calls[0] == (
        "computer",
        "hover_label",
        {"label": "保存", "waitControlMs": 1200},
    )
    assert calls[1] == ("computer", "hover_index", {"index": 2, "waitControlMs": 800})
    assert calls[2] == ("computer", "hover_label", {"label": "文件"})
    assert calls[3] == ("computer", "click_label", {"label": "保存"})
    assert single["ok"] and single["requestedAction"] == "hover_label"
    assert plan["ok"] and plan["completedSteps"] == 3
    assert "hover_label" in mcp_server._DESKTOP_ACT_ALLOWED_ACTIONS
    assert "hover_index" in mcp_server._DESKTOP_ACT_ALLOWED_ACTIONS
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    key_phrase = "click_label/click_index/hover_label/hover_index/drag_label"
    assert "hover_label" in props["action"]["enum"]
    assert "hover_index" in props["action"]["enum"]
    assert "hover_index" in props["steps"]["items"]["properties"]["action"]["enum"]
    assert "hover_label" in props["action"]["description"]
    assert "hover_index" in props["action"]["description"]
    assert key_phrase in props["waitControlMs"]["description"]
    assert "hover_label" in props["label"]["description"]
    assert "hover_index" in props["index"]["description"]


def test_desktop_act_exposes_click_count_and_relative_move(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"done": True}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    asyncio.run(
        mcp_server._tool_desktop_act({"action": "mouse_click", "x": 10, "y": 20, "count": 3})
    )
    asyncio.run(
        mcp_server._tool_desktop_act(
            {"steps": [{"action": "mouse_move", "x": -40, "y": 25, "absolute": False}]}
        )
    )
    assert calls[0] == ("computer", "mouse_click", {"x": 10, "y": 20, "count": 3})
    assert calls[1] == ("computer", "mouse_move", {"x": -40, "y": 25, "absolute": False})
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    step_props = props["steps"]["items"]["properties"]
    for holder in (props, step_props):
        assert holder["count"]["minimum"] == 1 and holder["count"]["maximum"] == 10
        assert holder["absolute"]["type"] == "boolean"


def test_desktop_act_routes_window_topmost_and_move_schema(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"windowAction": action}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    single = asyncio.run(
        mcp_server._tool_desktop_act({"action": "topmost_window", "enabled": True})
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {
                "steps": [
                    {"action": "restore_window", "delayMs": 120},
                    {"action": "move_window", "x": 100, "y": 200, "width": 800, "height": 600},
                    {"action": "topmost_window", "enabled": False},
                ]
            }
        )
    )
    assert calls[0] == ("computer", "topmost_window", {"enabled": True})
    assert calls[1] == ("computer", "restore_window", {})
    assert calls[2] == (
        "computer",
        "move_window",
        {"x": 100, "y": 200, "width": 800, "height": 600},
    )
    assert calls[3] == ("computer", "topmost_window", {"enabled": False})
    assert single["ok"] and single["requestedAction"] == "topmost_window"
    assert plan["ok"] and plan["completedSteps"] == 3
    for action in ("restore_window", "topmost_window", "move_window"):
        assert action in mcp_server._DESKTOP_ACT_ALLOWED_ACTIONS
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    step_props = props["steps"]["items"]["properties"]
    for action in ("restore_window", "topmost_window", "move_window"):
        assert action in props["action"]["enum"]
        assert action in step_props["action"]["enum"]
    for holder in (props, step_props):
        assert {"enabled", "width", "height"} <= set(holder)
        assert holder["enabled"]["type"] == "boolean"
        assert "topmost_window" in holder["enabled"]["description"]
        assert "move_window" in holder["width"]["description"]
        assert "move_window" in holder["height"]["description"]
        assert "move_window" in holder["x"]["description"]
    assert "topmost_window" in props["action"]["description"]
    assert "move_window" in props["action"]["description"]


def test_desktop_act_routes_window_center_and_relative_schema(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"windowAction": "move_window"}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    centered = asyncio.run(
        mcp_server._tool_desktop_act(
            {"action": "move_window", "center": True, "width": 800, "height": 600}
        )
    )
    relative = asyncio.run(
        mcp_server._tool_desktop_act({"action": "move_window", "dx": 100, "dy": -50})
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {
                "steps": [
                    {"action": "move_window", "center": True},
                    {"action": "move_window", "dy": 80},
                ]
            }
        )
    )
    assert calls[0] == (
        "computer",
        "move_window",
        {"center": True, "width": 800, "height": 600},
    )
    assert calls[1] == ("computer", "move_window", {"dx": 100, "dy": -50})
    assert calls[2] == ("computer", "move_window", {"center": True})
    assert calls[3] == ("computer", "move_window", {"dy": 80})
    assert centered["ok"] and relative["ok"]
    assert plan["ok"] and plan["completedSteps"] == 2
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    step_props = props["steps"]["items"]["properties"]
    for holder in (props, step_props):
        assert {"center", "dx", "dy"} <= set(holder)
        assert holder["center"]["type"] == "boolean"
        assert "move_window" in holder["center"]["description"]
        assert holder["dx"]["type"] == "number"
        assert holder["dy"]["type"] == "number"
        assert "move_window" in holder["dx"]["description"]
        assert "move_window" in holder["dy"]["description"]
    assert "center=true" in props["action"]["description"]


def test_desktop_act_routes_window_monitor_move_schema(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"windowAction": "move_window"}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    next_screen = asyncio.run(
        mcp_server._tool_desktop_act({"action": "move_window", "monitor": "next"})
    )
    indexed = asyncio.run(
        mcp_server._tool_desktop_act(
            {"action": "move_window", "displayIndex": 1, "width": 800, "height": 600}
        )
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {
                "steps": [
                    {"action": "move_window", "monitor": "primary"},
                    {"action": "move_window", "displayIndex": 0},
                ]
            }
        )
    )
    assert calls[0] == ("computer", "move_window", {"monitor": "next"})
    assert calls[1] == (
        "computer",
        "move_window",
        {"displayIndex": 1, "width": 800, "height": 600},
    )
    assert calls[2] == ("computer", "move_window", {"monitor": "primary"})
    assert calls[3] == ("computer", "move_window", {"displayIndex": 0})
    assert next_screen["ok"] and indexed["ok"]
    assert plan["ok"] and plan["completedSteps"] == 2
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    step_props = props["steps"]["items"]["properties"]
    for holder in (props, step_props):
        assert "monitor" in holder
        assert holder["monitor"]["type"] == "string"
        assert holder["monitor"]["enum"] == ["next", "prev", "primary", "left", "right"]
        assert "move_window" in holder["monitor"]["description"]
        assert "displayIndex" in holder
        assert "move_window" in holder["displayIndex"]["description"]
    description = props["action"]["description"]
    assert "monitor" in description
    assert "displayIndex" in description


def test_desktop_act_routes_window_relative_resize_schema(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"windowAction": "move_window"}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    widen = asyncio.run(
        mcp_server._tool_desktop_act({"action": "move_window", "dw": 120})
    )
    combined = asyncio.run(
        mcp_server._tool_desktop_act(
            {"action": "move_window", "dw": 100, "dh": -50, "center": True}
        )
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {
                "steps": [
                    {"action": "move_window", "dw": 100},
                    {"action": "move_window", "dh": -50},
                ]
            }
        )
    )
    assert calls[0] == ("computer", "move_window", {"dw": 120})
    assert calls[1] == (
        "computer",
        "move_window",
        {"dw": 100, "dh": -50, "center": True},
    )
    assert calls[2] == ("computer", "move_window", {"dw": 100})
    assert calls[3] == ("computer", "move_window", {"dh": -50})
    assert widen["ok"] and combined["ok"]
    assert plan["ok"] and plan["completedSteps"] == 2
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    step_props = props["steps"]["items"]["properties"]
    for holder in (props, step_props):
        assert "dw" in holder
        assert "dh" in holder
        assert holder["dw"]["type"] == "number"
        assert holder["dh"]["type"] == "number"
        assert "move_window" in holder["dw"]["description"]
        assert "move_window" in holder["dh"]["description"]
        assert "width/height" in holder["dw"]["description"]
        assert "width/height" in holder["dh"]["description"]
    description = props["action"]["description"]
    assert "dw/dh" in description


def test_desktop_act_routes_window_anchor_schema(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"windowAction": "move_window"}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    edge = asyncio.run(
        mcp_server._tool_desktop_act({"action": "move_window", "anchor": "left"})
    )
    sized = asyncio.run(
        mcp_server._tool_desktop_act(
            {"action": "move_window", "anchor": "right", "width": 800, "height": 600}
        )
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {
                "steps": [
                    {"action": "move_window", "anchor": "top-left"},
                    {"action": "move_window", "anchor": "bottom-right", "dw": 100},
                ]
            }
        )
    )
    assert calls[0] == ("computer", "move_window", {"anchor": "left"})
    assert calls[1] == (
        "computer",
        "move_window",
        {"anchor": "right", "width": 800, "height": 600},
    )
    assert calls[2] == ("computer", "move_window", {"anchor": "top-left"})
    assert calls[3] == (
        "computer",
        "move_window",
        {"anchor": "bottom-right", "dw": 100},
    )
    assert edge["ok"] and sized["ok"]
    assert plan["ok"] and plan["completedSteps"] == 2
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    step_props = props["steps"]["items"]["properties"]
    for holder in (props, step_props):
        assert "anchor" in holder
        anchor_schema = holder["anchor"]
        assert anchor_schema["type"] == "string"
        assert anchor_schema["enum"] == [
            "left",
            "right",
            "top",
            "bottom",
            "top-left",
            "top-right",
            "bottom-left",
            "bottom-right",
        ]
        assert "move_window" in anchor_schema["description"]
        assert "center" in anchor_schema["description"]
        assert "monitor" in anchor_schema["description"]
    description = props["action"]["description"]
    assert "anchor=left/right/top/bottom" in description
    assert "保持大小" in description


def test_desktop_act_routes_drag_label_and_schema(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"dragged": "文件"}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    single = asyncio.run(
        mcp_server._tool_desktop_act(
            {"action": "drag_label", "fromLabel": "文件", "toLabel": "归档", "durationMs": 600}
        )
    )
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {
                "steps": [
                    {
                        "action": "drag_label",
                        "fromLabel": "文件",
                        "toX": 300,
                        "toY": 400,
                        "button": "right",
                        "waitControlMs": 800,
                        "delayMs": 100,
                    }
                ]
            }
        )
    )
    assert calls[0] == (
        "computer",
        "drag_label",
        {"fromLabel": "文件", "toLabel": "归档", "durationMs": 600},
    )
    assert calls[1] == (
        "computer",
        "drag_label",
        {
            "fromLabel": "文件",
            "toX": 300,
            "toY": 400,
            "button": "right",
            "waitControlMs": 800,
        },
    )
    assert single["ok"] and single["requestedAction"] == "drag_label"
    assert plan["ok"] and plan["completedSteps"] == 1
    assert "drag_label" in mcp_server._DESKTOP_ACT_ALLOWED_ACTIONS
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    step_props = props["steps"]["items"]["properties"]
    for holder in (props, step_props):
        assert "drag_label" in holder["action"]["enum"]
        assert {"fromLabel", "toLabel"} <= set(holder)
        assert "drag_label" in holder["fromLabel"]["description"]
        assert "drag_label" in holder["toLabel"]["description"]
        assert "drag_label" in holder["toX"]["description"]
        assert "drag_label" in holder["durationMs"]["description"]
        assert "drag_label" in holder["waitControlMs"]["description"]
    assert "drag_label" in props["action"]["description"]


def test_desktop_act_routes_overlay_clear_and_persist_schema(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {"ok": True, "result": {"cleared": True}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    single = asyncio.run(mcp_server._tool_desktop_act({"action": "overlay_clear"}))
    plan = asyncio.run(
        mcp_server._tool_desktop_act(
            {"steps": [{"action": "overlay_clear"}, {"action": "overlay_clear"}]}
        )
    )
    assert calls == [
        ("computer", "overlay_clear", {}),
        ("computer", "overlay_clear", {}),
        ("computer", "overlay_clear", {}),
    ]
    assert single["ok"] and plan["ok"] and plan["completedSteps"] == 2
    assert "overlay_clear" in mcp_server._DESKTOP_ACT_ALLOWED_ACTIONS
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_act")
    props = tool.input_schema["properties"]
    step_props = props["steps"]["items"]["properties"]
    for holder in (props, step_props):
        assert "overlay_clear" in holder["action"]["enum"]
    overlay = next(t for t in mcp_server._TOOLS if t.name == "overlay_annotate")
    overlay_props = overlay.input_schema["properties"]
    assert "freehand" in overlay_props["kind"]["enum"]
    assert "ellipse" in overlay_props["kind"]["enum"]
    assert overlay_props["points"]["minItems"] == 2
    assert overlay_props["points"]["maxItems"] == 400
    persist = overlay_props["persist"]
    assert persist["type"] == "boolean"
    for color_key in ("accentColor", "textColor", "backgroundColor"):
        color_prop = overlay_props[color_key]
        assert color_prop["type"] == "string"
        assert color_prop["pattern"] == "^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$"
    assert "overlay_clear" in persist["description"]
    assert "24" in persist["description"] and "×" in persist["description"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
