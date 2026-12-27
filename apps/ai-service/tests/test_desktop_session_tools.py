# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""桌面协作条六个 MCP 工具(2026-12-23 立)的契约测试。

钉住:工具已注册、处理器映射齐全、管理员可见、只读两枚免审批、写动作走审批,
以及 `desktop_observe` 组合截图+前台窗口、`desktop_act` 白名单转发不越权。
"""

from __future__ import annotations

import asyncio

import pytest


def test_desktop_tools_registered_and_mapped() -> None:
    from app.services import mcp_server

    names = {
        "desktop_observe",
        "desktop_act",
        "overlay_annotate",
        "session_status",
        "session_resume",
        "session_stop",
    }
    registered = {t.name for t in mcp_server._TOOLS}
    assert names <= registered
    for name in names:
        assert name in mcp_server._TOOL_HANDLERS, f"{name} 缺少处理器"
        assert name in mcp_server._ADMIN_ONLY_TOOLS, f"{name} 必须限管理员"


def test_desktop_risk_boundary() -> None:
    from app.services.agent_loop_v2 import _matches_high_risk_name

    assert not _matches_high_risk_name("desktop_observe")
    assert not _matches_high_risk_name("session_status")
    for name in ("desktop_act", "session_resume", "session_stop"):
        assert _matches_high_risk_name(name), f"{name} 会操作电脑或改会话状态,必须走审批"


def test_desktop_observe_combines_screenshot_and_window(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services import mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        if action == "screenshot_screen":
            return {"ok": True, "tool": "computer_screenshot_screen", "result": {"data": {"width": 1920}}}
        return {"ok": True, "tool": "computer_active_window", "result": {"data": {"title": "记事本"}}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    out = asyncio.run(mcp_server._tool_desktop_observe({"displayIndex": 0, "includeWindow": True, "timeout": 5000}))
    assert out["tool"] == "desktop_observe"
    assert out["ok"] is True
    assert out["activeWindow"]["title"] == "记事本"
    assert [c[1] for c in calls] == ["screenshot_screen", "active_window"]
    assert calls[0][2]["displayIndex"] == 0 and "includeWindow" not in calls[0][2]
    assert calls[1][2] == {"timeout": 5000}


def test_desktop_observe_forwards_frame_gate_flags(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services import mcp_server

    seen: list[dict] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        seen.append(dict(arguments))
        return {"ok": True, "tool": f"computer_{action}", "result": {"data": {}}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    asyncio.run(
        mcp_server._tool_desktop_observe(
            {"changedOnly": True, "maxWidth": 640, "includeWindow": False, "timeout": 3000}
        )
    )
    assert seen == [{"changedOnly": True, "maxWidth": 640, "timeout": 3000}]
    tool = next(t for t in mcp_server._TOOLS if t.name == "desktop_observe")
    props = tool.input_schema["properties"]
    assert props["changedOnly"]["default"] is False
    assert props["maxWidth"]["type"] == "integer"


def test_desktop_act_rejects_unknown_without_forward() -> None:
    from app.services import mcp_server

    out = asyncio.run(mcp_server._tool_desktop_act({"action": "format_disk"}))
    assert out["ok"] is False
    assert out["errorCode"] == "UNSUPPORTED_ACTION"


def test_desktop_act_forwards_whitelisted_action(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services import mcp_server

    seen: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        seen.append((category, action, dict(arguments)))
        return {"ok": True, "tool": f"computer_{action}"}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    out = asyncio.run(mcp_server._tool_desktop_act({"action": "mouse_click", "x": 120, "y": 80}))
    assert out["ok"] is True
    assert out["tool"] == "desktop_act"
    assert out["requestedAction"] == "mouse_click"
    assert seen == [("computer", "mouse_click", {"x": 120, "y": 80})]