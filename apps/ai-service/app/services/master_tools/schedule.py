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

from ...core.tool_argument_hygiene import coerce_schema_value
from ...core.tool_argument_hygiene import is_blank_tool_value as _is_blank_tool_value
from .. import master_undo
from .registry import MasterToolError

TOOL_NAME = "master_schedule"

ACTION_VALUES = ["list", "create", "update", "cancel", "run"]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ACTION_VALUES, "description": '动作名:list/create/update/cancel/run'},
        "text": {"type": "string", "minLength": 1, "maxLength": 2000, "description": "提醒文案（建纯提醒任务时必填，到点写进总管会话）"},
        "title": {"type": "string", "maxLength": 80, "description": "任务标题（可选，≤80 字）"},
        "dailyAt": {"type": "string", "maxLength": 5, "description": "每天触发时间，24 小时制 HH:MM（例如 09:00）"},
        "everyMinutes": {"type": "integer", "minimum": 5, "maximum": 1440, "description": "间隔触发分钟数 5-1440（7×24 常驻用 everyMinutes=5 + startNow=true）"},
        "at": {"type": "string", "maxLength": 40, "description": "一次性触发时间（ISO 时间，例如 2026-12-12T15:00:00）"},
        "dispatchTo": {"type": "string", "maxLength": 120, "description": "单智能体自动派活目标（智能体名或定义 id）"},
        "mode": {
            "type": "string",
            "enum": [
                "single",
                "parallel",
                "pipeline",
                "debate",
                "vote",
                "critique",
                "team",
                "decomposed",
                "hierarchical",
            ],
            "description": (
                "多智能体编排形态（2026-12-11）：single 单人派活（等价 dispatchTo）；"
                "pipeline 流水线接力（给 steps）；parallel 并行分工、debate/vote/critique/team/"
                "decomposed/hierarchical 多人协作（给 agents）。task 作为顶层目标/初始输入。"
            ),
        },
        "agents": {
            "type": "array",
            "maxItems": 9,
            "description": "多智能体编排参与者数组（parallel/debate/vote/critique/team 等用；每项 name 或 definitionId，可带 goal）",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "name": {"type": "string", "maxLength": 120},
                    "definitionId": {"type": "string", "maxLength": 64},
                    "goal": {"type": "string", "maxLength": 4000},
                },
            },
        },
        "steps": {
            "type": "array",
            "maxItems": 9,
            "description": "pipeline 流水线步骤数组（每项 name 或 definitionId，可带 inputTemplate）",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "name": {"type": "string", "maxLength": 120},
                    "definitionId": {"type": "string", "maxLength": 64},
                    "inputTemplate": {"type": "string", "maxLength": 4000},
                },
            },
        },
        "task": {"type": "string", "maxLength": 4000, "description": "派给工作流的任务内容/初始输入（自动派活模式必填）"},
        "maxRounds": {
            "type": "integer",
            "minimum": 1,
            "maximum": 3,
            "description": "team 多轮研讨轮次（1=单轮汇总，2~3=上一轮摘要回传给每位成员继续深化）；debate/critique 也可用",
        },
        "startNow": {
            "type": "boolean",
            "description": "为 true 时建完立刻跑第一轮，不等下一个间隔（7×24 常驻开工用）",
        },
        "enabled": {
            "type": "boolean",
            "description": "update 时停用/启用：false 暂停（保留原配置，不再自动跑），true 恢复按原节奏接着跑",
        },
        "taskId": {"type": "string", "maxLength": 64, "description": "要修改/撤销/试跑的定时任务 id（update/cancel/run 必填）"},
        "confirm": {"type": "boolean", "description": "撤销确认：cancel 第一次不传只回将撤销的任务摘要、不删除；用户明确同意后传 true 再调"},
        "limit": {"type": "integer", "minimum": 1, "maximum": 50, "default": 20},
    },
}

DESCRIPTION = (
    "定时任务（总管自己的，按人归属）：用户要「每天/每周/到点提醒我」或「每天自动帮我跑 XX」时用它。"
    "list 列出自己建的（含下一次触发时间与类型），"
    "create 建一条（时间三选一：dailyAt=\"09:00\" 每天几点、everyMinutes=120 每多少分钟、"
    "at=\"2026-12-12T15:00:00\" 一次性具体时间；AI 员工要 7×24 全天候不停干活时，"
    "不要排每天几点：用 everyMinutes=5 + startNow=true 建常驻运转，建完立刻跑第一轮，"
    "之后约每 5 分钟接一轮、上一轮没跑完不叠跑）；两种形态："
    "① 提醒 —— text 必填，到点把这句话写进总管会话（绑了 IM 会同步推）；"
    "② 自动派活（工作流）—— 单智能体：dispatchTo 给名字或定义 id、task 写要它做的事；"
    "多智能体流水线：mode=\"pipeline\" + steps=[{name, inputTemplate}（支持 {input}/{prev_output}）] "
    "+ task 作初始输入；并行/评审等：mode=\"parallel|debate|vote|critique|team\" + agents=[{name, goal}]，"
    "team 可给 maxRounds=2~3 让上一轮摘要回传给成员多轮研讨（默认 1 轮）。"
    "到点自动跑，跑完把结果和失败原因汇报回总管会话。"
    "update 改一条（taskId 必填）：只给要改的字段——改时间给时间三选一、改文案给 text、"
    "改派活目标给 dispatchTo/mode，没给的沿用原值；暂停给 enabled=false（保留原配置，不再自动跑），"
    "恢复给 enabled=true（按原节奏接着跑）。"
    "cancel 撤销（taskId 必填，只能撤自己的；两段式：第一次不带 confirm 只回将撤销的任务摘要、不删除，"
    "必须把摘要给用户看并得到明确同意后，才可带 confirm=true 再调一次；同一轮预检+确认会被服务端拒绝；"
    "只想暂时停跑用 update enabled=false；cancel 后可在同一对话里说撤回，按取消前快照重建一条。"
    "run 立刻试跑一次（taskId 必填）：不等下一个触发点，马上验证这条配置对不对。每人最多 20 条。"
    "回执里只说「什么时间、提醒什么/派给谁」，**不要把 taskId 念给用户**（那是内部标识，"
    "用户记不住也用不上）；用户要改要撤时说哪一条，你先 list 对上就行。"
    "同族分工：只想知道/列出系统里已有哪些任务、不需要按人归属语义时，list_scheduled_tasks 更轻；"
    "纯后台周期任务（不绑到某个人的会话、不需要工作流派活）走 schedule_task；"
    "自动化流（trigger→action 编排）走 create_automation，改它的配置走 configure_automation_task。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys())

_MAX_TASKS_PER_USER = 20

_DAILY_RE = re.compile(r"^([01]?\d|2[0-3]):([0-5]\d)$")

# 多参与者编排：pipeline 走 steps，其余走 agents（与 agent_ops.dispatch 的 mode 表同源）。
_WORKFLOW_MODES = frozenset(
    {"parallel", "pipeline", "debate", "vote", "critique", "team", "decomposed", "hierarchical"}
)
_TEAM_MODES = frozenset({"debate", "vote", "critique", "team"})


def _pick_ref(item: dict[str, Any], index: int, label: str) -> dict[str, str]:
    """取出 name / definitionId 二选一，缺了直接拒（不猜）。"""
    name = str(item.get("name") or "").strip()
    definition_id = str(item.get("definitionId") or "").strip()
    if not name and not definition_id:
        raise MasterToolError(
            "SCHEDULE_STEPS_INVALID" if label == "步" else "SCHEDULE_AGENTS_INVALID",
            f"第 {index} 个参与者必须给 name（智能体名）或 definitionId",
        )
    ref: dict[str, str] = {}
    if name:
        ref["name"] = name[:120]
    if definition_id:
        ref["definitionId"] = definition_id[:64]
    return ref


def _normalize_steps(raw: Any) -> list[dict[str, str]]:
    """pipeline 的 steps：每步给 name/definitionId，inputTemplate 缺省 {input}。"""
    if not isinstance(raw, list) or not raw:
        raise MasterToolError(
            "SCHEDULE_STEPS_REQUIRED",
            "pipeline 流水线必须给 steps：每一步写清哪个智能体干什么（name + inputTemplate）",
        )
    if len(raw) > 9:
        raise MasterToolError("SCHEDULE_STEPS_INVALID", "steps 最多 9 步")
    steps: list[dict[str, str]] = []
    for index, item in enumerate(raw, start=1):
        if not isinstance(item, dict):
            raise MasterToolError("SCHEDULE_STEPS_INVALID", f"第 {index} 步必须是对象")
        step = _pick_ref(item, index, "步")
        template = str(item.get("inputTemplate") or "").strip() or "{input}"
        step["inputTemplate"] = template[:4000]
        steps.append(step)
    return steps


def _normalize_agents(mode: str, raw: Any) -> list[dict[str, str]]:
    """多参与者编排的 agents：每项 name/definitionId，goal 可选（缺省用顶层 task）。"""
    if not isinstance(raw, list) or not raw:
        raise MasterToolError(
            "SCHEDULE_AGENTS_REQUIRED",
            f"{mode} 必须给 agents：参与者列表（每项 name 或 definitionId）",
        )
    if len(raw) > 9:
        raise MasterToolError("SCHEDULE_AGENTS_INVALID", "agents 最多 9 个参与者")
    agents: list[dict[str, str]] = []
    for index, item in enumerate(raw, start=1):
        if not isinstance(item, dict):
            raise MasterToolError("SCHEDULE_AGENTS_INVALID", f"第 {index} 个参与者必须是对象")
        agent = _pick_ref(item, index, "人")
        goal = str(item.get("goal") or "").strip()
        if goal:
            agent["goal"] = goal[:4000]
        agents.append(agent)
    if mode in _TEAM_MODES and len(agents) < 2:
        raise MasterToolError("SCHEDULE_AGENTS_INVALID", f"{mode} 至少需要 2 个参与者")
    return agents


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

    def _normalize_schedule_payload(
        self, payload: dict[str, Any], *, for_update: bool = False
    ) -> dict[str, Any]:
        """
        把 create / update 共用的字段语义收口到一处（2026-12-11）。

        - 派活 / 工作流 / 纯提醒三形态的互斥与必填只在这里判一次；
        - `for_update` 只放宽「纯提醒必须有 text」这一条：改时间/改目标时可以不带文案。
        """
        dispatch_to = str(payload.get("dispatchTo") or "").strip()
        mode = str(payload.get("mode") or "").strip()
        text = str(payload.get("text") or "").strip()
        task = str(payload.get("task") or "").strip()
        if mode == "single" and not dispatch_to:
            # 工具参数面是 strict，模型常把 mode 填成中性占位 "single"；没有 dispatchTo
            # 就不是单人派活：纯提醒（含停用/改时间）当没给，避免把提醒误当派活而崩。
            if task:
                raise MasterToolError(
                    "SCHEDULE_DISPATCH_TARGET_REQUIRED",
                    "mode=single 单人派活必须同时给 dispatchTo（派给哪个智能体）；只提醒请去掉 mode 和 task",
                )
            payload.pop("mode", None)
            mode = ""
        workflow = bool(mode) and mode != "single"
        if workflow and mode not in _WORKFLOW_MODES:
            raise MasterToolError(
                "SCHEDULE_MODE_INVALID",
                f"mode 只支持 single 或 {sorted(_WORKFLOW_MODES)}",
            )
        if dispatch_to and workflow:
            raise MasterToolError(
                "SCHEDULE_MODE_CONFLICT",
                "dispatchTo 是单人派活；要做流水线/多人编排请改用 mode + steps/agents，两种写法只给一种",
            )
        if workflow:
            # 多智能体工作流：到点把整条编排真跑一遍，跑完汇报。
            if not task:
                raise MasterToolError(
                    "SCHEDULE_TASK_REQUIRED",
                    f"{mode} 编排必须给 task：到点的顶层目标（pipeline 会作为初始输入）",
                )
            payload["mode"] = mode
            payload["task"] = task
            if mode == "pipeline":
                payload["steps"] = _normalize_steps(payload.get("steps"))
                payload.pop("agents", None)
            else:
                payload["agents"] = _normalize_agents(mode, payload.get("agents"))
                payload.pop("steps", None)
            raw_rounds = payload.get("maxRounds")
            if "maxRounds" in payload and raw_rounds is not None:
                if isinstance(raw_rounds, bool):
                    raise MasterToolError("SCHEDULE_ROUNDS_INVALID", "maxRounds 必须是 1~3 的整数")
                try:
                    rounds = int(raw_rounds)
                except (TypeError, ValueError) as error:
                    raise MasterToolError(
                        "SCHEDULE_ROUNDS_INVALID", "maxRounds 必须是 1~3 的整数"
                    ) from error
                if rounds < 1 or rounds > 3:
                    raise MasterToolError("SCHEDULE_ROUNDS_INVALID", "maxRounds 只能是 1~3 轮")
                if mode in ("debate", "critique", "team"):
                    payload["maxRounds"] = rounds
                else:
                    payload.pop("maxRounds", None)
        elif dispatch_to:
            # 自动派活形态：到点把 task 真的派给该智能体跑，跑完回报。
            if not task:
                raise MasterToolError(
                    "SCHEDULE_TASK_REQUIRED",
                    "自动派活模式（dispatchTo）必须给 task：要这个智能体到点做什么",
                )
            payload["dispatchTo"] = dispatch_to
            payload["task"] = task
        elif not for_update and not text:
            raise MasterToolError(
                "SCHEDULE_TEXT_REQUIRED",
                "提醒模式必须给 text（到点要说的那句话）；要自动派活请给 dispatchTo + task",
            )
        if text:
            payload["text"] = text
        return payload

    def _build_callback(self, payload: dict[str, Any], user_id: str) -> dict[str, Any]:
        """create / update 共用的回调构造：从参数形状生成调度器要的 callback。"""
        title = str(payload.get("title") or "").strip()
        dispatch_mode = str(payload.get("mode") or "").strip()
        dispatch_target = str(payload.get("dispatchTo") or "").strip()
        is_workflow_mode = bool(dispatch_mode) and dispatch_mode != "single"
        if dispatch_target or is_workflow_mode:
            # 自动派活/工作流：回调走内部工具 `master_scheduled_dispatch`（不暴露给 LLM 的
            # 隐藏 handler）。args 全部由服务端构造，用户只能给 dispatchTo/task/mode/steps/agents
            # 的值，无法注入 tool_name 或任意回调参数 —— 不放大既有 mcp_tool 回调面。
            dispatch_args: dict[str, Any] = {
                "__user_id": user_id,
                "task": str(payload.get("task") or ""),
            }
            if is_workflow_mode:
                dispatch_args["mode"] = dispatch_mode
                if payload.get("steps"):
                    dispatch_args["steps"] = payload["steps"]
                if payload.get("agents"):
                    dispatch_args["agents"] = payload["agents"]
                if payload.get("maxRounds") is not None:
                    dispatch_args["maxRounds"] = payload["maxRounds"]
            else:
                dispatch_args["definition"] = payload["dispatchTo"]
            if title:
                dispatch_args["title"] = title
            if payload.get("text"):
                dispatch_args["note"] = payload["text"]
            return {
                "type": "mcp_tool",
                "tool_name": "master_scheduled_dispatch",
                "args": dispatch_args,
            }
        callback: dict[str, Any] = {
            "type": "master_notify",
            "userId": user_id,
            "text": payload.get("text") or "",
        }
        if title:
            callback["title"] = title
        return callback

    @staticmethod
    def _params_from_callback(callback: dict[str, Any]) -> dict[str, Any]:
        """把现有回调还原成 create 的参数形状，供 update 回填未给的字段。"""
        if str(callback.get("type") or "") != "mcp_tool":
            params: dict[str, Any] = {"text": callback.get("text") or ""}
            if callback.get("title"):
                params["title"] = callback.get("title")
            return params
        raw_args = callback.get("args")
        args: dict[str, Any] = raw_args if isinstance(raw_args, dict) else {}
        params = {"text": args.get("note") or "", "task": args.get("task") or ""}
        if args.get("definition"):
            params["dispatchTo"] = args.get("definition")
        if args.get("mode"):
            params["mode"] = args.get("mode")
        if args.get("steps"):
            params["steps"] = args.get("steps")
        if args.get("agents"):
            params["agents"] = args.get("agents")
        if args.get("maxRounds") is not None:
            params["maxRounds"] = args.get("maxRounds")
        if args.get("title"):
            params["title"] = args.get("title")
        return params

    def _build_create_trigger(self, arguments: dict[str, Any]) -> tuple[str, dict[str, Any]]:
        """把三种人话时间形态翻成调度器的 (trigger_type, trigger_config)。"""
        daily_at = str(arguments.get("dailyAt") or "").strip()
        every_minutes = arguments.get("everyMinutes")
        at = str(arguments.get("at") or "").strip()

        # 工具广告面是 strict：所有字段必填，模型于是给没用的那个填 0（或 "0"）。
        # 2026-12-15 实测：模型同时给 dailyAt="09:00" 和 everyMinutes=0，
        # 0 又不是 None，被判成「给了两种时间形态」⇒ SCHEDULE_TIME_CONFLICT，
        # 连着失败三次才试对，用户白等一分钟。<=0 的间隔在业务上也不可能
        # （最低 5 分钟），数字 0、字符串 "0"/"" 一律当没给。
        if isinstance(every_minutes, bool):
            every_minutes = None
        elif isinstance(every_minutes, str):
            text = every_minutes.strip()
            if not text:
                every_minutes = None
            else:
                try:
                    if float(text) <= 0:
                        every_minutes = None
                except ValueError:
                    # 不是数字就原样留着，让下面的 int() 报明确错误，这里不替它编话术。
                    pass
        elif isinstance(every_minutes, (int, float)) and every_minutes <= 0:
            every_minutes = None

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
            # 与 registry/ops/teams 同一判据:占位值当「没给」,否则 strict 面回填的
            # "None" 会被当成真的时间/任务名,建出一条跑不起来的定时任务。
            # 例外:`dispatchTo` 的空串是**明确意图**(把派活退回纯提醒),不是「没给」——
            # 若也当没给过滤,update 就永远清不掉旧派活目标(2026-12-14 实测)。
            if key in _ALLOWED_ARGS and key != "action":
                if key == "dispatchTo" and isinstance(value, str) and not value.strip():
                    payload[key] = ""
                elif not _is_blank_tool_value(value):
                    payload[key] = coerce_schema_value(
                        value, INPUT_SCHEMA["properties"].get(key)
                    )
        if action in ("create", "update"):
            payload = self._normalize_schedule_payload(payload, for_update=(action == "update"))
            if action == "create":
                payload["triggerType"], payload["triggerConfig"] = self._build_create_trigger(payload)
            elif any(key in payload for key in ("dailyAt", "everyMinutes", "at")):
                # update 允许不改时间：给了才重建触发器（三选一仍互斥）。
                payload["triggerType"], payload["triggerConfig"] = self._build_create_trigger(payload)
        if action in ("cancel", "run", "update"):
            task_id = str(payload.get("taskId") or "").strip()
            if not task_id:
                raise MasterToolError(
                    "SCHEDULE_TASK_ID_REQUIRED",
                    f"{action} 必须给 taskId（先用 list 查）",
                )
            payload["taskId"] = task_id
        return payload

    @staticmethod
    def _summarize(task: dict[str, Any]) -> dict[str, Any]:
        raw_callback = task.get("callback")
        callback: dict[str, Any] = raw_callback if isinstance(raw_callback, dict) else {}
        raw_callback_args = callback.get("args")
        callback_args: dict[str, Any] = (
            raw_callback_args if isinstance(raw_callback_args, dict) else {}
        )
        kind = "dispatch" if str(callback.get("type") or "") == "mcp_tool" else "remind"
        mode = str(callback_args.get("mode") or "").strip()
        target = str(callback_args.get("definition") or "").strip() or None
        if not target and kind == "dispatch":
            raw_steps = callback_args.get("steps")
            steps: list[Any] = raw_steps if isinstance(raw_steps, list) else []
            raw_agents = callback_args.get("agents")
            agents: list[Any] = raw_agents if isinstance(raw_agents, list) else []
            labels = {
                "parallel": "并行分工",
                "debate": "多轮辩论",
                "vote": "投票决策",
                "critique": "互相评审",
                "team": "团队协作",
                "decomposed": "任务分解",
                "hierarchical": "两级编排",
            }
            if mode == "pipeline" and steps:
                target = f"流水线 {len(steps)} 步"
            elif agents:
                target = f"{labels.get(mode, mode or '编排')} {len(agents)} 人"
        text = str(
            callback.get("text")
            or callback_args.get("note")
            or callback_args.get("task")
            or ""
        )
        return {
            "taskId": task.get("task_id"),
            "kind": kind,
            "mode": mode or ("single" if kind == "dispatch" else None),
            "target": target,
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
            # 最近一次执行结果(2026-12-11):列表要能回答"跑没跑、成没成"。
            "lastRunAt": task.get("last_run_at") or None,
            "lastStatus": task.get("last_status") or None,
            "lastError": task.get("last_error") or None,
            # 上次干了什么(2026-12-11):只有成/没成不够,列表要能点开看输出。
            "lastResult": task.get("last_result") or None,
        }

    async def restore_task_snapshot(
        self,
        *,
        task_id: str,
        user_id: str,
        snapshot: Any,
    ) -> dict[str, Any]:
        """撤回「修改定时任务」：把触发配置、回调与启停恢复成改动前快照。"""
        from ..scheduler_service import task_scheduler

        if not isinstance(snapshot, dict) or not task_id:
            return {
                "ok": False,
                "error": {"code": "INVALID_UNDO_SNAPSHOT", "message": "改动前快照缺失，无法恢复"},
            }
        current = await task_scheduler.get_task(task_id)
        task = current.get("task") if isinstance(current, dict) else None
        if not isinstance(task, dict):
            return {
                "ok": False,
                "error": {
                    "code": "TASK_NOT_FOUND",
                    "message": "这条定时任务已经不在了，可能已被撤销或删除",
                },
            }
        owner = str(task.get("owner_user_id") or "")
        if owner and owner != user_id:
            return {
                "ok": False,
                "error": {"code": "TASK_FORBIDDEN", "message": "这条定时任务不属于当前账号，不能撤回"},
            }
        result = await task_scheduler.update_task(
            task_id,
            trigger_config=snapshot.get("triggerConfig"),
            trigger_type=snapshot.get("triggerType"),
            callback=snapshot.get("callback"),
            enabled=bool(snapshot.get("enabled", True)),
        )
        if not result.get("ok"):
            return {
                "ok": False,
                "error": {
                    "code": str(result.get("errorCode") or "SCHEDULE_RESTORE_FAILED"),
                    "message": str(result.get("message") or "恢复定时任务失败"),
                },
            }
        return {
            "ok": True,
            "data": {"taskId": result.get("task_id") or task_id, "restored": True},
        }

    async def recreate_task_from_snapshot(
        self,
        *,
        user_id: str,
        snapshot: Any,
    ) -> dict[str, Any]:
        """撤回「撤销定时任务」：按取消前快照重新建一条并重新排程。"""
        from ..scheduler_service import task_scheduler

        if not isinstance(snapshot, dict):
            return {
                "ok": False,
                "error": {"code": "INVALID_UNDO_SNAPSHOT", "message": "取消前快照缺失，无法重建"},
            }
        trigger_type = str(snapshot.get("triggerType") or "")
        trigger_config = snapshot.get("triggerConfig")
        callback = snapshot.get("callback")
        if not trigger_type or not isinstance(trigger_config, dict) or not isinstance(callback, dict):
            return {
                "ok": False,
                "error": {"code": "INVALID_UNDO_SNAPSHOT", "message": "取消前快照不完整，无法重建"},
            }
        result = await task_scheduler.add_task(
            None,
            trigger_type,
            trigger_config,
            callback,
            conversation_id=snapshot.get("conversationId"),
            owner_user_id=user_id,
            run_immediately=False,
        )
        if not result.get("ok"):
            return {
                "ok": False,
                "error": {
                    "code": str(result.get("errorCode") or "SCHEDULE_RECREATE_FAILED"),
                    "message": str(result.get("message") or "重建定时任务失败"),
                },
            }
        new_id = str(result.get("task_id") or "")
        if new_id and not bool(snapshot.get("enabled", True)):
            await task_scheduler.update_task(new_id, enabled=False)
        return {
            "ok": True,
            "data": {"taskId": new_id, "recreated": True, "nextRunAt": result.get("next_run_at") or None},
        }

    async def handle(
        self,
        arguments: dict[str, Any],
        *,
        user_id: str,
        session_id: str | None = None,
    ) -> dict[str, Any]:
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
                dispatch_mode = str(payload.get("mode") or "").strip()
                callback = self._build_callback(payload, user_id)
                result = await task_scheduler.add_task(
                    None,
                    payload["triggerType"],
                    payload["triggerConfig"],
                    callback,
                    owner_user_id=user_id,
                    run_immediately=payload.get("startNow") is True,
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
                await master_undo.record_schedule_create(
                    user_id=user_id, session_id=session_id, payload=payload, result=result
                )
                return envelope(
                    data={
                        # 内部 id 不外露（2026-12-15 实测）：原先回执带 taskId，模型
                        # 每次都把 32 位十六进制原样念给用户（「任务 ID d3525b6…」），
                        # 用户既记不住也用不上。要撤/改时用户只要说「那条喝水提醒」，
                        # 模型按 list 就能对上，不需要把 id 摆到人眼前。
                        "scheduled": payload.get("title")
                        or payload.get("text")
                        or payload.get("task")
                        or "这条提醒",
                        "nextRunAt": result.get("next_run_at") or None,
                        "kind": "dispatch" if callback.get("type") == "mcp_tool" else "remind",
                        "mode": dispatch_mode or None,
                        "target": payload.get("dispatchTo") or None,
                        "steps": len(payload.get("steps") or []) or None,
                        "agents": len(payload.get("agents") or []) or None,
                        "triggerType": payload["triggerType"],
                        "triggerConfig": payload["triggerConfig"],
                        "text": payload.get("text") or payload.get("task"),
                    }
                )

            if action == "update":
                check = await task_scheduler.get_task(payload["taskId"])
                current = check.get("task")
                if not check.get("ok") or not isinstance(current, dict):
                    raise MasterToolError(
                        "SCHEDULE_TASK_NOT_FOUND", f"没有这条提醒：{payload['taskId']}"
                    )
                if str(current.get("owner_user_id") or "") != user_id:
                    raise MasterToolError("TASK_FORBIDDEN", "这不是你的定时任务，不能改")
                given: dict[str, Any] = {
                    key: payload[key]
                    for key in (
                        "text",
                        "title",
                        "dailyAt",
                        "everyMinutes",
                        "at",
                        "dispatchTo",
                        "task",
                        "mode",
                        "agents",
                        "steps",
                        "maxRounds",
                    )
                    if key in payload
                }
                # 未给的字段从现有回调回填：只改时间时，派活目标与文案必须原样保住。
                raw_current_callback = current.get("callback")
                merged: dict[str, Any] = {
                    **self._params_from_callback(
                        raw_current_callback if isinstance(raw_current_callback, dict) else {}
                    ),
                    **given,
                }
                if (
                    "dispatchTo" in given
                    and not str(given.get("dispatchTo") or "").strip()
                    and not any(key in given for key in ("task", "agents", "steps", "maxRounds"))
                    and str(given.get("mode") or "").strip() in ("", "single")
                ):
                    # 显式把派活/编排退回纯提醒：旧回调里的 mode/task/编排字段只是回填出来的，
                    # 不清干净会被当成仍然要派活，导致 dispatchTo="" 对流水线等编排不生效。
                    for key in ("mode", "task", "steps", "agents", "maxRounds"):
                        merged.pop(key, None)
                merged = self._normalize_schedule_payload(merged, for_update=True)
                result = await task_scheduler.update_task(
                    payload["taskId"],
                    trigger_config=payload.get("triggerConfig"),
                    trigger_type=payload.get("triggerType"),
                    callback=self._build_callback(merged, user_id),
                    enabled=payload["enabled"] if isinstance(payload.get("enabled"), bool) else None,
                )
                if not result.get("ok"):
                    raise MasterToolError(
                        str(result.get("errorCode") or "SCHEDULE_UPDATE_FAILED"),
                        str(result.get("message") or "定时任务没改成"),
                    )
                refreshed = await task_scheduler.get_task(payload["taskId"])
                refreshed_task = (
                    refreshed.get("task")
                    if refreshed.get("ok") and isinstance(refreshed.get("task"), dict)
                    else None
                )
                await master_undo.record_schedule_update(
                    user_id=user_id,
                    session_id=session_id,
                    payload=payload,
                    before=current,
                    result=refreshed_task,
                )
                return envelope(
                    data={
                        # 同样不回 taskId：入参已经有 id 了，回显只会被原样念给用户。
                        "updated": (
                            self._summarize(refreshed.get("task") or {})
                            if refreshed.get("ok")
                            else None
                        ),
                    }
                )

            if action == "run":
                result = await task_scheduler.run_now(payload["taskId"], owner_user_id=user_id)
                if not result.get("ok"):
                    error_code = str(result.get("errorCode") or "SCHEDULE_RUN_FAILED")
                    message = str(result.get("message") or "试跑失败")
                    if error_code == "FORBIDDEN":
                        # 与 cancel/update 同一枚对外错误码，HTTP 面 403 映射无需再加空格。
                        error_code = "TASK_FORBIDDEN"
                        message = "该定时任务不属于当前账号，不能试跑"
                    raise MasterToolError(error_code, message)
                refreshed = await task_scheduler.get_task(payload["taskId"])
                return envelope(
                    data={
                        "ranAt": result.get("ranAt"),
                        "ran": (
                            self._summarize(refreshed.get("task") or {})
                            if refreshed.get("ok")
                            else None
                        ),
                    }
                )

            # cancel（两段式：第一次只回预检摘要，用户明确同意后再带 confirm=true 真撤销）
            check = await task_scheduler.get_task(payload["taskId"])
            task = check.get("task")
            if not check.get("ok") or not isinstance(task, dict):
                raise MasterToolError("SCHEDULE_TASK_NOT_FOUND", f"没有这条提醒：{payload['taskId']}")
            if str(task.get("owner_user_id") or "") != user_id:
                raise MasterToolError("TASK_FORBIDDEN", "该提醒不属于当前账号，不能撤销")
            summary = self._summarize(task)
            if payload.get("confirm") is not True:
                return envelope(
                    data={
                        "status": "preview",
                        "needsConfirm": True,
                        "canceled": summary,
                        "hint": "这次没有撤销任何定时任务；请把将撤销的任务摘要给用户看，等用户下一条消息明确同意后再带 confirm=true 重调 cancel。",
                    }
                )
            result = await task_scheduler.remove_task(payload["taskId"], owner_user_id=user_id)
            if not result.get("ok"):
                error_code = str(result.get("errorCode") or "SCHEDULE_CANCEL_FAILED")
                message = str(result.get("message") or "撤销失败")
                raise MasterToolError(
                    error_code,
                    "该提醒不属于当前账号，不能撤销" if error_code == "TASK_FORBIDDEN" else message,
                )
            await master_undo.record_schedule_cancel(
                user_id=user_id,
                session_id=session_id,
                payload=payload,
                before=task,
            )
            return envelope(data={"canceled": summary})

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
