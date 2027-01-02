# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 tool_pack：分层目录、参数查询、越权拒绝、call 分派。"""

from __future__ import annotations

from typing import Any

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.agents.master_profile import MASTER_TOOL_NAMES
from app.api.v1 import master_tool_pack as route_module
from app.api.v1.master_tool_pack import ToolPackBody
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
    assert result["tool"]["input_schema"]["required"] == ["command"]
    # 真实评测：模型把中文展示名「智能体管理」填进 tool，应还原成内部工具码
    localized = await master_tool_pack.handle(
        {"action": "schema", "tool": "智能体管理"}, user_id="u-1", user_role=1
    )
    assert localized["ok"] is True
    assert localized["tool"]["input_schema"]["required"] == ["action"]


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
    assert "project_ops" not in result["tools"]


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
    assert "project_ops" in MASTER_TOOL_NAMES


def test_every_local_tool_is_reachable_in_a_pack() -> None:
    """新增/恢复的本地工具必须归入某个工具包，不能只藏在 all 里等模型猜名字。"""
    from app.services.mcp_server import _EXTERNAL_TOOL_NAMES, _TOOLS
    from app.services.master_tools.tool_pack import _ALL_EXCLUDED

    packed = {tool for tools in PACKS.values() for tool in tools}
    local = {tool.name for tool in _TOOLS} - set(_EXTERNAL_TOOL_NAMES) - set(_ALL_EXCLUDED)
    missing = sorted(local - packed)
    assert not missing, f"这些本地工具还没归入任何工具包: {missing}"


def test_computer_pack_includes_desktop_collab_tools() -> None:
    """桌面观察/操作/标注/会话控制六个能力必须归入 computer 包，总管才能直接调用。"""
    assert {
        "desktop_observe",
        "desktop_act",
        "overlay_annotate",
        "session_status",
        "session_resume",
        "session_stop",
    } <= set(PACKS["computer"])


@pytest.mark.asyncio
async def test_search_finds_project_tools_by_keyword() -> None:
    result = await master_tool_pack.handle(
        {"action": "search", "query": "desktop"}, user_id="u-1", user_role=1
    )
    assert result["ok"] is True
    by_name = {item["tool"]: item for item in result["tools"]}
    assert {"desktop_observe", "desktop_act"} <= set(by_name)
    assert by_name["desktop_observe"]["packs"] == ["computer"]
    assert by_name["desktop_observe"]["description"]
    assert result["total"] >= 2


@pytest.mark.asyncio
async def test_search_requires_query() -> None:
    result = await master_tool_pack.handle(
        {"action": "search"}, user_id="u-1", user_role=1
    )
    assert result["ok"] is False
    assert result["error"]["code"] == "TOOL_PACK_QUERY_REQUIRED"


@pytest.mark.asyncio
async def test_call_falls_back_to_all_for_registered_tool_without_named_pack(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """新增工具即使暂时漏归具名包，也不能对总管失联：自动走全量目录分派。"""
    from app.services.mcp_server import mcp_server
    from app.services.master_tools import tool_pack as tool_pack_module

    captured: dict[str, object] = {}

    async def fake_call(tool, arguments, *, user_id, session_id, user_role):
        captured["tool"] = tool
        return {"ok": True, "tool": tool}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    monkeypatch.delitem(tool_pack_module._TOOL_TO_PACK, "desktop_observe")
    result = await master_tool_pack.handle(
        {"action": "call", "tool": "desktop_observe", "arguments": {}},
        user_id="u-1",
        user_role=1,
    )
    assert result == {"ok": True, "tool": "desktop_observe"}
    assert captured["tool"] == "desktop_observe"


def test_every_pack_tool_name_is_actually_registered() -> None:
    """反向防漏：工具包/提示词里写出的名字必须真在注册表，杜绝“契约有、实现有、注册表没有”。"""
    from app.services.mcp_server import _EXTERNAL_TOOL_NAMES, _TOOL_HANDLERS, _TOOLS

    registered = {tool.name for tool in _TOOLS} | set(_EXTERNAL_TOOL_NAMES)
    packed = {tool for tools in PACKS.values() for tool in tools}
    ghost = sorted(packed - registered)
    assert not ghost, f"这些工具包里的工具并未注册，模型调用必然找不到: {ghost}"
    no_handler = sorted({tool.name for tool in _TOOLS} - set(_TOOL_HANDLERS))
    assert not no_handler, f"这些已注册工具缺少处理器: {no_handler}"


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


@pytest.mark.asyncio
async def test_search_finds_finance_tools_by_chinese_keyword() -> None:
    """中文能力词也能直达：搜“报税”必须命中财务部报税/代账工具，而不是让用户自己记工具名。"""
    result = await master_tool_pack.handle(
        {"action": "search", "query": "报税", "limit": 50}, user_id="u-1", user_role=1
    )
    assert result["ok"] is True
    by_name = {item["tool"]: item for item in result["tools"]}
    assert "ai_tax_filing" in by_name
    assert "business" in by_name["ai_tax_filing"]["packs"]


@pytest.mark.asyncio
async def test_list_covers_every_registered_tool_and_computer_pack() -> None:
    """工具包目录必须能一眼看到全量工具收录与电脑操作包，总管据此判断能力边界。"""
    from app.services.mcp_server import _TOOLS
    from app.services.master_tools.tool_pack import _ALL_EXCLUDED

    result = await master_tool_pack.handle({"action": "list"}, user_id="u-1", user_role=1)
    assert result["ok"] is True
    expected_total = len({tool.name for tool in _TOOLS} - set(_ALL_EXCLUDED))
    assert result["packs"]["all"]["count"] == expected_total
    assert {
        "desktop_observe",
        "desktop_act",
        "overlay_annotate",
        "session_status",
        "session_resume",
        "session_stop",
    } <= set(result["packs"]["computer"]["tools"])


@pytest.mark.asyncio
async def test_external_bridge_tools_are_searchable_and_callable_without_pack(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """外部接口桥（后端/AI 服务/连接器等）也必须纳入总管工具包检索与调用。"""
    from app.services import mcp_server as mcp_module
    from app.services.mcp_server import mcp_server

    fake_tool = mcp_module.MCPTool(
        name="api_endpoints_search",
        description="搜索全站后端业务接口，返回可调用的端点名",
        input_schema={
            "type": "object",
            "required": ["query"],
            "properties": {"query": {"type": "string"}},
        },
    )
    monkeypatch.setattr(mcp_module, "_TOOLS", [*mcp_module._TOOLS, fake_tool])
    monkeypatch.setattr(
        mcp_module,
        "_EXTERNAL_TOOL_NAMES",
        set(mcp_module._EXTERNAL_TOOL_NAMES) | {"api_endpoints_search"},
    )

    search = await master_tool_pack.handle(
        {"action": "search", "query": "后端接口"}, user_id="u-1", user_role=1
    )
    assert search["ok"] is True
    by_name = {item["tool"]: item for item in search["tools"]}
    assert "api_endpoints_search" in by_name
    assert by_name["api_endpoints_search"]["description"]

    schema = await master_tool_pack.handle(
        {"action": "schema", "tool": "api_endpoints_search"},
        user_id="u-1",
        user_role=1,
    )
    assert schema["ok"] is True
    assert schema["tool"]["input_schema"]["required"] == ["query"]

    captured: dict[str, object] = {}

    async def fake_call(tool, arguments, *, user_id, session_id, user_role):
        captured.update(tool=tool, arguments=arguments, user_id=user_id, user_role=user_role)
        return {"ok": True, "tool": tool, "items": []}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    called = await master_tool_pack.handle(
        {
            "action": "call",
            "tool": "api_endpoints_search",
            "arguments": {"query": "报税"},
        },
        user_id="u-1",
        user_role=1,
        session_id="s-1",
    )
    assert called == {"ok": True, "tool": "api_endpoints_search", "items": []}
    assert captured["tool"] == "api_endpoints_search"
    assert captured["user_role"] == 1

    low_role = await master_tool_pack.handle(
        {"action": "call", "tool": "api_endpoints_search", "arguments": {"query": "报税"}},
        user_id="u-1",
        user_role=0,
    )
    assert low_role["ok"] is False
    assert low_role["error"]["code"] == "TOOL_PACK_ADMIN_REQUIRED"


@pytest.mark.asyncio
async def test_search_ranks_bridge_entry_tools_above_longtail(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """数百个长尾端点都含「本服务自身接口」时，稳定入口仍须排进前 20。"""
    from app.services import mcp_server as mcp_module

    extras = [
        mcp_module.MCPTool(
            name=f"ais_aaa_longtail_{index:02d}",
            description=f"[AIS GET /api/demo/{index}] 演示接口；本服务自身接口",
            input_schema={"type": "object", "properties": {}},
        )
        for index in range(40)
    ]
    entries = [
        mcp_module.MCPTool(
            name="ais_endpoints_search",
            description="[本服务桥接] 按关键词搜索 ai-service 自身后端 HTTP 接口，本服务自身接口",
            input_schema={"type": "object", "properties": {"query": {"type": "string"}}},
        ),
        mcp_module.MCPTool(
            name="ais_endpoint_call",
            description="[本服务桥接] 调用搜索到的某个 ai-service 自身接口",
            input_schema={"type": "object", "properties": {"name": {"type": "string"}}},
        ),
    ]
    monkeypatch.setattr(mcp_module, "_TOOLS", [*mcp_module._TOOLS, *extras, *entries])
    monkeypatch.setattr(
        mcp_module,
        "_EXTERNAL_TOOL_NAMES",
        set(mcp_module._EXTERNAL_TOOL_NAMES)
        | {tool.name for tool in extras}
        | {"ais_endpoints_search", "ais_endpoint_call"},
    )
    result = await master_tool_pack.handle(
        {"action": "search", "query": "AI服务接口", "limit": 20},
        user_id="u-1",
        user_role=1,
    )
    assert result["ok"] is True
    names = [item["tool"] for item in result["tools"]]
    assert "ais_endpoints_search" in names
    assert "ais_endpoint_call" in names
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


class _FakePack:
    def __init__(self, reply: dict[str, Any]) -> None:
        self.reply = reply
        self.calls: list[dict[str, Any]] = []

    async def handle(self, arguments: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        self.calls.append({"arguments": arguments, **kwargs})
        return self.reply


def _http_request() -> Request:
    req = Request({"type": "http", "method": "POST", "path": "/api/v1/ai/master/tool-pack"})
    req.state.role_id = 1
    return req


@pytest.mark.asyncio
async def test_http_tool_pack_passes_whitelisted_fields_and_principal(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def fake_principal(_request: Request) -> str:
        return "user-1"

    fake = _FakePack({"ok": True, "packs": {}, "total": 0})
    monkeypatch.setattr(route_module, "require_request_user_id", fake_principal)
    monkeypatch.setattr(route_module, "resolve_request_role_id", lambda _r: 1)
    monkeypatch.setattr(route_module, "master_tool_pack", fake)

    body = ToolPackBody(
        action=" schema ",
        pack="code",
        tool="run_command",
        limit=10,
        sessionId=" s-1 ",
        masterSessionId="m-2",
        user_id="forged",
    )
    result = await route_module.run_master_tool_pack(_http_request(), body)

    assert result["code"] == 0
    assert result["data"]["ok"] is True
    call = fake.calls[0]
    assert call["user_id"] == "user-1"
    assert call["user_role"] == 1
    assert call["session_id"] == "s-1"
    assert call["master_session_id"] == "m-2"
    assert call["arguments"] == {
        "action": "schema",
        "pack": "code",
        "tool": "run_command",
        "limit": 10,
    }


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("error_code", "expected_status"),
    [
        ("TOOL_PACK_USER_REQUIRED", 401),
        ("TOOL_PACK_ADMIN_REQUIRED", 403),
        ("TOOL_PACK_TOOL_NOT_ALLOWED", 403),
        ("TOOL_PACK_TOOL_NOT_FOUND", 404),
        ("TOOL_PACK_CALL_FAILED", 502),
        ("TOOL_PACK_PACK_UNKNOWN", 400),
    ],
)
async def test_http_tool_pack_maps_errors_to_status(
    monkeypatch: pytest.MonkeyPatch, error_code: str, expected_status: int
) -> None:
    async def fake_principal(_request: Request) -> str:
        return "user-1"

    monkeypatch.setattr(route_module, "require_request_user_id", fake_principal)
    monkeypatch.setattr(route_module, "resolve_request_role_id", lambda _r: 0)
    monkeypatch.setattr(
        route_module,
        "master_tool_pack",
        _FakePack(
            {
                "ok": False,
                "error": {
                    "code": error_code,
                    "message": "失败原因",
                    "details": {"tool": "x"},
                },
            }
        ),
    )

    with pytest.raises(HTTPException) as excinfo:
        await route_module.run_master_tool_pack(
            _http_request(), ToolPackBody(action="call", tool="x")
        )
    assert excinfo.value.status_code == expected_status
    assert excinfo.value.detail["code"] == error_code
    assert excinfo.value.detail["details"] == {"tool": "x"}
