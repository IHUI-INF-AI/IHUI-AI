# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""终端工具的审批门回归（2026-12-06）。

钉住三件事：

1. `terminal` 与 `run_command` 同档审批 —— schema 自述如此，实测曾为 False
   （它只在 `_ADMIN_ONLY_TOOLS` 的角色门槛里，不在 `_DEFAULT_HIGH_RISK_TOOLS`）；
2. 拆分后的 `terminal_*` 单动作工具由前缀族覆盖，拆分不得成为绕过审批的通道；
3. 对照组 `web_search` 仍免审批，防止名单被改宽成“什么都要审批”。
"""

from __future__ import annotations

from app.services.agent_loop_v2 import _matches_high_risk_name
from app.services.mcp_server import _ADMIN_ONLY_TOOLS

SPLIT_NAMES = (
    "terminal_open",
    "terminal_send",
    "terminal_read",
    "terminal_signal",
    "terminal_close",
    "terminal_list",
)


def test_terminal_requires_approval_like_run_command() -> None:
    assert _matches_high_risk_name("run_command") is True
    assert _matches_high_risk_name("terminal") is True


def test_split_terminal_tools_inherit_approval_gate() -> None:
    for name in SPLIT_NAMES:
        assert _matches_high_risk_name(name) is True, name


def test_terminal_keeps_admin_role_gate() -> None:
    assert "terminal" in _ADMIN_ONLY_TOOLS


def test_read_only_tool_not_flagged() -> None:
    assert _matches_high_risk_name("web_search") is False


def test_split_tools_require_approval_in_main_chat() -> None:
    """主对话流的审批判定是另一份表（llm._TOOL_DANGER_LEVELS），必须同批，
    只改 agent_loop_v2 会留下“本地判高危、前端不弹窗”的旁路。"""
    from app.routers.llm import _resolve_tool_approval

    for name in ("terminal",) + SPLIT_NAMES:
        needs, danger = _resolve_tool_approval("default", name)
        assert needs is True, name
        assert danger == "high", name
    assert _resolve_tool_approval("default", "web_search") == (False, "")


def test_split_tool_schemas_have_no_action_field() -> None:
    """拆分后的单动作工具不应再暴露 action 枚举 —— 动作由工具名承载。"""
    from app.services.mcp_server import _TOOLS

    tools = {t.name: t for t in _TOOLS}
    for name in SPLIT_NAMES:
        schema = tools[name].input_schema or {}
        assert "action" not in (schema.get("properties") or {}), name


def test_split_tool_required_fields_are_real() -> None:
    """terminal_id 从“条件必填”变成真必填；terminal_list 保持零参数。"""
    from app.services.mcp_server import _TOOLS

    tools = {t.name: t for t in _TOOLS}
    for name in (
        "terminal_send",
        "terminal_read",
        "terminal_signal",
        "terminal_close",
    ):
        required = tools[name].input_schema.get("required") or []
        assert "terminal_id" in required, name
    assert (tools["terminal_list"].input_schema.get("properties") or {}) == {}


async def test_split_handlers_inject_action(monkeypatch) -> None:
    """薄壳必须注入正确的 action，行为与 terminal 原处理器一致。"""
    from app.services import mcp_server as m

    captured: dict[str, object] = {}

    async def fake_terminal(arguments: dict) -> dict:
        captured.clear()
        captured.update(arguments)
        return {"tool": "terminal", "ok": True}

    monkeypatch.setattr(m, "_tool_terminal", fake_terminal)
    for name in SPLIT_NAMES:
        expected = name.removeprefix("terminal_")
        await getattr(m, f"_tool_{name}")({"terminal_id": "t-1", "input": "x"})
        assert captured.get("action") == expected, name


async def test_terminal_roundtrip_real_process() -> None:
    """端到端：open → read 读到真实 stdout → close 回收。

    薄壳用例用 monkeypatch 假处理器，只能证明 action 注对了；本用例证明转发目标是
    真的可执行路径（真进程、真输出、真回收）。
    """
    import sys

    from app.services.mcp_server import (
        _tool_terminal_close,
        _tool_terminal_list,
        _tool_terminal_open,
        _tool_terminal_read,
    )

    ident = {"__user_id": "pytest-terminal", "__session_id": "pytest-roundtrip"}
    cmd = f'"{sys.executable}" -c "print(\'hello_ihui\')"'
    opened = await _tool_terminal_open({**ident, "command": cmd})
    tid = (opened.get("terminal") or {}).get("terminal_id")
    assert opened.get("ok") is True and tid, opened
    try:
        read = await _tool_terminal_read({**ident, "terminal_id": tid, "wait_s": 3})
        text = "".join(c.get("text", "") for c in read.get("chunks") or [])
        assert "hello_ihui" in text, read
    finally:
        await _tool_terminal_close({**ident, "terminal_id": tid})
        listed = await _tool_terminal_list({**ident})
        assert not any(t.get("terminal_id") == tid for t in listed.get("terminals") or [])
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
