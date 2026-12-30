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
        self.update_calls: list[dict[str, Any]] = []
        self.run_calls: list[dict[str, Any]] = []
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
        run_immediately: bool = False,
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
                "run_immediately": run_immediately,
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

    async def update_task(
        self,
        task_id: str,
        trigger_config: dict[str, Any] | None = None,
        callback: dict[str, Any] | None = None,
        enabled: bool | None = None,
        is_admin: bool = False,
        trigger_type: str | None = None,
    ) -> dict[str, Any]:
        self.update_calls.append(
            {
                "task_id": task_id,
                "trigger_type": trigger_type,
                "trigger_config": trigger_config,
                "callback": callback,
                "enabled": enabled,
            }
        )
        task = self.tasks.get(task_id)
        if task is None:
            return {"ok": False, "errorCode": "NOT_FOUND", "message": f"任务不存在: {task_id}"}
        if trigger_type:
            task["trigger_type"] = trigger_type
        if trigger_config is not None:
            task["trigger_config"] = trigger_config
        if callback is not None:
            task["callback"] = callback
        if enabled is not None:
            task["enabled"] = enabled
            task["next_run_at"] = "" if enabled is False else "2026-12-12T01:00:00+00:00"
        return {"ok": True, "task_id": task_id, "next_run_at": task.get("next_run_at", "")}

    async def run_now(self, task_id: str, owner_user_id: str | None = None) -> dict[str, Any]:
        self.run_calls.append({"task_id": task_id, "owner_user_id": owner_user_id})
        task = self.tasks.get(task_id)
        if task is None:
            return {"ok": False, "errorCode": "NOT_FOUND", "message": f"任务不存在: {task_id}"}
        if owner_user_id is not None and str(task.get("owner_user_id") or "") != owner_user_id:
            return {"ok": False, "errorCode": "FORBIDDEN", "message": "这不是你的定时任务"}
        task["last_run_at"] = "2026-12-11T05:00:00+00:00"
        task["last_status"] = "ok"
        task["last_error"] = ""
        return {"ok": True, "taskId": task_id, "ranAt": "2026-12-11T05:00:00+00:00"}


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
async def test_create_ignores_zero_interval_from_strict_surface(
    fake_scheduler: FakeScheduler,
) -> None:
    """strict 面把没用的字段填 0 时，不能被判成「给了两种时间形态」（2026-12-15 实测回归）。

    真实入参长这样：dailyAt="09:00" 同时带 everyMinutes=0、at=""。
    `0 is not None` 让 provided 变成两项 ⇒ SCHEDULE_TIME_CONFLICT，模型连试三次才成功，
    用户白白多等一分钟。数字 0、字符串 "0"、空串都当「没给这个形态」。
    """
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {
            "action": "create",
            "text": "喝水",
            "title": "喝水提醒",
            "dailyAt": "09:00",
            "everyMinutes": 0,
            "at": "",
            "dispatchTo": "",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True, envelope
    assert envelope["data"]["triggerType"] == "cron"
    assert fake_scheduler.add_calls[0]["trigger_config"] == {"hour": "9", "minute": "0"}

    # 字符串 "0" 是同一种占位，走同一条出口。
    fake_scheduler.add_calls.clear()
    again = await tool.handle(
        {"action": "create", "text": "喝水", "dailyAt": "21:30", "everyMinutes": "0"},
        user_id="user-1",
    )
    assert again["ok"] is True, again
    assert fake_scheduler.add_calls[0]["trigger_config"] == {"hour": "21", "minute": "30"}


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
    assert fake_scheduler.add_calls[0]["run_immediately"] is False


@pytest.mark.asyncio
async def test_create_always_on_runs_first_round_immediately(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {
            "action": "create",
            "text": "已开启 7×24 常驻运转",
            "everyMinutes": 5,
            "startNow": True,
            "dispatchTo": "账号运营",
            "task": "7×24 常驻值班",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    call = fake_scheduler.add_calls[0]
    assert call["trigger_type"] == "interval"
    assert call["trigger_config"] == {"minutes": 5}
    assert call["run_immediately"] is True
    assert call["owner_user_id"] == "user-1"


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
    forbidden = await tool.handle({"action": "cancel", "taskId": "other"}, user_id="user-1")

    assert forbidden["ok"] is False
    assert forbidden["error"]["code"] == "TASK_FORBIDDEN"
    assert "不属于当前账号" in forbidden["error"]["message"]
    # 归属校验在预检之前完成，越权任务连预检回执都不给、不触碰调度器删除
    assert fake_scheduler.remove_calls == []
    assert "other" in fake_scheduler.tasks


@pytest.mark.asyncio
async def test_rest_cancel_endpoint_passes_confirm_for_direct_ui_action(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """管理界面的撤销按钮走 HTTP 端点，不能被跨回合预检门变成「只回摘要」."""
    from app.api.v1 import master_schedule as api_mod

    calls: list[tuple[dict[str, Any], str]] = []

    class _FakeTool:
        async def handle(self, payload: dict[str, Any], *, user_id: str) -> dict[str, Any]:
            calls.append((payload, user_id))
            return {"ok": True, "data": {"canceled": {"taskId": payload["taskId"]}}}

    async def _fake_principal(_request: Any) -> str:
        return "user-1"

    monkeypatch.setattr(api_mod, "master_schedule_tool", _FakeTool())
    monkeypatch.setattr(api_mod, "_principal_user_id", _fake_principal)

    response = await api_mod.cancel_master_schedule("task-1", object())

    assert calls == [({"action": "cancel", "taskId": "task-1", "confirm": True}, "user-1")]
    assert response["code"] == 0
    assert response["data"]["canceled"]["taskId"] == "task-1"


@pytest.mark.asyncio
async def test_cancel_preview_does_not_remove_then_confirm_removes(
    fake_scheduler: FakeScheduler,
) -> None:
    fake_scheduler.tasks["mine"] = {
        "task_id": "mine",
        "trigger_type": "cron",
        "trigger_config": {"hour": "9", "minute": "0"},
        "callback": {"type": "master_notify", "userId": "user-1", "text": "每天九点喝水提醒"},
        "owner_user_id": "user-1",
        "enabled": True,
        "created_at": "2026-12-11T04:00:00+00:00",
        "next_run_at": "",
    }

    tool = MasterScheduleTool()
    preview = await tool.handle({"action": "cancel", "taskId": "mine"}, user_id="user-1")

    assert preview["ok"] is True
    assert preview["data"]["status"] == "preview"
    assert preview["data"]["needsConfirm"] is True
    assert preview["data"]["canceled"]["taskId"] == "mine"
    assert fake_scheduler.remove_calls == []
    assert "mine" in fake_scheduler.tasks

    confirmed = await tool.handle(
        {"action": "cancel", "taskId": "mine", "confirm": True}, user_id="user-1"
    )

    assert confirmed["ok"] is True
    assert confirmed["data"]["canceled"]["taskId"] == "mine"
    assert len(fake_scheduler.remove_calls) == 1
    assert "mine" not in fake_scheduler.tasks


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


@pytest.mark.asyncio
async def test_create_pipeline_workflow_wires_steps(fake_scheduler: FakeScheduler) -> None:
    """工作流：pipeline + steps 透传到隐藏 handler，缺省 inputTemplate 补 {input}（2026-12-11）。"""
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {
            "action": "create",
            "mode": "pipeline",
            "task": "整理本周选题并出三篇初稿",
            "steps": [
                {"name": "选题策划助手", "inputTemplate": "按 {input} 出一版选题清单"},
                {"name": "内容写手"},
            ],
            "dailyAt": "08:30",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["kind"] == "dispatch"
    assert envelope["data"]["mode"] == "pipeline"
    assert envelope["data"]["steps"] == 2
    call = fake_scheduler.add_calls[0]
    callback = call["callback"]
    assert callback["tool_name"] == "master_scheduled_dispatch"
    assert callback["args"]["mode"] == "pipeline"
    assert callback["args"]["task"] == "整理本周选题并出三篇初稿"
    assert callback["args"]["steps"] == [
        {"name": "选题策划助手", "inputTemplate": "按 {input} 出一版选题清单"},
        {"name": "内容写手", "inputTemplate": "{input}"},
    ]
    assert "definition" not in callback["args"]


@pytest.mark.asyncio
async def test_create_pipeline_requires_steps(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {"action": "create", "mode": "pipeline", "task": "出稿", "dailyAt": "08:30"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULE_STEPS_REQUIRED"
    assert fake_scheduler.add_calls == []


@pytest.mark.asyncio
async def test_create_debate_needs_two_agents(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {
            "action": "create",
            "mode": "debate",
            "task": "评估本周选题价值",
            "agents": [{"name": "内容策划助手"}],
            "dailyAt": "08:30",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULE_AGENTS_INVALID"
    assert fake_scheduler.add_calls == []


@pytest.mark.asyncio
async def test_create_parallel_accepts_agents_with_goals(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {
            "action": "create",
            "mode": "parallel",
            "task": "本周选题调研",
            "agents": [
                {"name": "选题策划助手", "goal": "出 10 个候选选题"},
                {"name": "竞品分析助手"},
            ],
            "everyMinutes": 720,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["mode"] == "parallel"
    assert envelope["data"]["agents"] == 2
    args = fake_scheduler.add_calls[0]["callback"]["args"]
    assert args["mode"] == "parallel"
    assert args["agents"][0] == {"name": "选题策划助手", "goal": "出 10 个候选选题"}
    assert args["agents"][1] == {"name": "竞品分析助手"}


@pytest.mark.asyncio
async def test_create_team_workflow_passes_max_rounds(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {
            "action": "create",
            "mode": "team",
            "task": "一起研讨本周增长方案",
            "agents": [
                {"name": "内容策划助手", "goal": "出选题"},
                {"name": "竞品分析助手", "goal": "盯竞品动态"},
            ],
            "maxRounds": 2,
            "everyMinutes": 60,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    args = fake_scheduler.add_calls[0]["callback"]["args"]
    assert args["mode"] == "team"
    assert args["maxRounds"] == 2
    assert envelope["data"]["mode"] == "team"


@pytest.mark.asyncio
async def test_create_team_rejects_out_of_range_max_rounds(
    fake_scheduler: FakeScheduler,
) -> None:
    tool = MasterScheduleTool()
    for bad in (0, 4, "abc", True):
        envelope = await tool.handle(
            {
                "action": "create",
                "mode": "team",
                "task": "一起研讨",
                "agents": [{"name": "甲"}, {"name": "乙"}],
                "maxRounds": bad,
                "everyMinutes": 60,
            },
            user_id="user-1",
        )
        assert envelope["ok"] is False, bad
        assert envelope["error"]["code"] == "SCHEDULE_ROUNDS_INVALID"
    assert fake_scheduler.add_calls == []


@pytest.mark.asyncio
async def test_create_rejects_dispatch_to_with_workflow_mode(fake_scheduler: FakeScheduler) -> None:
    tool = MasterScheduleTool()
    envelope = await tool.handle(
        {
            "action": "create",
            "mode": "pipeline",
            "dispatchTo": "内容策划助手",
            "task": "出稿",
            "steps": [{"name": "内容写手"}],
            "dailyAt": "08:30",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULE_MODE_CONFLICT"
    assert fake_scheduler.add_calls == []


@pytest.mark.asyncio
async def test_list_marks_pipeline_target(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["flow"] = {
        "task_id": "flow",
        "trigger_type": "cron",
        "trigger_config": {"hour": "8", "minute": "30"},
        "callback": {
            "type": "mcp_tool",
            "tool_name": "master_scheduled_dispatch",
            "args": {
                "__user_id": "user-1",
                "mode": "pipeline",
                "task": "出三篇初稿",
                "steps": [{"name": "选题策划助手"}, {"name": "内容写手"}],
            },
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
    assert item["mode"] == "pipeline"
    assert item["target"] == "流水线 2 步"


# ===== update / run（2026-12-11）=====


def _seed(task: dict[str, Any] | None = None, **patch: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "task_id": "task-1",
        "trigger_type": "cron",
        "trigger_config": {"hour": "9", "minute": "0"},
        "callback": {"type": "master_notify", "userId": "user-1", "text": "原来的话"},
        "owner_user_id": "user-1",
        "enabled": True,
        "created_at": "2026-12-11T04:00:00+00:00",
        "next_run_at": "2026-12-12T01:00:00+00:00",
    }
    base.update(patch)
    return base


@pytest.mark.asyncio
async def test_update_only_time_keeps_original_callback(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["task-1"] = _seed()
    envelope = await MasterScheduleTool().handle(
        {"action": "update", "taskId": "task-1", "dailyAt": "10:30"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    call = fake_scheduler.update_calls[0]
    assert call["trigger_type"] == "cron"
    assert call["trigger_config"] == {"hour": "10", "minute": "30"}
    assert call["callback"] == {"type": "master_notify", "userId": "user-1", "text": "原来的话"}


@pytest.mark.asyncio
async def test_update_reminder_ignores_single_mode_placeholder(fake_scheduler: FakeScheduler) -> None:
    """strict 参数面回填 mode=single 时，改纯提醒不能误判成派活并崩 KeyError。"""
    fake_scheduler.tasks["task-1"] = _seed()
    envelope = await MasterScheduleTool().handle(
        {"action": "update", "taskId": "task-1", "dailyAt": "10:30", "mode": "single"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    call = fake_scheduler.update_calls[0]
    assert call["callback"] == {"type": "master_notify", "userId": "user-1", "text": "原来的话"}


@pytest.mark.asyncio
async def test_update_text_keeps_dispatch_target(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["task-1"] = _seed(
        callback={
            "type": "mcp_tool",
            "tool_name": "master_scheduled_dispatch",
            "args": {"__user_id": "user-1", "definition": "内容策划助手", "task": "整理选题", "note": "旧话"},
        }
    )
    envelope = await MasterScheduleTool().handle(
        {"action": "update", "taskId": "task-1", "text": "新话"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    callback = fake_scheduler.update_calls[0]["callback"]
    assert callback["type"] == "mcp_tool"
    assert callback["args"]["definition"] == "内容策划助手"
    assert callback["args"]["task"] == "整理选题"
    assert callback["args"]["note"] == "新话"


@pytest.mark.asyncio
async def test_update_blank_dispatch_to_turns_back_to_remind(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["task-1"] = _seed(
        callback={
            "type": "mcp_tool",
            "tool_name": "master_scheduled_dispatch",
            "args": {"__user_id": "user-1", "definition": "内容策划助手", "task": "整理选题"},
        }
    )
    envelope = await MasterScheduleTool().handle(
        {"action": "update", "taskId": "task-1", "dispatchTo": ""},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    callback = fake_scheduler.update_calls[0]["callback"]
    assert callback["type"] == "master_notify"
    assert callback["text"] == ""


@pytest.mark.asyncio
async def test_update_blank_dispatch_to_turns_workflow_back_to_remind(
    fake_scheduler: FakeScheduler,
) -> None:
    """流水线/编排定时任务也能用 dispatchTo='' 明确退回纯提醒，旧 mode/steps 不能残留。"""
    fake_scheduler.tasks["task-1"] = _seed(
        callback={
            "type": "mcp_tool",
            "tool_name": "master_scheduled_dispatch",
            "args": {
                "__user_id": "user-1",
                "mode": "pipeline",
                "task": "整理选题",
                "steps": [{"name": "选题策划助手", "inputTemplate": "{input}"}],
            },
        }
    )
    envelope = await MasterScheduleTool().handle(
        {
            "action": "update",
            "taskId": "task-1",
            "dispatchTo": "",
            "mode": "single",
            "text": "记得发日报",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    callback = fake_scheduler.update_calls[0]["callback"]
    assert callback["type"] == "master_notify"
    assert callback["text"] == "记得发日报"


@pytest.mark.asyncio
async def test_update_enabled_false_pauses_and_true_resumes(fake_scheduler: FakeScheduler) -> None:
    """7×24 常驻暂停/恢复：保留原回调与触发配置，只切换 enabled，不重排时间、不重建。"""
    original_callback = {
        "type": "mcp_tool",
        "tool_name": "master_scheduled_dispatch",
        "args": {"__user_id": "user-1", "definition": "内容策划助手", "task": "整理选题"},
    }
    fake_scheduler.tasks["task-1"] = _seed(
        trigger_type="interval",
        trigger_config={"minutes": 5},
        callback=original_callback,
    )
    tool = MasterScheduleTool()

    paused = await tool.handle(
        {"action": "update", "taskId": "task-1", "enabled": False},
        user_id="user-1",
    )
    assert paused["ok"] is True
    assert paused["data"]["updated"]["enabled"] is False
    assert paused["data"]["updated"]["nextRunAt"] is None
    pause_call = fake_scheduler.update_calls[0]
    assert pause_call["enabled"] is False
    assert pause_call["trigger_config"] is None
    assert pause_call["callback"] == original_callback
    assert fake_scheduler.tasks["task-1"]["trigger_config"] == {"minutes": 5}

    resumed = await tool.handle(
        {"action": "update", "taskId": "task-1", "enabled": True},
        user_id="user-1",
    )
    assert resumed["ok"] is True
    assert resumed["data"]["updated"]["enabled"] is True
    resume_call = fake_scheduler.update_calls[1]
    assert resume_call["enabled"] is True
    assert resume_call["trigger_config"] is None
    assert resume_call["callback"] == original_callback
    assert fake_scheduler.tasks["task-1"]["trigger_config"] == {"minutes": 5}


@pytest.mark.asyncio
async def test_update_rejects_other_users_task(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["task-1"] = _seed(owner_user_id="user-2")
    envelope = await MasterScheduleTool().handle(
        {"action": "update", "taskId": "task-1", "text": "改一下"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "TASK_FORBIDDEN"
    assert fake_scheduler.update_calls == []


@pytest.mark.asyncio
async def test_update_requires_task_id(fake_scheduler: FakeScheduler) -> None:
    envelope = await MasterScheduleTool().handle(
        {"action": "update", "text": "改一下"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "SCHEDULE_TASK_ID_REQUIRED"


@pytest.mark.asyncio
async def test_run_now_marks_last_status(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["task-1"] = _seed()
    envelope = await MasterScheduleTool().handle(
        {"action": "run", "taskId": "task-1"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["ranAt"] == "2026-12-11T05:00:00+00:00"
    assert envelope["data"]["ran"]["lastStatus"] == "ok"
    assert fake_scheduler.run_calls[0] == {"task_id": "task-1", "owner_user_id": "user-1"}


@pytest.mark.asyncio
async def test_run_now_rejects_other_users_task(fake_scheduler: FakeScheduler) -> None:
    fake_scheduler.tasks["task-1"] = _seed(owner_user_id="user-2")
    envelope = await MasterScheduleTool().handle(
        {"action": "run", "taskId": "task-1"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "TASK_FORBIDDEN"
    assert "不属于当前账号" in envelope["error"]["message"]


def test_brief_keeps_chinese_and_truncates() -> None:
    """上次结果摘要(2026-12-11):中文不转义、空值不编造、超长截断带省略号。"""
    from app.services.scheduler_service import _brief

    assert _brief(None) == ""
    assert _brief("   ") == ""
    assert _brief({"message": "提醒已发出"}) == '{"message": "提醒已发出"}'
    out = _brief("甲" * 500, limit=20)
    assert len(out) == 20
    assert out.endswith("…")


def test_summarize_carries_last_result() -> None:
    """列表要能回答「上次干了什么」:last_result 透传成 lastResult,没有就是 None。"""
    task = _seed()
    task["last_result"] = "HTTP 200"
    assert MasterScheduleTool._summarize(task)["lastResult"] == "HTTP 200"
    task.pop("last_result")
    assert MasterScheduleTool._summarize(task)["lastResult"] is None


@pytest.mark.asyncio
async def test_master_notify_summary_carries_text(monkeypatch: pytest.MonkeyPatch) -> None:
    """提醒类摘要要带上正文(2026-12-12):「看结果」得能回答「到底提醒了什么」。"""
    from app.services import master_notify
    from app.services.scheduler_service import TaskScheduler

    async def fake_notify(**kwargs: Any) -> dict[str, Any]:
        return {"ok": True, "sessionId": "u:master-notify", "written": True}

    monkeypatch.setattr(master_notify, "notify_master", fake_notify)
    svc = TaskScheduler.__new__(TaskScheduler)
    summary = await svc._execute_callback(
        {"type": "master_notify", "userId": "u", "text": "看看昨天的失败复盘"}
    )
    assert summary == "已写进总管会话：看看昨天的失败复盘"
    # 正文为空时不硬凑冒号
    assert await svc._execute_callback({"type": "master_notify", "userId": "u", "text": "  "}) == (
        "已写进总管会话"
    )


def test_build_payload_coerces_string_bool_and_integer() -> None:
    """模型把 startNow/enabled 写成字符串时不能静默失效(2026-12-20)。

    此前 `payload.get("startNow") is True` 只认原生布尔，`"true"` 会被当成没开
    立即执行；`everyMinutes="30"` 也会因类型不对被下游拒绝。
    """
    tool = MasterScheduleTool()
    create_payload = tool._build_payload(
        {
            "action": "create",
            "text": "盯一下服务",
            "kind": "reminder",
            "everyMinutes": "30",
            "startNow": "true",
        }
    )
    assert create_payload["everyMinutes"] == 30
    assert create_payload["startNow"] is True

    update_payload = tool._build_payload(
        {"action": "update", "taskId": "task-1", "enabled": "false"}
    )
    assert update_payload["enabled"] is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
