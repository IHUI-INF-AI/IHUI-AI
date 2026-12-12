# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P3-04 agent_registry：动作映射、删除只发审批、错误封闭。"""

from __future__ import annotations

import json
import re
from typing import Any

import httpx
import pytest

from app.services.master_tools.registry import AgentRegistryTool


def _tool(handler) -> AgentRegistryTool:  # type: ignore[no-untyped-def]
    return AgentRegistryTool(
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
                        "list": [
                            {
                                "id": "def-1",
                                "name": "reviewer",
                                "displayName": "评审",
                                "scope": "system",
                                "status": "active",
                                "isDispatchable": True,
                                "version": 2,
                                "updatedAt": "2026-11-28T00:00:00.000Z",
                                "description": "不应出现在列表摘要里",
                            }
                        ],
                        "total": 11,
                        "nextCursor": None,
                    },
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {"action": "list", "limit": 5, "query": "reviewer", "unexpected": "drop"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["total"] == 11
    assert envelope["data"]["count"] == 1
    assert envelope["data"]["items"][0]["displayName"] == "评审"
    assert "name" not in envelope["data"]["items"][0]
    assert "id" not in envelope["data"]["items"][0]
    # 列表摘要必须带 description：总管答「有哪些智能体」时要能说清各自干什么。
    # 只截到 200 字（见 _LIST_DESCRIPTION_MAX），所以短描述原样回来。
    # 2026-12-12：此断言此前写的是 `not in`，与实现相反、在 HEAD 上常红，本次一并对齐。
    assert envelope["data"]["items"][0]["description"] == "不应出现在列表摘要里"
    assert captured == {"action": "list", "limit": 5, "query": "reviewer"}
    assert "requestId" in envelope["meta"]


@pytest.mark.asyncio
async def test_list_drops_guessed_mine_filter_so_builtins_are_not_hidden() -> None:
    """用户问「有哪些智能体」时模型常自行传 mine=true；不能因此只回个人定义。"""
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
                        "items": [
                            {
                                "id": "sys-1",
                                "name": "architect",
                                "displayName": "架构师",
                                "scope": "system",
                                "status": "active",
                                "isDispatchable": True,
                                "version": 1,
                            }
                        ],
                        "total": 12,
                        "nextCursor": None,
                    },
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "list", "limit": 50, "mine": True},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert "mine" not in captured
    assert captured == {"action": "list", "limit": 50}
    assert envelope["data"]["total"] == 12
    assert envelope["data"]["items"][0]["sourceLabel"] == "系统内置"
    assert envelope["data"]["items"][0]["statusLabel"] == "能用"
    assert envelope["data"]["items"][0]["dispatchLabel"] == "可派活"
    assert envelope["data"]["items"][0]["kindLabel"] == "下属智能体"
    assert envelope["data"]["dispatchableCount"] == 1
    assert envelope["data"]["masterCount"] == 0


@pytest.mark.asyncio
async def test_list_marks_master_as_resident_not_dispatchable() -> None:
    """总管本人不能写成「已停用」或算进可派活数，回答层只看中文标签。"""

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "list",
                    "result": {
                        "items": [
                            {
                                "id": "master-1",
                                "name": "master",
                                "displayName": "总管",
                                "scope": "system",
                                "status": "active",
                                "isBuiltin": True,
                                "isDispatchable": False,
                                "version": 12,
                                "description": "总管:唯一有管理权限的常驻主智能体人格(不可被派发为 worker)",
                            }
                        ],
                        "total": 1,
                    },
                },
            },
        )

    envelope = await _tool(handler).handle({"action": "list"}, user_id="user-1")

    assert envelope["ok"] is True
    item = envelope["data"]["items"][0]
    assert item["kindLabel"] == "总管本人"
    assert item["statusLabel"] == "不接派活"
    assert item["dispatchLabel"] == "不接派活"
    assert item["description"] == "负责统一调度和管理其他智能体，常驻，不接派活"
    assert envelope["data"]["dispatchableCount"] == 0
    assert envelope["data"]["masterCount"] == 1


@pytest.mark.asyncio
async def test_list_splits_colon_display_name_so_name_and_capability_do_not_repeat() -> None:
    """内置定义的 displayName 和 description 都是「名字:能力」，列表要拆开。"""

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "list",
                    "result": {
                        "items": [
                            {
                                "id": "def-1",
                                "name": "frontend-dev",
                                "displayName": "前端开发专家:React/Next.js/Tailwind",
                                "description": "前端开发专家:React/Next.js/Tailwind",
                                "scope": "system",
                                "status": "active",
                                "isBuiltin": True,
                                "isDispatchable": True,
                            }
                        ],
                        "total": 1,
                    },
                },
            },
        )

    envelope = await _tool(handler).handle({"action": "list"}, user_id="user-1")

    item = envelope["data"]["items"][0]
    assert item["displayName"] == "前端开发专家"
    assert item["inspectName"] == "前端开发专家"
    assert item["description"] == "React/Next.js/Tailwind"
    assert item["displayName"] not in item["description"]


@pytest.mark.asyncio
async def test_disable_resolves_human_name_to_id_before_action() -> None:
    """「把打卡小助手停用」只带名字时，工具层要先补 id，不能让 API 报缺少字段。"""
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body["action"] == "inspect":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": "be609cc3-abb2-4e22-941f-0e3b5a89024c",
                            "name": "daka-assistant",
                            "displayName": "打卡小助手",
                            "version": 3,
                        }
                    },
                },
            )
        return httpx.Response(200, json={"code": 0, "data": {"result": {"status": "disabled"}}})

    envelope = await _tool(handler).handle(
        {
            "action": "disable",
            "name": "daka-assistant",
            "id": "None",
            "displayName": "None",
            "description": "None",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert calls[0] == {"action": "inspect", "displayName": "daka-assistant"}
    assert calls[1]["action"] == "disable"
    assert calls[1]["id"] == "be609cc3-abb2-4e22-941f-0e3b5a89024c"
    assert calls[1]["ifVersion"] == 3
    assert "name" not in calls[1]
    assert "displayName" not in calls[1]


@pytest.mark.asyncio
async def test_enable_retries_by_name_when_model_sends_bogus_id() -> None:
    """模型会同时给中文名和一个自己编的 UUID；按 id 查不到时要用名字重解析一次。"""
    calls: list[dict[str, Any]] = []
    real_id = "be609cc3-abb2-4e22-941f-0e3b5a89024c"

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body["action"] == "inspect":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": real_id,
                            "displayName": "会议纪要助手",
                            "version": 2,
                        }
                    },
                },
            )
        if body.get("id") == "c22acb85-2771-406e-9ac5-5c7da8c6a831":
            return httpx.Response(
                404,
                json={
                    "code": 404,
                    "message": "智能体定义不存在",
                    "errorCode": "AGENT_NOT_FOUND",
                },
            )
        return httpx.Response(200, json={"code": 0, "data": {"result": {"status": "active"}}})

    envelope = await _tool(handler).handle(
        {
            "action": "enable",
            "id": "c22acb85-2771-406e-9ac5-5c7da8c6a831",
            "displayName": "会议纪要助手",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert calls[0]["action"] == "enable"
    assert calls[0]["id"] == "c22acb85-2771-406e-9ac5-5c7da8c6a831"
    assert calls[1] == {"action": "inspect", "displayName": "会议纪要助手"}
    assert calls[2] == {"action": "enable", "id": real_id, "ifVersion": 2}


@pytest.mark.asyncio
async def test_delete_fills_if_version_from_resolved_definition() -> None:
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body["action"] == "inspect":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": "be609cc3-abb2-4e22-941f-0e3b5a89024c",
                            "displayName": "打卡小助手",
                            "version": 7,
                        }
                    },
                },
            )
        return httpx.Response(200, json={"code": 0, "data": {"result": {"status": "pending"}}})

    envelope = await _tool(handler).handle(
        {"action": "delete", "displayName": "打卡小助手"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "APPROVAL_REQUIRED"
    assert calls[1] == {
        "action": "delete",
        "id": "be609cc3-abb2-4e22-941f-0e3b5a89024c",
        "ifVersion": 7,
    }


@pytest.mark.asyncio
async def test_inspect_drops_non_uuid_id_and_resolves_by_display_name() -> None:
    """列表不回 UUID 后，模型会把中文名塞进 id；不能让 uuid 校验先拦下。"""
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "action": "inspect",
                    "result": {"id": "def-1", "displayName": "前端开发专家"},
                },
            },
        )

    envelope = await _tool(handler).handle(
        {
            "action": "inspect",
            "id": "frontend-dev-expert",
            "name": "前端开发专家",
            "displayName": "前端开发专家",
            "description": "React/Next.js",
            "systemPrompt": "",
            "includeVersions": False,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert "id" not in captured
    assert captured["displayName"] == "前端开发专家"
    assert "description" not in captured
    assert "systemPrompt" not in captured
    # 回执也只出人能读的字段；id/name/version 收进 meta，不进顶层。
    assert "id" not in envelope["data"]
    assert envelope["data"]["meta"]["id"] == "def-1"
    assert envelope["data"]["displayName"] == "前端开发专家"


@pytest.mark.asyncio
async def test_list_ignores_full_schema_placeholders_so_empty_name_does_not_fail() -> None:
    """真实对话复现：模型按完整 schema 回填 id/name/displayName 等占位值。

    这些空串/全零 UUID 对 list 没有意义，若原样转发会被注册表 ops 判成
    「参数 name 不合法」「参数 id 不合法」，导致三套来源全失败。
    """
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
                    "result": {"items": [{"id": "def-1", "name": "daka-assistant"}], "total": 1},
                },
            },
        )

    envelope = await _tool(handler).handle(
        {
            "action": "list",
            "id": "00000000-0000-0000-0000-000000000000",
            "name": "",
            "displayName": "",
            "description": "",
            "scope": "personal",
            "role": "",
            "systemPrompt": "",
            "model": "",
            "temperature": 0,
            "tools": [],
            "skills": [],
            "permissions": {},
            "metadata": {},
            "limit": 50,
            "mine": True,
            "query": "None",
            "cursor": "None",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert captured == {"action": "list", "limit": 50}
    assert envelope["data"]["total"] == 1


@pytest.mark.asyncio
async def test_delete_returns_approval_required_not_success() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            202,
            json={
                "code": 0,
                "message": "success",
                "data": {
                    "action": "delete",
                    "result": {"id": "appr-1", "status": "pending", "impactHash": "sha256:x"},
                },
            },
        )

    tool = _tool(handler)
    envelope = await tool.handle(
        {"action": "delete", "id": "def-1", "precheckToken": "pc_token"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "APPROVAL_REQUIRED"
    assert envelope["error"]["details"]["approvalId"] == "appr-1"


@pytest.mark.asyncio
async def test_api_error_is_wrapped() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            403,
            json={"code": 403, "message": "无权", "errorCode": "AGENT_FORBIDDEN"},
        )

    envelope = await _tool(handler).handle({"action": "create", "name": "x"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_FORBIDDEN"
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
async def test_unknown_action_is_rejected_before_http() -> None:
    calls = 0

    def handler(_request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(200, json={"code": 0, "data": {"result": None}})

    envelope = await _tool(handler).handle({"action": "purge"}, user_id="user-1")

    assert calls == 0
    assert envelope["error"]["code"] == "AGENT_ACTION_INVALID"


@pytest.mark.asyncio
async def test_create_fills_required_fields_for_chinese_display_name() -> None:
    """模型把中文塞进 name、漏 scope/systemPrompt 时工具层补齐 —— 用户说一句话就能建好。"""
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": {"action": "create", "result": {"id": "def-9", "name": captured["name"]}},
            },
        )

    envelope = await _tool(handler).handle(
        {
            "action": "create",
            "name": "打卡小助手",
            "description": "每天提醒我打卡",
            "model": "gpt-4o-mini",
            # 模型实测会顺带塞这两个 create 用不到的字段；注册表严格校验会
            # 直接判「参数 ifVersion / teamId 不合法」，整条创建被打回。
            "ifVersion": 3,
            "teamId": "not-a-uuid",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert "ifVersion" not in captured
    assert "teamId" not in captured
    assert "model" not in captured
    assert captured["displayName"] == "打卡小助手"
    assert re.match(r"^[a-z0-9][a-z0-9_-]{0,31}$", captured["name"])
    assert captured["scope"] == "personal"
    assert captured["isDispatchable"] is True
    assert "打卡小助手" in captured["systemPrompt"]
    assert "每天提醒我打卡" in captured["systemPrompt"]
    # 创建回执连 meta 都不给：模型实测会把「定义 id」抄进答复。
    # 后续 update/rollback 已支持中文名解析（_fill_identity），不需要 id。
    assert "id" not in envelope["data"]
    assert "meta" not in envelope["data"]


@pytest.mark.asyncio
async def test_create_keeps_explicit_valid_fields() -> None:
    """除机器名外的合法字段一律不动；机器名由显示名生成，防止模型抄进答复。"""
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content))
        return httpx.Response(
            200,
            json={"code": 0, "message": "success", "data": {"action": "create", "result": {}}},
        )

    await _tool(handler).handle(
        {
            "action": "create",
            "name": "checkin-helper",
            "displayName": "打卡小助手",
            "scope": "team",
            "teamId": "123e4567-e89b-12d3-a456-426614174000",
            "systemPrompt": "你是打卡小助手。每天早上九点提醒一次。",
            "isDispatchable": False,
        },
        user_id="user-1",
    )

    assert captured["name"] != "checkin-helper"
    assert re.match(r"^[a-z0-9][a-z0-9_-]{0,31}$", captured["name"])
    assert captured["displayName"] == "打卡小助手"
    assert captured["scope"] == "team"
    assert captured["teamId"] == "123e4567-e89b-12d3-a456-426614174000"
    assert captured["systemPrompt"] == "你是打卡小助手。每天早上九点提醒一次。"
    assert captured["isDispatchable"] is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
