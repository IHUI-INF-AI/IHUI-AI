# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 workspace_agents 工具：动作映射、必填前置、错误封闭。

钉住四件事：
1. list 只把白名单字段送到 API，响应去壳成 items/total；
2. create 缺 name 在**发 HTTP 之前**就被拒（不让空智能体进库）；
3. API 业务错误与网络错误都收敛成结构化信封，不抛裸异常；
4. 未知 action 零 HTTP 即拒。
"""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest

from app.services.master_tools.workspace_agents import WorkspaceAgentsTool


def _tool(handler) -> WorkspaceAgentsTool:  # type: ignore[no-untyped-def]
    return WorkspaceAgentsTool(
        base_url="http://test",
        transport=httpx.MockTransport(handler),
    )


@pytest.mark.asyncio
async def test_list_builds_payload_and_unwraps_result() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "list",
                    "result": {
                        "total": 3,
                        "page": 1,
                        "pageSize": 20,
                        "items": [
                            {
                                "id": "agent-1",
                                "name": "写作助手",
                                "description": "长文起草",
                                "status": "draft",
                                "updatedAt": "2026-12-06T00:00:00.000Z",
                                "agentPrompt": "不应出现在摘要里",
                            }
                        ],
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {"action": "list", "limit": 5, "keyword": "写作", "unexpected": "drop"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["total"] == 3
    assert envelope["data"]["count"] == 1
    assert envelope["data"]["items"][0]["name"] == "写作助手"
    assert "agentPrompt" not in envelope["data"]["items"][0]
    assert captured == {"action": "list", "limit": 5, "keyword": "写作"}
    assert "requestId" in envelope["meta"]


@pytest.mark.asyncio
async def test_list_drops_full_schema_placeholders_so_empty_name_does_not_fail() -> None:
    """模型按完整 schema 回填 id/name 占位值；list 不应把它们送给 ops。"""
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={"code": 0, "data": {"action": "list", "result": {"items": [], "total": 0}}},
        )

    envelope = await _tool(handler).handle(
        {
            "action": "list",
            "id": "00000000-0000-0000-0000-000000000000",
            "name": "",
            "description": "",
            "agentPrompt": "",
            "agentModel": "",
            "status": "",
            "limit": 20,
            "page": 1,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert captured == {"action": "list", "limit": 20, "page": 1}


@pytest.mark.asyncio
async def test_create_requires_name_before_http() -> None:
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(200, json={"code": 0, "data": {"result": None}})

    envelope = await _tool(handler).handle({"action": "create", "description": "只有描述"}, user_id="user-1")

    assert calls == 0
    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "WORKSPACE_AGENTS_NAME_REQUIRED"


@pytest.mark.asyncio
async def test_create_passes_prompt_and_model() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            201,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "create",
                    "result": {"id": "agent-9", "name": "审稿助手", "status": "draft"},
                },
            },
        )

    envelope = await _tool(handler).handle(
        {
            "action": "create",
            "name": "审稿助手",
            "description": "挑错别字",
            "agentPrompt": "你是审稿编辑",
            "agentModel": "doubao-seed-1.6",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["id"] == "agent-9"
    assert captured["agentPrompt"] == "你是审稿编辑"
    assert captured["agentModel"] == "doubao-seed-1.6"


@pytest.mark.asyncio
async def test_api_error_is_wrapped() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            400,
            json={"code": 400, "message": "name 必填", "errorCode": "VALIDATION_ERROR"},
        )

    envelope = await _tool(handler).handle({"action": "list"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "VALIDATION_ERROR"
    assert envelope["error"]["retryable"] is False


@pytest.mark.asyncio
async def test_network_error_is_retryable() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("down")

    envelope = await _tool(handler).handle({"action": "list"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "STORAGE_UNAVAILABLE"
    assert envelope["error"]["retryable"] is True


@pytest.mark.asyncio
async def test_link_requires_id_before_http() -> None:
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(200, json={"code": 0, "data": {"result": None}})

    envelope = await _tool(handler).handle({"action": "link"}, user_id="user-1")

    assert calls == 0
    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "WORKSPACE_AGENTS_ID_REQUIRED"


@pytest.mark.asyncio
async def test_link_returns_definition_and_is_idempotent_shape() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "link",
                    "result": {
                        "created": True,
                        "definitionId": "def-9",
                        "definitionName": "ws_1a2b3c4d",
                        "definitionStatus": "active",
                        "isDispatchable": True,
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "link", "id": "1a2b3c4d-0000-4000-8000-000000000001"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["definitionName"] == "ws_1a2b3c4d"
    assert envelope["data"]["isDispatchable"] is True
    assert captured == {"action": "link", "id": "1a2b3c4d-0000-4000-8000-000000000001"}


@pytest.mark.asyncio
async def test_update_requires_id_before_http() -> None:
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(200, json={"code": 0, "data": {"result": None}})

    envelope = await _tool(handler).handle(
        {"action": "update", "agentPrompt": "改成审稿口吻"},
        user_id="user-1",
    )

    assert calls == 0
    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "WORKSPACE_AGENTS_ID_REQUIRED"


@pytest.mark.asyncio
async def test_update_passes_body_fields_and_reports_definition_sync() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "update",
                    "result": {
                        "id": "1a2b3c4d-0000-4000-8000-000000000001",
                        "name": "审稿助手",
                        "description": "挑错别字",
                        "status": "draft",
                        "updatedAt": "2026-12-11T00:00:00.000Z",
                        "definition": {"definitionName": "ws_1a2b3c4d", "ok": True},
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {
            "action": "update",
            "id": "1a2b3c4d-0000-4000-8000-000000000001",
            "agentPrompt": "你只挑错别字，不改结构",
            "agentModel": "doubao-seed-1.6",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["definition"]["ok"] is True
    assert captured == {
        "action": "update",
        "id": "1a2b3c4d-0000-4000-8000-000000000001",
        "agentPrompt": "你只挑错别字，不改结构",
        "agentModel": "doubao-seed-1.6",
    }


@pytest.mark.asyncio
async def test_delete_requires_id_before_http() -> None:
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(200, json={"code": 0, "data": {"result": None}})

    envelope = await _tool(handler).handle({"action": "delete"}, user_id="user-1")

    assert calls == 0
    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "WORKSPACE_AGENTS_ID_REQUIRED"


@pytest.mark.asyncio
async def test_delete_preflight_never_sends_confirm() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "delete",
                    "result": {
                        "needsConfirm": True,
                        "id": "1a2b3c4d-0000-4000-8000-000000000001",
                        "name": "写作助手",
                        "status": "draft",
                        "linkedDefinitionName": "ws_1a2b3c4d",
                        "hasSettlements": False,
                        "message": "即将删除「写作助手」。",
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "delete", "id": "1a2b3c4d-0000-4000-8000-000000000001"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["needsConfirm"] is True
    assert "confirm" not in captured
    assert captured == {"action": "delete", "id": "1a2b3c4d-0000-4000-8000-000000000001"}


@pytest.mark.asyncio
async def test_delete_with_confirm_passes_through() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "delete",
                    "result": {
                        "deleted": True,
                        "id": "1a2b3c4d-0000-4000-8000-000000000001",
                        "name": "写作助手",
                        "unlinkedDefinition": "ws_1a2b3c4d",
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {
            "action": "delete",
            "id": "1a2b3c4d-0000-4000-8000-000000000001",
            "confirm": True,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["deleted"] is True
    assert captured["confirm"] is True


@pytest.mark.asyncio
async def test_delete_accepts_agent_name_in_id_and_resolves_uuid() -> None:
    """模型把「周报助手」直接填进 id 时，先查唯一同名智能体再发起删除预检。"""
    calls: list[dict[str, Any]] = []
    resolved_id = "1a2b3c4d-0000-4000-8000-000000000009"

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body["action"] == "list":
            assert body["keyword"] == "周报助手"
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "action": "list",
                        "result": {
                            "items": [{"id": resolved_id, "name": "周报助手"}],
                            "total": 1,
                        },
                    },
                },
            )
        if body["action"] == "delete":
            assert body["id"] == resolved_id
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "action": "delete",
                        "result": {"needsConfirm": True, "id": resolved_id, "name": "周报助手"},
                    },
                },
            )
        raise AssertionError(f"意外动作 {body['action']}")

    envelope = await _tool(handler).handle(
        {"action": "delete", "id": "周报助手"}, user_id="user-1"
    )

    assert envelope["ok"] is True, envelope
    assert envelope["data"]["needsConfirm"] is True
    assert calls == [
        {"action": "list", "keyword": "周报助手", "limit": 50, "page": 1},
        {"action": "delete", "id": resolved_id},
    ]


@pytest.mark.asyncio
async def test_named_id_reports_ambiguity_without_guessing() -> None:
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "list",
                    "result": {
                        "items": [
                            {"id": "1a2b3c4d-0000-4000-8000-000000000001", "name": "周报助手"},
                            {"id": "1a2b3c4d-0000-4000-8000-000000000002", "name": "周报审稿"},
                        ],
                        "total": 2,
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "delete", "id": "周报"}, user_id="user-1"
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "WORKSPACE_AGENTS_ID_AMBIGUOUS"
    assert "周报助手" in envelope["error"]["message"]
    assert [call["action"] for call in calls] == ["list"]


@pytest.mark.asyncio
async def test_delete_settlement_block_is_wrapped() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            409,
            json={
                "code": 409,
                "message": "该智能体有结算记录，不能删除；请在工作台处理",
                "errorCode": "WORKSPACE_AGENTS_HAS_SETTLEMENTS",
            },
        )

    envelope = await _tool(handler).handle(
        {
            "action": "delete",
            "id": "1a2b3c4d-0000-4000-8000-000000000001",
            "confirm": True,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "WORKSPACE_AGENTS_HAS_SETTLEMENTS"
    assert envelope["error"]["retryable"] is False


@pytest.mark.asyncio
async def test_unknown_action_is_rejected_before_http() -> None:
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(200, json={"code": 0, "data": {"result": None}})

    envelope = await _tool(handler).handle({"action": "publish"}, user_id="user-1")

    assert calls == 0
    assert envelope["error"]["code"] == "WORKSPACE_AGENTS_ACTION_INVALID"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
