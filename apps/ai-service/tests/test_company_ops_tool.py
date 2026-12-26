# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 company_ops 工具：动作参数收敛、待办操作映射与注册接线。"""

from __future__ import annotations

import asyncio
from typing import Any

from app.agents.master_profile import MASTER_TOOL_NAMES
from app.services.master_tools import company
from app.services.master_tools.company import company_ops_tool
from app.services.master_tools.tool_pack import _ALL_EXCLUDED

_UID = "11111111-1111-1111-1111-111111111111"
_TODO_ID = "22222222-2222-2222-2222-222222222222"


def test_company_ops_is_wired_into_master_surface() -> None:
    from app.services.mcp_server import _TOOL_HANDLERS, _TOOLS

    assert "company_ops" in MASTER_TOOL_NAMES
    assert "company_ops" in _ALL_EXCLUDED
    assert any(tool.name == "company_ops" for tool in _TOOLS)
    assert "company_ops" in _TOOL_HANDLERS
    for action in company.ACTION_VALUES:
        assert action in company.DESCRIPTION


def test_catalog_keeps_only_catalog_fields_and_defaults_paging() -> None:
    payload = company._build_payload(
        "catalog",
        {
            "action": "catalog",
            "query": " 银行 流水 ",
            "department": " 财务 ",
            "limit": 10,
            "todoId": _TODO_ID,
            "note": "不该带",
            "__user_id": _UID,
        },
    )
    assert payload == {
        "query": "银行 流水",
        "department": "财务",
        "limit": 10,
        "offset": 0,
    }
    assert company.validate_arguments("catalog", payload) is None


def test_overview_ignores_extra_arguments() -> None:
    payload = company._build_payload(
        "overview", {"action": "overview", "query": "财务", "limit": 5, "__user_id": _UID}
    )
    assert payload == {}
    assert company.validate_arguments("overview", payload) is None


def test_todo_actions_require_id_and_resolve_requires_reason() -> None:
    missing_id = company.validate_arguments("todo_claim", {})
    assert missing_id and missing_id["errorCode"] == "MISSING_TODO_ID"
    missing_id = company.validate_arguments("todo_resolve", {"status": "resolved", "note": "已处理"})
    assert missing_id and missing_id["errorCode"] == "MISSING_TODO_ID"
    missing_status = company.validate_arguments("todo_resolve", {"todoId": _TODO_ID, "note": "已处理"})
    assert missing_status and missing_status["errorCode"] == "INVALID_RESOLVE_STATUS"
    missing_note = company.validate_arguments("todo_resolve", {"todoId": _TODO_ID, "status": "resolved"})
    assert missing_note and missing_note["errorCode"] == "MISSING_RESOLVE_NOTE"
    assert company.validate_arguments("todo_resolve", {
        "todoId": _TODO_ID,
        "status": "ignored",
        "note": "重复待办",
    }) is None


def test_handle_maps_actions_to_existing_routes(monkeypatch) -> None:
    calls: list[dict[str, Any]] = []

    async def fake_dispatch(tool: str, arguments: dict[str, Any], routes: Any, **kwargs: Any):
        calls.append({"tool": tool, "arguments": arguments, "routes": routes, **kwargs})
        return {"ok": True, "tool": tool}

    monkeypatch.setattr(company, "dispatch", fake_dispatch)

    assert asyncio.run(company_ops_tool.handle({"action": "overview"}, user_id=_UID))["ok"] is True
    assert calls[-1]["routes"]["overview"] == ("GET", "/api/company/ops/overview")
    assert calls[-1]["arguments"]["payload"] == {}

    asyncio.run(company_ops_tool.handle({"action": "catalog", "query": "报税"}, user_id=_UID))
    assert calls[-1]["routes"]["catalog"] == ("GET", "/api/company/ops/catalog")
    assert calls[-1]["arguments"]["payload"] == {"query": "报税", "limit": 20, "offset": 0}

    asyncio.run(company_ops_tool.handle({"action": "todos_list", "status": "open"}, user_id=_UID))
    assert calls[-1]["routes"]["todos_list"] == ("GET", "/api/workflow-todos")
    assert calls[-1]["arguments"]["payload"] == {"status": "open", "limit": 20, "offset": 0}

    asyncio.run(company_ops_tool.handle({"action": "todo_claim", "todoId": _TODO_ID}, user_id=_UID))
    assert calls[-1]["routes"]["todo_claim"] == ("POST", "/api/workflow-todos/:id/claim")
    assert calls[-1]["arguments"]["payload"] == {"id": _TODO_ID, "assign": True}

    asyncio.run(
        company_ops_tool.handle(
            {"action": "todo_resolve", "todoId": _TODO_ID, "status": "resolved", "note": "已核对并处理"},
            user_id=_UID,
        )
    )
    assert calls[-1]["routes"]["todo_resolve"] == ("POST", "/api/workflow-todos/:id/resolve")
    assert calls[-1]["arguments"]["payload"] == {
        "id": _TODO_ID,
        "status": "resolved",
        "note": "已核对并处理",
    }


def test_invalid_resolve_never_calls_dispatch(monkeypatch) -> None:
    async def fake_dispatch(*args: Any, **kwargs: Any):
        raise AssertionError("参数不合法时不应发请求")

    monkeypatch.setattr(company, "dispatch", fake_dispatch)
    result = asyncio.run(
        company_ops_tool.handle({"action": "todo_resolve", "todoId": _TODO_ID, "status": "open"}, user_id=_UID)
    )
    assert result["ok"] is False
    assert result["errorCode"] == "INVALID_RESOLVE_STATUS"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
