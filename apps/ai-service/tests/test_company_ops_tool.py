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
_WORKFLOW_ID = "33333333-3333-3333-3333-333333333333"
_INSTANCE_ID = "44444444-4444-4444-4444-444444444444"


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
    })["errorCode"] == "CONFIRM_REQUIRED"
    assert company.validate_arguments("todo_resolve", {
        "todoId": _TODO_ID,
        "status": "ignored",
        "note": "重复待办",
        "confirm": True,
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
            {"action": "todo_resolve", "todoId": _TODO_ID, "status": "resolved", "note": "已核对并处理", "confirm": True},
            user_id=_UID,
        )
    )
    assert calls[-1]["routes"]["todo_resolve"] == ("POST", "/api/workflow-todos/:id/resolve")
    assert calls[-1]["arguments"]["payload"] == {
        "id": _TODO_ID,
        "status": "resolved",
        "note": "已核对并处理",
    }

    asyncio.run(company_ops_tool.handle({"action": "workflows_list"}, user_id=_UID))
    assert calls[-1]["routes"]["workflows_list"] == ("GET", "/api/workflows")
    assert calls[-1]["arguments"]["payload"] == {"page": 1, "pageSize": 20}

    asyncio.run(company_ops_tool.handle({"action": "workflow_get", "workflowId": _WORKFLOW_ID}, user_id=_UID))
    assert calls[-1]["routes"]["workflow_get"] == ("GET", "/api/workflows/:id")
    assert calls[-1]["arguments"]["payload"] == {"id": _WORKFLOW_ID}

    asyncio.run(
        company_ops_tool.handle(
            {
                "action": "workflow_create",
                "workflowName": " 每日记账检查 ",
                "description": " 每晚检查记账进度 ",
                "triggerType": "schedule",
                "triggerConfig": {"cron": "0 21 * * *"},
                "steps": [{"name": "检查记账", "type": "action"}],
            },
            user_id=_UID,
        )
    )
    assert calls[-1]["routes"]["workflow_create"] == ("POST", "/api/workflows")
    assert calls[-1]["arguments"]["payload"] == {
        "name": "每日记账检查",
        "description": "每晚检查记账进度",
        "triggerType": "schedule",
        "triggerConfig": {"cron": "0 21 * * *"},
        "steps": [{"name": "检查记账", "type": "action"}],
    }

    asyncio.run(
        company_ops_tool.handle(
            {"action": "workflow_update", "workflowId": _WORKFLOW_ID, "isActive": False, "workflowName": "停用版"},
            user_id=_UID,
        )
    )
    assert calls[-1]["routes"]["workflow_update"] == ("PATCH", "/api/workflows/:id")
    assert calls[-1]["arguments"]["payload"] == {"id": _WORKFLOW_ID, "name": "停用版", "isActive": False}

    asyncio.run(
        company_ops_tool.handle(
            {"action": "workflow_trigger", "workflowId": _WORKFLOW_ID, "context": {"period": "2026-10"}, "confirm": True},
            user_id=_UID,
        )
    )
    assert calls[-1]["routes"]["workflow_trigger"] == ("POST", "/api/workflows/:id/trigger")
    assert calls[-1]["arguments"]["payload"] == {"id": _WORKFLOW_ID, "context": {"period": "2026-10"}}

    asyncio.run(company_ops_tool.handle({"action": "workflow_instances", "status": "failed"}, user_id=_UID))
    assert calls[-1]["routes"]["workflow_instances"] == ("GET", "/api/workflows/instances")
    assert calls[-1]["arguments"]["payload"] == {"status": "failed", "page": 1, "pageSize": 20}

    asyncio.run(company_ops_tool.handle({"action": "workflow_instance_get", "instanceId": _INSTANCE_ID}, user_id=_UID))
    assert calls[-1]["routes"]["workflow_instance_get"] == ("GET", "/api/workflows/instances/:id")
    assert calls[-1]["arguments"]["payload"] == {"id": _INSTANCE_ID}

    asyncio.run(
        company_ops_tool.handle(
            {"action": "workflow_instance_logs", "instanceId": _INSTANCE_ID, "page": 2, "pageSize": 10},
            user_id=_UID,
        )
    )
    assert calls[-1]["routes"]["workflow_instance_logs"] == ("GET", "/api/workflows/instances/:id/logs")
    assert calls[-1]["arguments"]["payload"] == {"id": _INSTANCE_ID, "page": 2, "pageSize": 10}

    asyncio.run(
        company_ops_tool.handle(
            {"action": "workflow_instance_retry", "instanceId": _INSTANCE_ID, "confirm": True},
            user_id=_UID,
        )
    )
    assert calls[-1]["routes"]["workflow_instance_retry"] == ("POST", "/api/workflows/instances/:id/retry")
    assert calls[-1]["arguments"]["payload"] == {"id": _INSTANCE_ID}

    asyncio.run(
        company_ops_tool.handle(
            {"action": "workflow_delete", "workflowId": _WORKFLOW_ID, "confirm": True},
            user_id=_UID,
        )
    )
    assert calls[-1]["routes"]["workflow_delete"] == ("DELETE", "/api/workflows/:id")
    assert calls[-1]["arguments"]["payload"] == {"id": _WORKFLOW_ID}


def test_invalid_resolve_never_calls_dispatch(monkeypatch) -> None:
    async def fake_dispatch(*args: Any, **kwargs: Any):
        raise AssertionError("参数不合法时不应发请求")

    monkeypatch.setattr(company, "dispatch", fake_dispatch)
    result = asyncio.run(
        company_ops_tool.handle({"action": "todo_resolve", "todoId": _TODO_ID, "status": "open"}, user_id=_UID)
    )
    assert result["ok"] is False
    assert result["errorCode"] == "INVALID_RESOLVE_STATUS"


def test_workflow_validation_requires_ids_steps_and_confirmation(monkeypatch) -> None:
    async def fake_dispatch(*args: Any, **kwargs: Any):
        raise AssertionError("参数不合法时不应发请求")

    monkeypatch.setattr(company, "dispatch", fake_dispatch)

    missing_id = company.validate_arguments("workflow_get", {})
    assert missing_id and missing_id["errorCode"] == "MISSING_WORKFLOW_ID"
    missing_instance = company.validate_arguments("workflow_instance_cancel", {"instanceId": ""})
    assert missing_instance and missing_instance["errorCode"] == "MISSING_INSTANCE_ID"
    missing_name = company.validate_arguments("workflow_create", {"steps": [{"name": "步骤"}]})
    assert missing_name and missing_name["errorCode"] == "MISSING_WORKFLOW_NAME"
    missing_steps = company.validate_arguments("workflow_create", {"workflowName": "检查", "steps": []})
    assert missing_steps and missing_steps["errorCode"] == "INVALID_WORKFLOW_STEPS"
    missing_fields = company.validate_arguments("workflow_update", {"workflowId": _WORKFLOW_ID})
    assert missing_fields and missing_fields["errorCode"] == "MISSING_WORKFLOW_FIELDS"
    bad_status = company.validate_arguments("workflow_instances", {"status": "open"})
    assert bad_status and bad_status["errorCode"] == "INVALID_INSTANCE_STATUS"
    no_confirm = company.validate_arguments("workflow_trigger", {"workflowId": _WORKFLOW_ID})
    assert no_confirm and no_confirm["errorCode"] == "CONFIRM_REQUIRED"

    result = asyncio.run(
        company_ops_tool.handle(
            {"action": "workflow_delete", "workflowId": _WORKFLOW_ID, "confirm": False},
            user_id=_UID,
        )
    )
    assert result["ok"] is False
    assert result["errorCode"] == "CONFIRM_REQUIRED"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
