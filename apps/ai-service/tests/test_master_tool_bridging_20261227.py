# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""2026-12-27 总管工具桥接修复：团队不存在错误语义 + 工作台智能体 definitionId。"""

from __future__ import annotations

from typing import Any

import httpx
import pytest

from app.services.master_tools.registry import AgentRegistryTool
from app.services.master_tools.teams import AgentTeamsTool
from app.services.master_tools.workspace_agents import WorkspaceAgentsTool


@pytest.mark.asyncio
async def test_agent_teams_get_missing_team_says_not_found() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            400,
            json={
                "code": 400,
                "errorCode": "VALIDATION_FAILED",
                "message": "参数 teamId 不合法",
            },
        )

    tool = AgentTeamsTool(base_url="http://test", transport=httpx.MockTransport(handler))
    envelope = await tool.handle(
        {"action": "get", "teamId": "team-not-exist-0001"}, user_id="user-1"
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "TEAM_NOT_FOUND"
    assert "没找到协作团队" in envelope["error"]["message"]
    assert "team-not-exist-0001" in envelope["error"]["message"]


@pytest.mark.asyncio
async def test_agent_teams_get_404_also_says_not_found() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            404,
            json={"code": 404, "errorCode": "NOT_FOUND", "message": "团队不存在"},
        )

    tool = AgentTeamsTool(base_url="http://test", transport=httpx.MockTransport(handler))
    envelope = await tool.handle({"action": "get", "teamId": "abc"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "TEAM_NOT_FOUND"
    assert "没找到协作团队" in envelope["error"]["message"]


@pytest.mark.asyncio
async def test_workspace_agents_list_keeps_definition_id() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "list",
                    "result": {
                        "total": 1,
                        "items": [
                            {
                                "id": "agent-1",
                                "name": "数据助手",
                                "description": "查数",
                                "status": "published",
                                "updatedAt": "2026-12-27T00:00:00.000Z",
                                "dispatchable": True,
                                "definitionName": "ws-04b81f26",
                                "definitionId": "11111111-2222-4333-8444-555555555555",
                            }
                        ],
                    },
                },
            },
        )

    tool = WorkspaceAgentsTool(base_url="http://test", transport=httpx.MockTransport(handler))
    envelope = await tool.handle({"action": "list"}, user_id="user-1")

    assert envelope["ok"] is True
    item: dict[str, Any] = envelope["data"]["items"][0]
    assert item["definitionName"] == "ws-04b81f26"
    assert item["definitionId"] == "11111111-2222-4333-8444-555555555555"
    # 原始响应里没给的字段不该被凭空补出来
    assert "id" in item and "name" in item


@pytest.mark.asyncio
async def test_registry_disable_master_alias_returns_protected_without_http() -> None:
    calls: list[int] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(1)
        return httpx.Response(500, json={"errorCode": "SHOULD_NOT_CALL", "message": "不应发请求"})

    tool = AgentRegistryTool(base_url="http://test", transport=httpx.MockTransport(handler))
    for action, expected in (("disable", "不能停用"), ("delete", "不能删除")):
        envelope = await tool.handle({"action": action, "displayName": "总管本人"}, user_id="u1")
        assert envelope["ok"] is False
        assert envelope["error"]["code"] == "AGENT_PROTECTED"
        assert "总管本人" in envelope["error"]["message"]
        assert expected in envelope["error"]["message"]
    assert calls == []
