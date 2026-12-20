# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""单聊下属工具包（subagent_tools）：能干活，但碰不到治理面与不可逆动作。

测的是"哪些能力在、哪些一定不在"，不是某个常量表的排版；
允许/拒绝两侧都成对断言，避免"把包整个删空也算通过"。
"""

from __future__ import annotations

from typing import Any

import pytest

from app.services.master_tools import subagent_pack
from app.services.master_tools.subagent_pack import subagent_tool_pack
from app.services.mcp_server import mcp_server

pytestmark = pytest.mark.asyncio


def _record(monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    """把真正的工具执行换成记录器：拒绝路径必须一次都不触达底座。"""
    seen: dict[str, Any] = {"calls": 0}

    async def fake_call(
        name: str,
        arguments: dict[str, Any] | None = None,
        *,
        user_role: int = 0,
        user_id: str | None = None,
        session_id: str | None = None,
        **_: Any,
    ) -> dict[str, Any]:
        seen["calls"] += 1
        seen.update({"name": name, "args": arguments, "user_id": user_id, "role": user_role})
        return {"ok": True, "tool": name, "data": {"echo": arguments}}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    return seen


async def test_list_excludes_governance_and_money_packs() -> None:
    result = await subagent_tool_pack.handle({"action": "list"}, user_id="u1", user_role=1)

    assert result["ok"] is True
    packs = result["packs"]
    # 能干活的三类必须在：代码、搜索、内容
    assert {"code", "search", "content"} <= set(packs)
    # 治理 / 资金人事 / 裸数据库整包不在
    assert not {"ops", "business", "data"} & set(packs)
    assert subagent_pack.ALLOWED_PACKS


async def test_call_governance_tool_is_denied_without_touching_base(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen = _record(monkeypatch)

    result = await subagent_tool_pack.handle(
        {"action": "call", "tool": "agent_registry", "arguments": {"action": "list"}},
        user_id="u1",
        user_role=1,
    )

    assert result["ok"] is False
    assert result["error"]["code"] == "SUBAGENT_TOOL_DENIED"
    assert "回总管" in result["error"]["hint"]
    assert seen["calls"] == 0


async def test_call_scheduled_or_cross_session_tool_is_denied(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen = _record(monkeypatch)

    for tool in (
        "schedule_task",
        "send_team_message",
        "skill",
        "db_query",
        "request_business_form",
        "invoke_tools_batch",
    ):
        result = await subagent_tool_pack.handle(
            {"action": "call", "tool": tool, "arguments": {}}, user_id="u1", user_role=1
        )
        assert result["ok"] is False, tool
        assert result["error"]["code"] == "SUBAGENT_TOOL_DENIED", tool
    assert seen["calls"] == 0


async def test_call_allowed_tool_forwards_identity_and_args(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen = _record(monkeypatch)

    result = await subagent_tool_pack.handle(
        {"action": "call", "tool": "read_file", "arguments": {"path": "a.txt"}},
        user_id="u1",
        user_role=1,
        session_id="agent-d1-1",
    )

    assert result["ok"] is True
    assert seen["calls"] == 1
    assert seen["name"] == "read_file"
    assert seen["args"] == {"path": "a.txt"}
    assert seen["user_id"] == "u1"
    # 角色不提升：传进来多少就是多少，包自己不加工
    assert seen["role"] == 1


async def test_missing_identity_is_rejected_before_execution(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen = _record(monkeypatch)

    result = await subagent_tool_pack.handle(
        {"action": "call", "tool": "read_file", "arguments": {}}, user_id="", user_role=1
    )

    assert result["ok"] is False
    assert result["error"]["code"] == "IDENTITY_REQUIRED"
    assert seen["calls"] == 0


async def test_schema_for_denied_pack_is_refused() -> None:
    result = await subagent_tool_pack.handle(
        {"action": "schema", "pack": "ops"}, user_id="u1", user_role=1
    )

    assert result["ok"] is False
    assert result["error"]["code"] == "SUBAGENT_PACK_DENIED"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
