# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type, attr-defined"

"""总管智能体 · `agent_ops` 工具（P3-05）。

已落地十种 dispatch：single / parallel / pipeline / debate / vote / critique /
team / recursive / decomposed / hierarchical，全部创建父 run、真实执行并写步骤事件；
hierarchical 额外把每个「对话任务」落成 parentRunId 指向父 run 的子 run。
另含运行只读面（run_list/get/logs/artifacts/stats）+ pause/resume/talk +
run_cancel/run_stop（当前进程硬取消，跨进程通过 Redis 取消位通知执行实例）+ run_retry（按 dispatchPayload 重建）。
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import os
import re
import time
import uuid
from typing import Any

import httpx

from ...core.internal_ticket import (
    InternalServiceCredentialError,
    internal_service_headers,
)
from ...core.tool_argument_hygiene import coerce_schema_value
from ...core.tool_argument_hygiene import is_blank_tool_value as _is_blank_tool_value
from ..agent_run_cancel_bus import (
    request_remote_cancel,
    request_remote_steer,
    start_remote_cancel_watch,
    stop_remote_cancel_watch,
)
from ..agent_task_registry import (
    cancel_tasks,
    register_run_control,
    register_task,
    request_local_steer,
    request_local_stop,
    run_task_key,
    session_task_key,
    unregister_run_control,
    unregister_task,
)
from ..master_model_tier import current_tier, deployment_master_model

TOOL_NAME = "agent_ops"

# 跨实例取消发出后等待执行实例收口的时间；超时如实返回 remote_requested，不冒充已停。
_REMOTE_CANCEL_TIMEOUT_SECONDS = 10.0
_REMOTE_CANCEL_POLL_SECONDS = 0.5
# 优雅停止要等当前步骤收口，给足时间；超时只报 stop_requested，不硬砍。
_GRACEFUL_STOP_TIMEOUT_SECONDS = 30.0
# 只在「安全边界」暂停：参与者/阶段之间不留下半条中间状态。
# team/recursive 的扇出没有可序列化的参与者边界，暂不纳入，避免报出假暂停。
_PAUSABLE_RUN_MODES = frozenset(
    {
        "single",
        "parallel",
        "pipeline",
        "debate",
        "vote",
        "critique",
        "decomposed",
        "hierarchical",
    }
)

#: LLM 会把占位 UUID 当成真实 definitionId 传（2026-12-14 实测 agent_ops.dispatch
#: 带全零 id 且同时给了正确的 name）。这类值必须当「没给 id」看待：否则它先于
#: name 命中解析、裸名永远轮不到，总管明明点名了内置智能体也落成 AGENT_NOT_FOUND。
_PLACEHOLDER_DEFINITION_IDS = frozenset(
    {
        "00000000-0000-0000-0000-000000000000",
        "ffffffff-ffff-ffff-ffff-ffffffffffff",
    }
)

#: 注册表管理员角色，与 API `isRegistryAdmin` 同口径（roleId == 1）。
#: 管理员在列表接口能看到全部定义，总管解析引用时也必须用同一可见面，
#: 否则会出现「列表里看得见、派活报 AGENT_NOT_FOUND」的割裂。
_REGISTRY_ADMIN_ROLE_ID = 1


def _is_registry_admin(user_role: int | None) -> bool:
    return user_role == _REGISTRY_ADMIN_ROLE_ID


#: 上游 schema 填充会把没给的可选参数补成**字符串** "None" / "null" / "undefined"
#: （2026-12-14 实测:模型只给了 name,handler 收到的 definitionId 却是 "None"）。
#: 它们和占位 UUID 同属「这不是一个引用」，一律让位给 name。
_NON_REFERENCE_TOKENS = frozenset({"none", "null", "undefined", "nil", "nan"})


def _is_uuid(value: str) -> bool:
    try:
        uuid.UUID(value)
    except (ValueError, AttributeError, TypeError):
        return False
    return True


def _definition_ref(payload: dict[str, Any]) -> str:
    """取 dispatch 的目标引用：有效 definitionId 优先，占位/填充值让位给 name。"""
    raw_id = str(payload.get("definitionId") or "").strip()
    token = raw_id.lower()
    if raw_id and token not in _PLACEHOLDER_DEFINITION_IDS and token not in _NON_REFERENCE_TOKENS:
        return raw_id
    name = str(payload.get("name") or "").strip()
    return "" if name.lower() in _NON_REFERENCE_TOKENS else name


def _ops_timeout_budget(payload: dict[str, Any]) -> float:
    """本次 agent_ops 调用的预算(秒),与 MCP 守卫、循环守卫同一判据。"""
    from ...core.tool_timeout_policy import resolve_tool_timeout_budget

    return float(resolve_tool_timeout_budget("agent_ops", payload).tool_budget_s)


def _cancel_outcome(*, elapsed_s: float, budget_s: float) -> tuple[str, str]:
    """被取消时判「超时掐断」还是「用户停止」(2026-12-14 立)。

    病灶:工具超时由外层 `asyncio.wait_for` 取消 handler task,handler 只能看到
    `CancelledError`,旧实现一律记成「用户取消执行」—— 驾驶舱里一条超时被读成
    用户自己的操作,分诊直接错。按「已跑时长是否逼近预算」区分:95% 以上视为超时,
    其余仍算用户停止。1 分钟以内的预算不参与判定(测试与亚分钟档会误伤)。
    """
    if budget_s >= 60 and elapsed_s >= budget_s * 0.95:
        return (
            "AGENT_RUN_TIMEOUT",
            f"工具执行超时被中止（等了 {int(elapsed_s)} 秒，预算 {int(budget_s)} 秒）",
        )
    return ("AGENT_RUN_CANCELED", "用户取消执行")


ACTION_VALUES = [
    # 2026-12-21 实测:DeepSeek/Qwen/豆包都按枚举首位强偏置选动作,health 排最后时
    # 「查运行控制面健康」全被选成 run_list;把 health 放首位后三系都正确选 health。
    "health",
    "run_summary",
    "chat_list",
    "dispatch",
    "run_list",
    "run_get",
    "run_logs",
    "run_history",
    "chat_history",
    "chat_send",
    "chat_delete",
    "chat_rename",
    "run_artifacts",
    "run_stats",
    "run_talk",
    "run_pause",
    "run_resume",
    "run_stop",
    "run_retry",
    "run_cancel",
]

_IMPLEMENTED = frozenset(
    {
        "dispatch",
        "run_list",
        "run_get",
        "run_logs",
        "run_history",
        "chat_list",
        "chat_history",
        "chat_send",
        "chat_delete",
        "chat_rename",
        "run_artifacts",
        "run_stats",
        "run_summary",
        "run_pause",
        "run_resume",
        "run_talk",
        "run_stop",
        "run_retry",
        "run_cancel",
        "health",
    }
)

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ACTION_VALUES, "description": '动作名:health=检查总管运行控制面自身健康状态(用户问控制面是否正常/健康时直接选 health,不要拿 run_list 代替); run_summary=按天汇总运行(次数/成功率/失败数/耗时/用量,用户问「最近N天运行情况/一共多少次运行/成功和失败情况/最近干得怎么样」时直接选 run_summary,不要用 run_list 或 run_history 代替); chat_list=列出与智能体的单聊会话(用户问「有哪些单聊会话/最近和哪些智能体聊过天」时直接选 chat_list,不要拿 run_list 代替); dispatch=派活; run_list=列运行条目(不是统计汇总); run_get=查某次详情; run_history=看某次完整对话'},
        "definitionId": {
            "type": "string",
            "format": "uuid",
            "description": (
                "目标智能体的定义 id。必须原样使用 agent_registry.list / inspect 返回的 "
                "definitionId，不要自己编 UUID。全零 UUID 与字符串 None 会被当成「没给」。"
            ),
        },
        "name": {
            "type": "string",
            "description": (
                "目标智能体的名字。必须原样使用 agent_registry 返回的 name（英文机器名，例如 "
                "devops）或中文 displayName（例如「DevOps 工程师」），不要自造 slug 或缩写。"
                "与 definitionId 同时给出时以 definitionId 为准。"
            ),
        },
        "mode": {
            "type": "string",
            "description": "协作模式:single 单跑、parallel 并行、pipeline 流水线、debate 辩论、vote 投票、critique 互评、decomposed 拆解、hierarchical 分层、team 团队、recursive 递归",
            "enum": [
                "single",
                "parallel",
                "pipeline",
                "debate",
                "vote",
                "critique",
                "decomposed",
                "hierarchical",
                "team",
                "recursive",
            ],
        },
        "goal": {"type": "string", "maxLength": 8000, "description": "派发目标/任务内容（dispatch 必填，≤8000 字；单智能体派活也兼容 message 字段，但优先用 goal）"},
        "async": {
            "type": "boolean",
            "default": False,
            "description": (
                "对 single 与 multi（parallel/pipeline/debate/vote/critique/"
                "decomposed/hierarchical/team/recursive）都生效。true = 建好 run 立刻返回 runId，"
                "编排在后台跑，用户不用干等；跑完用 run_get 或「我的任务」看结果与产物。"
                "默认 false：等它跑完再回话。耗时长、不需要当场拿结果的任务传 true。"
            ),
        },
        "permissionMode": {
            "type": "string",
            "enum": ["default", "acceptEdits"],
            "description": (
                "可选权限档。默认 default（高危工具逐个审批）；开发类派发可显式用 "
                "acceptEdits 让写文件等编辑动作走安全自动批准，不开放 bypassPermissions。"
            ),
        },
        "maxRounds": {"type": "integer", "minimum": 1, "maximum": 6, "description": "debate/critique 轮次；team 为多轮研讨轮次（执行侧最多 3 轮）"},
        "maxConversationTasks": {
            "type": "integer",
            "minimum": 1,
            "maximum": 6,
            "default": 4,
            "description": "hierarchical 第一层对话任务数，默认 4",
        },
        "maxSubTasks": {
            "type": "integer",
            "minimum": 1,
            "maximum": 10,
            "default": 5,
            "description": "hierarchical 每个对话任务再拆的 subagent 子任务数，默认 5",
        },
        "strategy": {
            "type": "string",
            "enum": ["merge", "best_of", "consensus"],
            "description": "team 模式的聚合策略，默认 merge",
        },
        "chunks": {
            "type": "array",
            "maxItems": 20,
            "items": {"type": "string", "minLength": 1, "maxLength": 12000},
            "description": "recursive 模式的原文分片；不传则拒绝执行",
        },
        "depth": {"type": "integer", "minimum": 1, "maximum": 3, "default": 1},
        "maxCharsPerNode": {
            "type": "integer",
            "minimum": 1024,
            "maximum": 32768,
            "default": 8192,
        },
        "decomposeStrategy": {
            "type": "string",
            "enum": ["sequential", "parallel", "dag"],
            "description": "decomposed 模式的任务分解策略，默认 dag",
        },
        "constraints": {"type": "array", "items": {"type": "string"}, "maxItems": 16, "description": "任务约束条件数组（可选，最多 16 条）"},
        "deliverables": {"type": "array", "items": {"type": "string"}, "maxItems": 16, "description": "期望交付物数组（可选，最多 16 条）"},
        "budget": {"type": "object", "description": "预算配置对象（可选）"},
        "agents": {
            "type": "array",
            "maxItems": 9,
            "description": "parallel/debate/vote/critique/team/recursive/decomposed/hierarchical 的参与者；每项必须有 definitionId 或 name",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "definitionId": {"type": "string", "format": "uuid"},
                    "name": {"type": "string"},
                    "goal": {"type": "string", "maxLength": 8000},
                },
            },
        },
        "steps": {
            "type": "array",
            "maxItems": 9,
            "description": "pipeline 模式的步骤；inputTemplate 支持 {input}/{prev_output}/{step}",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["inputTemplate"],
                "properties": {
                    "definitionId": {"type": "string", "format": "uuid"},
                    "name": {"type": "string"},
                    "inputTemplate": {"type": "string", "maxLength": 8000},
                },
            },
        },
        "runId": {"type": "string", "format": "uuid", "description": "运行 id（run_get/run_logs/run_history/run_artifacts/run_talk/run_pause/run_resume/run_stop/run_retry/run_cancel 必填）"},
        "sessionId": {
            "type": "string",
            "maxLength": 200,
            "description": (
                "会话 id。单聊：chat_history/chat_delete/chat_rename 必填；chat_send 可选，传了就在原对话里接着说、"
                "不传则新开一段。形如 agent-<definitionId>-<时间戳>，先用 chat_list 原样查回再传。"
                "运行列表/汇总：run_list / run_summary 可选，按某次总管对话收口；一般不用手传，"
                "要只看当前这轮对话就用 currentSession=true。其它 action 不需要这个字段。"
            ),
        },
        "currentSession": {
            "type": "boolean",
            "default": False,
            "description": (
                "只对 run_list / run_summary 生效：true 时只看当前这轮总管对话派出的任务或成绩，"
                "用户说「这次对话」「刚才这几件」时传 true；跨会话总览不要传。"
            ),
        },
        "title": {
            "type": "string",
            "maxLength": 80,
            "description": "单聊会话的新标题（chat_rename 必填，最多 60 字，超出截断；空白会拒绝）",
        },
        "confirm": {
            "type": "boolean",
            "description": "删除确认：chat_delete 不可恢复，必须先向用户说明并取得明确确认，再传 true 调用；仅在工具层校验，不发给后端",
        },
        "query": {
            "type": "string",
            "maxLength": 200,
            "description": "只对 chat_list 生效：按会话标题或消息内容收窄搜索（可选）。",
        },
        "days": {
            "type": "integer",
            "minimum": 1,
            "maximum": 90,
            "default": 7,
            "description": (
                "只对 run_summary 生效：统计最近几天的运行（默认 7 天、最多 90 天）。"
                "返回成功率、平均与第 90 百分位耗时、token/积分总量、按编排模式的分布；"
                "可再配合 definitionId / sessionId 收口到某个智能体或某次总管对话。"
            ),
        },
        "reassignTo": {
            "type": "string",
            "maxLength": 64,
            "description": (
                "只对 run_retry 生效：换一个执行者按原目标重跑。填智能体名字或 definitionId；"
                "仅 single 模式支持，多参与者请重新 dispatch 并显式指定参与者。"
            ),
        },
        "message": {"type": "string", "maxLength": 4000, "description": "给子智能体的追加消息（run_talk 用）、单聊正文（chat_send 用）或单智能体派活任务内容（dispatch 兼容，优先用 goal）"},
        "executionTarget": {
            "type": "string",
            "enum": ["local", "cloud"],
            "default": "local",
            "description": "dispatch 执行位置：local 本实例；cloud 转发到 CLOUD_EXECUTOR_URL 指定的云端执行器",
        },
        "planOnly": {
            "type": "boolean",
            "default": False,
            "description": (
                "只出方案、不执行：校验与真派完全相同，返回模式、参与者、步骤、预计运行次数，"
                "但不建 run、不落账本、不调模型。大任务先预演给用户看，确认后再真派。"
            ),
        },
        "delivery": {"type": "string", "description": "投递方式:auto 自动、steer 插话、queue 排队、continue 续跑", "enum": ["auto", "steer", "queue", "continue"]},
        "limit": {"type": "integer", "minimum": 1, "maximum": 200, "default": 50},
        "cursor": {"type": "string", "description": "运行列表分页游标：把上一页回执里的 nextCursor 原样回传即可"},
        "runStatus": {
            "type": "string",
            "description": "运行状态过滤:queued 排队、running 运行中、paused 暂停、succeeded 成功、failed 失败、canceled 取消、timeout 超时、blocked 阻塞",
            "enum": ["queued", "running", "paused", "succeeded", "failed", "canceled", "timeout", "blocked"],
        },
        "afterSeq": {"type": "integer", "minimum": 0, "description": "增量读取日志/事件的起点序号（默认 0）"},
    },
}

DESCRIPTION = (
    "查看和控制智能体运行：dispatch 支持 single / parallel / pipeline / debate / vote / critique / team / recursive / decomposed / hierarchical，"
    "会创建父 run、真实执行并写步骤事件；hierarchical 是两级编排：先把 goal 拆成多个对话任务，"
    "每个对话任务再独立拆 subagent 并行执行，并各自落一条子 run（parentRunId 指向父 run），"
    "顶层步骤返回 children 子步骤明细；"
    "run_list/run_get/run_logs/run_artifacts/run_stats 可查；"
    "run_summary 汇总最近 N 天（days 默认 7、最多 90，可按 definitionId/sessionId 收口）的"
    "成功率、平均与第 90 百分位耗时、token/积分总量与按模式的分布，用于回答「最近干得怎么样」；"
    "run_history 调阅某个 run 的完整对话历史（user/assistant 原话），用于接手子智能体上下文前先看清它聊过什么；"
    "chat_list 列当前用户与某些智能体的单聊会话（可按 definitionId/name 收窄、query 搜内容），"
    "chat_history 按 sessionId 调阅那次单聊的 user/assistant 原话——接续「上次跟某某聊的那件事」先用这两个；"
    "chat_send 向某只智能体的单聊会话真发一条消息并等它回复（definitionId 或 name 指定对象；"
    "带 chat_list 查回的 sessionId 就接续原对话，不带则新开一段），返回的 reply 是它的原话；"
    "chat_delete 按 sessionId 删除当前用户某只智能体的一条单聊会话（不可恢复，删前必须先向用户说明并取得明确确认，确认后传 confirm=true 才能调用，服务端硬门会校验）；"
    "chat_rename 按 sessionId 给当前用户某只智能体的单聊会话改标题（title 必填、去空白后最多 60 字）；"
    "run_pause/run_resume/run_talk 可操作当前实例的在飞会话；run_pause/run_resume 只在有安全边界的模式上可用"
    "（single/parallel/pipeline/debate/vote/critique/decomposed/hierarchical）；team/recursive 没有可暂停的中间边界，"
    "要改方向用 run_talk 注入要求、要收工用 run_stop 优雅停止；"
    "run_cancel/run_stop 硬取消：本进程直接 cancel，跨进程通过 Redis 取消位通知执行实例；"
    "run_retry 按创建 run 时保存的 dispatchPayload 重建新 run；"
    "传 reassignTo（名字或 definitionId）可换一个执行者重跑，仅 single 或单参与者编排，多参与者会被拒绝。"
    "dispatch 传 planOnly=true 只回方案（模式/参与者/步骤/预计次数），不建 run、不调模型，"
    "适合大任务先给用户确认。"
    "health 查总管运行控制面自身的健康状态（控制面是否可用、调度与运行队列是否正常）；"
    "用户问「总管运行控制面健康状态/控制面是否正常」时直接调用 action=health，"
    "不要用 run_list 代替（run_list 只列最近派发的运行记录）。"
    "同族分工：要先看有哪些智能体、看某个定义长什么样（能力/工具/最近战绩）走 agent_registry（list/inspect）；"
    "工作区里那批（对话式创建、按工作区隔离）走 workspace_agents；"
    "把它们编成固定团队长期复用走 agent_teams；一次性的多角色并行写/评走 orchestrate_agents。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys())
# 每种 action 只认自己那组参数(2026-12-15 立)。
# 病灶实测:模型在 strict 面里给每个字段都填值,查账本时也把 dispatch 那一套
# (`async=false` / `mode` / `goal` …)一起带上来。api 侧 `registryOpsSchema` 是
# `.strict()`,多一个键就整单 400,而错误文本只有「参数错误」—— 模型只能盲试,
# 一次问答白烧 1~2 轮迭代(实测 4 轮里 2 轮废、23 秒)。
# 记 `_ALLOWED_ARGS`(整张 schema 的键)只挡住 schema 里不存在的东西,
# 挡不住"另一个 action 才用的键";这张表按 action 收口,多余键在出口就丢。
_ACTION_ARGS: dict[str, frozenset[str]] = {
    "dispatch": frozenset(
        {
            "definitionId",
            "name",
            "mode",
            "goal",
            "message",
            "async",
            "permissionMode",
            "maxRounds",
            "maxConversationTasks",
            "maxSubTasks",
            "strategy",
            "chunks",
            "depth",
            "maxCharsPerNode",
            "decomposeStrategy",
            "constraints",
            "deliverables",
            "budget",
            "agents",
            "steps",
            "executionTarget",
            "planOnly",
            "delivery",
        }
    ),
    "run_list": frozenset({"definitionId", "runStatus", "limit", "cursor", "sessionId", "currentSession"}),
    "run_get": frozenset({"runId"}),
    "run_logs": frozenset({"runId", "afterSeq", "limit"}),
    "run_history": frozenset({"runId", "limit"}),
    "chat_list": frozenset({"definitionId", "name", "query", "limit"}),
    "chat_history": frozenset({"sessionId", "limit"}),
    "chat_send": frozenset({"definitionId", "name", "sessionId", "message"}),
    "chat_delete": frozenset({"definitionId", "name", "sessionId", "confirm"}),
    "chat_rename": frozenset({"definitionId", "name", "sessionId", "title"}),
    "run_artifacts": frozenset({"runId"}),
    "run_stats": frozenset({"runId"}),
    "run_summary": frozenset({"days", "definitionId", "sessionId", "currentSession"}),
    "run_talk": frozenset({"runId", "message", "delivery"}),
    "run_pause": frozenset({"runId"}),
    "run_resume": frozenset({"runId"}),
    "run_stop": frozenset({"runId"}),
    "run_cancel": frozenset({"runId"}),
    "run_retry": frozenset({"runId", "reassignTo", "background"}),
    "health": frozenset(),
}
# 2026-12-28 实测：用户要「失败的运行列表」时，弱模型常误选 run_summary，
# 只拿到一堆汇总数字，看不到具体运行条目。工具描述之外再按用户原话做一层
# 确定性动作纠偏：明确要列表/明细 -> run_list，并按原话收口运行状态。
_RUN_LIST_REQUEST_RE = re.compile(
    r"(?:(?:失败|出错|异常|取消|超时|成功)的?(?:运行|任务)(?:列表|记录|明细)?|"
    r"(?:运行|任务)(?:列表|记录|明细)|"
    r"(?:列出|列一下|列出来|列举|看看|查一下|查询|有哪些|哪些)[^。！？\n]{0,16}(?:运行|任务)|"
    r"(?:运行|任务)[^。！？\n]{0,12}(?:有哪些|列表|明细|列出来))"
)
_RUN_SUMMARY_REQUEST_RE = re.compile(
    r"(?:汇总|统计|成功率|失败率|平均耗时|总耗时|"
    r"一共(?:运行|跑)?了?(?:多少|几)|总共(?:运行|跑)?了?(?:多少|几)|"
    r"运行情况|干得怎么样|表现如何|成绩如何|用了多少|token|积分)",
    re.IGNORECASE,
)
_RUN_STATUS_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("failed", re.compile(r"(?:失败|出错|报错|异常|挂了|没成功)")),
    ("canceled", re.compile(r"(?:取消|中止)")),
    ("timeout", re.compile(r"超时")),
    ("succeeded", re.compile(r"(?:成功|跑完|完成)")),
    ("running", re.compile(r"(?:运行中|正在跑|在跑|执行中)")),
    ("paused", re.compile(r"暂停")),
    ("queued", re.compile(r"排队")),
    ("blocked", re.compile(r"(?:阻断|阻塞)")),
)

# 2026-12-28 实测：用户明明要「汇总最近 7 天运行情况」，模型却误选了 run_list，
# 只列条目不给次数/成功率；而提示词里常见的兜底句「如果没有运行记录就如实说明」
# 含有「运行记录」字样，会被列表正则误判成列表意图。匹配列表意图前先剔除这类
# 无记录兜底从句，避免把真正的汇总请求留在 run_list。
_RUN_NO_RECORD_CLAUSE_RE = re.compile(
    r"(?:如果|要是|若)?(?:没有|无)[^。；！？\n]{0,16}?(?:运行记录|记录|数据|运行)[^。；！？\n]*"
)
_RUN_DAYS_CN_DIGITS = {
    "零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4,
    "五": 5, "六": 6, "七": 7, "八": 8, "九": 9,
}
_RUN_DAYS_RE = re.compile(r"最近\s*([0-9]{1,3}|[零一二两三四五六七八九十]{1,3})\s*天")


def _cn_small_number(text: str) -> int | None:
    """把「七」「十四」「三十」这类不超过 99 的中文数字转成整数；不认识返回 None。"""
    if not text:
        return None
    if "十" not in text:
        if len(text) == 1 and text in _RUN_DAYS_CN_DIGITS:
            return _RUN_DAYS_CN_DIGITS[text]
        return None
    tens_text, _, ones_text = text.partition("十")
    tens = 1 if tens_text == "" else _RUN_DAYS_CN_DIGITS.get(tens_text)
    ones = 0 if ones_text == "" else _RUN_DAYS_CN_DIGITS.get(ones_text)
    if tens is None or ones is None:
        return None
    return tens * 10 + ones


def _run_days_from_prompt(user_input: str | None) -> int | None:
    """原话写了「最近 N 天」就取 N（限定 1~90）；没写或写不清返回 None 用默认 7 天。"""
    text = str(user_input or "")
    for match in _RUN_DAYS_RE.finditer(text):
        token = match.group(1)
        value = int(token) if token.isdigit() else _cn_small_number(token)
        if value is not None and 1 <= value <= 90:
            return value
    return None


def _run_prompt_has_list_intent(text: str) -> bool:
    """剔除「没有运行记录就说明」这类兜底从句后，再看用户是否明确要列表/明细。"""
    cleaned = _RUN_NO_RECORD_CLAUSE_RE.sub("", str(text or ""))
    return bool(_RUN_LIST_REQUEST_RE.search(cleaned))


def _run_status_from_prompt(user_input: str | None) -> str | None:
    """原话只点名一种运行状态时返回该状态；同时提成功和失败等歧义情况不猜。"""
    text = str(user_input or "")
    if not text:
        return None
    matched = [code for code, pattern in _RUN_STATUS_PATTERNS if pattern.search(text)]
    return matched[0] if len(matched) == 1 else None


def reconcile_action_for_prompt(
    arguments: dict[str, Any], user_input: str | None
) -> dict[str, Any]:
    """把模型在「运行列表」请求上误选的汇总动作纠正为 run_list。

    只在用户原话明确要列表/明细、且没有点名要汇总统计时改写；参数只保留
    run_list 自己接受的那组键，模型顺手填的 days 等汇总参数直接丢掉。
    返回新字典，不改调用方传入的原参数。
    """
    if not isinstance(arguments, dict):
        return arguments
    action = str(arguments.get("action") or "").strip()
    if action not in {"run_list", "run_summary"}:
        return arguments
    text = str(user_input or "")
    if action == "run_summary":
        if not text or _RUN_SUMMARY_REQUEST_RE.search(text) or not _RUN_LIST_REQUEST_RE.search(text):
            return arguments
        out: dict[str, Any] = {"action": "run_list"}
        for key in _ACTION_ARGS["run_list"]:
            if key == "action":
                continue
            value = arguments.get(key)
            if value is None or _is_blank_tool_value(value):
                continue
            if key == "runStatus":
                continue
            out[key] = value
        status = _run_status_from_prompt(text)
        if status:
            out["runStatus"] = status
        return out
    # 反向纠偏：用户明确要「汇总/统计/成功率/最近几天运行情况」，原话里也没有
    # 真正的列表诉求（兜底句「没有运行记录就说明」已剔除），模型却选了 run_list
    # 时改回 run_summary，避免只回一堆条目、答不出总次数与成功率。
    if (
        text
        and _RUN_SUMMARY_REQUEST_RE.search(text)
        and not _run_prompt_has_list_intent(text)
    ):
        out = {"action": "run_summary"}
        for key in ("definitionId", "sessionId", "currentSession"):
            value = arguments.get(key)
            if value is not None and not _is_blank_tool_value(value):
                out[key] = value
        days = arguments.get("days")
        if not isinstance(days, int) or isinstance(days, bool) or not 1 <= days <= 90:
            days = _run_days_from_prompt(text)
        if isinstance(days, int) and not isinstance(days, bool) and 1 <= days <= 90:
            out["days"] = days
        return out
    # 已是 run_list：原话点名了单一状态而模型没传 runStatus 时补上筛选项。
    if not arguments.get("runStatus") and text:
        status = _run_status_from_prompt(text)
        if status:
            return {**arguments, "runStatus": status}
    return arguments


_LOCAL_ACTIONS = frozenset(
    {
        "dispatch",
        "run_history",
        "chat_list",
        "chat_history",
        "chat_send",
        "chat_delete",
        "chat_rename",
        "run_pause",
        "run_resume",
        "run_talk",
        "run_stop",
        "run_retry",
        "run_cancel",
    }
)
# 后台派发任务的强引用：asyncio 只持弱引用，不存这份集合，后台任务可能跑到一半被 GC 掉。
_BACKGROUND_TASKS: set[asyncio.Task[Any]] = set()


def _short_text(value: Any, limit: int) -> str:
    text = " ".join(str(value or "").split())
    if len(text) <= limit:
        return text
    return text[: max(1, limit - 1)] + "…"


def _background_done_text(
    *,
    goal: str,
    label: str,
    outcome: Any,
    failure: BaseException | None,
) -> str:
    """后台派发收口后写回总管会话的正文（给用户看，不摆内部错误码）。

    2026-12-17：master.md 让总管说「已经安排上了，跑完我回来汇报」，此前后台 task
    跑完只在账本落终态，会话里没有任何落地记录；这里按终态说人话，成功带一段产物摘要，
    失败带原因，停掉就明说停掉。
    """
    shown = _short_text(goal or label or "刚才那件事", 60)
    if failure is not None:
        message = getattr(failure, "message", None) or str(failure)
        return (
            f"刚才安排在后台的「{shown}」没跑成：{_short_text(message, 300)}。"
            "要我换个做法就说一声。"
        )
    data = outcome if isinstance(outcome, dict) else {}
    status = str(data.get("runStatus") or data.get("status") or "")
    if status in ("succeeded", "completed"):
        lines = [f"刚才安排在后台的「{shown}」做完了。"]
        output = str(data.get("output") or "").strip()
        if output:
            lines.append(_short_text(output, 1500))
        lines.append("完整过程和产物在「我的任务」里能看；要看细节或接着做下一件事，说一声。")
        return "\n\n".join(lines)
    if status in ("canceled", "cancelled"):
        return f"刚才安排在后台的「{shown}」已经停掉了。"
    if status in ("failed",):
        reason = data.get("errorMessage") or data.get("error") or "没有返回原因"
        return (
            f"刚才安排在后台的「{shown}」没跑成：{_short_text(reason, 300)}。"
            "要我换个做法就说一声。"
        )
    return f"刚才安排在后台的「{shown}」有结果了（状态：{status or '未知'}）。"


async def _notify_background_done(
    *,
    user_id: str,
    master_session_id: str,
    mode: str,
    run_id: str,
    goal: str,
    label: str,
    outcome: Any,
    failure: BaseException | None,
    base_url: str | None = None,
    transport: Any = None,
) -> None:
    """后台派发收口 → 按用户原话对账 → 写回发起它的总管会话（绑了 IM 会同步推一条）。

    2026-12-27 A 层：写回前先调 `master_acceptance.judge_dispatch_acceptance` 按原话
    逐条对账（达成/部分达成/未达成/无法验证），把对账块追在主文案后并把回执落
    `agent_runs.metadata.acceptance`；对账任何异常都只记日志，不影响主写回。
    """
    from ..master_acceptance import (
        acceptance_metadata,
        judge_dispatch_acceptance,
        render_acceptance_block,
    )
    from ..master_notify import notify_master

    text = _background_done_text(goal=goal, label=label, outcome=outcome, failure=failure)
    receipt: dict[str, Any] | None = None
    try:
        receipt = await judge_dispatch_acceptance(
            user_id=user_id,
            goal=goal,
            label=label,
            outcome=outcome,
            failure=failure,
        )
    except Exception as error:  # noqa: BLE001 -- 对账是附赠，失败照常写回主文案
        logger.warning("[master-ops] 后台派发对账失败 run=%s: %s", run_id, error)
    if isinstance(receipt, dict):
        block = render_acceptance_block(receipt)
        if block:
            text = f"{text}\n\n{block}"
    receipt_meta = acceptance_metadata(receipt)
    try:
        await notify_master(
            user_id=user_id,
            text=text,
            session_id=master_session_id,
            title="后台安排的事有结果了",
            source="agent_ops_async",
            metadata={"runId": run_id, "mode": mode, "acceptance": receipt_meta},
        )
    except Exception as error:  # noqa: BLE001 -- 汇报失败不能拖垮事件循环
        logger.warning("[master-ops] 后台派发汇报失败 run=%s: %s", run_id, error)
    try:
        from ..run_ledger import RunLedgerClient

        ledger = RunLedgerClient(
            user_id=user_id,
            base_url=base_url or _api_base_url(),
            transport=transport,
        )
        await ledger.update_run(run_id, {"metadata": {"acceptance": receipt_meta}})
    except Exception as error:  # noqa: BLE001 -- 账本补记失败不影响会话写回
        logger.warning("[master-ops] 后台派发对账落账失败 run=%s: %s", run_id, error)


def _track_background(
    task: asyncio.Task[Any],
    *,
    user_id: str,
    master_session_id: str | None,
    mode: str,
    run_id: str,
    goal: str,
    label: str,
    base_url: str | None = None,
    transport: Any = None,
) -> None:
    """登记后台派发任务，并在它收口后把结果写回发起这次派发的总管会话。

    只有从总管对话发起的派发（带 master_session_id）才汇报；控制台/测试直接调
    工具时没有会话可写，保持原有行为。
    """
    _BACKGROUND_TASKS.add(task)
    if not master_session_id:
        task.add_done_callback(_BACKGROUND_TASKS.discard)
        return

    def _on_done(done: asyncio.Task[Any]) -> None:
        _BACKGROUND_TASKS.discard(done)
        try:
            outcome = None if done.cancelled() else done.result()
            failure = None if done.cancelled() else done.exception()
        except BaseException as error:  # noqa: BLE001 -- 取结果失败也要照常汇报
            outcome, failure = None, error
        reporter = asyncio.create_task(
            _notify_background_done(
                user_id=user_id,
                master_session_id=master_session_id,
                mode=mode,
                run_id=run_id,
                goal=goal,
                label=label,
                outcome=outcome,
                failure=failure,
                base_url=base_url,
                transport=transport,
            )
        )
        _BACKGROUND_TASKS.add(reporter)
        reporter.add_done_callback(_BACKGROUND_TASKS.discard)

    task.add_done_callback(_on_done)


def _truthy(value: Any) -> bool:
    """工具参数可能来自 JSON bool，也可能被模型写成字符串；两种都认。"""
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() in {"1", "true", "yes", "on"}


def _effective_max_turns(budget: dict[str, Any], max_iterations: int) -> int:
    """O73 预算维(2026-12-09 立):轮次上限优先取 budget.maxTurns，缺省回落 max_iterations。

    budget 是注册表已持久化的 JSON 列，无需迁移；未设 maxTurns 的存量智能体行为零变化。
    只接 1..100 的整数(与 maxIterations 同档)，bool/越界/非法值一律回落默认，绝不放大上限。
    四处 register_run 投影点统一走本函数(单一真相源)，各派发模式都认这个预算。
    """
    raw = budget.get("maxTurns")
    if isinstance(raw, int) and not isinstance(raw, bool) and 1 <= raw <= 100:
        return raw
    return max_iterations


logger = logging.getLogger(__name__)


def _api_base_url() -> str:
    override = os.environ.get("API_INTERNAL_BASE_URL", "").strip()
    if override:
        return override.rstrip("/")
    from ...core.config import settings

    return str(getattr(settings, "api_service_url", "http://localhost:8802")).rstrip("/")


def _enum_value(value: Any) -> Any:
    return getattr(value, "value", value)


def _now_iso() -> str:
    from datetime import UTC, datetime

    # API 内部账本用 zod datetime 校验，只接受 Z 结尾；isoformat 的 +00:00 会被 400。
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


def _dispatch_snapshot(payload: dict[str, Any]) -> dict[str, Any]:
    """只留可重放输入，供 run_retry 原样重建；不把 action/runId 写进快照。"""
    return {
        key: value
        for key, value in payload.items()
        if key not in ("action", "runId") and value is not None
    }


def _dispatch_tier_metadata() -> dict[str, str]:
    """把总管档位写进 run 记录，派活卡片与事后巡检都能看出「这件按哪档跑」。

    只在用户真的选了快/强档时写：auto 是部署默认，写进每条记录只会制造噪音。
    """
    tier = current_tier()
    return {} if tier == "auto" else {"modelTier": tier}


def _resolve_dispatchable(provider: Any, ref: str) -> Any:
    """把解析错误收敛成 OpsToolError；不可派发的定义在这里就拒绝，不等到执行。"""
    from ..agent_resolver import AgentResolveError

    try:
        definition = provider.resolve(ref)
    except AgentResolveError as error:
        raise OpsToolError(
            error.code,
            error.message,
            details=error.details,
            suggestion="先用 agent_registry.inspect 确认 definitionId/name 与状态",
        ) from error
    if not definition.is_dispatchable:
        raise OpsToolError(
            "AGENT_NOT_DISPATCHABLE",
            "该定义未开启 isDispatchable",
            details={"definitionId": definition.id},
        )
    return definition


def _definition_plan_row(definition: Any) -> dict[str, Any]:
    """方案卡里的一行参与者：只给身份与能力，不带提示词原文。"""
    return {
        "id": definition.id,
        "name": definition.name,
        "displayName": definition.display_name,
        "role": definition.role,
        "tools": list(definition.tools),
    }


_MODE_LABELS: dict[str, str] = {
    "single": "单人执行",
    "parallel": "并行分工",
    "pipeline": "流水线接力",
    "debate": "多轮辩论",
    "vote": "投票定案",
    "critique": "互相评审",
    "team": "团队协作",
    "recursive": "分段递归",
    "decomposed": "自动拆解",
    "hierarchical": "两级分层",
}

_RUN_STATUS_LABELS: dict[str, str] = {
    "succeeded": "已完成",
    "completed": "已完成",
    "failed": "失败",
    "queued": "已排队",
    "running": "正在跑",
    "paused": "已暂停",
    "canceled": "已取消",
    "cancelled": "已取消",
    "stub": "没有真正执行",
}


def _dispatch_view(result: dict[str, Any], display_name: str = "") -> dict[str, Any]:
    """把 dispatch 原始回执收成人能读的样子（2026-12-12 真实派活暴露）。

    真实对话里模型拿到 `runId / traceId / status=succeeded` 后原样抄进答复，
    用户看到一串 UUID 和英文状态；同时它看不到「子智能体到底产出了什么」，
    又反复 run_get。这里只留智能体名、中文状态、结果正文、耗时、失败原因。
    `planOnly` 是预演方案，原样返回。
    """
    if result.get("planOnly"):
        return result
    status = str(result.get("runStatus") or result.get("status") or "").strip().lower()
    status_label = _RUN_STATUS_LABELS.get(status, status or "未知")
    output = str(result.get("output") or "").strip()
    display_name = str(display_name or "").strip()
    raw_agent = str(result.get("agent") or result.get("definitionName") or "").strip()
    # 2026-12-13 真实派活：回执里是定义名 meeting-minutes-assistant，用户读不懂；
    # 派活入参里本来就有中文名（模型从 list/inspect 抄来的），优先用它。
    agent_label = display_name if display_name and display_name != raw_agent else raw_agent
    view: dict[str, Any] = {
        "agent": agent_label,
        "statusLabel": status_label,
        "output": output,
        "durationMs": result.get("durationMs"),
        "iterations": result.get("iterations"),
    }
    # 2026-12-14:模型失败后想重试,只能拿 requestId 去试 run_retry ⇒ 400 VALIDATION_FAILED
    # (实测 req_xxx 不是 runId)。runId 必须回给模型,但要明说「只用于重试/查账」——
    # 否则它又会把 UUID 抄进给用户的答复(这才是当初剥 id 的原因)。
    run_id = str(result.get("runId") or "").strip()
    if run_id:
        view["runId"] = run_id
    if not output and status in ("succeeded", "completed"):
        view["outputNote"] = (
            "这次运行结束了，但没有返回正文结果，不能当成办成了。"
            "如实告诉用户没有拿到结果，问他要不要重试；不要自动重派，也不要重复查运行账本。"
        )
    error = str(result.get("error") or "").strip()
    if error:
        view["error"] = error
    note = str(result.get("note") or "").strip()
    if note:
        view["note"] = note
    # 档位回显：用户选了快/强档时，派活卡片要能看出「这件按哪档跑」。
    tier = current_tier()
    if tier != "auto":
        view["modelTier"] = tier
    return view


def _build_dispatch_plan(
    *,
    mode: str,
    goal: str,
    participants: list[Any],
    parent: Any | None = None,
    steps: list[dict[str, Any]] | None = None,
    estimated_runs: int = 1,
    notes: list[str] | None = None,
) -> dict[str, Any]:
    """只回方案、不建 run：让用户动手前看清谁干、怎么干、大概跑几次。"""
    plan: dict[str, Any] = {
        "mode": mode,
        "modeLabel": _MODE_LABELS.get(mode, mode),
        "goal": goal,
        "participants": [_definition_plan_row(item) for item in participants],
        "estimatedRuns": max(1, int(estimated_runs)),
        "notes": list(notes or []),
    }
    if parent is not None:
        plan["lead"] = _definition_plan_row(parent)
    if steps:
        plan["steps"] = steps
    return {"planOnly": True, "plan": plan}


def _truncate(text: str, limit: int = 4000) -> str:
    return text if len(text) <= limit else text[:limit] + f"\n…[截断 {len(text) - limit} 字符]"


def _recursive_to_orchestration(rr: dict[str, Any]) -> Any:
    """把 run_recursive 的分层 dict 归一成 OrchestrationResult，父 run 仍走同一套落账。"""
    from ..agent_orchestrator import AgentStepResult, OrchestrationResult

    steps: list[AgentStepResult] = []
    levels = rr.get("levels") or []
    for level in levels:
        for contributor in level.get("contributors") or []:
            status = str(contributor.get("status") or "failed")
            steps.append(
                AgentStepResult(
                    agent_name=str(contributor.get("name") or "part"),
                    input=str(contributor.get("task") or ""),
                    output=str(contributor.get("output") or ""),
                    status="completed" if status == "completed" else "failed",
                    duration_ms=float(contributor.get("duration_ms") or 0.0),
                    error=(
                        None
                        if status == "completed"
                        else str(contributor.get("error") or "子任务未完成")
                    ),
                )
            )
    succeeded = sum(1 for step in steps if step.status == "completed")
    merged = str(rr.get("merged_text") or "")
    if not merged.strip():
        merged = "\n\n".join(step.output for step in steps if step.output.strip())
    return OrchestrationResult(
        orchestration_id=f"recursive-{uuid.uuid4().hex[:8]}",
        steps=steps,
        final_output=merged,
        status="completed" if succeeded > 0 else "failed",
        total_duration_ms=round(sum(step.duration_ms for step in steps), 2),
        trace=[
            {
                "depth": level.get("round_index"),
                "nodes": len(level.get("contributors") or []),
                "succeeded": level.get("succeeded"),
                "failed": level.get("failed"),
            }
            for level in levels
        ],
    )


def _team_round_to_orchestration(rr: Any) -> Any:
    """把 TeamRoundResult 归一成 OrchestrationResult，复用父 run 的落账与返回形状。"""
    from ..agent_orchestrator import AgentStepResult, OrchestrationResult

    steps = [
        AgentStepResult(
            agent_name=contributor.name,
            input="",
            output=contributor.output,
            status=contributor.status,
            duration_ms=contributor.duration_ms,
            error=contributor.error,
        )
        for contributor in rr.contributors
    ]
    merged = str(rr.aggregate.get("merged_text") or rr.summary_context or "")
    recommendation = str(rr.aggregate.get("recommendation") or "")
    if recommendation:
        merged = f"{merged}\n\n建议:{recommendation}" if merged else recommendation
    succeeded = int(getattr(rr, "succeeded", 0) or 0) or sum(
        1 for step in steps if step.status == "completed"
    )
    return OrchestrationResult(
        orchestration_id=rr.round_id,
        steps=steps,
        final_output=merged,
        # 只要至少一名成员交付了内容，这轮就算完成（部分成员失败留在 steps/trace 里），
        # 不能因为一名成员抖动就把全队成果判成「没跑成」。
        status="completed" if succeeded > 0 else "failed",
        total_duration_ms=round(sum(step.duration_ms for step in steps), 2),
        trace=[
            {
                "round": rr.round_index,
                "strategy": rr.strategy,
                "succeeded": rr.succeeded,
                "failed": rr.failed,
            }
        ],
    )


def _team_multi_round_to_orchestration(data: dict[str, Any]) -> Any:
    """把 TeamOrchestrator.run_multi_rounds 的多轮结果归一成 OrchestrationResult。

    与单轮共用同一个出口：steps 取末轮各成员的最新产出，trace 逐轮留存
    成功/失败数与策略，final_output 取末轮聚合正文，账本与前端不必认识
    第二种团队结果形状。
    """
    from ..agent_orchestrator import AgentStepResult, OrchestrationResult

    rounds: list[dict[str, Any]] = [
        item for item in (data.get("rounds") or []) if isinstance(item, dict)
    ]
    last: dict[str, Any] = rounds[-1] if rounds else {}
    contributors = last.get("contributors") or []
    steps = [
        AgentStepResult(
            agent_name=str(item.get("name") or ""),
            input="",
            output=str(item.get("output") or ""),
            status=str(item.get("status") or "failed"),
            duration_ms=float(item.get("duration_ms") or 0.0),
            error=item.get("error"),
        )
        for item in contributors
        if isinstance(item, dict)
    ]
    raw_aggregate = last.get("aggregate")
    aggregate = raw_aggregate if isinstance(raw_aggregate, dict) else {}
    merged = str(aggregate.get("merged_text") or last.get("summary_context") or "")
    recommendation = str(aggregate.get("recommendation") or "")
    if recommendation:
        merged = f"{merged}\n\n建议:{recommendation}" if merged else recommendation
    last_succeeded = int(last.get("succeeded") or 0) or sum(
        1 for step in steps if step.status == "completed"
    )
    last_ok = last_succeeded > 0
    trace = [
        {
            "round": item.get("round_index", index),
            "strategy": item.get("strategy"),
            "succeeded": int(item.get("succeeded") or 0),
            "failed": int(item.get("failed") or 0),
            "summary": str(item.get("summary_context") or "")[:500],
        }
        for index, item in enumerate(rounds)
    ]
    return OrchestrationResult(
        orchestration_id=str(last.get("round_id") or "team-multi-round"),
        steps=steps,
        final_output=merged,
        # 末轮只要有人交付成果就按完成收口；失败成员保留在 steps/trace 中可见。
        status="completed" if last_ok else "failed",
        total_duration_ms=round(sum(step.duration_ms for step in steps), 2),
        trace=trace,
    )


def _legacy_secret() -> str:
    return (
        os.environ.get("AI_CALLBACK_SECRET", "").strip()
        or os.environ.get("INTERNAL_SERVICE_TOKEN", "").strip()
    )


class OpsToolError(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        *,
        retryable: bool = False,
        details: dict[str, Any] | None = None,
        suggestion: str | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.retryable = retryable
        self.details = details or {}
        self.suggestion = suggestion


class AgentOpsTool:
    name = TOOL_NAME
    description = DESCRIPTION
    input_schema = INPUT_SCHEMA
    #: 一次超时/5xx 后的退避秒数。类属性而非字面量：测试设 0 就不用真等。
    retry_backoff_s = 1.2

    def __init__(
        self,
        *,
        base_url: str | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._base_url = (base_url or _api_base_url()).rstrip("/")
        self._transport = transport

    def _build_payload(self, arguments: dict[str, Any]) -> dict[str, Any]:
        action = str(arguments.get("action") or "").strip()
        if action not in ACTION_VALUES:
            raise OpsToolError("AGENT_ACTION_INVALID", f"未知 action: {action!r}")
        if action not in _IMPLEMENTED:
            raise OpsToolError(
                "AGENT_ACTION_NOT_IMPLEMENTED",
                f"{action} 尚未接线；当前只支持运行只读面与 health",
                suggestion="先用 run_get/run_logs 查状态，不要把它当成已执行",
            )
        payload = {"action": action}
        # 按 action 收口(见 `_ACTION_ARGS` 头注):多余的键在出口就丢,
        # 不让它们到 api 的 strict 校验那里换回一句「参数错误」。
        action_args = _ACTION_ARGS.get(action)
        for key, value in arguments.items():
            # 判据与 registry/teams/schedule/workspace_agents/subagent_roles 同一份
            # (core.tool_argument_hygiene):模型 strict 面会给每个字段填值,缺的写
            # 字符串 "None";此前这里只判 `is not None`,于是 definitionId="None"
            # 漏进 payload,先于 name 命中解析,还会攒进 agent_runs.metadata。
            if key == "action" or _is_blank_tool_value(value):
                continue
            # background 是 HTTP 控制面的内部排队开关，不属于公开工具 schema；
            # 但必须穿过 _build_payload，否则重试路由的 background=True 会被丢成同步等待。
            internal_retry_background = action == "run_retry" and key == "background"
            if key not in _ALLOWED_ARGS and not internal_retry_background:
                continue
            if action_args is not None and key not in action_args:
                continue
            payload[key] = (
                bool(value)
                if internal_retry_background
                else coerce_schema_value(value, INPUT_SCHEMA["properties"].get(key))
            )
        if action == "run_list":
            # api 的 run_list 只认 offset（整数），不认 cursor；此前 cursor 被原样透传后
            # 被 zod 静默忽略、回执也没有 nextCursor，模型翻第二页永远拿到同一批。
            # 这里把工具游标翻译成 offset，回执再按真实条数生成下一页游标。
            cursor = str(payload.pop("cursor", "") or "").strip()
            if cursor:
                if not cursor.isdigit():
                    raise OpsToolError(
                        "AGENT_RUN_CURSOR_INVALID",
                        f"run_list 的分页游标无效: {cursor!r}",
                        suggestion="把上一页回执里的 nextCursor 原样回传；第一页不要传 cursor",
                    )
                offset = int(cursor)
                if offset > 10000:
                    raise OpsToolError(
                        "AGENT_RUN_CURSOR_INVALID",
                        "run_list 分页位置超过上限（10000），请收窄筛选条件",
                    )
                payload["offset"] = offset
        return payload

    async def handle(
        self,
        arguments: dict[str, Any],
        *,
        user_id: str,
        user_role: int = 0,
        master_session_id: str | None = None,
    ) -> dict[str, Any]:
        request_id = f"req_{uuid.uuid4().hex[:12]}"
        started = time.monotonic()

        def envelope(data: Any = None, error: OpsToolError | None = None) -> dict[str, Any]:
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
            if payload["action"] in {"run_list", "run_summary"}:
                # currentSession 是工具入口的语义开关，api 的 strict 校验不认它；
                # 在这里换成当前总管会话 id，模型不用知道、也不该把内部 id 说出来。
                wants_current = bool(payload.pop("currentSession", False))
                if wants_current:
                    if not master_session_id:
                        raise OpsToolError(
                            "AGENT_SESSION_REQUIRED",
                            "currentSession 只能在总管对话里使用",
                            suggestion="去掉 currentSession，或改传具体 sessionId",
                        )
                    payload["sessionId"] = master_session_id
                raw_definition_id = str(payload.get("definitionId") or "").strip()
                if raw_definition_id and not _is_uuid(raw_definition_id):
                    definition = await self._resolve_chat_definition(
                        raw_definition_id,
                        user_id=user_id,
                        is_admin=_is_registry_admin(user_role),
                    )
                    payload["definitionId"] = str(definition.id)
            if payload["action"] in _LOCAL_ACTIONS:
                result = await self._local_action(
                    payload,
                    user_id=user_id,
                    user_role=user_role,
                    master_session_id=master_session_id,
                )
            else:
                result = await self._post_ops(payload, user_id=user_id)
        except OpsToolError as error:
            return envelope(error=error)
        except (httpx.HTTPError, InternalServiceCredentialError, ValueError) as error:
            return envelope(
                error=OpsToolError(
                    "STORAGE_UNAVAILABLE",
                    f"运行服务不可用: {error}",
                    retryable=True,
                )
            )
        # 只有总管对话（带 master_session_id）才收成 readable view；控制台/测试
        # 直接调工具时保留原始字段，避免破坏 runId / runStatus 的程序化消费。
        if (
            master_session_id
            and str(arguments.get("action") or "") == "dispatch"
            and isinstance(result, dict)
        ):
            result = _dispatch_view(
                result,
                display_name=str(
                    arguments.get("displayName") or arguments.get("name") or ""
                ),
            )
        # 空账本兜底（2026-12-15 实测两次）：master.md 已经写了「空结果也要给下一步」，
        # 但模型仍会退化成一个读数就收尾（「今天还没有跑任何任务（账本里 0 条）。」）。
        # 纪律管不住就换路子 —— 把下一步直接塞进回执：模型看到手边有现成三条，
        # 几乎必定引用，而不是自己再想一遍「该说什么」。
        if str(arguments.get("action") or "") == "run_list" and isinstance(result, dict):
            items = result.get("items")
            if isinstance(items, list):
                raw_total = result.get("total")
                try:
                    total = int(raw_total)
                except (TypeError, ValueError):
                    total = 0
                offset = int(payload.get("offset") or 0)
                next_offset = offset + len(items)
                has_more = bool(items) and total > next_offset
                result = {
                    **result,
                    "count": len(items),
                    "offset": offset,
                    "hasMore": has_more,
                    "nextCursor": str(next_offset) if has_more else None,
                }
                if not items:
                    result = {
                        **result,
                        "empty": True,
                        "nextSteps": (
                            [
                                "这已经是最后一页或本页没有更多；往回看请用上一页的游标，或收窄筛选条件",
                                "换范围再查：按时间（昨天 / 最近七天）、按智能体名、或按状态（失败 / 在跑）",
                            ]
                            if offset > 0
                            else [
                                "换范围再查：按时间（昨天 / 最近七天）、按智能体名、或按状态（失败 / 在跑）",
                                "现在就派第一件活，跑完它就会出现在账本里",
                                "也可以去「我的任务」页面看，那里读的是同一份账本",
                            ]
                        ),
                    }
        return envelope(data=result)

    async def _run_history(
        self, run_id: str, session_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        """O75 调阅子智能体对话历史(2026-12-09 立)。

        派发运行的 user/assistant 原话由 orchestrator 落在 `memory_store[sessionId]`
        (无 user_id 前缀,与 agent_orchestrator 的写入同键);归属已在 run_get 校验,
        这里只读不写。让总管接手前先看清子智能体聊过什么,而不是只看到执行日志。
        标题行(session_title)与工具/系统行不算对话,跳过。
        """
        from ..memory import memory_store

        limit = max(1, min(int(payload.get("limit") or 50), 200))
        rows = await memory_store.get(session_id, limit=limit)
        messages: list[dict[str, Any]] = []
        for row in rows:
            role = str(row.get("role") or "")
            if role not in ("user", "assistant"):
                continue
            content = str(row.get("content") or "")
            if not content:
                continue
            messages.append(
                {"role": role, "content": content, "timestamp": row.get("timestamp")}
            )
        return {
            "runId": run_id,
            "sessionId": session_id,
            "count": len(messages),
            "messages": messages,
        }

    @staticmethod
    def _chat_stamp(value: Any) -> str | None:
        """单聊记录时间戳与 master_chat._history_timestamp 同口径：naive UTC 补 Z。"""
        text = str(value or "").strip()
        if not text:
            return None
        if not text.endswith("Z") and "+" not in text:
            return f"{text}Z"
        return text

    async def _chat_list(
        self, payload: dict[str, Any], *, user_id: str, user_role: int = 0
    ) -> dict[str, Any]:
        """2026-12-19 立：列「我和某些智能体的单聊会话」，让总管能接续单聊上下文。

        数据与 `/api/v1/ai/agents/{id}/chat/sessions` 同源（memory_store 里
        `agent-<definitionId>-` 前缀的会话），不另建索引表；必须带 user_id 收口，
        不能跨用户列会话。可按 definitionId/name 收窄，query 搜标题或消息内容。
        """
        from ..memory import memory_store

        definition_id = str(payload.get("definitionId") or "").strip()
        name = str(payload.get("name") or "").strip()
        if definition_id:
            if not _is_uuid(definition_id):
                # 模型偶尔把中文名/机器名塞进 definitionId；不静默返回空列表，
                # 按同一套名字解析规则还原真实 id，避免「明明有单聊却查不到」。
                name = name or definition_id
                definition_id = ""
        if not definition_id and name:
            from ..agent_definition_provider import AgentDefinitionProvider
            from ..agent_registry_client import AgentRegistryClient

            client = AgentRegistryClient(
                user_id=user_id, base_url=self._base_url, transport=self._transport
            )
            provider = AgentDefinitionProvider(
                client, user_id=user_id, is_admin=_is_registry_admin(user_role)
            )
            await provider.prepare()
            try:
                definition = provider.resolve(name)
            except Exception as error:  # noqa: BLE001 - 解析失败统一收成工具错误
                raise OpsToolError(
                    "AGENT_NOT_FOUND",
                    f"没找到智能体: {name}",
                    details={"name": name},
                    suggestion="先用 agent_registry.list 确认智能体名字或 definitionId",
                ) from error
            definition_id = definition.id

        prefix = f"agent-{definition_id}-" if definition_id else "agent-"
        query = str(payload.get("query") or "").strip().lower()
        limit = max(1, min(int(payload.get("limit") or 20), 50))
        try:
            session_ids = await memory_store.list_sessions(user_id=user_id or None)
        except Exception as error:  # noqa: BLE001 - 读失败给可重试错误，不吐内部栈
            raise OpsToolError(
                "STORAGE_UNAVAILABLE", f"单聊会话列表读取失败: {error}", retryable=True
            ) from error

        sessions: list[dict[str, Any]] = []
        for sid in sorted(sid for sid in session_ids if isinstance(sid, str) and sid.startswith(prefix)):
            try:
                rows = await memory_store.get(sid, limit=100, user_id=user_id or None)
            except Exception as error:  # noqa: BLE001 - 单条读坏不拖垮整张列表
                logger.warning("chat_list: 读取 %s 失败: %s", sid, error)
                continue
            title = ""
            custom_title = ""
            last_message = ""
            updated_at: str | None = None
            search_parts: list[str] = []
            for row in rows:
                role = str(row.get("role") or "")
                text = " ".join(str(row.get("content") or "").split())
                if role == "session_title":
                    if text:
                        custom_title = text[:60]
                    continue
                if role not in ("user", "assistant") or not text:
                    continue
                if role == "user" and not title:
                    title = text[:40]
                last_message = text[:60]
                search_parts.append(text)
                stamp = self._chat_stamp(row.get("timestamp"))
                if stamp:
                    updated_at = stamp
            if not title and not last_message:
                continue
            haystack = f"{custom_title or title} {last_message} {' '.join(search_parts)}".lower()
            if query and query not in haystack:
                continue
            # sessionId 形如 agent-<definitionId>-<时间戳>；definitionId 是 UUID 时按段还原。
            body = sid[len("agent-") :]
            derived = definition_id or (
                body[:36] if len(body) >= 36 and body[8] == "-" and body[13] == "-" else ""
            )
            sessions.append(
                {
                    "sessionId": sid,
                    "definitionId": derived,
                    "title": custom_title or title or "未命名对话",
                    "lastMessage": last_message,
                    "updatedAt": updated_at,
                }
            )
        sessions.sort(key=lambda item: str(item.get("updatedAt") or ""), reverse=True)
        return {"count": len(sessions[:limit]), "total": len(sessions), "sessions": sessions[:limit]}

    async def _chat_history(
        self, payload: dict[str, Any], *, user_id: str
    ) -> dict[str, Any]:
        """2026-12-19 立：按 sessionId 调阅某只智能体的单聊原话（只取 user/assistant）。"""
        from ..memory import memory_store

        session_id = str(payload.get("sessionId") or "").strip()
        if not session_id:
            raise OpsToolError(
                "AGENT_CHAT_SESSION_REQUIRED",
                "chat_history 需要 sessionId",
                suggestion="先用 chat_list 查到要接续的那次单聊的 sessionId",
            )
        if not session_id.startswith("agent-"):
            raise OpsToolError(
                "AGENT_CHAT_SESSION_INVALID",
                "只能调阅某只智能体的单聊会话（sessionId 以 agent- 开头）",
                details={"sessionId": session_id},
            )
        limit = max(1, min(int(payload.get("limit") or 50), 200))
        try:
            rows = await memory_store.get(session_id, limit=limit, user_id=user_id or None)
        except Exception as error:  # noqa: BLE001
            raise OpsToolError(
                "STORAGE_UNAVAILABLE", f"单聊历史读取失败: {error}", retryable=True
            ) from error
        messages: list[dict[str, Any]] = []
        for row in rows:
            role = str(row.get("role") or "")
            if role not in ("user", "assistant"):
                continue
            content = str(row.get("content") or "")
            if not content:
                continue
            messages.append(
                {"role": role, "content": content, "timestamp": row.get("timestamp")}
            )
        return {"sessionId": session_id, "count": len(messages), "messages": messages}

    @staticmethod
    def _definition_id_from_chat_session(session_id: str) -> str:
        """从单聊 sessionId 还原 definitionId：UUID 取前 36 位，兼容 <id>-<13位时间戳>。"""
        body = session_id[len("agent-"):] if session_id.startswith("agent-") else ""
        if len(body) >= 36 and body[8] == "-" and body[13] == "-" and body[18] == "-" and body[23] == "-":
            return body[:36]
        match = re.match(r"^(.+)-\d{10,}$", body)
        return match.group(1) if match else ""

    async def _resolve_chat_definition(
        self, ref: str, *, user_id: str, is_admin: bool = False
    ) -> Any:
        """按 definitionId/name 解析当前用户可见且启用的智能体定义（单聊发送与删除共用）。"""
        from ..agent_definition_provider import AgentDefinitionProvider
        from ..agent_registry_client import AgentRegistryClient

        client = AgentRegistryClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        provider = AgentDefinitionProvider(client, user_id=user_id, is_admin=is_admin)
        try:
            await provider.prepare()
        except Exception as error:  # noqa: BLE001 - 网络/票据失败给可重试错误
            raise OpsToolError(
                "AGENT_REGISTRY_UNAVAILABLE",
                f"注册表暂时读不到: {type(error).__name__}",
                retryable=True,
            ) from error
        try:
            return provider.resolve(ref)
        except Exception as error:  # noqa: BLE001 - 解析失败保留原错误码
            code = str(getattr(error, "code", "") or "AGENT_NOT_FOUND")
            detail = str(getattr(error, "message", "") or str(error) or f"没找到智能体: {ref}")
            details = getattr(error, "details", None)
            raise OpsToolError(
                code,
                detail,
                details=details if isinstance(details, dict) else {"ref": ref},
                suggestion="先用 agent_registry.list 确认智能体名字或 definitionId",
            ) from error

    async def _chat_send(
        self, payload: dict[str, Any], *, user_id: str, user_role: int = 0
    ) -> dict[str, Any]:
        """2026-12-20 立：总管直接给某只智能体的单聊会话发消息并等它回复。

        与 `POST /api/v1/ai/agents/{id}/chat` 同一条底层实现：同一份人格 + 单聊边界 +
        同一条出口安全后处理（直接复用 agent_chat 的 helper，不复制第二套规则）。
        `sessionId` 传 chat_list 查回的值就接着原对话说；不传则按 agent-<id>-<ts> 新开。
        """
        message = str(payload.get("message") or "").strip()
        if not message:
            raise OpsToolError(
                "AGENT_MESSAGE_REQUIRED",
                "chat_send 需要 message",
                suggestion="把要跟这只智能体说的话放进 message 再发",
            )
        session_id = str(payload.get("sessionId") or "").strip()
        if session_id and not session_id.startswith("agent-"):
            raise OpsToolError(
                "AGENT_CHAT_SESSION_INVALID",
                "只能往某只智能体的单聊会话里发消息（sessionId 以 agent- 开头）",
                details={"sessionId": session_id},
                suggestion="先用 chat_list 查回单聊会话的 sessionId，或不传 sessionId 新开一段",
            )
        ref = _definition_ref(payload)
        if not ref and session_id:
            ref = self._definition_id_from_chat_session(session_id)
        if not ref:
            raise OpsToolError(
                "AGENT_CHAT_TARGET_REQUIRED",
                "chat_send 需要 definitionId 或 name（或带智能体 id 的单聊 sessionId）",
                suggestion="先用 agent_registry.list 找 definitionId，或用 chat_list 查上次单聊的 sessionId",
            )
        if not user_id:
            raise OpsToolError("AGENT_CHAT_USER_REQUIRED", "单聊需要登录账号")

        definition = await self._resolve_chat_definition(
            ref, user_id=user_id, is_admin=_is_registry_admin(user_role)
        )
        definition_id = str(definition.id)
        if session_id and not session_id.startswith(f"agent-{definition_id}-"):
            raise OpsToolError(
                "AGENT_CHAT_SESSION_MISMATCH",
                "这个 sessionId 不属于目标智能体",
                details={"definitionId": definition_id, "sessionId": session_id},
                suggestion="先用 chat_list 查清目标智能体的会话再发，或不传 sessionId 新开一段",
            )

        from ...agents.master_profile import SUBAGENT_TOOL_NAMES
        from ...api.v1.agent_chat import (
            _build_agent_system_prompt,
            _finalize_agent_data,
            agent_session_id,
        )
        from ...core.default_model import default_chat_model
        from ..conversation import SessionOwnershipError, conversation_service

        target_session_id = agent_session_id(definition_id, session_id or None)
        definition_dict = {
            "id": definition_id,
            "name": definition.name,
            "displayName": definition.display_name or definition.name,
            "description": definition.description or "",
            "systemPrompt": definition.system_prompt or "",
            "role": definition.role or "",
            "status": definition.status or "active",
        }
        model = (
            str(definition.model or "").strip()
            or deployment_master_model()
            or default_chat_model()
        )
        try:
            result = await conversation_service.chat(
                user_input=message,
                session_id=target_session_id,
                model=model,
                allowed_tools=list(SUBAGENT_TOOL_NAMES),
                max_iterations=4,
                user_id=user_id,
                user_role=user_role,
                system_prompt=_build_agent_system_prompt(definition_dict),
                skip_intent=True,
            )
            data = _finalize_agent_data(
                conversation_service.result_to_dict(result), definition_dict
            )
        except SessionOwnershipError as error:
            raise OpsToolError(
                "AGENT_CHAT_SESSION_FORBIDDEN",
                "这个单聊会话不属于当前账号，不能往里面发消息",
                suggestion="用 chat_list 重新查自己账号下的单聊会话",
            ) from error
        except Exception as error:  # noqa: BLE001 - 与单聊接口一致：结构化失败，不吐栈
            raise OpsToolError(
                "AGENT_CHAT_FAILED",
                f"单聊失败: {type(error).__name__}",
                retryable=True,
                suggestion="稍后重试；如果连续失败，先看这只智能体是否停用或额度不足",
            ) from error

        return {
            "definitionId": definition_id,
            "name": definition.display_name or definition.name,
            "sessionId": target_session_id,
            "newSession": not bool(session_id),
            "reply": str(data.get("final_response") or "").strip(),
        }

    async def _chat_delete(
        self, payload: dict[str, Any], *, user_id: str, user_role: int = 0
    ) -> dict[str, Any]:
        """2026-12-20 立：删除当前用户某只智能体的一条单聊会话，与页面删除同一内存归属。

        只认 `agent-<definitionId>-` 前缀且校验定义可见/启用；删除按 user_id 隔离，
        不会碰到别人的同名会话。找不到会话时如实返回 deleted=false，不冒充删过。
        """
        session_id = str(payload.get("sessionId") or "").strip()
        if not session_id:
            raise OpsToolError(
                "AGENT_CHAT_SESSION_REQUIRED",
                "chat_delete 需要 sessionId",
                suggestion="先用 chat_list 查到要删的那次单聊的 sessionId",
            )
        if not session_id.startswith("agent-"):
            raise OpsToolError(
                "AGENT_CHAT_SESSION_INVALID",
                "只能删除某只智能体的单聊会话（sessionId 以 agent- 开头）",
                details={"sessionId": session_id},
            )
        ref = _definition_ref(payload) or self._definition_id_from_chat_session(session_id)
        if not ref:
            raise OpsToolError(
                "AGENT_CHAT_TARGET_REQUIRED",
                "chat_delete 需要 definitionId 或 name（或带智能体 id 的完整 sessionId）",
                suggestion="先用 chat_list 查清要删的会话再传 sessionId",
            )
        if not user_id:
            raise OpsToolError("AGENT_CHAT_USER_REQUIRED", "单聊需要登录账号")
        definition = await self._resolve_chat_definition(
            ref, user_id=user_id, is_admin=_is_registry_admin(user_role)
        )
        definition_id = str(definition.id)
        if not session_id.startswith(f"agent-{definition_id}-"):
            raise OpsToolError(
                "AGENT_CHAT_SESSION_MISMATCH",
                "这个 sessionId 不属于目标智能体",
                details={"definitionId": definition_id, "sessionId": session_id},
                suggestion="先用 chat_list 查清目标智能体的会话再删",
            )
        if payload.get("confirm") is not True:
            raise OpsToolError(
                "AGENT_CHAT_DELETE_CONFIRM_REQUIRED",
                f"删除与「{definition.display_name or definition.name}」的单聊会话不可恢复；请先向用户说明要删除哪条单聊并取得明确确认，再传 confirm=true 重试",
                suggestion="先不带 confirm 调一次只为校验目标，不要删除；把对象与影响告诉用户，等用户下一条消息明确确认后再带 confirm=true 调用",
            )
        from ..memory import memory_store

        try:
            rows = await memory_store.get(session_id, limit=1, user_id=user_id)
            found = bool(rows)
            await memory_store.clear(session_id, user_id=user_id)
        except Exception as error:  # noqa: BLE001 - 存储失败给可重试错误，不吐内部栈
            raise OpsToolError(
                "STORAGE_UNAVAILABLE",
                f"单聊会话删除失败: {error}",
                retryable=True,
            ) from error
        return {
            "definitionId": definition_id,
            "name": definition.display_name or definition.name,
            "sessionId": session_id,
            "found": found,
            "deleted": found,
        }

    async def _chat_rename(
        self, payload: dict[str, Any], *, user_id: str, user_role: int = 0
    ) -> dict[str, Any]:
        """2026-12-20 立：给当前用户某只智能体的一条单聊会话改标题。

        与页面改名接口写同一行 `session_title`（memory_store.add），归属按
        user_id 隔离；找不到会话时不写幽灵标题行，如实返回 renamed=false。
        """
        session_id = str(payload.get("sessionId") or "").strip()
        if not session_id:
            raise OpsToolError(
                "AGENT_CHAT_SESSION_REQUIRED",
                "chat_rename 需要 sessionId",
                suggestion="先用 chat_list 查到要改名的那次单聊的 sessionId",
            )
        if not session_id.startswith("agent-"):
            raise OpsToolError(
                "AGENT_CHAT_SESSION_INVALID",
                "只能给某只智能体的单聊会话改名（sessionId 以 agent- 开头）",
                details={"sessionId": session_id},
            )
        title = " ".join(str(payload.get("title") or "").split())[:60]
        if not title:
            raise OpsToolError(
                "AGENT_CHAT_TITLE_REQUIRED",
                "chat_rename 需要 title（不能为空）",
                suggestion="把要改成的新标题放进 title，最多 60 字",
            )
        ref = _definition_ref(payload) or self._definition_id_from_chat_session(session_id)
        if not ref:
            raise OpsToolError(
                "AGENT_CHAT_TARGET_REQUIRED",
                "chat_rename 需要 definitionId 或 name（或带智能体 id 的完整 sessionId）",
                suggestion="先用 chat_list 查清要改名的会话再传 sessionId",
            )
        if not user_id:
            raise OpsToolError("AGENT_CHAT_USER_REQUIRED", "单聊需要登录账号")
        definition = await self._resolve_chat_definition(
            ref, user_id=user_id, is_admin=_is_registry_admin(user_role)
        )
        definition_id = str(definition.id)
        if not session_id.startswith(f"agent-{definition_id}-"):
            raise OpsToolError(
                "AGENT_CHAT_SESSION_MISMATCH",
                "这个 sessionId 不属于目标智能体",
                details={"definitionId": definition_id, "sessionId": session_id},
                suggestion="先用 chat_list 查清目标智能体的会话再改名",
            )
        from ..memory import memory_store

        try:
            rows = await memory_store.get(session_id, limit=1, user_id=user_id)
            found = bool(rows)
            if found:
                await memory_store.add(session_id, "session_title", title, user_id=user_id)
        except Exception as error:  # noqa: BLE001 - 存储失败给可重试错误，不吐内部栈
            raise OpsToolError(
                "STORAGE_UNAVAILABLE",
                f"单聊会话改名失败: {error}",
                retryable=True,
            ) from error
        return {
            "definitionId": definition_id,
            "name": definition.display_name or definition.name,
            "sessionId": session_id,
            "title": title,
            "found": found,
            "renamed": found,
        }

    async def _local_action(
        self,
        payload: dict[str, Any],
        *,
        user_id: str,
        user_role: int = 0,
        master_session_id: str | None = None,
    ) -> Any:
        """dispatch 真实执行 single；pause/resume/talk 依赖本实例在飞会话。"""
        if payload["action"] == "dispatch":
            return await self._dispatch(
                payload,
                user_id=user_id,
                user_role=user_role,
                master_session_id=master_session_id,
            )
        if payload["action"] == "chat_list":
            return await self._chat_list(payload, user_id=user_id, user_role=user_role)
        if payload["action"] == "chat_history":
            return await self._chat_history(payload, user_id=user_id)
        if payload["action"] == "chat_send":
            return await self._chat_send(payload, user_id=user_id, user_role=user_role)
        if payload["action"] == "chat_delete":
            return await self._chat_delete(payload, user_id=user_id, user_role=user_role)
        if payload["action"] == "chat_rename":
            return await self._chat_rename(payload, user_id=user_id, user_role=user_role)

        run_id = str(payload.get("runId") or "").strip()
        if not run_id:
            raise OpsToolError("AGENT_RUN_ID_REQUIRED", f"{payload['action']} 需要 runId")
        run = await self._post_ops({"action": "run_get", "runId": run_id}, user_id=user_id)
        session_id = str(run.get("sessionId") or "").strip() if isinstance(run, dict) else ""
        action = payload["action"]
        if action in ("run_cancel", "run_stop"):
            return await self._cancel_run(run, run_id=run_id, user_id=user_id, action=action)
        if action == "run_retry":
            return await self._retry_run(
                run,
                run_id=run_id,
                user_id=user_id,
                user_role=user_role,
                master_session_id=master_session_id,
                reassign_to=str(payload.get("reassignTo") or "").strip() or None,
                background=_truthy(payload.get("background")),
            )

        if not session_id:
            raise OpsToolError(
                "AGENT_RUN_SESSION_MISSING",
                "该运行没有 sessionId，无法定位在飞会话",
                details={"runId": run_id},
            )

        if action == "run_history":
            return await self._run_history(run_id, session_id, payload)

        from ..agent_run_control import PauseOutcome, pause_session, resume_session, wake_session

        if action in ("run_pause", "run_resume"):
            mode = str(run.get("mode") or "") if isinstance(run, dict) else ""
            if mode not in _PAUSABLE_RUN_MODES:
                raise OpsToolError(
                    "AGENT_RUN_PAUSE_UNSUPPORTED",
                    "团队协作（team）与分段递归（recursive）没有可暂停的安全边界，不能暂停也不能续跑",
                    details={
                        "runId": run_id,
                        "mode": mode,
                        "supportedModes": sorted(_PAUSABLE_RUN_MODES),
                    },
                    suggestion=(
                        "要改方向用 run_talk 给在跑的 run 注入新要求；"
                        "要收工用 run_stop 优雅停止，停完再派一轮；不要反复试 run_pause/run_resume。"
                    ),
                )
            run_status = str(run.get("status") or "") if isinstance(run, dict) else ""
            if action == "run_pause" and run_status in {
                "succeeded",
                "failed",
                "canceled",
                "timeout",
            }:
                raise OpsToolError(
                    "AGENT_RUN_ALREADY_TERMINAL",
                    "run 已终态，不能再暂停",
                    details={"runId": run_id, "runStatus": run_status},
                )
            if action == "run_resume" and run_status != "paused":
                raise OpsToolError(
                    "AGENT_RUN_NOT_PAUSED",
                    "只有 paused 状态的 run 才能续跑；completed checkpoint 不是暂停点",
                    details={"runId": run_id, "runStatus": run_status},
                )

        if action == "run_pause":
            result = await pause_session(session_id, user_id)
            data = {
                "runId": run_id,
                "sessionId": session_id,
                "outcome": _enum_value(result.outcome),
                "changed": result.changed,
                "detail": result.detail,
            }
            if result.checkpoint_id:
                data["checkpointId"] = result.checkpoint_id
            if result.outcome == PauseOutcome.PAUSED:
                await self._await_paused(run_id=run_id, user_id=user_id, data=data)
            elif (
                result.outcome == PauseOutcome.CHECKPOINT_UNAVAILABLE
                and result.changed
            ):
                # pause() 在 messages 尚未初始化时拿不到 eager checkpoint，但暂停标志
                # 已置位，循环会在轮次边界尝试落 boundary checkpoint。此时不能只回
                # checkpoint_unavailable 就结束：继续等账本落到 paused，并把“恢复点
                # 待确认”如实带回，避免调用方误以为 run 还在跑。
                data["checkpointPending"] = True
                await self._await_paused(run_id=run_id, user_id=user_id, data=data)
            return data
        if action == "run_resume":
            runner = self._make_resume_runner(
                run,
                run_id=run_id,
                user_id=user_id,
                is_admin=_is_registry_admin(user_role),
            )
            resumed = await resume_session(session_id, user_id, runner=runner)
            return {
                "runId": run_id,
                "sessionId": session_id,
                "outcome": _enum_value(resumed.outcome),
                "changed": resumed.changed,
                "checkpointId": resumed.checkpoint_id,
                "result": resumed.result,
                "detail": resumed.detail,
            }
        message = str(payload.get("message") or "").strip()
        if not message:
            raise OpsToolError("AGENT_MESSAGE_REQUIRED", "run_talk 需要 message")
        run_status = str(run.get("status") or "") if isinstance(run, dict) else ""
        if run_status in {"succeeded", "failed", "canceled", "timeout", "blocked"}:
            # 2026-11-30 深测：终态 run 没有在飞会话，wake_session 会返回内层
            # unknown_session，而工具信封仍是 ok=true，调用方会把“投递失败”
            # 当成成功。终态必须在入口直接拒绝，不能等到唤醒阶段才暴露。
            raise OpsToolError(
                "AGENT_RUN_ALREADY_TERMINAL",
                f"run {run_id} 状态为 {run_status}，不能继续 run_talk",
                details={"runId": run_id, "runStatus": run_status},
                suggestion="run_talk 只适用于 running/paused 的 run",
            )
        if request_local_steer(run_id, message):
            return {
                "runId": run_id,
                "sessionId": session_id,
                "outcome": "steered",
                "changed": True,
                "delivery": "next_iteration",
            }
        if run_status == "running" and await request_remote_steer(run_id, message):
            # 请求落在没有该 run 控制句柄的实例：写 Redis 队列，由执行实例的
            # watcher 在下一轮 LLM 前注入。这里如实回报 queued，不冒充已注入。
            return {
                "runId": run_id,
                "sessionId": session_id,
                "outcome": "queued",
                "changed": True,
                "delivery": "next_iteration",
                "remote": True,
            }
        woken = await wake_session(session_id, owner_user_id=user_id, text=message)
        return {"runId": run_id, "sessionId": session_id, **woken}

    async def _cancel_run(
        self,
        run: Any,
        *,
        run_id: str,
        user_id: str,
        action: str,
    ) -> dict[str, Any]:
        """硬取消 run：本进程有任务直接 cancel；没有任务则写跨实例取消位。

        两种情况都不改数据库冒充“已停”：本进程取消由执行任务的 CancelledError
        路径收口；跨实例由执行侧 watcher 取消任务后收口，控制侧只等待账本终态。
        """
        status = str(run.get("status") or "") if isinstance(run, dict) else ""
        terminal = {"succeeded", "failed", "canceled", "timeout"}
        if status in terminal:
            return {
                "runId": run_id,
                "outcome": "already_terminal",
                "runStatus": status,
                "cancelledTasks": 0,
            }

        session_id = str(run.get("sessionId") or "").strip() if isinstance(run, dict) else ""
        if action == "run_stop" and status != "paused":
            if request_local_stop(run_id):
                return await self._await_graceful_stop(
                    run_id=run_id,
                    user_id=user_id,
                    initial_status=status,
                    remote=False,
                )
            remote_requested = await request_remote_cancel(
                run_id,
                session_id=session_id,
                action="run_stop",
            )
            if not remote_requested:
                return {
                    "runId": run_id,
                    "outcome": "not_local",
                    "runStatus": status,
                    "cancelledTasks": 0,
                    "reason": "该 run 既无本地停止句柄，跨实例取消位也不可用",
                }
            return await self._await_graceful_stop(
                run_id=run_id,
                user_id=user_id,
                initial_status=status,
                remote=True,
            )

        keys = [run_task_key(run_id)]
        if session_id:
            keys.append(session_task_key(session_id))
        result = await cancel_tasks(keys)
        if result["matched"] == 0:
            if status == "paused":
                # paused 没有在飞任务，但“取消一个暂停中的 run”是明确的终态迁移；
                # 这不是用状态冒充硬停，故单独标 reason=paused。
                from ..run_ledger import RunLedgerClient

                ledger = RunLedgerClient(
                    user_id=user_id, base_url=self._base_url, transport=self._transport
                )
                await ledger.update_run(
                    run_id,
                    {
                        "status": "canceled",
                        "errorCode": (
                            "AGENT_RUN_STOPPED"
                            if action == "run_stop"
                            else "AGENT_RUN_CANCELED"
                        ),
                        "errorMessage": (
                            "用户停止暂停中的运行"
                            if action == "run_stop"
                            else "用户取消暂停中的运行"
                        ),
                        "endedAt": _now_iso(),
                    },
                )
                event_written = False
                with contextlib.suppress(Exception):
                    event_written = await self._append_cancel_event(
                        run_id=run_id,
                        user_id=user_id,
                        error_code=(
                            "AGENT_RUN_STOPPED"
                            if action == "run_stop"
                            else "AGENT_RUN_CANCELED"
                        ),
                        error_message=(
                            "用户停止执行" if action == "run_stop" else "用户取消执行"
                        ),
                    )
                return {
                    "runId": run_id,
                    "outcome": "stopped" if action == "run_stop" else "cancelled",
                    "runStatus": "canceled",
                    "cancelledTasks": 0,
                    "cancelEventWritten": event_written,
                    "stopRequested": action == "run_stop",
                    "reason": "paused",
                }
            remote_requested = await request_remote_cancel(
                run_id,
                session_id=session_id,
                action=action,
            )
            if not remote_requested:
                return {
                    "runId": run_id,
                    "outcome": "not_local",
                    "runStatus": status,
                    "cancelledTasks": 0,
                    "reason": "该 run 不在当前 AI 进程，且跨实例取消位不可用",
                }
            return await self._await_remote_cancel(
                run_id=run_id,
                user_id=user_id,
                action=action,
                initial_status=status,
            )
        if result["pending"] > 0:
            return {
                "runId": run_id,
                "outcome": "cancel_timeout",
                "runStatus": status,
                "cancelledTasks": result["done"],
                "pendingTasks": result["pending"],
            }

        event_written = False
        try:
            event_written = await self._append_cancel_event(run_id=run_id, user_id=user_id)
        except Exception:  # noqa: BLE001 -- 事件补写失败不能改变已取消的 run 行
            logger.exception("[master-ops] cancel event append failed run=%s", run_id)
        after = await self._post_ops({"action": "run_get", "runId": run_id}, user_id=user_id)
        final_status = str(after.get("status") or "") if isinstance(after, dict) else ""
        requested = "stopped" if action == "run_stop" else "cancelled"
        return {
            "runId": run_id,
            "outcome": requested if final_status == "canceled" else "cancel_incomplete",
            "runStatus": final_status or status,
            "cancelledTasks": result["done"],
            "cancelEventWritten": event_written,
        }

    async def _await_graceful_stop(
        self,
        *,
        run_id: str,
        user_id: str,
        initial_status: str,
        remote: bool,
    ) -> dict[str, Any]:
        """等待优雅停止收口；轮次边界停下才返回 stopped，超时只报 stop_requested。"""
        deadline = time.monotonic() + _GRACEFUL_STOP_TIMEOUT_SECONDS
        status = initial_status
        while True:
            try:
                after = await self._post_ops(
                    {"action": "run_get", "runId": run_id}, user_id=user_id
                )
                status = str(after.get("status") or "") if isinstance(after, dict) else status
            except Exception as error:  # noqa: BLE001 -- 停止已发出，查询失败不能反过来说没发
                logger.warning(
                    "[master-ops] graceful stop poll failed run=%s: %s", run_id, error
                )
                return {
                    "runId": run_id,
                    "outcome": "stop_requested",
                    "runStatus": status,
                    "cancelledTasks": 0,
                    "stopRequested": True,
                    "remoteRequested": remote,
                    "reason": "停止请求已发出，但运行账本暂时不可查",
                }

            if status == "canceled":
                event_written = False
                with contextlib.suppress(Exception):
                    event_written = await self._append_cancel_event(
                        run_id=run_id,
                        user_id=user_id,
                        error_code="AGENT_RUN_STOPPED",
                        error_message="用户停止执行",
                    )
                return {
                    "runId": run_id,
                    "outcome": "stopped",
                    "runStatus": "canceled",
                    "cancelledTasks": 0,
                    "cancelEventWritten": event_written,
                    "stopRequested": True,
                    "remoteRequested": remote,
                    "reason": "remote_stop" if remote else "local_stop",
                }
            if status in {"succeeded", "failed", "timeout"}:
                return {
                    "runId": run_id,
                    "outcome": "stop_incomplete",
                    "runStatus": status,
                    "cancelledTasks": 0,
                    "stopRequested": True,
                    "remoteRequested": remote,
                    "reason": "停止请求到达前 run 已进入其它终态",
                }
            if time.monotonic() >= deadline:
                return {
                    "runId": run_id,
                    "outcome": "stop_requested",
                    "runStatus": status,
                    "cancelledTasks": 0,
                    "stopRequested": True,
                    "remoteRequested": remote,
                    "reason": "已在当前轮次边界请求停止，等待收口超时",
                }
            await asyncio.sleep(_REMOTE_CANCEL_POLL_SECONDS)

    async def _await_remote_cancel(
        self,
        *,
        run_id: str,
        user_id: str,
        action: str,
        initial_status: str,
    ) -> dict[str, Any]:
        """等待远端执行实例收口；超时/轮询失败一律如实返回未完成，不冒充已停。"""
        deadline = time.monotonic() + _REMOTE_CANCEL_TIMEOUT_SECONDS
        status = initial_status
        while True:
            try:
                after = await self._post_ops(
                    {"action": "run_get", "runId": run_id}, user_id=user_id
                )
                status = str(after.get("status") or "") if isinstance(after, dict) else status
            except Exception as error:  # noqa: BLE001 -- 取消位已发出，查询失败不能反过来说没发
                logger.warning(
                    "[master-ops] remote cancel poll failed run=%s: %s", run_id, error
                )
                return {
                    "runId": run_id,
                    "outcome": "remote_requested",
                    "runStatus": status,
                    "cancelledTasks": 0,
                    "remoteRequested": True,
                    "reason": "取消位已写入，但运行账本暂时不可查",
                }

            if status == "canceled":
                event_written = False
                with contextlib.suppress(Exception):
                    event_written = await self._append_cancel_event(
                        run_id=run_id, user_id=user_id
                    )
                requested = "stopped" if action == "run_stop" else "cancelled"
                return {
                    "runId": run_id,
                    "outcome": requested,
                    "runStatus": "canceled",
                    "cancelledTasks": 0,
                    "cancelEventWritten": event_written,
                    "remoteRequested": True,
                    "reason": "remote",
                }
            if status in {"succeeded", "failed", "timeout"}:
                return {
                    "runId": run_id,
                    "outcome": "cancel_incomplete",
                    "runStatus": status,
                    "cancelledTasks": 0,
                    "remoteRequested": True,
                    "reason": "取消位到达前 run 已进入其它终态",
                }
            if time.monotonic() >= deadline:
                return {
                    "runId": run_id,
                    "outcome": "remote_requested",
                    "runStatus": status,
                    "cancelledTasks": 0,
                    "remoteRequested": True,
                    "reason": "取消位已写入，等待执行实例收口超时",
                }
            await asyncio.sleep(_REMOTE_CANCEL_POLL_SECONDS)

    async def _await_paused(
        self, *, run_id: str, user_id: str, data: dict[str, Any]
    ) -> dict[str, Any]:
        """暂停请求发出后等 run 真正落到 paused；超时只报 pause_requested。"""
        deadline = time.monotonic() + _GRACEFUL_STOP_TIMEOUT_SECONDS
        status = "running"
        while True:
            try:
                after = await self._post_ops(
                    {"action": "run_get", "runId": run_id}, user_id=user_id
                )
                status = str(after.get("status") or "") if isinstance(after, dict) else status
            except Exception as error:  # noqa: BLE001
                logger.warning("[master-ops] pause poll failed run=%s: %s", run_id, error)
                data.update(outcome="pause_requested", runStatus=status)
                return data
            if status == "paused":
                data.update(outcome="paused", changed=True, runStatus="paused")
                return data
            if status in {"succeeded", "failed", "canceled", "timeout"}:
                data.update(
                    outcome="pause_incomplete",
                    changed=False,
                    runStatus=status,
                    reason="暂停请求到达前 run 已进入其它终态",
                )
                return data
            if time.monotonic() >= deadline:
                data.update(
                    outcome="pause_requested",
                    runStatus=status,
                    reason="暂停请求已发出，等待轮次边界收口超时",
                )
                return data
            await asyncio.sleep(_REMOTE_CANCEL_POLL_SECONDS)

    def _make_resume_runner(
        self, run: Any, *, run_id: str, user_id: str, is_admin: bool = False
    ) -> Any:
        async def runner(checkpoint: Any, requester: str) -> dict[str, Any]:
            return await self._resume_master_checkpoint(
                run,
                run_id=run_id,
                user_id=requester,
                checkpoint=checkpoint,
                is_admin=is_admin,
            )

        return runner

    async def _resume_master_checkpoint(
        self,
        run: Any,
        *,
        run_id: str,
        user_id: str,
        checkpoint: Any,
        is_admin: bool = False,
    ) -> dict[str, Any]:
        """从真实 paused checkpoint 继续同一 run；不重跑已完成轮次。"""
        from ..agent_checkpoint import get_agent_checkpoint_manager
        from ..agent_definition_provider import AgentDefinitionProvider
        from ..agent_orchestrator import AgentOrchestrator, to_run_registry_status
        from ..agent_registry_client import AgentRegistryClient
        from ..run_ledger import RunLedgerClient

        metadata = getattr(checkpoint, "metadata", None) or {}
        multi_state = metadata.get("multi_state")
        if isinstance(multi_state, dict) and multi_state:
            return await self._resume_multi_checkpoint(
                run,
                run_id=run_id,
                user_id=user_id,
                checkpoint=checkpoint,
                multi_state=multi_state,
                is_admin=is_admin,
            )
        definition_ref = str(
            metadata.get("definition_id")
            or (run.get("definitionId") if isinstance(run, dict) else "")
            or metadata.get("agent_name")
            or ""
        ).strip()
        if not definition_ref:
            raise OpsToolError(
                "AGENT_RESUME_CONTEXT_MISSING",
                "暂停 checkpoint 缺少 definition_id / agent_name，无法续跑",
                details={"runId": run_id},
            )
        session_id = str(
            metadata.get("session_id")
            or (run.get("sessionId") if isinstance(run, dict) else "")
            or ""
        ).strip()
        if not session_id:
            raise OpsToolError(
                "AGENT_RESUME_CONTEXT_MISSING",
                "暂停 checkpoint 缺少 session_id，无法重建控制面载体",
                details={"runId": run_id},
            )
        client = AgentRegistryClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        provider = AgentDefinitionProvider(client, user_id=user_id, is_admin=is_admin)
        await provider.prepare()
        definition = _resolve_dispatchable(provider, definition_ref)
        ledger = RunLedgerClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        orchestrator = AgentOrchestrator(
            definition_provider=provider,
            run_ledger=ledger,
            owner_user_id=user_id,
            checkpoint_manager=get_agent_checkpoint_manager(),
            definition_id=definition.id,
        )
        from ..agent_run_control import RunRegistration, detach_run, register_run

        registration = await register_run(
            session_id,
            owner_user_id=user_id,
            loop=orchestrator,
            max_turns=_effective_max_turns(definition.budget, definition.max_iterations),
        )
        if registration != RunRegistration.REGISTERED:
            raise OpsToolError(
                "AGENT_SESSION_BUSY",
                "该会话已有未终态 run，拒绝覆盖续跑控制面载体",
                details={
                    "runId": run_id,
                    "sessionId": session_id,
                    "registration": registration.value,
                },
            )
        register_run_control(run_id, orchestrator)
        try:
            result = await orchestrator.resume(checkpoint, run_id=run_id)
        finally:
            unregister_run_control(run_id, orchestrator)
            # 续跑结束后把控制面记录交还给 detach_run：若本轮再次暂停则保留
            # paused 记录，若已结束则删除，不能留下一个挂着 orchestrator 的 running 记录。
            await detach_run(session_id, owner_user_id=user_id)
        return {
            "status": result.status,
            "runStatus": to_run_registry_status(result.status),
            "stop_reason": "paused" if result.status == "paused" else None,
            "output": result.output,
            "error": result.error,
            "errorCode": result.error_code,
            "iterations": result.iterations,
            "durationMs": result.duration_ms,
        }

    async def _resume_multi_checkpoint(
        self,
        run: Any,
        *,
        run_id: str,
        user_id: str,
        checkpoint: Any,
        multi_state: dict[str, Any],
        is_admin: bool = False,
    ) -> dict[str, Any]:
        """multi 编排从安全边界续跑：恢复已完成步骤，只跑未完成部分。"""
        from ..agent_checkpoint import get_agent_checkpoint_manager
        from ..agent_definition_provider import AgentDefinitionProvider
        from ..agent_orchestrator import AgentOrchestrator, to_run_registry_status
        from ..agent_registry_client import AgentRegistryClient
        from ..run_ledger import RunLedgerClient

        mode = str(multi_state.get("mode") or "").strip()
        session_id = str(
            multi_state.get("sessionId")
            or getattr(checkpoint, "session_id", "")
            or (run.get("sessionId") if isinstance(run, dict) else "")
            or ""
        ).strip()
        if not mode or mode not in _PAUSABLE_RUN_MODES:
            raise OpsToolError(
                "AGENT_RESUME_CONTEXT_MISSING",
                "multi checkpoint 缺少可续跑的模式",
                details={"runId": run_id, "mode": mode},
            )
        if not session_id:
            raise OpsToolError(
                "AGENT_RESUME_CONTEXT_MISSING",
                "multi checkpoint 缺少 session_id，无法重建控制面载体",
                details={"runId": run_id},
            )
        definition_ref = str(
            (run.get("definitionId") if isinstance(run, dict) else "")
            or multi_state.get("definitionId")
            or ""
        ).strip()
        client = AgentRegistryClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        provider = AgentDefinitionProvider(client, user_id=user_id, is_admin=is_admin)
        await provider.prepare()
        definition = _resolve_dispatchable(provider, definition_ref) if definition_ref else None
        ledger = RunLedgerClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        orchestrator = AgentOrchestrator(
            definition_provider=provider,
            run_ledger=ledger,
            owner_user_id=user_id,
            checkpoint_manager=get_agent_checkpoint_manager(),
            definition_id=definition.id if definition else None,
        )
        from ..agent_run_control import RunRegistration, detach_run, register_run

        registration = await register_run(
            session_id,
            owner_user_id=user_id,
            loop=orchestrator,
            max_turns=(
                _effective_max_turns(definition.budget, definition.max_iterations)
                if definition
                else None
            ),
        )
        if registration != RunRegistration.REGISTERED:
            raise OpsToolError(
                "AGENT_SESSION_BUSY",
                "该会话已有未终态 run，拒绝覆盖续跑控制面载体",
                details={
                    "runId": run_id,
                    "sessionId": session_id,
                    "registration": registration.value,
                },
            )
        register_run_control(run_id, orchestrator)
        try:
            result = await orchestrator.resume_multi(checkpoint, run_id=run_id)
        finally:
            unregister_run_control(run_id, orchestrator)
            await detach_run(session_id, owner_user_id=user_id)

        # 父 run 的步骤事件：checkpoint 里已有的步骤不重复落账，只补续跑新增的部分。
        baseline = multi_state.get("completed") or {}
        baseline_payloads = set()
        if isinstance(baseline, dict):
            for value in baseline.values():
                if isinstance(value, dict):
                    baseline_payloads.add(
                        (
                            str(value.get("agent_name") or ""),
                            str(value.get("input") or ""),
                            str(value.get("status") or ""),
                        )
                    )
        start_seq = await ledger.max_event_seq(run_id) + 1
        session = ledger.session(run_id, start_seq=start_seq)
        for step in result.steps:
            key = (
                str(step.agent_name or ""),
                str(step.input or ""),
                str(step.status or ""),
            )
            if key in baseline_payloads:
                continue
            await session.append(
                "step",
                {
                    "iteration": len(baseline_payloads) + 1,
                    "agent": step.agent_name,
                    "status": to_run_registry_status(step.status),
                    "durationMs": step.duration_ms,
                    **({"runId": step.run_id} if step.run_id else {}),
                    **({"error": step.error[:500]} if step.error else {}),
                },
            )
        registry_status = to_run_registry_status(result.status)
        # 部分成员失败但整轮已完成时，不把个别失败挂成整轮错误；失败明细仍在 steps 里。
        first_error = (
            next((step for step in result.steps if step.status == "failed"), None)
            if result.status == "failed"
            else None
        )
        await session.status(
            registry_status,
            error_code=first_error.error_code if first_error else None,
            error_message=first_error.error if first_error else None,
        )
        return {
            "status": result.status,
            "runStatus": registry_status,
            "stop_reason": "paused" if result.status == "paused" else None,
            "output": result.final_output,
            "error": first_error.error if first_error else None,
            "errorCode": first_error.error_code if first_error else None,
            "iterations": len(result.steps),
            "durationMs": result.total_duration_ms,
        }

    async def _retry_run(
        self,
        run: Any,
        *,
        run_id: str,
        user_id: str,
        user_role: int = 0,
        master_session_id: str | None = None,
        reassign_to: str | None = None,
        background: bool = False,
    ) -> dict[str, Any]:
        """按创建 run 时保存的 dispatch 快照重建一次新 run；旧 run 不改状态。

        `reassign_to` 是「换人重跑」：只换执行者，目标与参数原样沿用。多参与者
        模式下换谁是有歧义的，直接拒绝而不是猜。

        `background=True` 只给 HTTP 控制面用：重试接口必须立刻返回 queued，由后台
        task 执行。旧快照可能没有 async 标志，同步 await 整个智能体循环会让网关
        8 秒超时，前端以为失败但后台仍在跑，用户再点一次就会重复派发。
        """
        status = str(run.get("status") or "") if isinstance(run, dict) else ""
        if status not in {"failed", "canceled", "timeout"}:
            raise OpsToolError(
                "AGENT_RUN_NOT_RETRYABLE",
                "只有 failed / canceled / timeout 的 run 可以 retry；"
                "running 请先 cancel，paused 请先 resume，succeeded 不应重跑",
                details={"runId": run_id, "runStatus": status},
            )
        metadata = run.get("metadata") if isinstance(run, dict) else {}
        snapshot = metadata.get("dispatchPayload") if isinstance(metadata, dict) else None
        if not isinstance(snapshot, dict):
            mode = str(run.get("mode") or "") if isinstance(run, dict) else ""
            definition_id = str(run.get("definitionId") or "") if isinstance(run, dict) else ""
            goal = str(run.get("goal") or "") if isinstance(run, dict) else ""
            if mode == "single" and definition_id and goal:
                snapshot = {"mode": "single", "definitionId": definition_id, "goal": goal}
            else:
                raise OpsToolError(
                    "AGENT_RETRY_SNAPSHOT_MISSING",
                    "该历史 run 没有 dispatchPayload 快照，无法原样重建多参与者/分片参数",
                    details={"runId": run_id, "mode": mode},
                )
        retry_payload = {
            key: value
            for key, value in snapshot.items()
            if key not in ("action", "runId") and value is not None
        }
        retry_payload["action"] = "dispatch"
        if background:
            retry_payload["async"] = True

        reassigned_to: str | None = None
        if reassign_to:
            mode = str(retry_payload.get("mode") or "single")
            participants = retry_payload.get("agents")
            only_one = isinstance(participants, list) and len(participants) <= 1
            if mode != "single" and not only_one:
                raise OpsToolError(
                    "AGENT_REASSIGN_UNSUPPORTED",
                    "换人重跑只支持 single（或只有一个参与者的编排）；"
                    "多参与者请重新 dispatch，并显式写明每一步由谁做",
                    details={"runId": run_id, "mode": mode},
                )
            from ..agent_definition_provider import AgentDefinitionProvider
            from ..agent_registry_client import AgentRegistryClient

            client = AgentRegistryClient(
                user_id=user_id, base_url=self._base_url, transport=self._transport
            )
            provider = AgentDefinitionProvider(
                client, user_id=user_id, is_admin=_is_registry_admin(user_role)
            )
            await provider.prepare()
            definition = _resolve_dispatchable(provider, reassign_to)
            retry_payload["definitionId"] = definition.id
            retry_payload["name"] = None
            participants = retry_payload.get("agents")
            if isinstance(participants, list) and len(participants) == 1:
                retry_payload["agents"] = [
                    {**participants[0], "definitionId": definition.id, "name": None}
                ]
            reassigned_to = str(
                getattr(definition, "display_name", None) or definition.name or reassign_to
            )

        retried = await self._dispatch(
            retry_payload,
            user_id=user_id,
            user_role=user_role,
            master_session_id=master_session_id,
        )
        return {
            "retriedFrom": run_id,
            "requestedMode": retry_payload.get("mode") or "single",
            "reassignedTo": reassigned_to,
            "run": retried,
        }

    async def _append_cancel_event(
        self,
        *,
        run_id: str,
        user_id: str,
        error_code: str = "AGENT_RUN_CANCELED",
        error_message: str = "用户取消执行",
    ) -> bool:
        """确保 canceled 终态事件存在；由控制任务发，避免在已取消任务里再发网络请求。

        返回 True 表示事件已在账本中（自己写入或执行侧已写），False 表示写失败。
        """
        logs = await self._post_ops(
            {"action": "run_logs", "runId": run_id, "limit": 100}, user_id=user_id
        )
        items = logs.get("items") if isinstance(logs, dict) else None
        all_items = list(items) if isinstance(items, list) else []
        # 事件超过一页时继续按 afterSeq 翻，避免 next_seq 取到中间页最大值撞号。
        after_seq = logs.get("nextSeq") if isinstance(logs, dict) else None
        for _ in range(4):
            if not after_seq:
                break
            logs = await self._post_ops(
                {
                    "action": "run_logs",
                    "runId": run_id,
                    "afterSeq": int(after_seq),
                    "limit": 100,
                },
                user_id=user_id,
            )
            page = logs.get("items") if isinstance(logs, dict) else None
            if not isinstance(page, list) or not page:
                break
            all_items.extend(page)
            after_seq = logs.get("nextSeq") if isinstance(logs, dict) else None
        if all_items:
            for item in all_items:
                payload = item.get("payload") if isinstance(item, dict) else None
                if (
                    isinstance(payload, dict)
                    and item.get("type") == "status"
                    and payload.get("status") == "canceled"
                ):
                    return True
            next_seq = max(
                [int(item.get("seq") or 0) for item in all_items if isinstance(item, dict)],
                default=0,
            ) + 1
        else:
            next_seq = 1
        from ..run_ledger import RunLedgerClient

        ledger = RunLedgerClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        await ledger.append_event(
            run_id,
            next_seq,
            "status",
            {
                "status": "canceled",
                "errorCode": error_code,
                "errorMessage": error_message,
            },
        )
        return True

    async def _dispatch_cloud(
        self,
        payload: dict[str, Any],
        *,
        user_id: str,
        master_session_id: str | None = None,
    ) -> dict[str, Any]:
        """把 dispatch 转发给云端执行器；未配置时显式拒绝，不在本机假装云执行。

        远端只接受内部票主体；请求体里的 ownerUserId 只是透传提示，不是身份来源。
        远端会强制 executionTarget=local，防止云 → 云递归。
        """
        import os

        import httpx

        from ...core.internal_ticket import (
            InternalServiceCredentialError,
            internal_service_headers,
        )

        base_url = os.environ.get("CLOUD_EXECUTOR_URL", "").strip().rstrip("/")
        if not base_url:
            raise OpsToolError(
                "CLOUD_EXECUTOR_NOT_CONFIGURED",
                "未配置 CLOUD_EXECUTOR_URL，云端执行不可用",
                suggestion="配置云端执行器地址后重试，或改用 executionTarget=local",
            )
        try:
            headers = internal_service_headers(
                user_id,
                "master-cloud-dispatch",
                legacy_token=os.environ.get("AI_CALLBACK_SECRET", "").strip() or None,
            )
        except InternalServiceCredentialError as error:
            raise OpsToolError(
                "CLOUD_EXECUTOR_UNAVAILABLE",
                f"云端执行凭据不可用: {error}",
                retryable=True,
            ) from error
        remote_payload = {**payload, "executionTarget": "local"}
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(1800.0, connect=15.0),
                transport=self._transport,
            ) as client:
                response = await client.post(
                    f"{base_url}/api/v1/ai/master/remote-dispatch",
                    json={
                        "payload": remote_payload,
                        "ownerUserId": user_id,
                        "masterSessionId": master_session_id,
                    },
                    headers=headers,
                )
        except httpx.HTTPError as error:
            raise OpsToolError(
                "CLOUD_EXECUTOR_UNAVAILABLE",
                f"云端执行器请求失败: {error}",
                retryable=True,
                details={"baseUrl": base_url},
            ) from error
        try:
            body = response.json()
        except ValueError as error:
            raise OpsToolError(
                "CLOUD_EXECUTOR_UNAVAILABLE",
                f"云端执行器返回非 JSON (HTTP {response.status_code})",
                retryable=response.status_code >= 500,
            ) from error
        if response.status_code >= 400 or (
            isinstance(body, dict) and body.get("code") not in (0, None)
        ):
            message = (
                str(body.get("message") or body.get("detail") or "云端执行失败")
                if isinstance(body, dict)
                else "云端执行失败"
            )
            code = (
                str(body.get("errorCode") or "CLOUD_EXECUTOR_ERROR")
                if isinstance(body, dict)
                else "CLOUD_EXECUTOR_ERROR"
            )
            raise OpsToolError(
                code,
                message,
                retryable=response.status_code >= 500,
                details={"baseUrl": base_url, "httpStatus": response.status_code},
            )
        data = body.get("data") if isinstance(body, dict) else None
        if not isinstance(data, dict):
            raise OpsToolError(
                "CLOUD_EXECUTOR_UNAVAILABLE",
                "云端执行器响应缺少 data 对象",
                details={"baseUrl": base_url},
            )
        return {**data, "executionTarget": "cloud"}

    async def _dispatch(
        self,
        payload: dict[str, Any],
        *,
        user_id: str,
        user_role: int = 0,
        master_session_id: str | None = None,
    ) -> dict[str, Any]:
        if str(payload.get("executionTarget") or "local") == "cloud" and not _truthy(
            payload.get("planOnly")
        ):
            return await self._dispatch_cloud(
                payload,
                user_id=user_id,
                master_session_id=master_session_id,
            )
        from ..agent_definition_provider import AgentDefinitionProvider
        from ..agent_orchestrator import AgentOrchestrator, to_run_registry_status
        from ..agent_registry_client import AgentRegistryClient
        from ..run_ledger import RunLedgerClient

        mode = str(payload.get("mode") or "single")
        if mode in (
            "parallel",
            "pipeline",
            "debate",
            "vote",
            "critique",
            "team",
            "recursive",
            "decomposed",
            "hierarchical",
        ):
            # 2026-12-09 O70：异步派发从此对 multi 生效。此前 async 只在 single 分支，
            # 多智能体编排只能干等到整条链路跑完。这里先生成 runId、把整条编排交给后台
            # task，立刻返回 queued；前端用 run_get /「我的任务」看进度，
            # 暂停/续跑/停止走 /api/master/runs/{runId}/{action}。
            if _truthy(payload.get("async")) and not _truthy(payload.get("planOnly")):
                run_id = str(uuid.uuid4())
                background = asyncio.create_task(
                    self._dispatch_multi(
                        payload,
                        mode=mode,
                        user_id=user_id,
                        user_role=user_role,
                        master_session_id=master_session_id,
                        run_id=run_id,
                    )
                )
                _track_background(
                    background,
                    user_id=user_id,
                    master_session_id=master_session_id,
                    mode=mode,
                    run_id=run_id,
                    goal=str(payload.get("goal") or "").strip(),
                    label=_MODE_LABELS.get(mode, mode),
                    base_url=self._base_url,
                    transport=self._transport,
                )
                return {
                    "runId": run_id,
                    "mode": mode,
                    "modeLabel": _MODE_LABELS.get(mode, mode),
                    "status": "queued",
                    "runStatus": "queued",
                    "async": True,
                    "note": (
                        "多智能体编排已在后台开始，不要再派一遍同一件事；"
                        "用 run_get / run_list 或「我的任务」看进度，"
                        "暂停/续跑/停止走 /api/master/runs/{runId}/{action}。"
                    ),
                }
            return await self._dispatch_multi(
                payload,
                mode=mode,
                user_id=user_id,
                user_role=user_role,
                master_session_id=master_session_id,
            )
        if mode != "single":
            raise OpsToolError(
                "AGENT_MODE_NOT_IMPLEMENTED",
                "dispatch 当前支持 single / parallel / pipeline / debate / vote / critique / team / recursive / decomposed / hierarchical，"
                f"拒绝把 {mode} 当成已执行",
                details={"mode": mode},
            )
        ref = _definition_ref(payload)
        # 2026-11-30 真实派发复测：模型很自然地把 single 的 agent 写进 agents[0]，
        # 而 single 的契约是顶层 definitionId/name。只接受一个参与者时做一次兼容，
        # 避免总管明明给出了合法定义却被判成「缺 definitionId」。
        if not ref:
            agents = payload.get("agents")
            if isinstance(agents, list) and len(agents) == 1 and isinstance(agents[0], dict):
                ref = _definition_ref(agents[0])
        goal = str(payload.get("goal") or "").strip()
        agents = payload.get("agents")
        if not goal and isinstance(payload.get("message"), str):
            # 2026-12-30 真实总管派活复测：模型很自然把 single 任务内容写成 message，
            # 结果先吃一条「缺少 goal」失败再重试。单智能体派活兼容它，别让用户白看一次失败。
            goal = payload["message"].strip()
        if not goal and isinstance(agents, list) and len(agents) == 1 and isinstance(agents[0], dict):
            goal = str(agents[0].get("goal") or "").strip()
        # 2026-11-30 真实豆包派发复测：模型把 goal 误写成 "$1完成后..." 的模板占位符，
        # 子智能体只看到占位符、直接反问。去掉开头的 $1/$2 占位，避免空转。
        goal = re.sub(r"^\$[0-9]+\s*", "", goal).strip()
        if not ref or not goal:
            raise OpsToolError(
                "AGENT_DISPATCH_INPUT_MISSING",
                "single dispatch 需要顶层 definitionId 或 name，以及 goal（也兼容单智能体的 message 或 agents 里只放一个参与者）",
            )

        client = AgentRegistryClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        provider = AgentDefinitionProvider(
            client, user_id=user_id, is_admin=_is_registry_admin(user_role)
        )
        await provider.prepare()
        definition = _resolve_dispatchable(provider, ref)

        if _truthy(payload.get("planOnly")):
            return _build_dispatch_plan(
                mode="single",
                goal=goal,
                participants=[definition],
                estimated_runs=1,
                notes=["预演模式：没有创建 run，也不会调用模型。"],
            )

        run_id = str(uuid.uuid4())
        session_id = f"{run_id}-session"
        trace_id = f"tr_{uuid.uuid4().hex}"
        ledger = RunLedgerClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        await ledger.create_run(
            {
                "runId": run_id,
                "definitionId": definition.id,
                "definitionVersion": definition.version,
                "definitionName": definition.name,
                "ownerUserId": user_id,
                "sessionId": session_id,
                "mode": "single",
                "goal": goal,
                "traceId": trace_id,
                "status": "queued",
                "metadata": {
                    "source": "master_tools.agent_ops.dispatch",
                    "dispatchPayload": _dispatch_snapshot(payload),
                    **_dispatch_tier_metadata(),
                    **(
                        {"masterSessionId": master_session_id}
                        if master_session_id
                        else {}
                    ),
                },
            }
        )

        from ..agent_checkpoint import get_agent_checkpoint_manager
        from ..agent_run_control import RunRegistration, detach_run, register_run

        orchestrator = AgentOrchestrator(
            definition_provider=provider,
            run_ledger=ledger,
            owner_user_id=user_id,
            checkpoint_manager=get_agent_checkpoint_manager(),
            definition_id=definition.id,
        )
        registration = await register_run(
            session_id,
            owner_user_id=user_id,
            loop=orchestrator,
            max_turns=_effective_max_turns(definition.budget, definition.max_iterations),
        )
        if registration != RunRegistration.REGISTERED:
            raise OpsToolError(
                "AGENT_SESSION_BUSY",
                "该会话已有未终态 run，拒绝覆盖控制面载体",
                details={"runId": run_id, "sessionId": session_id, "registration": registration.value},
            )
        async def execute() -> dict[str, Any]:
            """执行体：同步派发直接 await，异步派发交给后台 task。

            register_task 必须在**真正执行的那个 task** 里登记，
            否则 run_stop 取消的是请求协程，而不是子智能体循环。
            """
            register_run_control(run_id, orchestrator)
            task = asyncio.current_task()
            register_task(run_task_key(run_id), task)
            watcher = start_remote_cancel_watch(run_id, session_id)
            # 取消分诊要两个数:开始时刻与本次预算(判据见 _cancel_outcome)。
            exec_started = time.monotonic()
            budget_s = _ops_timeout_budget(payload)
            try:
                try:
                    result = await orchestrator.invoke(
                        definition.name,
                        goal,
                        session_id=session_id,
                        run_id=run_id,
                        permission_mode=(
                            str(payload.get("permissionMode") or "").strip() or None
                        ),
                        user_id=user_id,
                        user_role=user_role,
                    )
                except asyncio.CancelledError:
                    # 硬取消走的是 task.cancel()，这条路径不能落成 failed；落 canceled。
                    # canceled 事件由控制任务在任务结束后补写，这里只保证 run 行收口。
                    # 2026-12-14:超时掐断与用户停止在这里是同一个 CancelledError,
                    # 按已跑时长分诊 —— 只改 errorCode/errorMessage,status 仍是 canceled
                    # (DB 枚举与前端状态色零改动)。
                    cancel_code, cancel_message = _cancel_outcome(
                        elapsed_s=time.monotonic() - exec_started, budget_s=budget_s
                    )
                    with contextlib.suppress(Exception):
                        await asyncio.shield(
                            ledger.update_run(
                                run_id,
                                {
                                    "status": "canceled",
                                    "errorCode": cancel_code,
                                    "errorMessage": cancel_message,
                                    "endedAt": _now_iso(),
                                },
                            )
                        )
                    raise
                except Exception as error:  # noqa: BLE001 -- 运行失败也要把 run 收口
                    await ledger.update_run(
                        run_id,
                        {
                            "status": "failed",
                            "errorCode": "AGENT_DISPATCH_FAILED",
                            "errorMessage": f"{type(error).__name__}: {error}"[:2000],
                            "endedAt": _now_iso(),
                        },
                    )
                    raise OpsToolError(
                        "AGENT_DISPATCH_FAILED",
                        f"派发执行失败: {type(error).__name__}",
                        details={"runId": run_id},
                    ) from error
            finally:
                unregister_run_control(run_id, orchestrator)
                unregister_task(run_task_key(run_id), task)
                await stop_remote_cancel_watch(watcher)
                # 暂停时保留控制面记录(供 resume_session 取 checkpoint)，其余终态直接解绑。
                await detach_run(session_id, owner_user_id=user_id)

            return {
                "runId": run_id,
                "traceId": trace_id,
                "definitionId": definition.id,
                "definitionVersion": definition.version,
                "agent": result.agent_name,
                "status": result.status,
                "runStatus": to_run_registry_status(result.status),
                "output": result.output,
                "error": result.error,
                "errorCode": result.error_code,
                "durationMs": result.duration_ms,
                "iterations": result.iterations,
            }

        if _truthy(payload.get("async")):
            background = asyncio.create_task(execute())
            _track_background(
                background,
                user_id=user_id,
                master_session_id=master_session_id,
                mode="single",
                run_id=run_id,
                goal=goal,
                label=definition.name,
                base_url=self._base_url,
                transport=self._transport,
            )
            return {
                "runId": run_id,
                "traceId": trace_id,
                "definitionId": definition.id,
                "definitionVersion": definition.version,
                "agent": definition.name,
                "status": "queued",
                "runStatus": "queued",
                "async": True,
                "note": (
                    "已在后台开始，不要再派一遍同一件事；"
                    "用 run_get / run_list 或「我的任务」看进度，产物在 run_artifacts。"
                ),
            }
        return await execute()

    async def _dispatch_multi(
        self,
        payload: dict[str, Any],
        *,
        mode: str,
        user_id: str,
        user_role: int = 0,
        master_session_id: str | None = None,
        run_id: str | None = None,
    ) -> dict[str, Any]:
        """多参与者模式的父 run + 子步骤执行；debate/vote/critique 复用同一父账本。"""
        # 取消分诊要两个数(判据见 _cancel_outcome);子任务也用同一组。
        multi_started = time.monotonic()
        budget_s = _ops_timeout_budget(payload)
        from ..agent_definition_provider import AgentDefinitionProvider
        from ..agent_orchestrator import AgentOrchestrator, to_run_registry_status
        from ..agent_registry_client import AgentRegistryClient
        from ..run_ledger import RunLedgerClient

        goal = str(payload.get("goal") or "").strip()
        items_key = "steps" if mode == "pipeline" else "agents"
        items = payload.get(items_key)
        # 2026-11-30 真实编排复测：模型很自然把 pipeline 的两个步骤写成
        # agents:[{definitionId,goal}]，而契约要求 steps+inputTemplate。
        # 单步模板可由 {input} 兜底，因此 agents 非空时兼容成 pipeline 步骤。
        if mode == "pipeline" and (not isinstance(items, list) or not items):
            fallback_items = payload.get("agents")
            if isinstance(fallback_items, list) and fallback_items:
                items = fallback_items
        if not isinstance(items, list) or not items:
            raise OpsToolError(
                "AGENT_DISPATCH_INPUT_MISSING",
                f"{mode} 需要非空 {items_key}",
            )
        if len(items) > 9:
            raise OpsToolError("AGENT_DISPATCH_INPUT_INVALID", "一次最多 9 个参与者/步骤")

        def _ref(item: Any) -> str:
            if not isinstance(item, dict):
                raise OpsToolError("AGENT_DISPATCH_INPUT_INVALID", "参与者/步骤必须是对象")
            return _definition_ref(item)

        refs = [_ref(item) for item in items]
        if any(not ref for ref in refs):
            raise OpsToolError(
                "AGENT_DISPATCH_INPUT_MISSING",
                "每个参与者/步骤都需要 definitionId 或 name",
            )

        client = AgentRegistryClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        provider = AgentDefinitionProvider(
            client, user_id=user_id, is_admin=_is_registry_admin(user_role)
        )
        await provider.prepare()

        resolved = [_resolve_dispatchable(provider, ref) for ref in refs]
        if mode in ("debate", "vote", "critique", "team", "decomposed", "hierarchical"):
            # 这些模式内部直接 _run_agent，不经过 invoke 的白名单校验；在父 run 建账前补上。
            from ..agent_resolver import AgentResolveError

            validator = AgentOrchestrator(definition_provider=provider)
            for definition in resolved:
                try:
                    validator.validate_dispatch_definition(definition)
                except AgentResolveError as error:
                    raise OpsToolError(
                        error.code,
                        error.message,
                        details=error.details,
                    ) from error
        parent_ref = _definition_ref(payload) or refs[0]
        parent = _resolve_dispatchable(provider, parent_ref)

        if mode == "parallel":
            if not goal:
                goals = [
                    str(item.get("goal") or "").strip() if isinstance(item, dict) else ""
                    for item in items
                ]
                if all(goals):
                    goal = "并行派发：" + "；".join(goals)
                else:
                    raise OpsToolError(
                        "AGENT_DISPATCH_INPUT_MISSING",
                        "parallel 需要顶层 goal，或每个参与者都给 goal",
                    )
            agent_inputs = [
                {
                    "agent": definition.id,
                    "input": (
                        str(item.get("goal") or "").strip()
                        if isinstance(item, dict) and str(item.get("goal") or "").strip()
                        else goal
                    ),
                }
                for item, definition in zip(items, resolved, strict=True)
            ]
        elif mode == "pipeline":
            if not goal:
                raise OpsToolError("AGENT_DISPATCH_INPUT_MISSING", "pipeline 需要顶层 goal 作为初始输入")
            steps = [
                {
                    "agent": definition.id,
                    "input_template": (
                        str(item.get("inputTemplate") or "{input}")
                        if isinstance(item, dict)
                        else "{input}"
                    ),
                }
                for item, definition in zip(items, resolved, strict=True)
            ]
        elif mode == "decomposed":
            if not goal:
                raise OpsToolError("AGENT_DISPATCH_INPUT_MISSING", "decomposed 需要顶层 goal 作为待分解任务")
            agent_ids = [definition.id for definition in resolved]
        elif mode == "hierarchical":
            if not goal:
                raise OpsToolError(
                    "AGENT_DISPATCH_INPUT_MISSING",
                    "hierarchical 需要顶层 goal 作为两级编排目标",
                )
            agent_ids = [definition.id for definition in resolved]
        elif mode == "recursive":
            if not goal:
                raise OpsToolError("AGENT_DISPATCH_INPUT_MISSING", "recursive 需要顶层 goal 作为递归目标")
            raw_chunks = payload.get("chunks")
            if not isinstance(raw_chunks, list) or not raw_chunks:
                raise OpsToolError("AGENT_DISPATCH_INPUT_MISSING", "recursive 需要非空 chunks")
            if len(raw_chunks) > 20:
                raise OpsToolError("AGENT_DISPATCH_INPUT_INVALID", "recursive 一次最多 20 个分片")
            chunks = [str(chunk).strip() for chunk in raw_chunks if str(chunk).strip()]
            if not chunks:
                raise OpsToolError("AGENT_DISPATCH_INPUT_MISSING", "recursive 的 chunks 不能全是空串")
            agent_ids = [definition.id for definition in resolved]
        else:
            if not goal:
                raise OpsToolError(
                    "AGENT_DISPATCH_INPUT_MISSING", f"{mode} 需要顶层 goal 作为讨论/投票/批判主题"
                )
            if len(resolved) < 2:
                raise OpsToolError(
                    "AGENT_DISPATCH_INPUT_INVALID",
                    f"{mode} 至少需要 2 个参与者",
                )
            agent_ids = [definition.id for definition in resolved]
            team_tasks = []
            seen_names: dict[str, int] = {}
            for item, definition in zip(items, resolved, strict=True):
                order = seen_names.get(definition.name, 0) + 1
                seen_names[definition.name] = order
                team_tasks.append(
                    {
                        "name": (
                            definition.name
                            if order == 1
                            else f"{definition.name}#{order}"
                        ),
                        "task": (
                            str(item.get("goal") or "").strip()
                            if isinstance(item, dict) and str(item.get("goal") or "").strip()
                            else goal
                        ),
                    }
                )

        if _truthy(payload.get("planOnly")):
            plan_steps = [
                {
                    "index": index + 1,
                    "name": definition.name,
                    "displayName": definition.display_name,
                    "goal": (
                        str(item.get("inputTemplate") or "{input}")
                        if mode == "pipeline" and isinstance(item, dict)
                        else (
                            str(item.get("goal") or "").strip()
                            if isinstance(item, dict) and str(item.get("goal") or "").strip()
                            else goal
                        )
                    ),
                }
                for index, (item, definition) in enumerate(zip(items, resolved, strict=True))
            ]
            estimated = len(resolved)
            if mode in ("debate", "critique"):
                default_rounds = 3 if mode == "debate" else 2
                estimated = len(resolved) * int(payload.get("maxRounds") or default_rounds)
            elif mode == "team":
                estimated = len(resolved) * max(1, min(3, int(payload.get("maxRounds") or 1)))
            elif mode == "hierarchical":
                estimated = int(payload.get("maxConversationTasks") or 4) * int(
                    payload.get("maxSubTasks") or 5
                )
            elif mode == "recursive":
                estimated = len(resolved) * max(1, len(payload.get("chunks") or []))
            return _build_dispatch_plan(
                mode=mode,
                goal=goal,
                participants=resolved,
                parent=parent,
                steps=plan_steps,
                estimated_runs=estimated,
                notes=[
                    "预演模式：没有创建 run，也不会调用模型。",
                    "预计运行次数按当前参数估算，实际以执行结果为准。",
                ],
            )

        run_id = run_id or str(uuid.uuid4())
        session_id = f"{run_id}-session"
        trace_id = f"tr_{uuid.uuid4().hex}"
        # 两级编排的父 run 在账本里仍落 decomposed：DB 的 mode 是封闭枚举，
        # 不为一个编排变体改表/迁移；hierarchical 语义放在 metadata.requestedMode，
        # 子 run 用 parentRunId 挂回父 run，trace 树本身已经能表达层级。
        ledger_mode = "decomposed" if mode == "hierarchical" else mode
        ledger = RunLedgerClient(
            user_id=user_id, base_url=self._base_url, transport=self._transport
        )
        await ledger.create_run(
            {
                "runId": run_id,
                "definitionId": parent.id,
                "definitionVersion": parent.version,
                "definitionName": parent.name,
                "ownerUserId": user_id,
                "sessionId": session_id,
                "mode": ledger_mode,
                "goal": goal,
                "traceId": trace_id,
                "status": "queued",
                "metadata": {
                    "source": "master_tools.agent_ops.dispatch",
                    "participants": [definition.id for definition in resolved],
                    "dispatchPayload": _dispatch_snapshot(payload),
                    **_dispatch_tier_metadata(),
                    **(
                        {"requestedMode": mode, "hierarchy": "conversation_tasks"}
                        if mode == "hierarchical"
                        else {}
                    ),
                    **(
                        {"masterSessionId": master_session_id}
                        if master_session_id
                        else {}
                    ),
                },
            }
        )
        session = ledger.session(run_id)
        await session.status("running")

        from ..agent_checkpoint import get_agent_checkpoint_manager
        from ..agent_run_control import RunRegistration, detach_run, register_run

        orchestrator = AgentOrchestrator(
            definition_provider=provider,
            run_ledger=ledger,
            owner_user_id=user_id,
            checkpoint_manager=get_agent_checkpoint_manager(),
            definition_id=parent.id,
        )
        registration = await register_run(
            session_id,
            owner_user_id=user_id,
            loop=orchestrator,
            max_turns=_effective_max_turns(parent.budget, parent.max_iterations),
        )
        if registration != RunRegistration.REGISTERED:
            raise OpsToolError(
                "AGENT_SESSION_BUSY",
                "该会话已有未终态 run，拒绝覆盖控制面载体",
                details={
                    "runId": run_id,
                    "sessionId": session_id,
                    "registration": registration.value,
                },
            )
        register_run_control(run_id, orchestrator)
        task = asyncio.current_task()
        register_task(run_task_key(run_id), task)
        watcher = start_remote_cancel_watch(run_id, session_id)
        try:
            if mode == "parallel":
                result = await orchestrator.run_parallel(
                    agent_inputs, session_id=session_id
                )
            elif mode == "pipeline":
                result = await orchestrator.run_pipeline(
                    steps, initial_input=goal, session_id=session_id
                )
            elif mode == "debate":
                result = await orchestrator.run_debate(
                    agent_ids,
                    goal,
                    max_rounds=int(payload.get("maxRounds") or 3),
                    session_id=session_id,
                )
            elif mode == "vote":
                result = await orchestrator.run_vote(agent_ids, goal, session_id=session_id)
            elif mode == "critique":
                result = await orchestrator.run_critique(
                    agent_ids,
                    goal,
                    max_rounds=int(payload.get("maxRounds") or 2),
                    session_id=session_id,
                )
            elif mode == "decomposed":
                result = await orchestrator.run_decomposed(
                    goal,
                    strategy=str(payload.get("decomposeStrategy") or "dag"),
                    session_id=session_id,
                    agent_refs=agent_ids,
                )
            elif mode == "hierarchical":
                max_sub_tasks = max(
                    1, min(10, int(payload.get("maxSubTasks") or 5))
                )
                resolved_by_name = {
                    definition.name: definition for definition in resolved
                }

                async def conversation_runner(
                    sub_task: Any, index: int
                ) -> Any:
                    lead = resolved_by_name.get(
                        str(getattr(sub_task, "recommendedAgentType", "") or "")
                    ) or resolved[index % len(resolved)]
                    child_run_id = str(uuid.uuid4())
                    child_session_id = f"{run_id[:36]}-conv-{index + 1}"
                    child_trace_id = f"tr_{uuid.uuid4().hex}"
                    # 顶层步骤要能指回自己的子 run；dataclass 没有专门字段，
                    # 用动态属性承载，run_hierarchical 再读出来落到 step.run_id。
                    sub_task.child_run_id = child_run_id
                    await ledger.create_run(
                        {
                            "runId": child_run_id,
                            "definitionId": lead.id,
                            "definitionVersion": lead.version,
                            "definitionName": lead.name,
                            "ownerUserId": user_id,
                            "parentRunId": run_id,
                            "sessionId": child_session_id,
                            "mode": "decomposed",
                            "goal": str(getattr(sub_task, "description", "") or goal),
                            "traceId": child_trace_id,
                            "status": "queued",
                            "metadata": {
                                "source": "master_tools.agent_ops.dispatch.hierarchical",
                                "parentRunId": run_id,
                                "conversationTaskId": str(
                                    getattr(sub_task, "id", "") or ""
                                ),
                                "conversationTaskIndex": index + 1,
                                "leadAgent": lead.name,
                                "requestedMode": "hierarchical",
                                **_dispatch_tier_metadata(),
                                **(
                                    {"masterSessionId": master_session_id}
                                    if master_session_id
                                    else {}
                                ),
                            },
                        }
                    )
                    child_session = ledger.session(child_run_id)
                    await child_session.status("running")
                    # 子任务必须用独立编排器实例：父 run_hierarchical 的 _multi_state
                    # 还挂着对话任务清单，同实例跑 run_decomposed 会把它覆盖掉，
                    # 导致父 run 暂停时 checkpoint 里只剩最后一个子任务的分解状态。
                    child_orchestrator = AgentOrchestrator(
                        definition_provider=provider,
                        run_ledger=ledger,
                        owner_user_id=user_id,
                        checkpoint_manager=orchestrator._checkpoint_manager,
                        definition_id=lead.id,
                    )
                    try:
                        child_result = await child_orchestrator.run_decomposed(
                            str(getattr(sub_task, "description", "") or goal),
                            strategy=str(
                                payload.get("decomposeStrategy") or "dag"
                            ),
                            session_id=child_session_id,
                            agent_refs=agent_ids,
                            max_sub_tasks=max_sub_tasks,
                            namespace=f"conv-{index + 1}",
                        )
                    except asyncio.CancelledError:
                        # 父 run 被取消：超时掐断时子任务跟着停，文案要说清是超时不是用户操作。
                        child_code, _ = _cancel_outcome(
                            elapsed_s=time.monotonic() - multi_started, budget_s=budget_s
                        )
                        with contextlib.suppress(Exception):
                            await asyncio.shield(
                                child_session.status(
                                    "canceled",
                                    error_code=child_code,
                                    error_message=(
                                        "父运行超时被中止，子任务一起停下"
                                        if child_code == "AGENT_RUN_TIMEOUT"
                                        else "父运行被取消"
                                    ),
                                )
                            )
                        raise
                    except Exception as error:
                        with contextlib.suppress(Exception):
                            await asyncio.shield(
                                child_session.status(
                                    "failed",
                                    error_code="AGENT_DISPATCH_FAILED",
                                    error_message=f"{type(error).__name__}: {error}"[:2000],
                                )
                            )
                        raise

                    for child_index, child_step in enumerate(
                        child_result.steps, start=1
                    ):
                        await child_session.append(
                            "step",
                            {
                                "iteration": child_index,
                                "agent": child_step.agent_name,
                                "status": to_run_registry_status(child_step.status),
                                "durationMs": child_step.duration_ms,
                                **(
                                    {"error": child_step.error[:500]}
                                    if child_step.error
                                    else {}
                                ),
                            },
                        )
                    first_child_error = next(
                        (
                            child_step
                            for child_step in child_result.steps
                            if child_step.status == "failed"
                        ),
                        None,
                    )
                    await child_session.status(
                        to_run_registry_status(child_result.status),
                        error_code=(
                            "AGENT_STUB_RESULT"
                            if child_result.status == "stub"
                            else (
                                first_child_error.error_code
                                if first_child_error
                                else None
                            )
                        ),
                        error_message=(
                            first_child_error.error if first_child_error else None
                        ),
                    )
                    return child_result

                result = await orchestrator.run_hierarchical(
                    goal,
                    agent_refs=agent_ids,
                    max_conversation_tasks=max(
                        1, min(6, int(payload.get("maxConversationTasks") or 4))
                    ),
                    max_sub_tasks=max_sub_tasks,
                    session_id=session_id,
                    conversation_runner=conversation_runner,
                )
            elif mode == "recursive":
                from ..agent_teams import TeamContributor, TeamOrchestrator

                async def chunk_runner(
                    tasks: list[dict[str, Any]], max_concurrency: int
                ) -> list[TeamContributor]:
                    semaphore = asyncio.Semaphore(max(1, min(max_concurrency, 5)))
                    async def run_one(task: dict[str, Any]) -> TeamContributor:
                        part = str(task.get("name") or "part-0")
                        try:
                            index = int(part.rsplit("-", 1)[1]) - 1
                        except (IndexError, ValueError):
                            index = 0
                        definition = resolved[index % len(resolved)]
                        task_text = str(task.get("task") or goal)
                        async with semaphore:
                            try:
                                sub = await orchestrator.invoke(
                                    definition.id,
                                    task_text,
                                    session_id=session_id,
                                    user_id=user_id,
                                    user_role=user_role,
                                )
                            except Exception as error:  # noqa: BLE001 -- 单个分片失败不拖垮整层
                                return TeamContributor(
                                    name=f"{definition.name}#{part}",
                                    task=task_text,
                                    status="failed",
                                    error=f"{type(error).__name__}: {error}"[:300],
                                )
                        # invoke 返回 AgentStepResult（字段是 output），
                        # 历史 runner 契约是 final_output；两边都接住，避免真跑才炸。
                        output = str(
                            getattr(sub, "final_output", None)
                            or getattr(sub, "output", "")
                        )
                        return TeamContributor(
                            name=f"{definition.name}#{part}",
                            task=task_text,
                            status="completed" if sub.status == "completed" else "failed",
                            output=output,
                            error=None if sub.status == "completed" else "子任务未完成",
                            duration_ms=float(
                                getattr(sub, "total_duration_ms", None)
                                or getattr(sub, "duration_ms", 0.0)
                            ),
                            conclusion=output[:120],
                        )

                    return list(
                        await asyncio.gather(*(run_one(task) for task in tasks))
                    )

                recursive = await TeamOrchestrator(orchestrator=orchestrator).run_recursive(
                    goal,
                    chunks,
                    runner=chunk_runner,
                    merge_strategy="merge",
                    max_concurrency=min(len(chunks), 5),
                    depth=max(1, min(3, int(payload.get("depth") or 1))),
                    max_chars_per_node=max(
                        1024, min(32768, int(payload.get("maxCharsPerNode") or 8192))
                    ),
                )
                if recursive.get("ok") is False:
                    raise OpsToolError(
                        str(recursive.get("errorCode") or "AGENT_DISPATCH_FAILED"),
                        str(recursive.get("error") or "recursive 执行被拒绝"),
                        details={"runId": run_id},
                    )
                result = _recursive_to_orchestration(recursive)
            else:
                from ..agent_teams import TeamOrchestrator

                team_orchestrator = TeamOrchestrator(orchestrator=orchestrator)
                # team 也支持多轮研讨：第 2 轮起把上一轮聚合摘要真正交到每个成员
                # 手里（agent_orchestrator.invoke_parallel 注入 round_context），
                # 最多 3 轮，避免一次调用把账号池额度烧穿。
                team_rounds = max(1, min(3, int(payload.get("maxRounds") or 1)))
                if team_rounds > 1:
                    team_multi = await team_orchestrator.run_multi_rounds(
                        objective=goal,
                        rounds=[
                            {
                                "tasks": team_tasks,
                                "strategy": str(payload.get("strategy") or "merge"),
                                "max_concurrency": min(len(team_tasks), 5),
                            }
                            for _ in range(team_rounds)
                        ],
                    )
                    result = _team_multi_round_to_orchestration(team_multi)
                else:
                    team = await team_orchestrator.run_round(
                        objective=goal,
                        tasks=team_tasks,
                        strategy=str(payload.get("strategy") or "merge"),
                        max_concurrency=min(len(team_tasks), 5),
                    )
                    result = _team_round_to_orchestration(team)
        except asyncio.CancelledError:
            # 硬取消：先写终态事件和 run 行，再把取消向上抛；不能让父 run 停在 running。
            # 2026-12-14:超时掐断与用户停止同为 CancelledError,按已跑时长分诊,
            # 只改 errorCode/errorMessage,status 仍是 canceled。
            multi_code, multi_message = _cancel_outcome(
                elapsed_s=time.monotonic() - multi_started, budget_s=budget_s
            )
            with contextlib.suppress(Exception):
                await asyncio.shield(
                    session.status(
                        "canceled",
                        error_code=multi_code,
                        error_message=multi_message,
                    )
                )
            with contextlib.suppress(Exception):
                await asyncio.shield(
                    ledger.update_run(
                        run_id,
                        {
                            "status": "canceled",
                            "errorCode": multi_code,
                            "errorMessage": multi_message,
                            "endedAt": _now_iso(),
                        },
                    )
                )
            raise
        except OpsToolError as error:
            await ledger.update_run(
                run_id,
                {
                    "status": "failed",
                    "errorCode": error.code,
                    "errorMessage": error.message[:2000],
                    "endedAt": _now_iso(),
                },
            )
            raise
        except Exception as error:  # noqa: BLE001 -- 失败也要把父 run 收口
            logger.exception("[master-ops] %s dispatch failed run=%s", mode, run_id)
            await ledger.update_run(
                run_id,
                {
                    "status": "failed",
                    "errorCode": "AGENT_DISPATCH_FAILED",
                    "errorMessage": f"{type(error).__name__}: {error}"[:2000],
                    "endedAt": _now_iso(),
                },
            )
            raise OpsToolError(
                "AGENT_DISPATCH_FAILED",
                f"{mode} 派发执行失败: {type(error).__name__}",
                details={"runId": run_id},
            ) from error
        finally:
            unregister_run_control(run_id, orchestrator)
            unregister_task(run_task_key(run_id), task)
            await stop_remote_cancel_watch(watcher)
            # 暂停时保留控制面记录(供 resume_session 取 checkpoint)，其余终态直接解绑。
            await detach_run(session_id, owner_user_id=user_id)

        stopped_steps = [step for step in result.steps if step.status == "canceled"]
        if stopped_steps:
            # 多模式里任一参与者被优雅停止，父 run 必须落 canceled，不能把部分结果报成 succeeded。
            result.status = "canceled"
        registry_status = to_run_registry_status(result.status)
        first_error = (
            next((step for step in result.steps if step.status == "failed"), None)
            if result.status == "failed"
            else None
        )
        for index, step in enumerate(result.steps, start=1):
            await session.append(
                "step",
                {
                    "iteration": index,
                    "agent": step.agent_name,
                    "status": to_run_registry_status(step.status),
                    "durationMs": step.duration_ms,
                    **({"runId": step.run_id} if step.run_id else {}),
                    **({"error": step.error[:500]} if step.error else {}),
                },
            )
        # 终态必须落在步骤事件之后：否则 run_logs 先看到 succeeded，再看到 step，
        # 时间线读起来像“结束后又执行了一次”。
        await session.status(
            registry_status,
            error_code=(
                "AGENT_RUN_STOPPED"
                if stopped_steps
                else (
                    "AGENT_STUB_RESULT"
                    if result.status == "stub"
                    else (first_error.error_code if first_error else None)
                )
            ),
            error_message=(
                stopped_steps[0].error
                if stopped_steps
                else (first_error.error if first_error else None)
            ),
        )

        return {
            "runId": run_id,
            "traceId": trace_id,
            "mode": mode,
            "definitionId": parent.id,
            "definitionVersion": parent.version,
            "agent": parent.name,
            "status": result.status,
            "runStatus": registry_status,
            "output": _truncate(result.final_output),
            "durationMs": result.total_duration_ms,
            "steps": [
                {
                    "agent": step.agent_name,
                    "status": step.status,
                    "runStatus": to_run_registry_status(step.status),
                    "durationMs": step.duration_ms,
                    "output": _truncate(step.output),
                    "error": step.error,
                    "errorCode": step.error_code,
                    **({"runId": step.run_id} if step.run_id else {}),
                    **(
                        {
                            "children": [
                                {
                                    "agent": child.agent_name,
                                    "status": child.status,
                                    "runStatus": to_run_registry_status(child.status),
                                    "durationMs": child.duration_ms,
                                    "output": _truncate(child.output),
                                    "error": child.error,
                                    "errorCode": child.error_code,
                                }
                                for child in step.children
                            ]
                        }
                        if step.children
                        else {}
                    ),
                }
                for step in result.steps
            ],
        }

    async def _post_ops(self, payload: dict[str, Any], *, user_id: str) -> Any:
        headers = internal_service_headers(
            user_id,
            "agent-registry",
            legacy_token=_legacy_secret(),
        )
        url = f"{self._base_url}/api/internal/agent-registry/ops"
        # 第一轮 15s、第二轮 25s。实测（2026-12-15）同一条 run_list 会「15.3s 失败、
        # 紧接着 281ms 成功」——dev 下 API 首次编译内部路由经常超过 15s，把它当故障
        # 会让用户白白重问一遍。超时 / 连接错误 / 5xx 各重试一次，其余错误直接抛。
        last_error = ""
        response: httpx.Response | None = None
        for attempt, timeout_s in enumerate((15.0, 25.0)):
            try:
                async with httpx.AsyncClient(timeout=timeout_s, transport=self._transport) as client:
                    response = await client.post(url, headers=headers, json=payload)
            except (httpx.TimeoutException, httpx.TransportError) as error:
                last_error = f"{type(error).__name__}: {error}"
                if attempt == 0:
                    await asyncio.sleep(self.retry_backoff_s)
                    continue
                raise OpsToolError(
                    "STORAGE_UNAVAILABLE",
                    f"运行接口连不上（{last_error}）",
                    retryable=True,
                ) from error
            if response.status_code >= 500 and attempt == 0:
                last_error = f"HTTP {response.status_code}"
                await asyncio.sleep(self.retry_backoff_s)
                continue
            break
        if response is None:  # 理论上到不了；显式失败好过静默返回 None
            raise OpsToolError("STORAGE_UNAVAILABLE", f"运行接口无响应（{last_error}）", retryable=True)
        try:
            body = response.json()
        except ValueError as error:
            raise OpsToolError(
                "STORAGE_UNAVAILABLE",
                f"运行响应不是 JSON (HTTP {response.status_code})",
                retryable=response.status_code >= 500,
            ) from error
        if response.status_code >= 400 or body.get("code") != 0:
            status = response.status_code
            # 429 单列一档(2026-12-15):API 的全局限流是「IP 维度」的,浏览器面板 5 秒一轮
            # 轮询就能把它打满,服务间调用会被连带挤成 429。旧代码把它归到 AGENT_API_ERROR,
            # 模型于是对用户说「运行记录服务暂时不可用(后端存储连不上)」—— 账本根本没事,
            # 这句是假故障。限流要说「太频繁、等一会」,不是「服务挂了」。
            if status == 429:
                reset_raw = response.headers.get("x-ratelimit-reset") or ""
                retry_after = reset_raw.strip() if reset_raw.strip().isdigit() else ""
                hint = f"，约 {retry_after} 秒后恢复" if retry_after else "，稍等十几秒"
                raise OpsToolError(
                    "RATE_LIMITED",
                    f"接口请求太频繁被限流了{hint}再问我一次",
                    retryable=True,
                    details={
                        "httpStatus": status,
                        "retryAfterSec": int(retry_after) if retry_after else None,
                    },
                )
            raise OpsToolError(
                str(body.get("errorCode") or "AGENT_API_ERROR"),
                str(body.get("message") or f"运行请求失败 HTTP {status}"),
                retryable=status >= 500,
                details={"httpStatus": status},
            )
        data = body.get("data")
        if not isinstance(data, dict) or "result" not in data:
            raise OpsToolError("STORAGE_UNAVAILABLE", "运行响应缺少 data.result")
        return data["result"]


agent_ops_tool = AgentOpsTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
