# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体 · `master_schedule` 工具（2026-12-11）。

定时提醒的总管面入口：用户说「每天九点提醒我……」「每两小时提醒我……」
「明天下午三点提醒我……」时，总管用它建一条只属于本人的提醒；
到点由调度器以 `master_notify` 回调写回总管会话（绑了 IM 会同步推一条 IM）。

为什么另起一件而不复用旧的 `schedule_task`：那件在角色矩阵里是 admin 专属，
且底层 list/remove 无归属字段（放给普通账号 = 跨用户枚举 + 任意撤销，
`mcp_server.py` 的 ADMIN 名单里写明了这条判定）；本工具按 `owner_user_id` 收口 ——
list 只列自己的、cancel 只撤自己的，越权面为零，普通账号也能用。

范围：本版只支持「到点提醒」这一种回调（master_notify），不承诺到点自动跑
智能体 —— 那是 `agent_ops.dispatch` 的活，用户看到提醒说一声再派。
全部直连同进程调度器（`task_scheduler`），不直连数据库，永不抛裸异常。
"""

from __future__ import annotations

import re
import time
import uuid
from datetime import datetime
from typing import Any

from .registry import MasterToolError

TOOL_NAME = "master_schedule"

ACTION_VALUES = ["list", "create", "cancel"]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ACTION_VALUES},
        "text": {"type": "string", "minLength": 1, "maxLength": 2000},
        "title": {"type": "string", "maxLength": 80},
        "dailyAt": {"type": "string", "maxLength": 5},
        "everyMinutes": {"type": "integer", "minimum": 5, "maximum": 1440},
        "at": {"type": "string", "maxLength": 40},
        "dispatchTo": {"type": "string", "maxLength": 120},
        "task": {"type": "string", "maxLength": 4000},
        "taskId": {"type": "string", "maxLength": 64},
        "limit": {"type": "integer", "minimum": 1, "maximum": 50, "default": 20},
    },
}

DESCRIPTION = (
    "定时任务（总管自己的，按人归属）：用户要「每天/每周/到点提醒我」或「每天自动帮我跑 XX」时用它。"
    "list 列出自己建的（含下一次触发时间与类型），"
    "create 建一条（时间三选一：dailyAt=\"09:00\" 每天几点、everyMinutes=120 每多少分钟、"
    "at=\"2026-12-12T15:00:00\" 一次性具体时间）；两种形态："
    "① 提醒 —— text 必填，到点把这句话写进总管会话（绑了 IM 会同步推）；"
    "② 自动派活 —— dispatchTo 给智能体名字或定义 id、task 写要它做的事，"
    "到点自动派给该智能体真跑，跑完把结果和失败原因汇报回总管会话；text 可选作说明。"
    "cancel 撤销（taskId 必填，只能撤自己的）。每人最多 20 条。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys())

_MAX_TASKS_PER_USER = 20

_DAILY_RE = re.compile(r"^([01]?\d|2[0-3]):([0-5]\d)$")


def _parse_time_of_day(value: str) -> tuple[str, str]:
    """「09:00」→ (hour, minute) 字符串；格式不对抛 ValueError。"""
    match = _DAILY_RE.match(value.strip())
    if not match:
        raise ValueError("dailyAt 要写成 24 小时制的「时:分」，比如 09:00 或 21:30")
    return str(int(match.group(1))), str(int(match.group(2)))


class MasterScheduleTool:
    name = TOOL_NAME
    description = DESCRIPTION
    input_schema = INPUT_SCHEMA

    def _build_create_trigger(self, arguments: dict[str, Any]) -> tuple[str, dict[str, Any]]:
        """把三种人话时间形态翻成调度器的 (trigger_type, trigger_config)。"""
        daily_at = str(arguments.get("dailyAt") or "").strip()
        every_minutes = arguments.get("everyMinutes")
        at = str(arguments.get("at") or "").strip()

        provided = [bool(daily_at), every_minutes is not None, bool(at)]
        if sum(provided) == 0:
            raise MasterToolError(
                "SCHEDULE_TIME_REQUIRED",
                "要告诉我是每天几点（dailyAt）、每多少分钟（everyMinutes），还是一次性的具体时间（at）",
            )
        if sum(provided) > 1:
            raise MasterToolError(
                "SCHEDULE_TIME_CONFLICT",
                "时间形态只能三选一：dailyAt / everyMinutes / at 只给一个",
            )

        if daily_at:
            try:
                hour, minute = _parse_time_of_day(daily_at)
            except ValueError as error:
                raise MasterToolError("SCHEDULE_TIME_INVALID", str(error)) from error
            return "cron", {"hour": hour, "minute": minute}

        if every_minutes is not None:
            minutes = int(every_minutes)
            if minutes < 5 or minutes > 1440:
                raise MasterToolError(
                    "SCHEDULE_TIME_INVALID",
                    "everyMinutes 要在 5 到 1440 之间（最少 5 分钟一次，最长一天一次）",
                )
            return "interval", {"minutes": minutes}

        try:
            run_at = datetime.fromisoformat(at)
        except ValueError as error:
            raise MasterToolError(
                "SCHEDULE_TIME_INVALID",
                "at 要写成 ISO 时间，比如 2026-12-12T15:00:00（不带时区按北京时间）",
            ) from error
        if run_at.tzinfo is None:
            # 与调度器默认口径一致：不带时区按 Asia/Shanghai。
            return "date", {"run_date": run_at.isoformat(), "timezone": "Asia/Shanghai"}
        return "date", {"run_date": run_at.isoformat()}

    def _build_payload(self, arguments: dict[str, Any]) -> dict[str, Any]:
        action = str(arguments.get("action") or "").strip()
        if action not in ACTION_VALUES:
            raise MasterToolError(
                "SCHEDULE_ACTION_INVALID",
                f"action 必须是 {ACTION_VALUES} 之一",
            )
        payload: dict[str, Any] = {"action": action}
        for key, value in arguments.items():
            if key in _ALLOWED_ARGS and key != "action" and value is not None:
                payload[key] = value
        if action == "create":
            dispatch_to = str(payload.get("dispatchTo") or "").strip()
            text = str(payload.get("text") or "").strip()
            task = str(payload.get("task") or "").strip()
            if dispatch_to:
                # 自动派活形态：到点把 task 真的派给该智能体跑，跑完回报。
                if not task:
                    raise MasterToolError(
                        "SCHEDULE_TASK_REQUIRED",
                        "自动派活模式（dispatchTo）必须给 task：要这个智能体到点做什么",
                    )
                payload["dispatchTo"] = dispatch_to
                payload["task"] = task
            else:
                if not text:
                    raise MasterToolError(
                        "SCHEDULE_TEXT_REQUIRED",
                        "提醒模式必须给 text（到点要说的那句话）；要自动派活请给 dispatchTo + task",
                    )
            if text:
                payload["text"] = text
            payload["triggerType"], payload["triggerConfig"] = self._build_create_trigger(payload)
        if action == "cancel":
            task_id = str(payload.get("taskId") or "").strip()
            if not task_id:
                raise MasterToolError("SCHEDULE_TASK_ID_REQUIRED", "cancel 必须给 taskId（先用 list 查）")
            payload["taskId"] = task_id
        return payload

    @staticmethod
    def _summarize(task: dict[str, Any]) -> dict[str, Any]:
        callback = task.get("callback") if isinstance(task.get("callback"), dict) else {}
        callback_args = callback.get("args") if isinstance(callback.get("args"), dict) else {}
        kind = "dispatch" if str(callback.get("type") or "") == "mcp_tool" else "remind"
        text = str(
            callback.get("text")
            or callback_args.get("note")
            or callback_args.get("task")
            or ""
        )
        return {
            "taskId": task.get("task_id"),
            "kind": kind,
            "target": str(callback_args.get("definition") or "") or None,
            "title": callback.get("title") or callback_args.get("title") or None,
            "text": text if len(text) <= 120 else text[:117] + "…",
            "triggerType": task.get("trigger_type"),
            "triggerConfig": {
                key: value
                for key, value in (task.get("trigger_config") or {}).items()
                if key in {"hour", "minute", "day", "day_of_week", "minutes", "seconds", "hours", "days", "run_date"}
            },
            "nextRunAt": task.get("next_run_at") or None,
            "createdAt": task.get("created_at"),
            "enabled": bool(task.get("enabled")),
        }

    async def handle(self, arguments: dict[str, Any], *, user_id: str) -> dict[str, Any]:
        request_id = f"req_{uuid.uuid4().hex[:12]}"
        started = time.monotonic()

        def envelope(data: Any = None, error: MasterToolError | None = None) -> dict[str, Any]:
            body: dict[str, Any] = {
                "action": str(arguments.get("action") or ""),
                "meta": {
                    "requestId": request_id,
                    "durationMs": round((time.monotonic() - started) * 1000, 2),
                },
            }
            if error is not None:
                body["ok"] = False
                body["error"] = {
                    "code": error.code,
                    "message": error.message,
                    "retryable": error.retryable,
                    "details": error.details,
                    **({"suggestion": error.suggestion} if error.suggestion else {}),
                }
            else:
                body["ok"] = True
                body["data"] = data
            return body

        try:
            payload = self._build_payload(arguments)
            from ..scheduler_service import task_scheduler

            action = payload["action"]

            if action == "list":
                result = await task_scheduler.list_tasks(owner_user_id=user_id)
                if not result.get("ok"):
                    raise MasterToolError(
                        "SCHEDULER_UNAVAILABLE",
                        str(result.get("message") or "定时任务列表取不到"),
                        retryable=True,
                    )
                if result.get("stub"):
                    # stub 模式返回空表 —— 说「0 条」等于骗用户一件都没建过。
                    raise MasterToolError(
                        "SCHEDULER_UNAVAILABLE",
                        "调度器没接持久化（Redis 未配置），定时提醒查不了也建不成",
                    )
                tasks = [self._summarize(t) for t in (result.get("tasks") or []) if isinstance(t, dict)]
                limit = int(payload.get("limit") or 20)
                return envelope(
                    data={
                        "total": len(tasks),
                        "count": min(len(tasks), limit),
                        "items": tasks[:limit],
                    }
                )

            if action == "create":
                existing = await task_scheduler.list_tasks(owner_user_id=user_id)
                if existing.get("ok") and int(existing.get("count") or 0) >= _MAX_TASKS_PER_USER:
                    raise MasterToolError(
                        "SCHEDULE_QUOTA_REACHED",
                        f"你已经有 {_MAX_TASKS_PER_USER} 条定时提醒了，先 list 看一遍、cancel 掉不要的再建",
                    )
                title = str(payload.get("title") or "").strip()
                if payload.get("dispatchTo"):
                    # 自动派活：回调走内部工具 `master_scheduled_dispatch`（不暴露给 LLM 的
                    # 隐藏 handler）。args 全部由服务端构造，用户只能给 dispatchTo/task 的值，
                    # 无法注入 tool_name 或任意回调参数 —— 不放大既有 mcp_tool 回调面。
                    dispatch_args: dict[str, Any] = {
                        "__user_id": user_id,
                        "definition": payload["dispatchTo"],
                        "task": payload["task"],
                    }
                    if title:
                        dispatch_args["title"] = title
                    if payload.get("text"):
                        dispatch_args["note"] = payload["text"]
                    callback: dict[str, Any] = {
                        "type": "mcp_tool",
                        "tool_name": "master_scheduled_dispatch",
                        "args": dispatch_args,
                    }
                else:
                    callback = {
                        "type": "master_notify",
                        "userId": user_id,
                        "text": payload["text"],
                    }
                    if title:
                        callback["title"] = title
                result = await task_scheduler.add_task(
                    None,
                    payload["triggerType"],
                    payload["triggerConfig"],
                    callback,
                    owner_user_id=user_id,
                )
                if not result.get("ok"):
                    raise MasterToolError(
                        str(result.get("errorCode") or "SCHEDULE_CREATE_FAILED"),
                        str(result.get("message") or "定时提醒没建成"),
                        retryable=False,
                    )
                if result.get("stub"):
                    # stub 模式(无 Redis)下 add_task 会静默返 ok 但永不触发 ——
                    # 不能把「建了不会响」说成「建好了」。
                    raise MasterToolError(
                        "SCHEDULER_UNAVAILABLE",
                        "调度器没接持久化（Redis 未配置），提醒建了也不会响；先让运维把 Redis 配好再来",
                    )
                return envelope(
                    data={
                        "taskId": result.get("task_id"),
                        "nextRunAt": result.get("next_run_at") or None,
                        "kind": "dispatch" if payload.get("dispatchTo") else "remind",
                        "target": payload.get("dispatchTo") or None,
                        "triggerType": payload["triggerType"],
                        "triggerConfig": payload["triggerConfig"],
                        "text": payload.get("text") or payload.get("task"),
                    }
                )

            # cancel
            check = await task_scheduler.get_task(payload["taskId"])
            task = check.get("task")
            if not check.get("ok") or not isinstance(task, dict):
                raise MasterToolError("SCHEDULE_TASK_NOT_FOUND", f"没有这条提醒：{payload['taskId']}")
            result = await task_scheduler.remove_task(payload["taskId"], owner_user_id=user_id)
            if not result.get("ok"):
                error_code = str(result.get("errorCode") or "SCHEDULE_CANCEL_FAILED")
                message = str(result.get("message") or "撤销失败")
                raise MasterToolError(
                    error_code,
                    "该提醒不属于当前账号，不能撤销" if error_code == "TASK_FORBIDDEN" else message,
                )
            return envelope(data={"taskId": payload["taskId"], "canceled": self._summarize(task)})

        except MasterToolError as error:
            return envelope(error=error)
        except Exception as error:  # noqa: BLE001 -- 工具必须回结构化错误,不向 agent loop 抛裸异常
            return envelope(
                error=MasterToolError(
                    "SCHEDULE_TOOL_FAILED",
                    f"定时提醒工具执行失败: {str(error)[:300]}",
                    retryable=True,
                )
            )


master_schedule_tool = MasterScheduleTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
