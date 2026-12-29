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
            if body.get("id") == "c22acb85-2771-406e-9ac5-5c7da8c6a831":
                return httpx.Response(
                    404,
                    json={"code": 404, "message": "智能体定义不存在", "errorCode": "AGENT_NOT_FOUND"},
                )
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
    assert calls[0] == {"action": "inspect", "id": "c22acb85-2771-406e-9ac5-5c7da8c6a831"}
    assert calls[1]["action"] == "enable"
    assert calls[1]["id"] == "c22acb85-2771-406e-9ac5-5c7da8c6a831"
    assert calls[2] == {"action": "inspect", "displayName": "会议纪要助手"}
    assert calls[3] == {"action": "enable", "id": real_id, "ifVersion": 2}


@pytest.mark.asyncio
async def test_disable_fills_if_version_when_model_gives_id_only() -> None:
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
                    "data": {"result": {"id": real_id, "displayName": "打卡小助手", "version": 5}},
                },
            )
        if body["action"] == "disable":
            assert body["ifVersion"] == 5
            return httpx.Response(
                200,
                json={"code": 0, "data": {"result": {"id": real_id, "status": "disabled", "version": 6}}},
            )
        raise AssertionError(f"意外动作 {body['action']}")

    envelope = await _tool(handler).handle({"action": "disable", "id": real_id}, user_id="user-1")

    assert envelope["ok"] is True
    assert envelope["data"]["statusLabel"] == "已停用"
    assert calls == [
        {"action": "inspect", "id": real_id},
        {"action": "disable", "id": real_id, "ifVersion": 5},
    ]


@pytest.mark.asyncio
async def test_delete_retries_by_name_and_auto_prechecks_when_model_sends_bogus_id() -> None:
    """删除同样可能在预检阶段发现假 UUID：要用名字重解析，再自动预检并只发起审批。"""
    calls: list[dict[str, Any]] = []
    real_id = "be609cc3-abb2-4e22-941f-0e3b5a89024c"
    bogus_id = "c22acb85-2771-406e-9ac5-5c7da8c6a831"

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body.get("id") == bogus_id:
            return httpx.Response(
                404,
                json={"code": 404, "message": "智能体定义不存在", "errorCode": "AGENT_NOT_FOUND"},
            )
        if body["action"] == "inspect":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {"result": {"id": real_id, "displayName": "会议纪要助手", "version": 2}},
                },
            )
        if body["action"] == "precheck_delete":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "definitionId": real_id,
                            "blocking": [],
                            "warnings": [],
                            "precheckToken": "pc_retry_delete_token_123456",
                        }
                    },
                },
            )
        if body["action"] == "delete":
            return httpx.Response(
                202,
                json={"code": 0, "data": {"action": "delete", "result": {"id": "appr-2", "status": "pending"}}},
            )
        raise AssertionError(f"意外动作 {body['action']}")

    envelope = await _tool(handler).handle(
        {"action": "delete", "id": bogus_id, "displayName": "会议纪要助手"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "APPROVAL_REQUIRED"
    assert envelope["error"]["details"]["approvalId"] == "appr-2"
    assert calls == [
        {"action": "precheck_delete", "id": bogus_id},
        {"action": "inspect", "displayName": "会议纪要助手"},
        {"action": "precheck_delete", "id": real_id},
        {"action": "delete", "id": real_id, "ifVersion": 2, "precheckToken": "pc_retry_delete_token_123456"},
    ]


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
        if body["action"] == "precheck_delete":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "definitionId": body["id"],
                            "blocking": [],
                            "warnings": [],
                            "precheckToken": "pc_single_delete_token_123456",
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
    assert calls[1] == {"action": "precheck_delete", "id": "be609cc3-abb2-4e22-941f-0e3b5a89024c"}
    assert calls[2] == {
        "action": "delete",
        "id": "be609cc3-abb2-4e22-941f-0e3b5a89024c",
        "ifVersion": 7,
        "precheckToken": "pc_single_delete_token_123456",
    }


@pytest.mark.asyncio
async def test_single_delete_stops_on_precheck_blocking_without_requesting_approval() -> None:
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body["action"] == "precheck_delete":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "definitionId": body["id"],
                            "blocking": [{"domain": "runs", "ids": ["run-1"], "message": "先停掉正在运行的派单"}],
                            "warnings": [],
                            "precheckToken": "pc_unused_token_1234567890",
                        }
                    },
                },
            )
        raise AssertionError(f"不应继续调用 {body['action']}")

    envelope = await _tool(handler).handle(
        {"action": "delete", "id": "be609cc3-abb2-4e22-941f-0e3b5a89024c", "ifVersion": 7},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_DELETE_BLOCKED"
    assert envelope["error"]["details"]["blocking"][0]["domain"] == "runs"
    assert calls == [{"action": "precheck_delete", "id": "be609cc3-abb2-4e22-941f-0e3b5a89024c"}]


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


@pytest.mark.asyncio
async def test_batch_disables_multiple_agents_by_name_and_summarizes() -> None:
    """批量停用：每个条目各按 displayName 解析 id/版本，逐项回执并汇总。"""
    calls: list[dict[str, Any]] = []
    lookup = {
        "打卡小助手": ("11111111-1111-4111-8111-111111111111", "daka-assistant", 3),
        "会议纪要助手": ("22222222-2222-4222-8222-222222222222", "meeting-helper", 5),
    }

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body["action"] == "inspect":
            agent_id, name, version = lookup[body["displayName"]]
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": agent_id,
                            "name": name,
                            "displayName": body["displayName"],
                            "version": version,
                        }
                    },
                },
            )
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "result": {
                        "id": body["id"],
                        "status": "disabled",
                        "version": int(body["ifVersion"]) + 1,
                    }
                },
            },
        )

    envelope = await _tool(handler).handle(
        {
            "action": "batch",
            # 顶层占位字段（模型按完整 schema 回填）不得带进任何一条 ops 请求。
            "id": "None",
            "displayName": "None",
            "limit": 0,
            "items": [
                {"action": "disable", "displayName": "打卡小助手"},
                {"action": "disable", "displayName": "会议纪要助手"},
            ],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["action"] == "batch"
    data = envelope["data"]
    assert data["total"] == 2
    assert data["succeeded"] == 2
    assert data["pendingApproval"] == 0
    assert data["failed"] == 0
    assert [item["status"] for item in data["items"]] == ["done", "done"]
    assert all(item["ok"] is True for item in data["items"])
    assert data["items"][0]["target"] == "打卡小助手"
    assert data["items"][0]["result"] == {"statusLabel": "已停用", "version": 4}
    assert data["items"][1]["result"] == {"statusLabel": "已停用", "version": 6}
    # 每条先 inspect 解析身份，再带着 id + 当前版本发 disable；绝不回传顶层占位字段。
    assert calls[0] == {"action": "inspect", "displayName": "打卡小助手"}
    assert calls[1] == {
        "action": "disable",
        "id": "11111111-1111-4111-8111-111111111111",
        "ifVersion": 3,
    }
    assert calls[2] == {"action": "inspect", "displayName": "会议纪要助手"}
    assert calls[3] == {
        "action": "disable",
        "id": "22222222-2222-4222-8222-222222222222",
        "ifVersion": 5,
    }
    assert all("items" not in call and "limit" not in call for call in calls)


@pytest.mark.asyncio
async def test_batch_isolates_failures_and_continues_remaining_items() -> None:
    """某一项查不到/子动作不合法只记该项失败，后面条目照常执行并如实计数。"""
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body["action"] == "inspect":
            if body["displayName"] == "查无此名":
                return httpx.Response(
                    404,
                    json={"code": 404, "message": "智能体定义不存在", "errorCode": "AGENT_NOT_FOUND"},
                )
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": "33333333-3333-4333-8333-333333333333",
                            "displayName": body["displayName"],
                            "version": 2,
                        }
                    },
                },
            )
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "result": {
                        "id": "33333333-3333-4333-8333-333333333333",
                        "status": "active" if body["action"] == "enable" else "disabled",
                        "version": 3,
                    }
                },
            },
        )

    envelope = await _tool(handler).handle(
        {
            "action": "batch",
            "items": [
                {"action": "disable", "displayName": "打卡小助手"},
                {"action": "disable", "displayName": "查无此名"},
                {"action": "create", "displayName": "不该在批量里建"},
                {"action": "enable", "displayName": "会议纪要助手"},
            ],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    data = envelope["data"]
    assert data["total"] == 4
    assert data["succeeded"] == 2
    assert data["pendingApproval"] == 0
    assert data["failed"] == 2
    by_index = {item["index"]: item for item in data["items"]}
    assert [by_index[i]["status"] for i in range(4)] == ["done", "failed", "failed", "done"]
    assert by_index[0]["result"] == {"statusLabel": "已停用", "version": 3}
    assert by_index[1]["target"] == "查无此名"
    assert by_index[1]["ok"] is False
    assert by_index[1]["error"]["code"] == "AGENT_NOT_FOUND"
    assert by_index[2]["action"] == "create"
    assert by_index[2]["ok"] is False
    assert by_index[2]["error"]["code"] == "AGENT_ACTION_INVALID"
    assert by_index[3]["result"] == {"statusLabel": "能用", "version": 3}
    # 非法子动作不产生 HTTP 调用；失败的那只不挡后面的条目。
    assert not any(call.get("action") == "create" for call in calls)
    assert any(call.get("action") == "enable" for call in calls)


@pytest.mark.asyncio
async def test_batch_delete_auto_prechecks_and_reports_pending_approval_per_item() -> None:
    """批量删除：没带 precheckToken 时逐只自动预检；能删的逐只生成审批，有阻断项的记失败。"""
    calls: list[dict[str, Any]] = []
    ids = {
        "打卡小助手": "44444444-4444-4444-8444-444444444444",
        "有阻断的助手": "55555555-5555-4555-8555-555555555555",
    }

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
                            "id": ids[body["displayName"]],
                            "displayName": body["displayName"],
                            "version": 1,
                        }
                    },
                },
            )
        if body["action"] == "precheck_delete":
            if body["id"] == ids["有阻断的助手"]:
                result = {
                    "definitionId": body["id"],
                    "blocking": [{"domain": "runs", "ids": ["run-1"], "message": "先 stop 或等待运行结束"}],
                    "warnings": [],
                    "precheckToken": "pc_should_not_be_used_123456",
                }
            else:
                result = {
                    "definitionId": body["id"],
                    "blocking": [],
                    "warnings": [],
                    "precheckToken": "pc_token_for_daka_1234567890",
                    "impactHash": "sha256:impact-1",
                    "expiresAt": "2026-12-18T12:00:00.000Z",
                }
            return httpx.Response(200, json={"code": 0, "data": {"result": result}})
        if body["action"] == "delete":
            assert body["precheckToken"] == "pc_token_for_daka_1234567890"
            return httpx.Response(
                202,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "id": "appr-1",
                            "status": "pending",
                            "impactHash": "sha256:impact-1",
                            "expiresAt": "2026-12-18T12:00:00.000Z",
                        }
                    },
                },
            )
        raise AssertionError(f"unexpected action: {body['action']}")

    envelope = await _tool(handler).handle(
        {
            "action": "batch",
            "items": [
                {"action": "delete", "displayName": "打卡小助手"},
                {"action": "delete", "displayName": "有阻断的助手"},
            ],
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    data = envelope["data"]
    assert data["total"] == 2
    assert data["succeeded"] == 0
    assert data["pendingApproval"] == 1
    assert data["failed"] == 1
    first, second = data["items"]
    assert first["status"] == "pending_approval"
    assert first["ok"] is False
    assert first["target"] == "打卡小助手"
    assert first["approvalId"] == "appr-1"
    assert first["error"]["code"] == "APPROVAL_REQUIRED"
    assert second["status"] == "failed"
    assert second["ok"] is False
    assert second["target"] == "有阻断的助手"
    assert second["error"]["code"] == "AGENT_DELETE_BLOCKED"
    assert second["error"]["details"]["blocking"][0]["domain"] == "runs"
    delete_calls = [call for call in calls if call["action"] == "delete"]
    assert len(delete_calls) == 1
    assert delete_calls[0]["id"] == ids["打卡小助手"]
    # 两个目标都先自动预检过；有阻断项的那只没有走到 delete。
    precheck_calls = [call for call in calls if call["action"] == "precheck_delete"]
    assert [call["id"] for call in precheck_calls] == [ids["打卡小助手"], ids["有阻断的助手"]]


@pytest.mark.asyncio
async def test_batch_validates_input_shape_size_and_nested_batch() -> None:
    """空 items、超上限、坏 JSON、非对象项、嵌套 batch 都要被拦住或逐项记失败。"""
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
                            "id": "66666666-6666-4666-8666-666666666666",
                            "displayName": "打卡小助手",
                            "version": 1,
                        }
                    },
                },
            )
        return httpx.Response(
            200,
            json={"code": 0, "data": {"result": {"id": "66666666-6666-4666-8666-666666666666", "status": "disabled"}}},
        )

    tool = _tool(handler)
    for bad_args in (
        {"action": "batch"},
        {"action": "batch", "items": []},
        {"action": "batch", "items": "not-json"},
        {"action": "batch", "items": json.dumps({"action": "disable"})},
    ):
        envelope = await tool.handle(bad_args, user_id="user-1")
        assert envelope["ok"] is False
        assert envelope["error"]["code"] == "AGENT_BATCH_INPUT_INVALID"
    assert calls == []

    too_many = await tool.handle(
        {"action": "batch", "items": [{"action": "disable", "id": "66666666-6666-4666-8666-666666666666"}] * 21},
        user_id="user-1",
    )
    assert too_many["ok"] is False
    assert too_many["error"]["code"] == "AGENT_BATCH_INPUT_INVALID"
    assert "20" in too_many["error"]["message"]
    assert calls == []

    # 嵌套 batch / 非对象项不炸整批，只记该项失败。
    nested = await tool.handle(
        {
            "action": "batch",
            "items": [
                {"action": "batch", "items": [{"action": "disable", "displayName": "打卡小助手"}]},
                "不是对象",
                {"action": "disable", "displayName": "打卡小助手"},
            ],
        },
        user_id="user-1",
    )
    assert nested["ok"] is True
    data = nested["data"]
    assert data["succeeded"] == 1
    assert data["failed"] == 2
    assert data["items"][0]["error"]["code"] == "AGENT_ACTION_INVALID"
    assert data["items"][1]["error"]["code"] == "AGENT_BATCH_INPUT_INVALID"
    assert data["items"][2]["status"] == "done"
    assert [call["action"] for call in calls] == ["inspect", "disable"]

    # 模型把 items 写成 JSON 字符串时也能还原执行。
    calls.clear()
    as_string = await tool.handle(
        {
            "action": "batch",
            "items": json.dumps([{"action": "disable", "displayName": "打卡小助手"}]),
        },
        user_id="user-1",
    )
    assert as_string["ok"] is True
    assert as_string["data"]["succeeded"] == 1
    assert [call["action"] for call in calls] == ["inspect", "disable"]


@pytest.mark.asyncio
async def test_rollback_fills_current_and_previous_version_when_model_omits_versions() -> None:
    calls: list[dict[str, Any]] = []
    real_id = "d04e1b47-60f9-4a7e-8d2e-aac93f78b913"

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body["action"] == "inspect":
            assert body.get("includeVersions") is True
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "definition": {"id": real_id, "displayName": "周报助手", "version": 3},
                            "versions": [{"version": 3}, {"version": 2}, {"version": 1}],
                        }
                    },
                },
            )
        if body["action"] == "rollback":
            assert body["id"] == real_id
            assert body["ifVersion"] == 3
            assert body["targetVersion"] == 2
            return httpx.Response(
                200,
                json={"code": 0, "data": {"result": {"id": real_id, "version": 4}}},
            )
        raise AssertionError(f"意外动作 {body['action']}")

    envelope = await _tool(handler).handle(
        {"action": "rollback", "id": real_id}, user_id="user-1"
    )

    assert envelope["ok"] is True
    assert calls == [
        {"action": "inspect", "id": real_id, "includeVersions": True},
        {"action": "rollback", "id": real_id, "ifVersion": 3, "targetVersion": 2},
    ]


@pytest.mark.asyncio
async def test_rollback_reports_clearly_when_no_previous_version_exists() -> None:
    calls: list[dict[str, Any]] = []
    real_id = "55b4d240-1f2a-4d1f-a70b-cdd1d83f4f90"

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
                            "definition": {"id": real_id, "version": 1},
                            "versions": [{"version": 1}],
                        }
                    },
                },
            )
        raise AssertionError(f"不应调用 {body['action']}")

    envelope = await _tool(handler).handle(
        {"action": "rollback", "id": real_id}, user_id="user-1"
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_ROLLBACK_NO_PREVIOUS"
    assert calls == [{"action": "inspect", "id": real_id, "includeVersions": True}]


@pytest.mark.asyncio
async def test_inspect_include_versions_keeps_version_history_in_result() -> None:
    calls: list[dict[str, Any]] = []
    real_id = "e34e7de4-9ba3-4a58-a9b3-c1394d3600ab"

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        assert body == {"action": "inspect", "id": real_id, "includeVersions": True}
        return httpx.Response(
            200,
            json={
                "code": 0,
                "data": {
                    "result": {
                        "definition": {
                            "id": real_id,
                            "name": "weekly",
                            "displayName": "周报助手",
                            "version": 3,
                            "status": "active",
                            "systemPrompt": "整理周报",
                        },
                        "versions": [
                            {
                                "version": 3,
                                "changeKind": "update",
                                "changeSummary": "调整提示词",
                                "createdAt": "2026-12-20T08:00:00.000Z",
                                "actorUserId": "should-not-leak",
                            },
                            {
                                "version": 2,
                                "changeKind": "update",
                                "changeSummary": "补模型",
                                "createdAt": "2026-12-19T08:00:00.000Z",
                            },
                        ],
                    }
                },
            },
        )

    envelope = await _tool(handler).handle(
        {"action": "inspect", "id": real_id, "includeVersions": True}, user_id="user-1"
    )

    assert envelope["ok"] is True, envelope
    assert calls == [{"action": "inspect", "id": real_id, "includeVersions": True}]
    assert envelope["data"]["meta"]["version"] == 3
    versions = envelope["data"]["versions"]
    assert [item["version"] for item in versions] == [3, 2]
    assert versions[0]["changeSummary"] == "调整提示词"
    assert versions[1]["createdAt"] == "2026-12-19T08:00:00.000Z"
    assert all("actorUserId" not in item for item in versions)
    assert "版本" in envelope["data"]["versionsNote"]


@pytest.mark.asyncio
async def test_precheck_delete_builtin_role_returns_success_blocked_report() -> None:
    """本地注册表缺内置定义时，按中文名预检内置角色要回成功阻断报告，不能报找不到。"""
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        # 模拟数据库里没有该内置定义：inspect 按中文名 404
        return httpx.Response(
            404,
            json={"code": 404, "errorCode": "AGENT_NOT_FOUND", "message": "没有找到「前端开发专家」这个智能体"},
        )

    envelope = await _tool(handler).handle(
        {"action": "precheck_delete", "displayName": "前端开发专家"}, user_id="u1"
    )

    assert envelope["ok"] is True, envelope
    data = envelope["data"]
    assert data["canDelete"] is False
    assert data["protected"] is True
    assert data["blocking"][0]["domain"] == "builtin"
    assert "内置" in data["blocking"][0]["message"]
    assert "前端开发专家" in data["summary"]
    assert calls == [{"action": "inspect", "displayName": "前端开发专家"}]


@pytest.mark.asyncio
async def test_precheck_delete_builtin_api_protection_is_reported_as_blocked() -> None:
    """API 对内置定义直接回 AGENT_PROTECTED 时，工具把它归一成预检阻断报告（ok=true）。"""
    builtin_id = "77777777-7777-4777-8777-777777777777"
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append(body)
        if body["action"] == "inspect":
            return httpx.Response(
                200,
                json={"code": 0, "data": {"result": {"id": builtin_id, "displayName": "前端开发专家", "version": 1}}},
            )
        if body["action"] == "precheck_delete":
            return httpx.Response(
                403,
                json={"code": 403, "errorCode": "AGENT_PROTECTED", "message": "内置定义不能删除"},
            )
        raise AssertionError(f"unexpected {body}")

    envelope = await _tool(handler).handle(
        {"action": "precheck_delete", "displayName": "前端开发专家"}, user_id="u1"
    )

    assert envelope["ok"] is True, envelope
    assert envelope["data"]["protected"] is True
    assert envelope["data"]["canDelete"] is False
    assert "内置" in envelope["data"]["summary"]
    assert calls == [
        {"action": "inspect", "displayName": "前端开发专家"},
        {"action": "precheck_delete", "id": builtin_id, "ifVersion": 1},
    ]


@pytest.mark.asyncio
async def test_delete_builtin_role_stays_protected_error_without_db_definition() -> None:
    """直接删内置角色仍按失败回执拦截，不能假装成功或生成审批。"""
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(json.loads(request.content))
        return httpx.Response(404, json={"code": 404, "errorCode": "AGENT_NOT_FOUND", "message": "没有找到"})

    envelope = await _tool(handler).handle(
        {"action": "delete", "displayName": "前端开发专家"}, user_id="u1"
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "AGENT_PROTECTED"
    assert "内置" in envelope["error"]["message"]
    assert calls == [{"action": "inspect", "displayName": "前端开发专家"}]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
