# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


from __future__ import annotations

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
        payload={"action": "delete", "id": "agent-1", "ifVersion": 3},
        result={"status": "pending"},
    )
    await master_undo.record_registry_change(
        user_id="u1",
        session_id=sid,
        payload={"action": "create"},
        result={"definition": {"id": "agent-new", "version": 1}},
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
