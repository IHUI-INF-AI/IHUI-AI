# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 master_schedule 工具：时间形态解析、归属收口、错误封闭。

钉住五件事：
1. 三种人话时间（dailyAt / everyMinutes / at）各自翻成正确的调度器 trigger；
2. 时间缺失或互相冲突在**调调度器之前**就被拒；
3. create 一律带 owner_user_id 与 master_notify 回调（userId = 调用者）；
4. list / cancel 只认自己的 —— 传参带 owner_user_id，越权撤销转述成人话；
5. 未知 action、调度器异常都收敛成结构化信封，不抛裸异常。
"""

from __future__ import annotations

from typing import Any

import pytest

from app.services.master_tools.schedule import (
    MasterScheduleTool,
    _parse_time_of_day,
)


class FakeScheduler:
    """进程内调度器的替身：只实现本工具用到的四个方法。"""

    def __init__(self) -> None:
        self.tasks: dict[str, dict[str, Any]] = {}
        self.add_calls: list[dict[str, Any]] = []
        self.list_calls: list[dict[str, Any]] = []
        self.remove_calls: list[dict[str, Any]] = []
        self.fail_add = False
        self.stub = False

    async def list_tasks(
        self,
        conversation_id: str | None = None,
        owner_user_id: str | None = None,
    ) -> dict[str, Any]:
        self.list_calls.append({"conversation_id": conversation_id, "owner_user_id": owner_user_id})
        if self.stub:
            return {"ok": True, "tasks": [], "count": 0, "stub": True}
        tasks = [
            task
            for task in self.tasks.values()
            if owner_user_id is None or task.get("owner_user_id") == owner_user_id
        ]
        return {"ok": True, "tasks": tasks, "count": len(tasks)}

    async def add_task(
        self,
        task_id: str | None,
        trigger_type: str,
        trigger_config: dict[str, Any],
        callback: dict[str, Any],
        conversation_id: str | None = None,
        is_admin: bool = False,
        owner_user_id: str | None = None,
    ) -> dict[str, Any]:
        self.add_calls.append(
            {
                "task_id": task_id,
                "trigger_type": trigger_type,
                "trigger_config": trigger_config,
                "callback": callback,
                "conversation_id": conversation_id,
                "is_admin": is_admin,
                "owner_user_id": owner_user_id,
            }
        )
        if self.fail_add:
            return {"ok": False, "errorCode": "ADD_JOB_FAILED", "message": "调度任务注册失败"}
        if self.stub:
            return {"ok": True, "task_id": "stub-" + "x" * 8, "stub": True}
        tid = task_id or f"task-{len(self.tasks) + 1}"
        self.tasks[tid] = {
            "task_id": tid,
            "trigger_type": trigger_type,
            "trigger_config": trigger_config,
            "callback": callback,
            "conversation_id": conversation_id,
            "owner_user_id": owner_user_id,
            "enabled": True,
            "created_at": "2026-12-11T04:00:00+00:00",
            "next_run_at": "2026-12-12T01:00:00+00:00",
        }
        return {"ok": True, "task_id": tid, "next_run_at": "2026-12-12T01:00:00+00:00"}

    async def get_task(self, task_id: str) -> dict[str, Any]:
        task = self.tasks.get(task_id)
        if task is None:
            return {"ok": False, "errorCode": "NOT_FOUND", "message": f"任务不存在: {task_id}"}
        return {"ok": True, "task": task}

    async def remove_task(self, task_id: str, owner_user_id: str | None = None) -> dict[str, Any]:
        self.remove_calls.append({"task_id": task_id, "owner_user_id": owner_user_id})
        if owner_user_id is not None:
            task = self.tasks.get(task_id)
            if task is None:
                return {"ok": False, "errorCode": "NOT_FOUND", "message": f"任务不存在: {task_id}"}
            owner = str(task.get("owner_user_id") or "").strip()
            if not owner or owner != owner_user_id:
                return {
                    "ok": False,
                    "errorCode": "TASK_FORBIDDEN",
                    "message": "该定时任务不属于当前用户，不能撤销",
                }
        self.tasks.pop(task_id, None)
        return {"ok": True, "task_id": task_id}


@pytest.fixture()
def fake_scheduler(monkeypatch: pytest.MonkeyPatch) -> FakeScheduler:
    fake = FakeScheduler()
    monkeypatch.setattr("app.services.scheduler_service.task_scheduler", fake)
    return fake


def test_parse_time_of_day_accepts_24h_clock() -> None:
    assert _parse_time_of_day("09:00") == ("9", "0")
    assert _parse_time_of_day(" 21:30 ") == ("21", "30")
    with pytest.raises(ValueError):
        _parse_time_of_day("25:00")
    with pytest.raises(ValueError):
        _parse_time_of_day("9点")


@pytest.mark.asyncio
async def test_create_daily_translates_to_cron_and_marks_owner(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {"action": "create", "text": "提醒我看昨天的失败复盘", "dailyAt": "09:00", "title": "晨间提醒"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["triggerType"] == "cron"
    call = fake_scheduler.add_calls[0]
    assert call["trigger_config"] == {"hour": "9", "minute": "0"}
    assert call["owner_user_id"] == "user-1"
    assert call["callback"] == {
        "type": "master_notify",
        "userId": "user-1",
        "text": "提醒我看昨天的失败复盘",
        "title": "晨间提醒",
    }


@pytest.mark.asyncio
async def test_create_every_minutes_uses_interval(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {"action": "create", "text": "起来喝水", "everyMinutes": 120},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["triggerType"] == "interval"
    assert fake_scheduler.add_calls[0]["trigger_config"] == {"minutes": 120}


@pytest.mark.asyncio
async def test_create_one_shot_normalizes_naive_time_to_beijing(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {"action": "create", "text": "交周报", "at": "2026-12-12T15:00:00"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["triggerType"] == "date"
    assert fake_scheduler.add_calls[0]["trigger_config"] == {
        "run_date": "2026-12-12T15:00:00",
        "timezone": "Asia/Shanghai",
    }


@pytest.mark.asyncio
async def test_create_requires_text_before_touching_scheduler(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {"action": "create", "text": "  ", "dailyAt": "09:00"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULE_TEXT_REQUIRED"
    assert fake_scheduler.add_calls == []


@pytest.mark.asyncio
async def test_create_rejects_missing_or_conflicting_time(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()

    missing = await tool.handle({"action": "create", "text": "提醒"}, user_id="user-1")
    assert missing["ok"] is False
    assert missing["error"]["code"] == "SCHEDULE_TIME_REQUIRED"

    conflict = await tool.handle(
        {"action": "create", "text": "提醒", "dailyAt": "09:00", "everyMinutes": 60},
        user_id="user-1",
    )
    assert conflict["ok"] is False
    assert conflict["error"]["code"] == "SCHEDULE_TIME_CONFLICT"
    assert fake_scheduler.add_calls == []


@pytest.mark.asyncio
async def test_cancel_requires_task_id(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle({"action": "cancel"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULE_TASK_ID_REQUIRED"
    assert fake_scheduler.remove_calls == []


@pytest.mark.asyncio
async def test_list_only_passes_owner(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["mine"] = {
        "task_id": "mine",
        "trigger_type": "cron",
        "trigger_config": {"hour": "9", "minute": "0"},
        "callback": {"type": "master_notify", "userId": "user-1", "text": "提醒"},
        "owner_user_id": "user-1",
        "enabled": True,
        "created_at": "2026-12-11T04:00:00+00:00",
        "next_run_at": "",
    }
    fake_scheduler.tasks["other"] = {
        "task_id": "other",
        "trigger_type": "cron",
        "trigger_config": {"hour": "9", "minute": "0"},
        "callback": {"type": "master_notify", "userId": "user-2", "text": "别人的提醒"},
        "owner_user_id": "user-2",
        "enabled": True,
        "created_at": "2026-12-11T04:00:00+00:00",
        "next_run_at": "",
    }

    tool = MasterScheduleTool()
    envelope = await tool.handle({"action": "list"}, user_id="user-1")

    assert envelope["ok"] is True
    assert fake_scheduler.list_calls[0]["owner_user_id"] == "user-1"
    assert envelope["data"]["total"] == 1
    assert envelope["data"]["items"][0]["taskId"] == "mine"


@pytest.mark.asyncio
async def test_cancel_someone_elses_task_is_reported_as_forbidden(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["other"] = {
        "task_id": "other",
        "trigger_type": "cron",
        "trigger_config": {"hour": "9", "minute": "0"},
        "callback": {"type": "master_notify", "userId": "user-2", "text": "别人的提醒"},
        "owner_user_id": "user-2",
        "enabled": True,
        "created_at": "2026-12-11T04:00:00+00:00",
        "next_run_at": "",
    }

    tool = MasterScheduleTool()
    envelope = await tool.handle({"action": "cancel", "taskId": "other"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "TASK_FORBIDDEN"
    assert "不属于当前账号" in envelope["error"]["message"]
    assert fake_scheduler.remove_calls[0]["owner_user_id"] == "user-1"


@pytest.mark.asyncio
async def test_create_stops_at_quota(fake_scheduler: FakeScheduler) -> None:
    for index in range(20):
        fake_scheduler.tasks[f"task-{index}"] = {
            "task_id": f"task-{index}",
            "trigger_type": "cron",
            "trigger_config": {"hour": "9", "minute": "0"},
            "callback": {"type": "master_notify", "userId": "user-1", "text": "提醒"},
            "owner_user_id": "user-1",
            "enabled": True,
            "created_at": "2026-12-11T04:00:00+00:00",
            "next_run_at": "",
        }

    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {"action": "create", "text": "再来一条", "dailyAt": "10:00"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULE_QUOTA_REACHED"
    assert fake_scheduler.add_calls == []


@pytest.mark.asyncio
async def test_unknown_action_rejected_before_scheduler(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle({"action": "pause"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULE_ACTION_INVALID"
    assert fake_scheduler.list_calls == []


@pytest.mark.asyncio
async def test_scheduler_failure_is_wrapped_not_raised(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.fail_add = True
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {"action": "create", "text": "提醒", "dailyAt": "09:00"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "ADD_JOB_FAILED"


@pytest.mark.asyncio
async def test_stub_scheduler_is_not_reported_as_created(fake_scheduler: FakeScheduler) -> None:
    # stub 模式下 add_task 静默返 ok 但永不触发 —— 必须报不能响，不许说建成。
    fake_scheduler.stub = True
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {"action": "create", "text": "提醒", "dailyAt": "09:00"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULER_UNAVAILABLE"
    assert "不会响" in envelope["error"]["message"]


@pytest.mark.asyncio
async def test_stub_scheduler_list_is_not_reported_as_empty(fake_scheduler: FakeScheduler) -> None:
    # stub 模式列表恒空 —— 报「0 条」等于骗用户一件都没建过。
    fake_scheduler.stub = True
    tool = MasterScheduleTool()
    envelope = await tool.handle({"action": "list"}, user_id="user-1")

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULER_UNAVAILABLE"


@pytest.mark.asyncio
async def test_create_dispatch_mode_targets_hidden_tool(fake_scheduler: FakeScheduler) -> None:
    # 自动派活：回调固定走隐藏 handler，args 全由服务端构造（用户注入不了 tool_name）。
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {
            "action": "create",
            "dispatchTo": "内容策划助手",
            "task": "整理本周三篇选题",
            "dailyAt": "08:30",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["kind"] == "dispatch"
    assert envelope["data"]["target"] == "内容策划助手"
    call = fake_scheduler.add_calls[0]
    assert call["callback"] == {
        "type": "mcp_tool",
        "tool_name": "master_scheduled_dispatch",
        "args": {
            "__user_id": "user-1",
            "definition": "内容策划助手",
            "task": "整理本周三篇选题",
        },
    }


@pytest.mark.asyncio
async def test_create_dispatch_requires_task(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {"action": "create", "dispatchTo": "内容策划助手", "dailyAt": "08:30"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULE_TASK_REQUIRED"
    assert fake_scheduler.add_calls == []


@pytest.mark.asyncio
async def test_list_marks_dispatch_kind_and_target(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["auto"] = {
        "task_id": "auto",
        "trigger_type": "cron",
        "trigger_config": {"hour": "8", "minute": "30"},
        "callback": {
            "type": "mcp_tool",
            "tool_name": "master_scheduled_dispatch",
            "args": {"__user_id": "user-1", "definition": "内容策划助手", "task": "整理选题"},
        },
        "owner_user_id": "user-1",
        "enabled": True,
        "created_at": "2026-12-11T04:00:00+00:00",
        "next_run_at": "",
    }

    tool = MasterScheduleTool()
    envelope = await tool.handle({"action": "list"}, user_id="user-1")

    assert envelope["ok"] is True
    item = envelope["data"]["items"][0]
    assert item["kind"] == "dispatch"
    assert item["target"] == "内容策划助手"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
