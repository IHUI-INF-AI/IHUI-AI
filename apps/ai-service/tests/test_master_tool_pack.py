# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 tool_pack：分层目录、参数查询、越权拒绝、call 分派。"""

from __future__ import annotations

import pytest

from app.agents.master_profile import MASTER_TOOL_NAMES
from app.services.master_tools.tool_pack import PACKS, master_tool_pack


@pytest.mark.asyncio
async def test_list_exposes_only_curated_packs() -> None:
    result = await master_tool_pack.handle({"action": "list"}, user_id="u-1", user_role=1)
    assert result["ok"] is True
    assert {"code", "search", "content", "media", "office", "browser", "all"} <= set(
        result["packs"]
    )
    assert result["packs"]["code"]["count"] == len(PACKS["code"])
    assert result["packs"]["all"]["count"] >= 100
    assert "aihot_search" in PACKS["search"]


@pytest.mark.asyncio
async def test_schema_returns_target_tool_schema() -> None:
    result = await master_tool_pack.handle(
        {"action": "schema", "tool": "run_command"}, user_id="u-1", user_role=1
    )
    assert result["ok"] is True
    schema = result["tool"]["input_schema"]
    # B04 strict 面：required 补齐到全部属性，可选参数以可空类型 + null 表达「不传」；
    # 这里断言的是 strict 后的完整形状，不再要求旧的单元素 required。
    assert schema["required"] == list(schema["properties"].keys())
    assert "command" in schema["required"]
    assert schema["additionalProperties"] is False


@pytest.mark.asyncio
async def test_call_rejects_tool_outside_pack() -> None:
    result = await master_tool_pack.handle(
        {"action": "call", "pack": "code", "tool": "no_such_tool", "arguments": {}},
        user_id="u-1",
        user_role=1,
    )
    assert result["ok"] is False
    assert result["error"]["code"] == "TOOL_PACK_TOOL_NOT_ALLOWED"


@pytest.mark.asyncio
async def test_call_rejects_pack_mismatch() -> None:
    result = await master_tool_pack.handle(
        {"action": "call", "pack": "media", "tool": "write_file", "arguments": {}},
        user_id="u-1",
        user_role=1,
    )
    assert result["ok"] is False
    assert result["error"]["code"] == "TOOL_PACK_TOOL_MISMATCH"


@pytest.mark.asyncio
async def test_call_rejects_low_role_before_dispatch() -> None:
    result = await master_tool_pack.handle(
        {"action": "call", "pack": "code", "tool": "read_file", "arguments": {}},
        user_id="u-1",
        user_role=0,
    )
    assert result["ok"] is False
    assert result["error"]["code"] == "TOOL_PACK_ADMIN_REQUIRED"


@pytest.mark.asyncio
async def test_schema_all_lists_full_catalog() -> None:
    result = await master_tool_pack.handle(
        {"action": "schema", "pack": "all"}, user_id="u-1", user_role=1
    )
    assert result["ok"] is True
    assert "run_command" in result["tools"]
    assert "image_generation" in result["tools"]
    assert "tool_pack" not in result["tools"]
    assert not any(name.startswith("api_delete_admin") for name in result["tools"])


@pytest.mark.asyncio
async def test_call_dispatches_to_mcp_with_identity(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.mcp_server import mcp_server

    captured: dict[str, object] = {}

    async def fake_call(tool, arguments, *, user_id, session_id, user_role):
        captured.update(
            tool=tool,
            arguments=arguments,
            user_id=user_id,
            session_id=session_id,
            user_role=user_role,
        )
        return {"ok": True, "tool": tool}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await master_tool_pack.handle(
        {
            "action": "call",
            "pack": "code",
            "tool": "read_file",
            "arguments": {"path": "README.md"},
        },
        user_id="u-1",
        user_role=1,
        session_id="s-1",
    )
    assert result == {"ok": True, "tool": "read_file"}
    assert captured["tool"] == "read_file"
    assert captured["arguments"] == {"path": "README.md"}
    assert captured["user_id"] == "u-1"
    assert captured["session_id"] == "s-1"
    assert captured["user_role"] == 1


def test_master_whitelist_contains_tool_pack() -> None:
    assert "tool_pack" in MASTER_TOOL_NAMES


async def test_call_normalizes_common_browser_alias(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.mcp_server import mcp_server

    captured: dict[str, object] = {}

    async def fake_call(tool, arguments, *, user_id, session_id, user_role):
        captured["tool"] = tool
        return {"ok": True, "tool": tool}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await master_tool_pack.handle(
        {"action": "call", "pack": "browser", "tool": "screenshot", "arguments": {}},
        user_id="u-1",
        user_role=1,
    )
    assert result == {"ok": True, "tool": "browser_screenshot"}
    assert captured["tool"] == "browser_screenshot"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
