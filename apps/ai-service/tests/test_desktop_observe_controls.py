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