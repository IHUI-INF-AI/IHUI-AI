# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 subagent_roles 工具：动作映射、字段裁剪、两段式删除、错误封闭。

钉住四件事：
1. list 只回白名单字段，并标 `persistence=database`（2026-12-07 落库，不再是进程内 Map）；
2. create/update 只透传 schema 内字段，多余键在发 HTTP 之前丢弃；
3. delete 不带 confirm 时原样把预检摘要交给模型（不是错误，也不谎称已删）；
4. 未知 action 零 HTTP 即拒；API 业务错误与网络错误都收敛成结构化信封。
"""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest

from app.services.master_tools.subagent_roles import SubagentRolesTool


def _tool(handler) -> SubagentRolesTool:  # type: ignore[no-untyped-def]
    return SubagentRolesTool(
        base_url="http://test",
        transport=httpx.MockTransport(handler),
    )


@pytest.mark.asyncio
async def test_list_unwraps_and_marks_process_memory() -> None:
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
                        "total": 2,
                        "items": [
                            {
                                "id": "cr_1",
                                "role": "copywriter",
                                "displayName": "文案",
                                "systemPrompt": "不应出现在摘要里",
                                "skills": ["writing"],
                                "recommendedTasks": ["写推文"],
                                "updatedAt": "2026-12-06T00:00:00.000Z",
                            }
                        ],
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle({"action": "list", "unexpected": "drop"}, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"]["total"] == 2
    assert envelope["data"]["count"] == 1
    assert envelope["data"]["items"][0]["role"] == "copywriter"
    assert "systemPrompt" not in envelope["data"]["items"][0]
    assert envelope["data"]["persistence"] == "database"
    assert captured == {"action": "list"}


@pytest.mark.asyncio
async def test_list_drops_full_schema_placeholders_so_empty_id_does_not_fail() -> None:
    """模型按完整 schema 回填 id/role/displayName 占位值；list 应只发 action。"""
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
            "role": "",
            "displayName": "",
            "systemPrompt": "",
            "skills": [],
            "recommendedTasks": [],
            "confirm": False,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert captured == {"action": "list"}


@pytest.mark.asyncio
async def test_create_drops_unknown_keys() -> None:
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
                    "result": {"id": "cr_1", "role": "copywriter", "displayName": "文案"},
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {
            "action": "create",
            "role": "copywriter",
            "displayName": "文案",
            "systemPrompt": "你是文案",
            "skills": ["writing"],
            "unexpected": "drop",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["id"] == "cr_1"
    assert captured == {
        "action": "create",
        "role": "copywriter",
        "displayName": "文案",
        "systemPrompt": "你是文案",
        "skills": ["writing"],
    }


@pytest.mark.asyncio
async def test_delete_without_confirm_returns_precheck_not_error() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "delete",
                    "result": {
                        "needsConfirm": True,
                        "id": "cr_1",
                        "displayName": "文案",
                        "message": "即将删除角色「文案」",
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle({"action": "delete", "id": "cr_1"}, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"]["needsConfirm"] is True
    assert envelope["data"]["id"] == "cr_1"


@pytest.mark.asyncio
async def test_unknown_action_rejected_before_http() -> None:
    called = False

    def handler(_request: httpx.Request) -> httpx.Response:  # pragma: no cover
        nonlocal called
        called = True
        return httpx.Response(500)

    tool = _tool(handler)
    envelope = await tool.handle({"action": "purge"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_ACTION_INVALID"
    assert called is False


@pytest.mark.asyncio
async def test_api_error_is_enveloped() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            409,
            json={"code": 409, "message": "角色技术名 copywriter 已存在", "errorCode": "ROLE_TAKEN"},
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {"action": "create", "role": "copywriter", "displayName": "文案", "systemPrompt": "x"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "ROLE_TAKEN"
    assert "已存在" in envelope["error"]["message"]
    assert envelope["error"]["details"]["httpStatus"] == 409


@pytest.mark.asyncio
async def test_network_error_is_enveloped() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused")

    tool = _tool(handler)
    envelope = await tool.handle({"action": "list"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "STORAGE_UNAVAILABLE"
    assert envelope["error"]["retryable"] is True
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
