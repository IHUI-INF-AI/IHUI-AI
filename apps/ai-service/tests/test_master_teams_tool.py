# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 agent_teams 工具：动作映射、字段裁剪、两段式解散、错误封闭。

钉住四件事：
1. list 解开 data.result 并把 items 原样交给模型；
2. create 只透传 schema 内字段，多余键在发 HTTP 之前丢弃；
3. dissolve 不带 confirm 时原样把预检摘要交给模型（不是错误，也不谎称已解散）；
4. API 业务错误与网络错误都收敛成结构化信封。
"""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest

from app.services.master_tools.teams import AgentTeamsTool


def _tool(handler) -> AgentTeamsTool:  # type: ignore[no-untyped-def]
    return AgentTeamsTool(
        base_url="http://test",
        transport=httpx.MockTransport(handler),
    )


@pytest.mark.asyncio
async def test_list_unwraps_items_and_drops_unknown_keys() -> None:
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
                                "id": "team-1",
                                "name": "内容组",
                                "status": "active",
                                "memberCount": 3,
                                "createdAt": "2026-12-08T00:00:00.000Z",
                            }
                        ],
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {"action": "list", "unexpected": "drop", "limit": 10},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["total"] == 2
    assert envelope["data"]["count"] == 1
    assert envelope["data"]["items"][0]["name"] == "内容组"
    assert captured == {"action": "list", "limit": 10}


@pytest.mark.asyncio
async def test_create_passes_name_only() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "create",
                    "result": {
                        "team": {"id": "team-1", "name": "内容组", "status": "active"},
                        "memberCount": 1,
                        "members": [{"memberKind": "human", "role": "lead"}],
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {"action": "create", "name": "内容组", "teamId": "ignored", "confirm": True},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["team"]["id"] == "team-1"
    # create 只认 name：teamId/confirm 属于别的动作，发 HTTP 之前裁掉。
    assert captured == {"action": "create", "name": "内容组"}


@pytest.mark.asyncio
async def test_add_and_remove_member_pass_identity() -> None:
    seen: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content)
        seen.append(payload)
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": payload["action"],
                    "result": {
                        "memberKind": payload["memberKind"],
                        "memberId": payload["memberId"],
                        "role": payload.get("role", "member"),
                        "joinedAt": "2026-12-08T00:00:00.000Z",
                    },
                },
            },
        )

    tool = _tool(handler)
    added = await tool.handle(
        {
            "action": "add_member",
            "teamId": "team-1",
            "memberKind": "agent",
            "memberId": "agent-1",
            "role": "lead",
        },
        user_id="user-1",
    )
    removed = await tool.handle(
        {
            "action": "remove_member",
            "teamId": "team-1",
            "memberKind": "agent",
            "memberId": "agent-1",
        },
        user_id="user-1",
    )

    assert added["ok"] is True
    assert added["data"]["role"] == "lead"
    assert removed["ok"] is True
    assert seen == [
        {
            "action": "add_member",
            "teamId": "team-1",
            "memberKind": "agent",
            "memberId": "agent-1",
            "role": "lead",
        },
        {
            "action": "remove_member",
            "teamId": "team-1",
            "memberKind": "agent",
            "memberId": "agent-1",
        },
    ]


@pytest.mark.asyncio
async def test_dissolve_without_confirm_returns_precheck() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "dissolve",
                    "result": {
                        "confirmRequired": True,
                        "team": {"id": "team-1", "name": "内容组", "status": "active"},
                        "memberCount": 3,
                        "summary": "将解散「内容组」，3 名成员的协作关系会结束。",
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle({"action": "dissolve", "teamId": "team-1"}, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"]["confirmRequired"] is True
    assert envelope["data"]["memberCount"] == 3
    assert "内容组" in envelope["data"]["summary"]


@pytest.mark.asyncio
async def test_api_error_is_wrapped_with_error_code() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            409,
            json={
                "code": 409,
                "message": "当前主体已属于一个 active 团队",
                "errorCode": "MEMBER_ALREADY_IN_ACTIVE_TEAM",
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle({"action": "create", "name": "内容组"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "MEMBER_ALREADY_IN_ACTIVE_TEAM"
    assert envelope["error"]["details"]["httpStatus"] == 409


@pytest.mark.asyncio
async def test_unknown_action_rejects_without_http() -> None:
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(500)

    tool = _tool(handler)
    envelope = await tool.handle({"action": "purge_all"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_ACTION_INVALID"
    assert calls == []


@pytest.mark.asyncio
async def test_list_inbox_unwraps_entries_and_drops_team_fields() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "list_inbox",
                    "result": {
                        "total": 1,
                        "entries": [
                            {
                                "id": "entry-1",
                                "kind": "message",
                                "fromMemberKind": "human",
                                "toMemberKind": "agent",
                                "text": "先搭框架",
                                "read": False,
                            }
                        ],
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {"action": "list_inbox", "teamId": "team-1", "text": "should-drop"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["count"] == 1
    assert envelope["data"]["entries"][0]["text"] == "先搭框架"
    # text 不是 list_inbox 的入参，发 HTTP 之前必须裁掉。
    assert captured == {"action": "list_inbox", "teamId": "team-1"}


@pytest.mark.asyncio
async def test_send_message_passes_recipient_and_text() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "send_message",
                    "result": {
                        "duplicated": False,
                        "entry": {"id": "entry-1", "kind": "message", "text": "开始吧"},
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {
            "action": "send_message",
            "teamId": "team-1",
            "toMemberKind": "agent",
            "toMemberId": "agent-1",
            "text": "开始吧",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["duplicated"] is False
    assert captured == {
        "action": "send_message",
        "teamId": "team-1",
        "toMemberKind": "agent",
        "toMemberId": "agent-1",
        "text": "开始吧",
    }


@pytest.mark.asyncio
async def test_handoff_fills_sha256_from_local_file(tmp_path) -> None:  # type: ignore[no-untyped-def]
    artifact = tmp_path / "weekly.md"
    artifact.write_text("周报正文", encoding="utf-8")
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "handoff",
                    "result": {"duplicated": False, "entry": {"id": "entry-1", "kind": "handoff"}},
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {
            "action": "handoff",
            "teamId": "team-1",
            "toMemberKind": "agent",
            "toMemberId": "agent-1",
            "artifactPath": str(artifact),
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert len(captured["sha256"]) == 64
    assert captured["artifactPath"] == str(artifact)


@pytest.mark.asyncio
async def test_handoff_missing_file_fails_before_http() -> None:
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(500)

    tool = _tool(handler)
    envelope = await tool.handle(
        {
            "action": "handoff",
            "teamId": "team-1",
            "toMemberKind": "agent",
            "toMemberId": "agent-1",
            "artifactPath": "C:/no/such/file.md",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "ARTIFACT_NOT_FOUND"
    assert calls == []


@pytest.mark.asyncio
async def test_discuss_passes_team_text_rounds_and_key() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "discuss",
                    "result": {
                        "duplicated": False,
                        "entry": {"id": "entry-1", "kind": "message", "text": "一起研讨增长方案"},
                        "discussion": {"state": "pending", "agents": 3, "rounds": 2},
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {
            "action": "discuss",
            "teamId": "team-1",
            "text": "一起研讨增长方案",
            "rounds": 2,
            "idempotencyKey": "master-discuss-1",
            "toMemberId": "should-be-dropped",
            "dispatch": True,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["discussion"] == {"state": "pending", "agents": 3, "rounds": 2}
    # 只带 discuss 自己的字段：收件人/派单开关等无关字段在发 HTTP 前被裁掉。
    assert captured == {
        "action": "discuss",
        "teamId": "team-1",
        "text": "一起研讨增长方案",
        "rounds": 2,
        "idempotencyKey": "master-discuss-1",
    }


def test_discuss_is_in_schema_and_description() -> None:
    from app.services.master_tools.teams import ACTION_VALUES, DESCRIPTION, INPUT_SCHEMA

    assert "discuss" in ACTION_VALUES
    assert "discuss" in INPUT_SCHEMA["properties"]["action"]["enum"]
    assert "rounds" in INPUT_SCHEMA["properties"]
    assert "discuss" in DESCRIPTION


def test_build_payload_coerces_string_rounds_and_confirm() -> None:
    """团队工具的轮数/确认开关也要接住模型回填的字符串(2026-12-20)。"""
    tool = AgentTeamsTool(base_url="http://127.0.0.1:9")
    discuss_payload = tool._build_payload(
        {"action": "discuss", "teamId": "team-1", "text": "一起讨论", "rounds": "2"}
    )
    assert discuss_payload["rounds"] == 2

    dissolve_payload = tool._build_payload(
        {"action": "dissolve", "teamId": "team-1", "confirm": "true"}
    )
    assert dissolve_payload["confirm"] is True
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
