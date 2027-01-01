# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


from __future__ import annotations

import asyncio
import json
import uuid
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.services import master_undo
from app.services.master_tools.registry import AgentRegistryTool
from app.services.master_tools.schedule import master_schedule_tool
from app.services.master_tools.undo import MasterUndoTool, master_undo_tool


def _sid(prefix: str) -> str:
    return f"test-undo-{prefix}-{uuid.uuid4().hex[:8]}"


async def test_record_registry_update_creates_rollback_undo() -> None:
    sid = _sid("update")
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "update", "id": "agent-1", "ifVersion": 2, "displayName": "小助手"},
        result={"definition": {"id": "agent-1", "version": 3, "displayName": "小助手"}},
    )
    entries = await master_undo.load_entries("u1", sid)
    assert len(entries) == 1
    entry = entries[0]
    assert entry["id"].startswith("undo_")
    assert entry["tool"] == "agent_registry"
    assert entry["action"] == "update"
    assert entry["targetId"] == "agent-1"
    assert entry["targetName"] == "小助手"
    assert entry["undoable"] is True
    assert entry["undone"] is False
    assert entry["undo"] == {
        "tool": "agent_registry",
        "action": "rollback",
        "args": {"id": "agent-1", "targetVersion": 2, "ifVersion": 3},
    }
    assert "第 3 版" in entry["summary"]


async def test_record_enable_disable_and_rollback_inverses() -> None:
    sid = _sid("flip")
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "disable", "id": "agent-2", "ifVersion": 3, "displayName": "打卡助手"},
        result={"status": "disabled", "version": 4},
    )
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "enable", "id": "agent-2", "ifVersion": 4, "displayName": "打卡助手"},
        result={"status": "active", "version": 5},
    )
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "rollback", "id": "agent-2", "ifVersion": 5, "displayName": "打卡助手"},
        result={"definition": {"id": "agent-2", "version": 6, "displayName": "打卡助手"}},
    )
    entries = await master_undo.load_entries("u1", sid)
    assert [entry["action"] for entry in entries] == ["disable", "enable", "rollback"]
    assert entries[0]["undo"] == {
        "tool": "agent_registry",
        "action": "enable",
        "args": {"id": "agent-2", "ifVersion": 4},
    }
    assert entries[1]["undo"] == {
        "tool": "agent_registry",
        "action": "disable",
        "args": {"id": "agent-2", "ifVersion": 5},
    }
    assert entries[2]["undo"] == {
        "tool": "agent_registry",
        "action": "rollback",
        "args": {"id": "agent-2", "targetVersion": 5, "ifVersion": 6},
    }
    assert "启用了" in entries[1]["summary"]
    assert "停用了" in entries[0]["summary"]


async def test_record_delete_creates_restore_undo_after_approval(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """审批删除发起时记台账；审批通过后撤回走 agent_registry.restore，不再报版本冲突。"""
    from app.services.master_tools import registry as registry_module

    sid = _sid("delete")
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "delete", "id": "agent-del", "ifVersion": 4, "displayName": "待删助手"},
        result={"approvalId": "appr-1", "status": "pending"},
    )
    entries = await master_undo.load_entries("u1", sid)
    assert len(entries) == 1
    entry = entries[0]
    assert entry["action"] == "delete"
    assert entry["targetName"] == "待删助手"
    assert entry["undoable"] is True
    assert entry["undo"] == {
        "tool": "agent_registry",
        "action": "restore",
        "args": {"id": "agent-del"},
    }
    listed = await master_undo.list_changes("u1", sid)
    assert [item["action"] for item in listed] == ["delete"]

    calls: list[dict[str, Any]] = []

    async def _fake_handle(
        arguments: dict[str, Any], *, user_id: str, session_id: str | None = None
    ) -> dict[str, Any]:
        calls.append(arguments)
        return {"ok": True, "data": {"id": "agent-del", "status": "active", "version": 6}}

    monkeypatch.setattr(registry_module.agent_registry_tool, "handle", _fake_handle)
    result = await master_undo.apply_undo("u1", sid)
    assert result["ok"] is True
    assert result["change"]["undone"] is True
    assert "删除了「待删助手」" in result["message"]
    assert calls == [{"action": "restore", "id": "agent-del"}]


async def test_no_record_without_session_or_for_non_undoable_actions() -> None:
    sid = _sid("none")
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=None,
        payload={"action": "update", "id": "agent-1", "ifVersion": 2},
        result={"definition": {"id": "agent-1", "version": 3}},
    )
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "inspect", "id": "agent-1", "ifVersion": 3},
        result={"status": "active"},
    )
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "list"},
        result={"items": []},
    )
    assert await master_undo.load_entries("u1", sid) == []


async def test_record_update_without_before_version_is_not_undoable() -> None:
    sid = _sid("nobefore")
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "update", "id": "agent-3", "displayName": "无版本助手"},
        result={"definition": {"id": "agent-3", "version": 2}},
    )
    entries = await master_undo.load_entries("u1", sid)
    assert len(entries) == 1
    assert entries[0]["undoable"] is False
    assert await master_undo.list_changes("u1", sid) == []


async def test_apply_undo_calls_registry_rollback_then_nothing_left(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.master_tools import registry as registry_module

    sid = _sid("apply")
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "update", "id": "agent-1", "ifVersion": 2, "displayName": "小助手"},
        result={"definition": {"id": "agent-1", "version": 3, "displayName": "小助手"}},
    )
    calls: list[dict[str, Any]] = []

    async def _fake_handle(
        arguments: dict[str, Any], *, user_id: str, session_id: str | None = None
    ) -> dict[str, Any]:
        calls.append({"arguments": arguments, "user_id": user_id, "session_id": session_id})
        return {"ok": True, "action": "rollback", "data": {"statusLabel": "能用"}}

    monkeypatch.setattr(registry_module.agent_registry_tool, "handle", _fake_handle)
    result = await master_undo.apply_undo("u1", sid)
    assert result["ok"] is True
    assert result["message"].startswith("已撤回：")
    assert result["change"]["undone"] is True
    assert result["change"]["undoneAt"]
    assert calls == [
        {
            "arguments": {
                "action": "rollback",
                "id": "agent-1",
                "targetVersion": 2,
                "ifVersion": 3,
            },
            "user_id": "u1",
            "session_id": None,
        }
    ]
    entries = await master_undo.load_entries("u1", sid)
    assert len(entries) == 1
    assert entries[0]["undone"] is True
    second = await master_undo.apply_undo("u1", sid)
    assert second["ok"] is False
    assert second["code"] == "NOTHING_TO_UNDO"


async def test_apply_undo_failure_is_reported_and_not_marked_undone(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.master_tools import registry as registry_module

    sid = _sid("fail")
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "disable", "id": "agent-2", "ifVersion": 3, "displayName": "打卡助手"},
        result={"status": "disabled", "version": 4},
    )

    async def _fail_handle(
        arguments: dict[str, Any], *, user_id: str, session_id: str | None = None
    ) -> dict[str, Any]:
        return {
            "ok": False,
            "error": {
                "code": "AGENT_VERSION_CONFLICT",
                "message": "版本对不上，已被别人改过",
                "suggestion": "先 inspect 看最新版本",
            },
        }

    monkeypatch.setattr(registry_module.agent_registry_tool, "handle", _fail_handle)
    result = await master_undo.apply_undo("u1", sid)
    assert result["ok"] is False
    assert result["code"] == "AGENT_VERSION_CONFLICT"
    assert "版本对不上" in result["message"]
    assert result["error"]["suggestion"] == "先 inspect 看最新版本"
    entries = await master_undo.load_entries("u1", sid)
    assert entries[0]["undone"] is False
    # 还能再试：没标成已撤回
    again = await master_undo.apply_undo("u1", sid)
    assert again["ok"] is False
    assert again["code"] == "AGENT_VERSION_CONFLICT"


async def test_apply_undo_supports_change_id_and_rejects_unknown(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.master_tools import registry as registry_module

    sid = _sid("changeid")
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "disable", "id": "agent-1", "ifVersion": 1, "displayName": "甲"},
        result={"status": "disabled", "version": 2},
    )
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "disable", "id": "agent-2", "ifVersion": 5, "displayName": "乙"},
        result={"status": "disabled", "version": 6},
    )
    entries = await master_undo.load_entries("u1", sid)
    first_id = entries[0]["id"]
    calls: list[dict[str, Any]] = []

    async def _fake_handle(
        arguments: dict[str, Any], *, user_id: str, session_id: str | None = None
    ) -> dict[str, Any]:
        calls.append(arguments)
        return {"ok": True, "data": {}}

    monkeypatch.setattr(registry_module.agent_registry_tool, "handle", _fake_handle)
    wrong = await master_undo.apply_undo("u1", sid, change_id="undo_not_exist")
    assert wrong["ok"] is False
    assert wrong["code"] == "CHANGE_NOT_FOUND"
    picked = await master_undo.apply_undo("u1", sid, change_id=first_id)
    assert picked["ok"] is True
    assert calls == [{"action": "enable", "id": "agent-1", "ifVersion": 2}]
    again = await master_undo.apply_undo("u1", sid, change_id=first_id)
    assert again["ok"] is False
    assert again["code"] == "CHANGE_ALREADY_UNDONE"
    # 不指定时撤的是剩下那条（乙）
    rest = await master_undo.apply_undo("u1", sid)
    assert rest["ok"] is True
    assert calls[-1] == {"action": "enable", "id": "agent-2", "ifVersion": 6}


async def test_schedule_create_records_cancel_undo(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.master_tools import schedule as schedule_module

    sid = _sid("sched")
    await master_undo.record_schedule_create(
        user_id="u1",
        session_id=sid,
        payload={"title": "每天九点喝水提醒"},
        result={"ok": True, "task_id": "task-1", "next_run_at": "2026-12-28T09:00:00+08:00"},
    )
    entries = await master_undo.load_entries("u1", sid)
    assert len(entries) == 1
    assert entries[0]["tool"] == "master_schedule"
    assert entries[0]["undo"] == {
        "tool": "master_schedule",
        "action": "cancel",
        "args": {"taskId": "task-1"},
    }
    calls: list[dict[str, Any]] = []

    async def _fake_handle(
        arguments: dict[str, Any], *, user_id: str, session_id: str | None = None
    ) -> dict[str, Any]:
        calls.append(arguments)
        return {"ok": True, "data": {"cancelled": True}}

    monkeypatch.setattr(schedule_module.master_schedule_tool, "handle", _fake_handle)
    result = await master_undo.apply_undo("u1", sid)
    assert result["ok"] is True
    assert calls == [{"action": "cancel", "taskId": "task-1", "confirm": True}]


async def test_master_undo_tool_list_and_undo_envelopes(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.master_tools import registry as registry_module

    sid = _sid("tool")
    tool = MasterUndoTool()
    bad = await tool.handle({"action": "drop"}, user_id="u1", session_id=sid)
    assert bad["ok"] is False
    assert bad["error"]["code"] == "UNDO_ACTION_INVALID"
    no_session = await tool.handle({"action": "undo"}, user_id="u1", session_id=None)
    assert no_session["ok"] is False
    assert no_session["error"]["code"] == "SESSION_REQUIRED"
    empty = await tool.handle({"action": "undo"}, user_id="u1", session_id=sid)
    assert empty["ok"] is False
    assert empty["error"]["code"] == "NOTHING_TO_UNDO"
    assert empty["error"].get("suggestion")

    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "update", "id": "agent-1", "ifVersion": 2, "displayName": "小助手"},
        result={"definition": {"id": "agent-1", "version": 3, "displayName": "小助手"}},
    )
    listed = await tool.handle({"action": "list"}, user_id="u1", session_id=sid)
    assert listed["ok"] is True
    assert listed["data"]["count"] == 1
    item = listed["data"]["items"][0]
    assert item["changeId"].startswith("undo_")
    assert "小助手" in item["summary"]

    async def _fake_handle(
        arguments: dict[str, Any], *, user_id: str, session_id: str | None = None
    ) -> dict[str, Any]:
        return {"ok": True, "data": {"statusLabel": "能用"}}

    monkeypatch.setattr(registry_module.agent_registry_tool, "handle", _fake_handle)
    undone = await tool.handle({"action": "undo"}, user_id="u1", session_id=sid)
    assert undone["ok"] is True
    assert undone["tool"] == "master_undo"
    assert undone["action"] == "undo"
    assert "已撤回" in undone["data"]["resultText"]
    assert undone["data"]["change"]["undone"] is True
    # 已撤回后 list 为空
    listed_again = await tool.handle({"action": "list"}, user_id="u1", session_id=sid)
    assert listed_again["data"]["count"] == 0


def _registry_transport(seen: list[dict[str, Any]]) -> httpx.MockTransport:
    def _handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content or b"{}")
        seen.append(payload)
        action = payload.get("action")
        if action == "update":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {
                        "result": {
                            "definition": {
                                "id": "agent-9",
                                "version": 3,
                                "displayName": "测试智能体",
                            }
                        }
                    },
                },
            )
        if action == "disable":
            return httpx.Response(
                200, json={"code": 0, "data": {"result": {"status": "disabled", "version": 7}}}
            )
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    return httpx.MockTransport(_handler)


async def test_registry_handle_records_undo_when_session_given() -> None:
    sid = _sid("handle")
    seen: list[dict[str, Any]] = []
    tool = AgentRegistryTool(base_url="http://test", transport=_registry_transport(seen))
    response = await tool.handle(
        {"action": "update", "id": "agent-9", "ifVersion": 2, "displayName": "测试智能体"},
        user_id="u1",
        session_id=sid,
    )
    assert response["ok"] is True
    entries = await master_undo.load_entries("u1", sid)
    assert len(entries) == 1
    assert entries[0]["undo"]["args"] == {"id": "agent-9", "targetVersion": 2, "ifVersion": 3}

    sid2 = _sid("handle-nosession")
    await tool.handle(
        {"action": "update", "id": "agent-9", "ifVersion": 2, "displayName": "测试智能体"},
        user_id="u1",
    )
    assert await master_undo.load_entries("u1", sid2) == []


async def test_registry_batch_records_each_successful_item() -> None:
    sid = _sid("batch")
    seen: list[dict[str, Any]] = []
    tool = AgentRegistryTool(base_url="http://test", transport=_registry_transport(seen))
    response = await tool.handle(
        {
            "action": "batch",
            "items": [
                {"action": "disable", "id": "agent-a", "ifVersion": 6},
                {"action": "delete", "id": "agent-b", "ifVersion": 1},
            ],
        },
        user_id="u1",
        session_id=sid,
    )
    assert response["ok"] is True
    entries = await master_undo.load_entries("u1", sid)
    assert len(entries) == 1
    assert entries[0]["action"] == "disable"
    assert entries[0]["targetId"] == "agent-a"
    assert entries[0]["undo"] == {
        "tool": "agent_registry",
        "action": "enable",
        "args": {"id": "agent-a", "ifVersion": 7},
    }


async def test_schedule_handle_create_records_undo(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services import scheduler_service

    sid = _sid("sched-handle")

    async def _fake_list(*, owner_user_id: str) -> dict[str, Any]:
        return {"ok": True, "tasks": [], "count": 0}

    async def _fake_add(*args: Any, **kwargs: Any) -> dict[str, Any]:
        return {"ok": True, "task_id": "task-77", "next_run_at": "2026-12-28T09:00:00+08:00"}

    monkeypatch.setattr(scheduler_service.task_scheduler, "list_tasks", _fake_list)
    monkeypatch.setattr(scheduler_service.task_scheduler, "add_task", _fake_add)
    response = await master_schedule_tool.handle(
        {"action": "create", "text": "喝水提醒", "dailyAt": "09:00"},
        user_id="u1",
        session_id=sid,
    )
    assert response["ok"] is True
    entries = await master_undo.load_entries("u1", sid)
    assert len(entries) == 1
    assert entries[0]["undo"] == {
        "tool": "master_schedule",
        "action": "cancel",
        "args": {"taskId": "task-77"},
    }
    assert entries[0]["targetName"] == "喝水提醒"


async def test_registry_create_clone_restore_are_undoable_via_discard(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.master_tools import registry as registry_module

    sid = _sid("discard")
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "create", "name": "newbie"},
        result={"id": "agent-new", "version": 1, "displayName": "新人助手"},
    )
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "clone", "id": "agent-src", "name": "copy"},
        result={"id": "agent-clone", "version": 1, "displayName": "克隆助手"},
    )
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "restore", "id": "agent-back"},
        result={"id": "agent-back", "version": 8, "displayName": "恢复助手"},
    )
    entries = await master_undo.load_entries("u1", sid)
    assert [e["action"] for e in entries] == ["create", "clone", "restore"]
    assert entries[0]["undo"] == {
        "tool": "agent_registry",
        "action": "discard",
        "args": {"id": "agent-new", "ifVersion": 1},
    }
    assert entries[2]["undo"]["args"] == {"id": "agent-back", "ifVersion": 8}
    calls: list[dict[str, Any]] = []

    async def _fake_discard(
        *, user_id: str, definition_id: str, if_version: int | None = None
    ) -> dict[str, Any]:
        calls.append({"user_id": user_id, "id": definition_id, "ifVersion": if_version})
        return {"ok": True, "data": {"id": definition_id, "status": "deleted"}}

    monkeypatch.setattr(registry_module.agent_registry_tool, "discard_definition", _fake_discard)
    result = await master_undo.apply_undo("u1", sid, change_id=entries[2]["id"])
    assert result["ok"] is True
    assert calls == [{"user_id": "u1", "id": "agent-back", "ifVersion": 8}]
    assert "恢复" in result["message"]


def test_registry_discard_definition_posts_internal_discard() -> None:
    seen: list[dict[str, Any]] = []

    def _handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content or b"{}")
        seen.append(payload)
        if payload.get("action") == "discard":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "data": {"result": {"id": payload["id"], "status": "deleted", "version": 2}},
                },
            )
        return httpx.Response(400, json={"code": 400, "message": "bad"})

    tool = AgentRegistryTool(base_url="http://test", transport=httpx.MockTransport(_handler))
    result = asyncio.run(
        tool.discard_definition(user_id="u1", definition_id="agent-1", if_version=1)
    )
    assert result["ok"] is True
    assert seen == [{"action": "discard", "id": "agent-1", "ifVersion": 1}]


async def test_schedule_update_and_cancel_record_snapshots(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services import scheduler_service
    from app.services.master_tools import schedule as schedule_module

    sid = _sid("sched-snap")
    before = {
        "task_id": "task-9",
        "trigger_type": "cron",
        "trigger_config": {"hour": 9, "minute": 0},
        "callback": {"type": "master_notify", "userId": "u1", "text": "喝水提醒"},
        "enabled": True,
        "conversation_id": "conv-1",
    }
    await master_undo.record_schedule_update(
        user_id="u1",
        session_id=sid,
        payload={"action": "update", "taskId": "task-9", "text": "改成八点提醒"},
        before=before,
        result={"task": {**before, "trigger_config": {"hour": 8, "minute": 0}}},
    )
    await master_undo.record_schedule_cancel(
        user_id="u1",
        session_id=sid,
        payload={"action": "cancel", "taskId": "task-9", "confirm": True},
        before=before,
    )
    entries = await master_undo.load_entries("u1", sid)
    assert [e["action"] for e in entries] == ["update", "cancel"]
    assert entries[0]["undo"]["action"] == "restore_snapshot"
    assert entries[0]["undo"]["args"]["snapshot"]["triggerConfig"] == {"hour": 9, "minute": 0}
    assert entries[1]["undo"]["action"] == "recreate_snapshot"
    calls: list[dict[str, Any]] = []

    async def _fake_restore(**kwargs: Any) -> dict[str, Any]:
        calls.append({"kind": "restore", **kwargs})
        return {"ok": True, "data": {"restored": True}}

    async def _fake_recreate(**kwargs: Any) -> dict[str, Any]:
        calls.append({"kind": "recreate", **kwargs})
        return {"ok": True, "data": {"recreated": True, "taskId": "task-new"}}

    monkeypatch.setattr(schedule_module.master_schedule_tool, "restore_task_snapshot", _fake_restore)
    monkeypatch.setattr(
        schedule_module.master_schedule_tool, "recreate_task_from_snapshot", _fake_recreate
    )
    first = await master_undo.apply_undo("u1", sid)
    assert first["ok"] is True
    assert calls[0]["kind"] == "recreate"
    assert calls[0]["user_id"] == "u1"
    second = await master_undo.apply_undo("u1", sid)
    assert second["ok"] is True
    assert calls[1]["kind"] == "restore"
    assert calls[1]["task_id"] == "task-9"
    assert calls[1]["snapshot"]["callback"]["type"] == "master_notify"


async def test_recreate_and_restore_schedule_methods_call_scheduler(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services import scheduler_service
    from app.services.master_tools import schedule as schedule_module

    sid = _sid("sched-real")
    snapshot = {
        "triggerType": "interval",
        "triggerConfig": {"minutes": 30},
        "callback": {"type": "master_notify", "userId": "u1", "text": "起来走走"},
        "enabled": True,
        "conversationId": "conv-9",
    }
    add_calls: list[tuple[Any, ...]] = []
    update_calls: list[dict[str, Any]] = []

    async def _fake_add(*args: Any, **kwargs: Any) -> dict[str, Any]:
        add_calls.append((args, kwargs))
        return {"ok": True, "task_id": "task-re", "next_run_at": "2027-01-01T10:00:00+08:00"}

    async def _fake_get(task_id: str) -> dict[str, Any]:
        return {
            "ok": True,
            "task": {
                "task_id": task_id,
                "owner_user_id": "u1",
                "trigger_type": "cron",
                "trigger_config": {"hour": 9, "minute": 0},
                "callback": {"type": "master_notify", "userId": "u1", "text": "旧"},
                "enabled": True,
            },
        }

    async def _fake_update(task_id: str, **kwargs: Any) -> dict[str, Any]:
        update_calls.append({"task_id": task_id, **kwargs})
        return {"ok": True, "task_id": task_id}

    monkeypatch.setattr(scheduler_service.task_scheduler, "add_task", _fake_add)
    monkeypatch.setattr(scheduler_service.task_scheduler, "get_task", _fake_get)
    monkeypatch.setattr(scheduler_service.task_scheduler, "update_task", _fake_update)
    recreated = await schedule_module.master_schedule_tool.recreate_task_from_snapshot(
        user_id="u1", snapshot=snapshot
    )
    assert recreated["ok"] is True
    assert recreated["data"]["taskId"] == "task-re"
    assert add_calls[0][0][0] is None
    assert add_calls[0][0][1] == "interval"
    assert add_calls[0][1]["owner_user_id"] == "u1"
    assert add_calls[0][1]["conversation_id"] == "conv-9"
    restored = await schedule_module.master_schedule_tool.restore_task_snapshot(
        user_id="u1",
        task_id="task-9",
        snapshot={"triggerType": "cron", "triggerConfig": {"hour": 8}, "callback": snapshot["callback"], "enabled": False},
    )
    assert restored["ok"] is True
    assert update_calls[-1]["task_id"] == "task-9"
    assert update_calls[-1]["trigger_config"] == {"hour": 8}
    assert update_calls[-1]["enabled"] is False
    forbidden = await schedule_module.master_schedule_tool.restore_task_snapshot(
        user_id="u2", task_id="task-9", snapshot=snapshot
    )
    assert forbidden["ok"] is False
    assert forbidden["error"]["code"] == "TASK_FORBIDDEN"
    del sid


async def test_team_changes_record_undo_and_dissolve_manual() -> None:
    sid = _sid("team")
    await master_undo.record_team_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "create", "name": "调研小组"},
        result={"team": {"id": "team-1", "name": "调研小组"}},
    )
    await master_undo.record_team_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "add_member", "teamId": "team-1", "memberKind": "agent", "memberId": "a1"},
        result={"memberKind": "agent", "memberId": "a1", "role": "member"},
    )
    await master_undo.record_team_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "dissolve", "teamId": "team-1", "confirm": True},
        result={"dissolved": True, "team": {"id": "team-1", "name": "调研小组", "status": "dissolved"}},
    )
    entries = await master_undo.load_entries("u1", sid)
    assert [e["action"] for e in entries] == ["create", "add_member", "dissolve"]
    assert entries[0]["undo"] == {
        "tool": "agent_teams",
        "action": "dissolve",
        "args": {"teamId": "team-1", "confirm": True},
    }
    assert entries[1]["undo"]["action"] == "remove_member"
    assert entries[2]["undoable"] is False
    assert entries[2]["manual"]["href"] == "/master?view=collab"
    listed = await master_undo.list_changes("u1", sid)
    assert [item["changeId"] for item in listed] == [entries[1]["id"], entries[0]["id"]]
    manual = await master_undo.latest_manual_change("u1", sid)
    assert manual is not None
    assert manual["action"] == "dissolve"
    assert manual["manual"]["href"] == "/master?view=collab"
    empty = await master_undo.apply_undo("u1", sid, change_id=entries[2]["id"])
    assert empty["ok"] is False
    assert empty["code"] == "CHANGE_NOT_UNDOABLE"
    assert empty["manual"]["href"] == "/master?view=collab"
    assert empty["change"]["action"] == "dissolve"


async def test_manual_fallback_none_when_latest_is_undoable_or_undone() -> None:
    sid = _sid("manual-old")
    await master_undo.record_manual_action(
        user_id="u1",
        session_id=sid,
        tool="workspace_agents",
        action="create",
        target_name="草稿智能体",
        summary="新建了工作台智能体「草稿智能体」",
        manual_label="去工作台智能体手动处理",
        manual_href="/agent-workbench",
    )
    assert await master_undo.latest_manual_change("u1", sid) is not None
    await master_undo.record_schedule_create(
        user_id="u1",
        session_id=sid,
        payload={"title": "喝水提醒"},
        result={"task_id": "task-2"},
    )
    # 最新动作可撤回：不亮上一条过期的手动兜底
    assert await master_undo.latest_manual_change("u1", sid) is None


async def test_team_tool_records_undo_through_handle_transport() -> None:
    from app.services.master_tools.teams import AgentTeamsTool

    sid = _sid("team-handle")
    seen: list[dict[str, Any]] = []

    def _handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content or b"{}")
        seen.append(payload)
        if payload.get("action") == "create":
            return httpx.Response(
                200,
                json={"code": 0, "data": {"result": {"team": {"id": "team-9", "name": "测试组"}}}},
            )
        return httpx.Response(404, json={"code": 404, "message": "not found"})

    tool = AgentTeamsTool(base_url="http://test", transport=httpx.MockTransport(_handler))
    response = await tool.handle(
        {"action": "create", "name": "测试组"}, user_id="u1", session_id=sid
    )
    assert response["ok"] is True
    entries = await master_undo.load_entries("u1", sid)
    assert len(entries) == 1
    assert entries[0]["undo"]["action"] == "dissolve"
    assert entries[0]["undo"]["args"] == {"teamId": "team-9", "confirm": True}


def test_master_undo_registered_in_mcp_and_whitelist() -> None:
    from app.agents.master_profile import MASTER_TOOL_NAMES
    from app.services.mcp_server import _TOOL_HANDLERS, _TOOLS

    assert "master_undo" in MASTER_TOOL_NAMES
    assert "master_undo" in {tool.name for tool in _TOOLS}
    assert "master_undo" in _TOOL_HANDLERS
    assert master_undo_tool.name == "master_undo"


def test_master_prompt_has_undo_section() -> None:
    root = Path(__file__).resolve().parents[1]
    text = (root / "app/agents/master.md").read_text(encoding="utf-8")
    assert "## 撤回" in text
    assert text.count("`master_undo`") >= 2
    section = text.split("## 撤回", 1)[1].split("\n## ", 1)[0]
    for word in ("已撤回", "撤不了", "定时任务"):
        assert word in section
