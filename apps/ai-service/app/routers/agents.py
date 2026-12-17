# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Agent 路由(9 端点)。

提供 agent 执行、状态查询、取消、trace 可视化,以及会话记忆管理。
新增 SSE 流式执行端点(事件缓冲 + 断线重连重放 + SSE event 字段 + 心跳保活)。
L5-10(2026-08-12):AgentLoopV2 执行器(env AGENT_EXECUTOR=loop_v2 启用,
重试/错误分类/元学习/事件总线),MCP 工具包装 + OpenAI tool_calls 格式转换。
"""

import asyncio
import copy
import hashlib
import json
import logging
import os
import re
from collections.abc import AsyncIterator, Mapping
from typing import TYPE_CHECKING, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

# §30 状态词汇一等契约(2026-10-31 立):done 帧的「失败结局 + 停摆位置」两键判定全在词表模块,
# 本路由只搬运已取到的**类型化**信号(最后一个带 error_type 的工具结果),不从 error 散文反推。
from ..core.agent_failure_vocabulary import failure_signal as _failure_signal
from ..core.budget_reason import normalize_budget_reason, scope_for_budget_reason
from ..core.default_model import default_chat_model_for_task
from ..core.goal_round_prompt import render_goal_round_prompt
from ..core.jwt_auth import require_request_user_id, resolve_request_role_id
from ..core.sse_buffer import REPLAY_HIT, sse_buffer

# D174/R3:帧级 traceId 的唯一注入点(与 llm 那条对话流共用一份实现,不在本路由再抄一遍判序)
from ..core.sse_frames import with_frame_trace_id
from ..core.turn_stop_reason import TurnStopReason, ensure_turn_stop_reason
from ..core.worker_exec_context import (
    WorkerExecContextError,
    build_worker_exec_context,
    worker_exec_scope,
)
from ..services.agent_checkpoint import AgentLoopCheckpoint
from ..services.agent_deliverables import get_deliverables
from ..services.agent_events import (
    AGENT_SUBSCRIBE_EVENTS,
    HOOK_ERROR,
    HOOK_MESSAGE_RECEIVE,
    HOOK_PERMISSION_MODE,
    HOOK_PLAN_STEP,
    HOOK_SELF_HEAL,
    HOOK_SESSION_END,
    HOOK_SESSION_START,
    HOOK_THINKING_DELTA,
    HOOK_TOOL_AFTER,
    HOOK_TOOL_APPROVAL,
    HOOK_TOOL_BEFORE,
    SSE_DONE,
    SSE_ERROR,
    SSE_MESSAGE,
    SSE_START,
    map_hook_event_to_sse,
)
from ..services.agent_loop import agent_executor
from ..services.agent_orchestrator import AgentOrchestrator, agent_orchestrator
from ..services.agent_resume_semantics import (
    ResumeBlockedError,
    UnknownConfirmationError,
)
from ..services.agent_run_control import (
    PauseOutcome,
    ResumeOutcome,
    RunRegistration,
    SessionNotFoundError,
    detach_run,
    pause_session,
    register_run,
    resume_session,
)
from ..services.async_gen_close import aclose_async_gen

# V3 #84 生产者侧(2026-10-07):视野硬上限唯一真源,Field(le=) 直接引它,不抄第二份数字。
from ..services.durable_resume import DURABLE_HORIZON_MAX_SECONDS
from ..services.goal_completion_gate import (
    STOP_VERIFICATION_UNDETERMINED,
    GoalCriterionSpec,
    GoalCriterionSpecError,
    gate_goal_completion,
    validate_specs,
)
from ..services.memory import memory_store
from ..services.run_ownership import owner_of, record_ownership, release_ownership
from ..services.skills import skill_evolution_service
from ..services.task_reasoning import (
    extract_plan_refs,
    plan_batches,
    resolve_step_arguments,
)
from ..services.tool_plan_policy import (
    canonical_plan_tool_name,
    is_read_only,
    plan_write_approved,
)
from ..services.tool_schema import validate_tool_arguments
from ..services.vector_memory import vector_memory
from ..utils.tool_call_args import normalize_tool_call_args

if TYPE_CHECKING:
    # 仅类型注解使用(运行时在函数内延迟导入,避免循环依赖)
    # 双轴类型同理:注解一律写成字符串,本模块没有 from __future__ import annotations,
    # 裸写会在 import 期求值 ⇒ NameError(实测试过)。
    from ..core.permission_axis_gate import AxisResolution as _AxisResolution
    from ..services.agent_loop_v2 import AgentLoopResult, AgentLoopV2
    from ..services.mcp_tool_aggregator import SuperToolPool

logger = logging.getLogger(__name__)

router = APIRouter()

# 取消、到上限、已达成都不再跑。未达成且账本未收口才再跑一轮。
_GOAL_NO_RERUN_STOPS = frozenset(
    {
        TurnStopReason.CANCELLED.value,
        TurnStopReason.CANCELED.value,
        TurnStopReason.PAUSED.value,
        TurnStopReason.ERROR.value,
        TurnStopReason.MAX_ITERATIONS.value,
        TurnStopReason.BUDGET_EXCEEDED.value,
        TurnStopReason.BUDGET_LIMITED.value,
        TurnStopReason.GOAL_BLOCKED.value,
    }
)


def _should_goal_rerun(result: Any, decision: Any) -> bool:
    """目标未达成且 goal_round_state 仍有余量时才再跑一轮。"""
    if getattr(decision, "allowed_complete", False):
        return False
    if getattr(decision, "goal_status", "") != "not_achieved":
        return False
    stop = str(getattr(result, "stop_reason", "") or "")
    if stop in _GOAL_NO_RERUN_STOPS:
        return False
    state = getattr(decision, "round_state", None)
    if state is None or bool(getattr(state, "blocked", False)):
        return False
    # 显式暂停 / 配额耗尽 / 用户要求别自动续跑:本轮结束后都不再自动起下一轮
    from ..services.goal_round_state import ROUND_USAGE_LIMITED

    if bool(getattr(state, "paused", False)):
        return False
    if bool(getattr(state, "continuation_deferred", False)):
        return False
    if str(getattr(state, "last_status", "")) == ROUND_USAGE_LIMITED:
        return False
    budget = getattr(state, "token_budget", None)
    spent = getattr(state, "tokens_spent", None)
    if isinstance(budget, int) and isinstance(spent, int) and spent >= budget:
        return False
    time_budget = getattr(state, "time_budget_seconds", None)
    time_spent = getattr(state, "seconds_spent", None)
    return not (
        isinstance(time_budget, int)
        and isinstance(time_spent, int)
        and time_spent >= time_budget
    )


async def _closing_event_stream(
    gen: AsyncIterator[str], *, label: str
) -> AsyncIterator[str]:
    """把 SSE 生成器交给框架前显式关停:客户端断开时先 aclose 内层。"""
    try:
        async for item in gen:
            yield item
    finally:
        await aclose_async_gen(gen, label=label)


# ---------------------------------------------------------------------------
# L5-10 AgentLoopV2 执行器接线(2026-08-12 立)
# ---------------------------------------------------------------------------


def _convert_openai_tool_calls(
    tc_list: Any,
) -> list[dict[str, Any]] | None:
    """llm_gateway 返回的 OpenAI 格式 tool_calls → AgentLoopV2 格式。

    OpenAI: [{id, type, function: {name, arguments: JSON字符串}}]
    AgentLoopV2: [{id, name, args: dict}]
    """
    if not tc_list:
        return None
    result: list[dict[str, Any]] = []
    for tc in tc_list:
        if not isinstance(tc, dict):
            continue
        fn = tc.get("function") or {}
        args_raw = fn.get("arguments")
        # 单一真相源：字符串形态的 args（含残缺/截断/裸键名/单引号）走 normalize_tool_call_args
        # 修复解析（遵循统一工程规范；并超越其只能吃完整串的限制），使 LLM
        # 产出的残缺 arguments 不再静默丢成 {}。非字符串（已是对象等）保持原样透传，维持契约不变。
        if args_raw is None:
            args = {}
        elif isinstance(args_raw, str):
            args = normalize_tool_call_args(args_raw) or {}
        else:
            args = args_raw
        result.append(
            {"id": tc.get("id", ""), "name": fn.get("name", ""), "args": args}
        )
    return result or None


def _shorten_description(desc: str, limit: int = 80) -> str:
    """把工具完整描述压缩成一行短描述(deferral 用,返回长度 ≤ limit 字符)。

    规则:
    - 取首行(按 \\n 切分)并去首尾空白,避免把多行说明/参数细节塞进上下文;
    - 去掉常见 markdown 前缀符号(# * ` > -)与行内 ` * _ 包裹,降低噪声;
    - 若清洗后为空(原文为空或纯 markdown 符号),回退为通用占位,
      避免在上下文里塞入空串导致模型误判;
    - 超长(>limit)截断并在尾部加 "…",保证返回长度严格 ≤ limit。
    """
    placeholder = "（工具描述暂无）"
    if not desc:
        return placeholder[:limit]
    first_line = desc.split("\n", 1)[0].strip()
    # 去除行首 markdown 前缀符号
    cleaned = re.sub(r"^[\s#*>`\-]+", "", first_line)
    # 去除行内 ` * 包裹符号。**保留下划线**:工具描述里 run_command / read_file /
    # CONCURRENT_MODIFICATION 这类标识符极常见,把 _ 当 markdown 强调符号清掉会让
    # 模型读不到真实工具名,反而削弱"什么时候该用它"。
    cleaned = re.sub(r"[`*]{1,2}", "", cleaned).strip()
    if not cleaned:
        return placeholder[:limit]
    if len(cleaned) <= limit:
        return cleaned
    return cleaned[: max(1, limit - 1)].rstrip() + "…"


# deferral 描述压缩上限(字符)。旧值是 80 - len(suffix) ≈ 63,模型只读得到半句话;
# 放到 120 后「什么时候该用它」仍然读得出来,而首行截断保证了不成段展开。
_TOOL_DEFERRAL_DESC_LIMIT = 120

# api_tools_bridge 注册的 OpenAPI 长尾端点统一前缀(302 条那批机械名 api_*)。
_API_TOOL_PREFIX = "api_"


def _strip_param_descriptions(schema: dict[str, Any]) -> dict[str, Any]:
    """递归删掉参数 schema 里的 description 文本,其余结构一律原样保留。

    只用于 api_* 长尾:它们的每个字段 description 是 "path 参数 xxx" 这类由 OpenAPI
    展开生成的模板文本,对"何时该用这个工具"没有增量信息,却占了参数面主要字节。
    properties 键名 / type / required / items / enum **全部不动**,因此不会出现
    "有 required 却没有对应 properties" 的畸形 schema。
    """
    if isinstance(schema, dict):
        return {
            k: _strip_param_descriptions(v)
            for k, v in schema.items()
            if k != "description"
        }
    if isinstance(schema, list):
        return [_strip_param_descriptions(v) for v in schema]
    return schema


def _deferral_tool_parameters(
    name: str, schema: dict[str, Any] | None
) -> dict[str, Any]:
    """deferral 下的分层参数策略(本函数的存在理由见 _build_loop_v2_tools 头注)。

    - 内置 `_TOOLS` 与 UI/页面句柄桥接:**原样返回同一个对象,一条不裁** —— 模型必须
      看得到 run_command 需要 `command`、write_file 需要 `path/content`,否则它会直接
      判"我没有这个工具"并退化成纯文本。
    - `api_*` 长尾:保留 properties/type/required,仅删字段级 description。
    """
    if not isinstance(schema, dict) or not schema:
        return {"type": "object", "properties": {}}
    if name.startswith(_API_TOOL_PREFIX):
        return _strip_param_descriptions(schema)
    return schema


def _closed_tool_parameters(schema: Any) -> dict[str, Any]:
    """模型面参数 schema 闭包硬化(单一实现在 services.tool_schema)。"""
    from ..services.tool_schema import close_object_schemas

    closed = close_object_schemas(schema)
    return closed if isinstance(closed, dict) else {}


def _with_output_contract(desc: str, output_schema: Any) -> str:
    """把 MCP outputSchema 压成一行返回契约，供模型判断回执是否够用。

    MCP 的 outputSchema 此前只存在于工具对象上，转成模型工具定义时被丢掉；
    结果是模型看得到参数、看不到成功回执长什么样，容易把 ``ok:false`` 当成完成。
    这里只列顶层字段名，不展开嵌套 schema，避免工具面 token 反弹。
    """
    text = str(desc or "")
    if not isinstance(output_schema, dict) or "返回" in text:
        return text
    props = output_schema.get("properties")
    if isinstance(props, dict) and props:
        names = [str(name) for name in list(props)[:10]]
        more = f" 等 {len(props)} 个字段" if len(props) > len(names) else ""
        fields = "、".join(names) + more
        return f"{text}\n返回：字段 {fields}；失败 ok=false+error。"
    kind = str(output_schema.get("type") or "").strip()
    if kind:
        return f"{text}\n返回：{kind}；失败 ok=false+error。"
    return text


def _deferral_tool_description(desc: str) -> str:
    """deferral 下的描述压缩:取首行并压到上限内,保留"何时使用"语义。"""
    return _shorten_description(desc, limit=_TOOL_DEFERRAL_DESC_LIMIT)


def _is_tool_deferral_enabled() -> bool:
    """工具定义 deferral 开关(env TOOL_DEFERRAL,默认 on)。

    on/1/true/yes → 启用:描述压到一行,参数面按分层策略瘦身
    (内置/桥接保留完整 parameters;api_* 长尾只删字段 description);
    其他值(如 off)→ 关闭,行为与历史完全一致(完整 description + 完整 parameters)。
    """
    return os.environ.get("TOOL_DEFERRAL", "on").strip().lower() in (
        "on", "1", "true", "yes",
    )


def _is_tool_search_enabled(tool_count: int | None = None) -> bool:
    """工具检索路由开关（单一判据在 services.tool_search，本层只做透传）。

    默认 auto：可见工具数 > 40 时只常驻核心/高危工具，其余长尾经 tool_search
    检索、invoke_tool 调用；≤40 保持全量直给。显式 on/off 仍可压过 auto。
    依据见 tool_search.AUTO_TOOL_SEARCH_MIN_TOOLS：159 枚全量 51.6k tokens，
    deferral 后仍 42.6k，长尾必须按需装载。
    """
    from ..services.tool_search import is_tool_search_enabled

    return is_tool_search_enabled(tool_count)


def _is_supertool_enabled() -> bool:
    """超级工具聚合器开关(env AGENT_SUPERTOOL_ENABLED,默认 on)。

    on/1/true/yes → 启用:存在已连接外部 MCP server 时,把内置 _TOOLS 与外部工具
    经 MCPSuperToolAggregator 去重/仲裁,以统一 manifest 暴露;无外部 server 或
    聚合异常时自动降级到现有路径(工具清单逐字节等价)。其他值 → 关闭。
    """
    return os.environ.get("AGENT_SUPERTOOL_ENABLED", "on").strip().lower() in (
        "on", "1", "true", "yes",
    )


# 内置工具在聚合器中的来源名(与外部 MCP server 名区分,避免 key 冲突)
_SUPERTOOL_INTERNAL_SOURCE = "__builtin__"


async def _build_supertool_pool(
    tool_names: list[str] | None, user_id: str
) -> "SuperToolPool | None":
    """聚合内置 + **该会话主体看得见的**外部 MCP 工具为统一超级工具池。

    仅在开关开启且存在已连接外部 MCP server 时返回非 None pool;否则(开关关闭 /
    无外部 server / 任意聚合异常)返回 None,调用方据此降级到现有工具装配路径。

    `user_id` 是必填的(G-371 格①,机主 2026-09-29 拍"隔离"):工具池此前把**所有人**注册的
    外部 server 混进每一个会话 —— 别人的工具名、描述、入参格式对全员可见,而且能被别人的会话
    调用(那台 server 的配置里可能带着他的凭据)。现在按 `MCPClientManager.is_visible` 收窄:
    自己注册的 + 部署级(owner 为空串)的。**行为变化如实登记**:某用户自己装的外部 server 工具
    不再出现在其他用户的会话里 —— 这正是隔离的目的;平台级预置的那批完全不受影响。
    空主体(`""`)⇒ 只看得到部署级,是 fail-closed 而不是"没限制"。
    """
    if not _is_supertool_enabled():
        return None
    try:
        from ..services.mcp_client import get_mcp_client_manager
        from ..services.mcp_server import mcp_server
        from ..services.mcp_tool_aggregator import (
            POLICY_FIRST,
            MCPSuperToolAggregator,
            ToolSource,
        )

        manager = get_mcp_client_manager()
        external = await manager.list_available_tools_async(user_id)
        if not external:
            return None  # 无外部 server → 降级

        sources = [
            ToolSource(
                server_name=_SUPERTOOL_INTERNAL_SOURCE,
                tools=list(mcp_server.list_tools()),
                # 内置工具显式最高优先级:同名冲突时裸名永远归内置,
                # 不受 POLICY_FIRST 的"描述长度优先"影响(保证白名单语义一致)。
                priority=100,
            )
        ]
        by_server: dict[str, list[Any]] = {}
        for t in external:
            by_server.setdefault(t.server_name or "external", []).append(t)
        for srv, tools in by_server.items():
            sources.append(ToolSource(server_name=srv, tools=tools))

        agg = MCPSuperToolAggregator()
        return agg.build(sources, collision_policy=POLICY_FIRST)
    except Exception:  # noqa: BLE001 - 任意聚合异常都降级,绝不阻断装配
        logger.exception("supertool 聚合失败,降级到现有工具装配路径")
        return None


async def _supertool_invoke(
    server_name: str,
    tool_name: str,
    args: dict[str, Any],
    user_role: int = 0,
    user_id: str = "",
    session_key: str = "",
) -> Any:
    """call_forward 的统一路由:内置工具走 mcp_server,外部工具走 mcp_client。

    V3 #47 第二格(2026-09-26):内置源那一支必须把角色透传给 `call_tool`,否则聚合路径
    与直连路径给出不同的授权答案 —— 默认 0 是 fail-closed(调用方没证明过身份就按
    普通用户处理),不是"默认放开"。签名带默认值,既有三方调用方(含测试)不破。

    G-371 格①(2026-09-29,机主拍"隔离"):外部源这一支现在也**必须带主体**。空 `user_id`
    只看得到部署级 server(fail-closed),别人注册的那台在这里既调不到也看不见 —— 与
    `_build_supertool_pool` 同一份 `is_visible` 判据,不在此处另写一遍 owner 比较。
    """
    from ..services.mcp_server import mcp_server

    if server_name == _SUPERTOOL_INTERNAL_SOURCE:
        # 2026-12-16:与直连支路同口径透传主体与会话 —— 此前只传 user_role,
        # 超级工具路径下 todo_write/skill 等会话隔离工具拿不到 __session_id
        # (实测 via-agent 的 fc-golden-013 直接被判 SESSION_REQUIRED)。
        return await mcp_server.call_tool(
            tool_name,
            args,
            user_role=user_role,
            user_id=user_id or None,
            session_id=session_key or None,
        )
    from ..services.mcp_client import get_mcp_client_manager

    manager = get_mcp_client_manager()
    if not manager.is_visible(server_name, user_id):
        # 与"没这台 server"同模板(错误文本走未知那一个出口)
        return {"ok": False, "error": f"未知 MCP Server: {server_name}"}
    client = manager.get_client(server_name)
    if client is not None:
        # 令牌桶(mcp_token_limit)的归属桶必须由承载层显式传入:这一支绕过
        # `call_external_tool`,不传就只能退到 server 名兜底,于是"按谁在扣"没人知道。
        return await client.call_tool(tool_name, args, quota_run_id=user_id)
    return await manager.call_external_tool(server_name, tool_name, args, caller_user_id=user_id)


def _supertool_tools_from_pool(
    pool: "SuperToolPool",
    tool_names: list[str] | None,
    user_role: int = 0,
    user_id: str = "",
    session_key: str = "",
) -> list[Any]:
    """把超级工具池转换为 AgentLoopV2 的 ToolDefinition 列表(沿用 deferral 逻辑)。

    V3 #47 第二格:`user_role` 由 `_build_loop_v2_tools` 透传,经下面那个 `_invoke` 闭包
    固化进每个工具的执行器 —— 角色是**宿主事实**,不能由模型填,也不能在装配链上丢。
    G-371 格①(2026-09-29):`user_id` 同理也是宿主事实 —— 外部源那一支按它判可见性,
    漏传就等于"只看得到平台级"(fail-closed),不会变成"看得到所有人的"。
    这里刻意用闭包而不是 functools.partial:`call_forward` 的 invoke_fn 契约是
    `Callable[[str, str, dict], Awaitable[Any]]`(mcp_tool_aggregator.InvokeFn),
    闭包与该签名逐字同形,partial 会让类型层要额外解释。
    """
    from ..services.agent_loop_v2 import ToolDefinition
    from ..services.mcp_tool_aggregator import MCPSuperToolAggregator

    agg = MCPSuperToolAggregator()
    defer = _is_tool_deferral_enabled()
    forced = {"get_tool_schema"} if defer else set()
    tools: list[Any] = []

    async def _invoke(server_name: str, tool_name: str, args: dict[str, Any]) -> Any:
        return await _supertool_invoke(
            server_name, tool_name, args, user_role, user_id, session_key
        )

    for pt in pool.tools:
        key = pt.key
        if tool_names and key not in tool_names and key not in forced:
            continue

        async def _exec(args: dict[str, Any], _key: str = key) -> Any:
            return await agg.call_forward(pool, _key, args, invoke_fn=_invoke)

        if defer and key != "get_tool_schema":
            tools.append(
                ToolDefinition(
                    name=key,
                    description=_with_output_contract(
                        _deferral_tool_description(pt.description),
                        getattr(pt, "output_schema", None),
                    ),
                    parameters=_closed_tool_parameters(_deferral_tool_parameters(key, pt.schema)),
                    executor=_exec,
                    mcp_annotations=pt.annotations,
                )
            )
        else:
            tools.append(
                ToolDefinition(
                    name=key,
                    description=_with_output_contract(
                        pt.description, getattr(pt, "output_schema", None)
                    ),
                    parameters=_closed_tool_parameters(pt.schema),
                    executor=_exec,
                    mcp_annotations=pt.annotations,
                )
            )
    return tools


# 动态装载下仍首轮常驻的高危工具(2026-12-09):只放"写代码/改文件/跑命令"这条
# 闭环里每轮都可能用到的几枚。核心清单已覆盖 write_file/file_edit/run_command,
# 这里补核心之外仍高频的;其余高危(动账/办公文档/浏览器/电脑控制/db_query 等)
# 一律由检索命中后装进下一轮工具面 —— 可见面变小,但可调用面不缩。
ALWAYS_ON_HIGH_RISK: frozenset[str] = frozenset(
    {"terminal", "sandbox_session", "git_operations"}
)


async def _build_tool_search_tools(
    all_tools: list[Any],
    tool_names: list[str] | None,
    user_role: int = 0,
    session_key: str = "",
    user_id: str = "",
    factory_sink: dict[str, Any] | None = None,
) -> list[Any]:
    """工具检索路由：核心/高危常驻，长尾经 tool_search + invoke_tool。

    安全边界：invoke_tool **拒绝** `_matches_high_risk_name` 命中的工具。高危工具
    （write_file / run_command / browser_click_element / computer_* / 动账类）必须
    以真实工具名直接调用，才能进 AgentLoopV2 的审批门；否则模型可用 invoke_tool
    包一层绕过审批。这条是硬约束，不随 tool_names 白名单放宽。

    身份边界（2026-11-29 真实 E2E 暴露）：`invoke_tool` 与常驻工具都是经
    `mcp_server.call_tool` 内层执行，必须把 JWT 解析出的 `user_id` 一并透传。
    此前只传 role/session，`edu_*` 等依赖 `__user_id` 的工具拿不到主体，真实
    调用稳定返回 INTERNAL_AUTH_UNAVAILABLE；真实 `/api/agents/execute` 里
    表现为“检索选对了、工具永远执行不了”。
    """
    from ..services import tool_selector
    from ..services.agent_loop_v2 import ToolDefinition, _matches_high_risk_name
    from ..services.mcp_server import mcp_server
    from ..services.tool_search import (
        DEFAULT_CORE_TOOLS,
        _multi_intent,
        build_index,
        is_dynamic_tool_load_enabled,
        is_tool_search_two_stage_enabled,
        resolve_tool_name,
        split_subqueries,
        suggest_tool_names,
    )

    allowed = {getattr(tool, "name", "") for tool in all_tools}
    scope = allowed & set(tool_names) if tool_names else set(allowed)
    if tool_names and is_tool_search_two_stage_enabled() and "get_tool_schema" in allowed:
        # 两阶段装载下，调用方白名单常只列 tool_search/invoke_tool/目标工具；
        # get_tool_schema 是装载契约的入口，必须强制可见，否则候选永远无法展开。
        scope.add("get_tool_schema")
    by_name = {getattr(tool, "name", ""): tool for tool in all_tools}
    core = [name for name in DEFAULT_CORE_TOOLS if name in scope]
    high_risk = [name for name in scope if _matches_high_risk_name(name)]
    dynamic = is_dynamic_tool_load_enabled()
    if dynamic:
        # 2026-12-09:高危不再全部首轮常驻,只留"编程闭环刚需"几枚;其余由检索命中
        # 后装进下一轮工具面_absorb_discovered_tools),审批门不变。核心里已有
        # write_file/file_edit/run_command,这里补的是核心外仍高频的几枚。
        high_risk = [name for name in high_risk if name in ALWAYS_ON_HIGH_RISK]
    selected = list(dict.fromkeys([*core, *high_risk]))
    if factory_sink is not None:
        # 动态装载工厂:只放行 scope 内的真名(权限/白名单过滤已在 scope 完成)。
        # 高危工具经此装面后仍是**真名直调**,执行照走审批门,不构成绕过。
        factory_sink["factory"] = (
            lambda name: by_name.get(name) if name in scope else None
        )
    index = build_index(all_tools)
    # 同一查询重复检索时，已经给过完整 schema 的工具不再重贴（按 query 分开记账，
    # 不同查询仍各自给完整契约；比“按工具全局短路”保守，避免模型换个问法就丢参数）。
    schema_returned: dict[str, set[str]] = {}

    async def _search(args: dict[str, Any]) -> Any:
        query = str(args.get("query") or "").strip()
        if not query:
            return {"ok": False, "error": "query 不能为空"}
        try:
            limit = max(1, min(int(args.get("limit") or 5), 8))
        except (TypeError, ValueError):
            limit = 5
        hits = await asyncio.to_thread(index.search_auto, query, 8, per_query=8, cap=8)
        visible = [
            hit for hit in hits if hit.name in scope and hit.name not in _META_TOOL_NAMES
        ][:limit]
        force_select = bool(args.get("select"))
        selection: dict[str, Any] | None = None
        if (
            visible
            and tool_selector.is_tool_selector_enabled()
            and (force_select or tool_selector.needs_selection(visible))
        ):
            selection = await asyncio.to_thread(tool_selector.select_tool, query, visible)
            selected = selection.get("name") if isinstance(selection, dict) else None
            if selected:
                # 只调整顺序，不删候选：强模型选中的排第一，保留人工/后续回退面。
                visible = sorted(
                    visible,
                    key=lambda hit: 0 if hit.name == selected else 1,
                )
        two_stage = is_tool_search_two_stage_enabled()
        loaded_before = schema_returned.setdefault(query, set())
        top_repeated = bool(visible) and visible[0].name in loaded_before
        if top_repeated:
            hint = (
                "Top-1 的参数 schema 本会话已返回过，未重复贴出；可直接 invoke_tool。"
                "若上下文已丢失，用 get_tool_schema 重新展开。高危工具必须直接调用。"
            )
        elif two_stage:
            hint = (
                "Top-1 候选已带完整 input_schema，可直接 invoke_tool；其余候选是轻量卡，"
                "选中后先 get_tool_schema 取完整参数再调用。高危工具必须直接调用，"
                "不能经 invoke_tool。"
            )
        else:
            hint = "用 invoke_tool 调用；高危工具必须直接调用，不能经 invoke_tool。"
        payload: dict[str, Any] = {
            "ok": True,
            "query": query,
            "count": len(visible),
            "tools": _search_tool_cards(visible, two_stage, loaded_before),
            "hint": hint,
        }
        _segments = split_subqueries(query)
        if _multi_intent(query):
            # 多意图自动并集（2026-12-07，默认关）：把拆出的子意图显式交给模型，
            # 它才知道"这条请求要几个工具"，不用等第二轮自己想起来。
            payload["subqueries"] = _segments
            payload["hint"] = (
                "这条请求含多个子意图（见 subqueries），候选已按子意图并集排列；"
                "逐个子意图各挑一个工具调用，不要只办第一件。"
                + ("高危工具必须直接调用。" if not two_stage else "")
            )
        if not visible:
            suggestions = suggest_tool_names(
                query, sorted(scope - _META_TOOL_NAMES), 3
            )
            if suggestions:
                payload["suggestions"] = suggestions
                payload["hint"] = (
                    "没有直接命中。最接近的名字："
                    + "、".join(suggestions)
                    + "；可直接按名调用，或换一种说法重试。"
                )
        if two_stage:
            payload["stage"] = "search"
        if selection is not None:
            payload["selector"] = {
                "provider": selection.get("provider"),
                "model": selection.get("model"),
                "latency_ms": selection.get("latency_ms"),
            }
            if selection.get("name"):
                payload["selected"] = selection["name"]
                payload["hint"] = (
                    "优先调用 selected 指向的工具；若与请求明显不符，再用其他候选。"
                    + (
                        "Top-1 候选已带完整 schema；若改用其他候选，先 get_tool_schema。"
                        if two_stage
                        else ""
                    )
                    + "高危工具必须直接调用。"
                )
            elif selection.get("error"):
                payload["selector_error"] = str(selection["error"])[:200]
        return payload

    async def _plan(args: dict[str, Any]) -> Any:
        query = str(args.get("query") or "").strip()
        if not query:
            return {"ok": False, "error": "query 不能为空"}
        try:
            per_query = max(1, min(int(args.get("per_query") or 8), 8))
            limit = max(1, min(int(args.get("limit") or 20), 20))
        except (TypeError, ValueError):
            per_query, limit = 8, 20
        subqueries = split_subqueries(query)[:4]
        hits = await asyncio.to_thread(index.search_plan, query, per_query, 4, limit)
        visible = [
            hit for hit in hits if hit.name in scope and hit.name not in _META_TOOL_NAMES
        ][:limit]
        two_stage = is_tool_search_two_stage_enabled()
        return {
            "ok": True,
            "query": query,
            "subqueries": subqueries,
            "count": len(visible),
            "tools": _search_tool_cards(visible, two_stage),
            "hint": (
                "多工具请求按子意图分别挑选候选；Top-1 已带完整 schema 可直接调用，"
                "其余候选先用 get_tool_schema 展开，再逐个 invoke_tool；"
                "高危工具必须直接调用。"
                if two_stage
                else "多工具请求按子意图分别挑选候选，再逐个用 invoke_tool 调用；高危工具必须直接调用。"
            ),
            **({"stage": "search"} if two_stage else {}),
        }

    invoke_seq = 0

    async def _invoke(args: dict[str, Any]) -> Any:
        nonlocal invoke_seq
        name = str(args.get("tool_name") or "").strip()
        raw_args = args.get("arguments") or {}
        if isinstance(raw_args, str):
            raw_args = normalize_tool_call_args(raw_args) or {}
        if not isinstance(raw_args, dict):
            return {"ok": False, "error": "arguments 必须是对象"}
        resolved, ambiguous = resolve_tool_name(name, scope)
        if ambiguous:
            return {
                "ok": False,
                "error": f"工具名歧义: {name}；请改用注册名",
                "suggestions": suggest_tool_names(
                    name, sorted(scope - _META_TOOL_NAMES), 3
                ),
            }
        if resolved is None:
            return {
                "ok": False,
                "error": f"工具不在当前会话可见面: {name}",
                "suggestions": suggest_tool_names(
                    name, sorted(scope - _META_TOOL_NAMES), 3
                ),
            }
        # 只消传输包装/书写差异（functions.read_file / mcp__x__read_file），
        # 不做跨词语义映射；改写后权限、审批、审计看到的都是真被执行的名字。
        if resolved != name:
            name = resolved
        if name in {"tool_search", "plan_tools", "invoke_tool"}:
            return {"ok": False, "error": "不能经 invoke_tool 递归调用元工具"}
        if _matches_high_risk_name(name):
            return {
                "ok": False,
                "error": f"{name} 是高危工具，必须直接调用以进入审批门",
            }
        invalid = _validate_tool_arguments(
            getattr(by_name[name], "input_schema", None), raw_args, tool_name=name
        )
        if invalid is not None:
            return invalid
        # 可观测性(2026-11-29):invoke_tool 的内层调用不经过 AgentLoopV2 的工具批，
        # 不会产生外层 tool.after；这里补一条同形事件，让低风险内层调用在 SSE
        # 与运行日志里也有独立记录。emit 失败只降级，绝不影响工具返回。
        started = asyncio.get_running_loop().time()
        result: Any = None
        error_text: str | None = None
        error_type: str | None = None
        try:
            result = await mcp_server.call_tool(
                name,
                raw_args,
                user_role=user_role,
                user_id=user_id or None,
                session_id=session_key or None,
            )
            if isinstance(result, dict) and result.get("ok") is False:
                error_text = str(result.get("error") or f"{name} 调用失败")
                error_type = str(result.get("errorCode") or "TOOL_FAILED")
        except Exception as exc:  # noqa: BLE001 - 记录后原样上抛，不吞异常
            error_text = str(exc)
            error_type = "INVOKE_TOOL_ERROR"
            raise
        finally:
            if session_key:
                invoke_seq += 1
                duration_ms = round(
                    (asyncio.get_running_loop().time() - started) * 1000, 2
                )
                try:
                    from ..services.hook_engine import hook_engine

                    await hook_engine.emit(
                        "tool.after",
                        {
                            "session_id": session_key,
                            "iteration": 0,
                            "tool_calls_count": 1,
                            "tool_results_count": 1,
                            "duration_ms": duration_ms,
                            "source": "invoke_tool",
                            "tool_results": [
                                {
                                    "name": name,
                                    "id": f"invoke:{name}:{invoke_seq}",
                                    "input": raw_args,
                                    "status": "error" if error_text else "ok",
                                    "error": error_text,
                                    "error_type": error_type,
                                    "retry_count": 0,
                                    "duration_ms": duration_ms,
                                    "source": "invoke_tool",
                                }
                            ],
                        },
                    )
                except Exception:  # noqa: BLE001 - 观测链故障不阻塞工具
                    pass
        return (
            {**result, "invoked_tool": name}
            if isinstance(result, dict) and "invoked_tool" not in result
            else result
        )

    defer = _is_tool_deferral_enabled()
    tools: list[Any] = []
    for name in selected:
        meta = by_name[name]
        desc = getattr(meta, "description", "") or ""

        async def _exec(
            args: dict[str, Any], _name: str = name, _meta: Any = meta
        ) -> Any:
            invalid = _validate_tool_arguments(
                getattr(_meta, "input_schema", None), args, tool_name=_name
            )
            if invalid is not None:
                return invalid
            return await mcp_server.call_tool(
                _name,
                args,
                user_role=user_role,
                user_id=user_id or None,
                session_id=session_key or None,
            )

        tools.append(
            ToolDefinition(
                name=name,
                description=_with_output_contract(
                    _deferral_tool_description(desc) if defer else desc,
                    getattr(meta, "output_schema", None),
                ),
                parameters=_closed_tool_parameters(getattr(meta, "input_schema", None)),
                executor=_exec,
            )
        )

    tools.append(
        ToolDefinition(
            name="tool_search",
            description=(
                "工具检索器。工具面只列了常用工具，另有 150+ 个业务工具（教育/学费/欠费、"
                "人事/工资/考勤/社保、财务/记账/报销/税务、发布/账号/素材、团队/子代理、"
                "办公文档/表格/PPT 等）不直接列出——凡用户要办的事不属于已列工具，"
                "**必须先用本工具检索**，不要凭记忆回答业务数据。"
                "参数 query 用一句中文描述要办的事（如“查三年级二班欠费名单”）。"
                "返回最多 5 个候选；候选难区分可传 select=true 让选择器先选一个；"
                "top-1 已带完整 schema 可直接 invoke_tool，其余先 get_tool_schema。"
            ),
            parameters={
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "用户要完成的事情，用自然语言描述"},
                    "limit": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 8,
                        "default": 5,
                        "description": "返回候选数量，默认 5",
                    },
                    "select": {
                        "type": "boolean",
                        "default": False,
                        "description": "候选难以区分时设为 true，让已配置的选择器先选一个",
                    },
                },
                "required": ["query"],
                "additionalProperties": False,
            },
            executor=_search,
        )
    )
    tools.append(
        ToolDefinition(
            name="plan_tools",
            description=(
                "多工具/多步骤请求先调用：把一句请求拆成多个子意图，逐段检索并去重，"
                "返回最多 10 个候选工具。单工具请求用 tool_search 即可。"
            ),
            parameters={
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "包含多个动作/目标的完整请求"},
                    "per_query": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 8,
                        "default": 8,
                        "description": "每个子意图取几个候选，默认 8",
                    },
                    "limit": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 20,
                        "default": 20,
                        "description": "并集去重后最多返回几个，默认 20",
                    },
                },
                "required": ["query"],
                "additionalProperties": False,
            },
            executor=_plan,
        )
    )
    tools.append(
        ToolDefinition(
            name="invoke_tool",
            description=(
                "按 tool_search 返回的工具名调用工具。arguments 必须是对象；"
                "高危工具（写文件、跑命令、浏览器点击、电脑控制、动账类）必须直接调用，不能经本工具。"
            ),
            parameters={
                "type": "object",
                "properties": {
                    "tool_name": {"type": "string", "description": "tool_search 返回的工具名"},
                    "arguments": {
                        "type": "object",
                        "description": "该工具的参数对象，按 tool_search 返回的 input_schema 填",
                        "additionalProperties": True,
                    },
                },
                "required": ["tool_name", "arguments"],
                "additionalProperties": False,
            },
            executor=_invoke,
        )
    )
    tools.append(
        _build_run_tool_plan_tool(
            scope=scope,
            by_name=by_name,
            user_role=user_role,
            user_id=user_id,
            session_key=session_key,
        )
    )
    return tools


def _is_valid_tool_parameters(schema: Any) -> bool:
    """保守校验工具 parameters 是否是可被 OpenAI function schema 接受的 JSON Schema。

    2026-11-29 真实无工具限定 E2E 暴露：超级工具池里有一枚外部工具的
    `body.properties.refreshToken` 被序列化成了字符串，而不是 schema 对象；
    模型侧直接 400 "invalid 'parameters' schema"，整轮请求在工具执行前就失败。
    这里只做结构校验，不擅自修复外部 schema；不合格的工具在装配出口丢弃，
    与 admin-only 过滤同一层，保证任何来源的工具都不会污染整包请求。
    """
    if not isinstance(schema, dict):
        return False

    for key in ("properties", "patternProperties", "$defs", "definitions"):
        container = schema.get(key)
        if container is None:
            continue
        if not isinstance(container, dict):
            return False
        for sub in container.values():
            if not isinstance(sub, (dict, bool)):
                return False
            if isinstance(sub, dict) and not _is_valid_tool_parameters(sub):
                return False

    for key in ("items", "additionalProperties", "contains", "propertyNames", "not"):
        sub = schema.get(key)
        if sub is None or isinstance(sub, bool):
            continue
        if not isinstance(sub, dict) or not _is_valid_tool_parameters(sub):
            return False

    for key in ("allOf", "anyOf", "oneOf", "prefixItems"):
        arr = schema.get(key)
        if arr is None:
            continue
        if not isinstance(arr, list):
            return False
        for sub in arr:
            if not isinstance(sub, (dict, bool)):
                return False
            if isinstance(sub, dict) and not _is_valid_tool_parameters(sub):
                return False

    return True


def _validate_tool_arguments(
    schema: Any, arguments: dict[str, Any], *, tool_name: str = ""
) -> dict[str, Any] | None:
    """兼容别名：校验实现单一真相源在 services.tool_schema。"""
    return validate_tool_arguments(schema, arguments, tool_name=tool_name)


_DEPRECATED_TOOL_ALIASES: dict[str, str] = {
    # 2026-11-29 工具面审计：search_web 与 web_search 描述/参数/行为几乎相同。
    # 模型面只保留 web_search；search_web handler 继续存在，兼容旧 API 直调。
    "search_web": "web_search",
}

# 元工具不是业务候选：检索时不应把 tool_search/plan_tools/invoke_tool 自己
# 召回给模型，否则会诱导递归调用或浪费候选位。
_META_TOOL_NAMES: frozenset[str] = frozenset(
    {
        "tool_search",
        "plan_tools",
        "invoke_tool",
        "get_tool_schema",
        "read_tool_output",
        "run_tool_plan",
    }
)


def _plan_step_ok(result: Any) -> bool:
    """计划内层回执是否真的成功（与主循环同一业务判据）。

    只看 ``ok is False`` 会把 ``errorCode`` / ``blocked`` / ``success=false``
    的失败当成功；计划台账随后就会把没做成的步骤记成 succeeded。
    """
    if isinstance(result, dict):
        if result.get("ok") is False:
            return False
        if result.get("isError") is True:
            return False
        if result.get("errorCode"):
            return False
        if result.get("blocked") is True:
            return False
        if result.get("success") is False:
            return False
        verify = result.get("_verify")
        if isinstance(verify, dict) and str(verify.get("verdict") or "").strip().lower() in {
            "fail",
            "suspect",
        }:
            return False
    return True


#: 单份计划最多步数（2026-12-12 从 8 提到 12）：企业长任务常见「查客户→查订单→
#: 查库存→建合同→发通知→写日志」这类六步以上链路，8 步会把完整业务拆成两次
#: 模型往返，状态与参数引用都更容易丢。上限仍保留，避免一次计划无限膨胀。
_TOOL_PLAN_MAX_STEPS = 12
#: 计划总预算（秒）。12 步串行时 45 秒经常在中后段耗尽，默认提到 75 秒；
#: 上限 180 秒，仍由 AgentLoop 外层超时兜底。
_TOOL_PLAN_DEFAULT_BUDGET_S = 75.0
_TOOL_PLAN_MAX_BUDGET_S = 180.0


def _build_run_tool_plan_tool(
    *,
    scope: set[str],
    by_name: dict[str, Any],
    user_role: int,
    user_id: str,
    session_key: str,
) -> Any:
    """构造程序化多工具执行器：一次模型调用内顺序/并行跑 2–12 个工具。

    对标前沿 Programmatic Tool Calling 的最小安全版：不让模型写任意代码，只接受
    结构化 steps；执行前逐枚校验工具可见性、高危名单与参数 schema；总预算
    `TOOL_PLAN_TIMEOUT`（默认 75 秒）防止一轮工具吃掉整个 AgentLoop 超时。
    高危工具与元工具一律拒绝，避免用计划器绕过审批或递归调用。
    """
    from ..services.agent_loop_v2 import ToolDefinition, _matches_high_risk_name
    from ..services.mcp_server import _ADMIN_ONLY_TOOLS, mcp_server
    from ..services.tool_approval_descriptor import is_mutating_tool
    from ..services.tool_schema import coerce_tool_arguments

    # 计划内层写幂等（2026-12-11）：同一循环实例内重复提交同一写计划/同一步
    # 不得把“再建一份”当成新意图。缓存键 = 工具名 + 规范化参数；只缓存成功，
    # 失败仍允许重试；并行同批重复步骤用 in-flight 未来串行化，后来者等结果。
    _write_cache: dict[str, dict[str, Any]] = {}
    _write_inflight: dict[str, asyncio.Future[dict[str, Any] | None]] = {}

    def _bool_arg(value: Any, default: bool) -> bool:
        if isinstance(value, bool):
            return value
        if value is None:
            return default
        if isinstance(value, str):
            return value.strip().lower() in {"1", "true", "yes", "on"}
        return bool(value)

    async def _run(args: dict[str, Any]) -> Any:
        raw_steps = args.get("steps")
        if isinstance(raw_steps, str):
            # 弱模型会把数组序列化成 JSON 字符串；能无损还原就继续，不因包装层失败。
            try:
                raw_steps = json.loads(raw_steps)
            except (TypeError, ValueError):
                raw_steps = None
        if not isinstance(raw_steps, list) or not raw_steps:
            return {"ok": False, "errorCode": "INVALID_PLAN", "error": "steps 必须是非空数组"}
        if len(raw_steps) > _TOOL_PLAN_MAX_STEPS:
            return {
                "ok": False,
                "errorCode": "INVALID_PLAN",
                "error": f"steps 最多 {_TOOL_PLAN_MAX_STEPS} 步",
            }
        parallel = _bool_arg(args.get("parallel"), False)
        fail_fast = _bool_arg(args.get("fail_fast"), True)
        try:
            total_budget = max(
                1.0,
                min(
                    float(
                        os.environ.get(
                            "TOOL_PLAN_TIMEOUT", str(_TOOL_PLAN_DEFAULT_BUDGET_S)
                        )
                    ),
                    _TOOL_PLAN_MAX_BUDGET_S,
                ),
            )
        except (TypeError, ValueError):
            total_budget = _TOOL_PLAN_DEFAULT_BUDGET_S

        prepared: list[dict[str, Any]] = []
        for index, raw in enumerate(raw_steps):
            if not isinstance(raw, dict):
                return {
                    "ok": False,
                    "errorCode": "INVALID_PLAN",
                    "error": f"step[{index}] 必须是对象",
                }
            name = canonical_plan_tool_name(
                str(raw.get("tool") or "").strip(), scope
            )
            raw_args = raw.get("arguments") or {}
            if isinstance(raw_args, str):
                try:
                    raw_args = json.loads(raw_args)
                except (TypeError, ValueError):
                    pass
            if not isinstance(raw_args, dict):
                return {
                    "ok": False,
                    "errorCode": "INVALID_PLAN",
                    "error": f"step[{index}].arguments 必须是对象",
                }
            if name not in scope:
                # 计划器名字写歪时给候选(2026-12-08 补)。旧回执只说"不在可见面",
                # 模型拿不到任何线索,只能换一个猜的名字再来一次 —— 执行层实测
                # task-code-search-read 连调 4 次 run_tool_plan 都在这一步打转。
                # 复用 tool_search 的同一条 suggest_tool_names(只做名字相似、
                # 只在当前可见面里取),不自作主张替换,让模型自己决定。
                from ..services.tool_search import suggest_tool_names  # noqa: PLC0415

                candidates = suggest_tool_names(
                    name, sorted(scope - _META_TOOL_NAMES), 3
                )
                hint = (
                    f"；最接近的可见工具：{'、'.join(candidates)}" if candidates else ""
                )
                return {
                    "ok": False,
                    "errorCode": "TOOL_NOT_VISIBLE",
                    "error": f"step[{index}] 工具不在当前会话可见面: {name}{hint}",
                    "step": index,
                    "suggestions": candidates,
                }
            if name in _META_TOOL_NAMES or _matches_high_risk_name(name):
                return {
                    "ok": False,
                    "errorCode": "TOOL_NOT_PLANNABLE",
                    "error": f"step[{index}] 不允许经 run_tool_plan 调用: {name}",
                    "step": index,
                }
            if not is_read_only(name) and not plan_write_approved():
                return {
                    "ok": False,
                    "errorCode": "TOOL_NOT_READ_ONLY",
                    "error": (
                        f"step[{index}] 不是只读工具，不能未经审批经 run_tool_plan 执行: {name}"
                    ),
                    "step": index,
                }
            if user_role < 1 and name in _ADMIN_ONLY_TOOLS:
                return {
                    "ok": False,
                    "errorCode": "TOOL_NOT_VISIBLE",
                    "error": f"step[{index}] 工具不在当前角色可见面: {name}",
                    "step": index,
                }
            schema = getattr(by_name[name], "input_schema", None) or getattr(
                by_name[name], "parameters", None
            )
            # 步骤结果引用（2026-12-11）：参数里可以写
            # `{{steps.<id>.result.<path>}}`，从**前序真实回执**取值，例如
            # “查到文件路径后再读该文件”。有占位符时本步的 schema 校验推迟到
            # 解析后执行；否则占位符字符串会被类型校验误杀。
            _refs = extract_plan_refs(raw_args)
            # 与单工具入口同口径：strict 档把可选参数表达成 nullable，模型会把
            # 未填字段写成 null。计划器旧实现直接拿原始 args 过 jsonschema，
            # 一个 `classId: null` 就把整条多步计划判死（2026-12-04 任务集实测
            # edu_my_bills + edu_payment_summary 因此整轮失败）。这里先做保守
            # 纠偏/剥 null，再校验并执行同一份参数，避免“校验通过、执行换一份”。
            coerced_args = coerce_tool_arguments(schema, raw_args)
            if not isinstance(coerced_args, dict):
                coerced_args = raw_args
            if not _refs:
                invalid = _validate_tool_arguments(schema, coerced_args, tool_name=name)
                if invalid is not None:
                    return {
                        **invalid,
                        "errorCode": "INVALID_PLAN_ARGUMENTS",
                        "step": index,
                        "tool": name,
                    }
            raw_deps = raw.get("depends_on")
            if isinstance(raw_deps, str):
                try:
                    _parsed_deps = json.loads(raw_deps)
                except (TypeError, ValueError):
                    _parsed_deps = raw_deps
                raw_deps = _parsed_deps if isinstance(_parsed_deps, list) else [raw_deps]
            if not isinstance(raw_deps, list):
                raw_deps = []
            _deps = [
                str(dep).strip()
                for dep in raw_deps
                if isinstance(dep, str) and dep.strip()
            ]
            for _ref in sorted(_refs):
                if _ref not in _deps:
                    _deps.append(_ref)
            prepared.append(
                {
                    "id": str(raw.get("id") or "").strip() or f"step-{index + 1}",
                    "tool": name,
                    "arguments": coerced_args if not _refs else raw_args,
                    "has_templates": bool(_refs),
                    "schema": schema,
                    "depends_on": _deps,
                    # 失败依赖仍执行（2026-12-11）：用于“失败后补偿/通知/清理”
                    # 这类步骤。默认关，避免把“依赖失败”静默变成“照跑”。
                    "allow_failed_dependency": (
                        raw.get("allow_failed_dependency") is True
                        or str(raw.get("allow_failed_dependency") or "")
                        .strip()
                        .lower()
                        in {"1", "true", "yes", "on"}
                    ),
                }
            )

        loop = asyncio.get_running_loop()
        deadline = loop.time() + total_budget
        # 只把“本计划里真实存在的步骤”当依赖；引用上一份计划的步骤 id 时，
        # 从计划台账里恢复成功结果直接取值，不再要求它出现在本次 steps 里。
        _plan_ids = {item["id"] for item in prepared}
        for item in prepared:
            item["depends_on"] = [
                dep for dep in item.get("depends_on") or [] if dep in _plan_ids
            ]
        has_dependencies = any(item.get("depends_on") for item in prepared)
        _ledger = getattr(_run, "_plan_ledger_ref", None)
        _external_results: dict[str, dict[str, Any]] = {}
        for _step in getattr(_ledger, "steps", []) or []:
            if (
                getattr(_step, "status", "") == "succeeded"
                and getattr(_step, "step_id", "") not in _plan_ids
                and isinstance(getattr(_step, "result", None), dict)
                and _step.result
            ):
                _external_results[_step.step_id] = {
                    "ok": True,
                    "result": _step.result,
                }
        _unknown_refs: set[str] = set()
        for item in prepared:
            for _ref in extract_plan_refs(item.get("arguments")):
                if _ref not in _plan_ids and _ref not in _external_results:
                    _unknown_refs.add(_ref)
        if _unknown_refs:
            return {
                "ok": False,
                "errorCode": "INVALID_PLAN_GRAPH",
                "error": "；".join(
                    f"引用了不存在或未成功的步骤: {ref}"
                    for ref in sorted(_unknown_refs)[:5]
                ),
            }
        by_id_results: dict[str, dict[str, Any]] = {}
        batches, graph_errors = plan_batches(prepared)
        if graph_errors:
            return {
                "ok": False,
                "errorCode": "INVALID_PLAN_GRAPH",
                "error": "；".join(graph_errors[:5]),
            }

        async def _notify_plan(phase: str, payload: Any) -> None:
            """把计划进度推给循环层；失败只降级，不影响工具执行。"""
            ref = getattr(_run, "_plan_progress_ref", None)
            if not callable(ref):
                return
            try:
                await ref(phase, payload)
            except Exception as exc:  # noqa: BLE001 - 进度上报不是业务结果
                logger.debug("计划进度上报失败(降级): %s", exc)

        # begin 在依赖图校验之后、任何步骤执行之前：循环层登记整份计划并落 checkpoint，
        # 之后每步终态由 wrapper 上报，进程中途崩溃也能保住已完成步骤。
        await _notify_plan("begin", prepared)

        _resumed_results: dict[str, dict[str, Any]] = {}
        if getattr(_run, "_plan_resume_replay", False):
            for _step in getattr(_ledger, "steps", []) or []:
                if (
                    getattr(_step, "status", "") == "succeeded"
                    and getattr(_step, "step_id", "") in _plan_ids
                    and isinstance(getattr(_step, "result", None), dict)
                    and _step.result
                ):
                    _resumed_results[_step.step_id] = {
                        "id": _step.step_id,
                        "tool": getattr(_step, "tool", ""),
                        "ok": True,
                        "result": _step.result,
                        "duplicate_skipped": True,
                        "resumed_previously_executed": True,
                        "idempotency_note": "断点续跑：该步上次已成功，未重复执行",
                    }

        # 计划内层写幂等：缓存与 in-flight 在 _build 闭包（跨多次 executor 调用），
        # 只在循环实例存活期内生效。

        def _write_key(tool_name: str, arguments: Any) -> str:
            try:
                payload = json.dumps(
                    arguments,
                    ensure_ascii=False,
                    sort_keys=True,
                    separators=(",", ":"),
                    default=str,
                )
            except Exception:  # noqa: BLE001 - 非 JSON 参数退化为 repr，仍能去重
                payload = repr(arguments)
            digest = hashlib.sha256(payload.encode("utf-8", "replace")).hexdigest()[:24]
            return f"{tool_name}:{digest}"

        def _replay_write(
            item: dict[str, Any], cached: dict[str, Any]
        ) -> dict[str, Any]:
            replayed = copy.deepcopy(cached)
            replayed["id"] = item["id"]
            replayed["tool"] = item["tool"]
            replayed["duplicate_skipped"] = True
            replayed["idempotency_replay_of"] = str(cached.get("id") or "")
            replayed["idempotency_note"] = (
                "同一工具+参数在本循环已成功执行，未重复执行；复用上次结果。"
            )
            replayed["duration_ms"] = 0.0
            return replayed

        async def _execute(
            item: dict[str, Any], resolved_args: Any, remaining: float
        ) -> dict[str, Any]:
            started = loop.time()
            try:
                result = await asyncio.wait_for(
                    mcp_server.call_tool(
                        item["tool"],
                        resolved_args,
                        user_role=user_role,
                        user_id=user_id or None,
                        session_id=session_key or None,
                    ),
                    timeout=remaining,
                )
                ok = _plan_step_ok(result)
                error = (
                    (result.get("error") or result.get("errorCode"))
                    if isinstance(result, dict)
                    else None
                )
                verify = result.get("_verify") if isinstance(result, dict) else None
                if not error and isinstance(verify, dict):
                    verdict = str(verify.get("verdict") or "").strip().lower()
                    if verdict in {"fail", "suspect"}:
                        error = str(
                            verify.get("reason") or f"工具回执未通过校验({verdict})"
                        )[:500]
                return {
                    "id": item["id"],
                    "tool": item["tool"],
                    "ok": ok,
                    "result": result,
                    "error": error,
                    "duration_ms": round((loop.time() - started) * 1000, 2),
                }
            except TimeoutError:
                return {
                    "id": item["id"],
                    "tool": item["tool"],
                    "ok": False,
                    "errorCode": "TOOL_PLAN_TIMEOUT",
                    "error": f"工具执行超过计划剩余预算({round(remaining, 2)}s)",
                    "duration_ms": round((loop.time() - started) * 1000, 2),
                }
            except Exception as exc:  # noqa: BLE001 - 单步失败不吞掉其他步骤
                return {
                    "id": item["id"],
                    "tool": item["tool"],
                    "ok": False,
                    "errorCode": "TOOL_PLAN_ERROR",
                    "error": str(exc),
                    "duration_ms": round((loop.time() - started) * 1000, 2),
                }

        async def _run_one_inner(item: dict[str, Any]) -> dict[str, Any]:
            remaining = deadline - loop.time()
            if remaining <= 0:
                return {
                    "id": item["id"],
                    "tool": item["tool"],
                    "ok": False,
                    "errorCode": "TOOL_PLAN_TIMEOUT",
                    "error": "计划总预算耗尽，未执行",
                }
            resumed = _resumed_results.get(item["id"])
            if resumed is not None:
                return resumed
            resolved_args = item["arguments"]
            if item.get("has_templates"):
                resolved_args, ref_errors = resolve_step_arguments(
                    item["arguments"], {**_external_results, **by_id_results}
                )
                if ref_errors:
                    return {
                        "id": item["id"],
                        "tool": item["tool"],
                        "ok": False,
                        "errorCode": "INVALID_PLAN_ARGUMENTS",
                        "error": "；".join(ref_errors[:5]),
                    }
                schema = item.get("schema")
                coerced = coerce_tool_arguments(schema, resolved_args)
                if not isinstance(coerced, dict):
                    coerced = resolved_args
                invalid = _validate_tool_arguments(
                    schema, coerced, tool_name=item["tool"]
                )
                if invalid is not None:
                    return {
                        **invalid,
                        "id": item["id"],
                        "tool": item["tool"],
                        "ok": False,
                        "errorCode": "INVALID_PLAN_ARGUMENTS",
                    }
                resolved_args = coerced

            if not is_mutating_tool(item["tool"]):
                return await _execute(item, resolved_args, remaining)

            key = _write_key(item["tool"], resolved_args)
            while True:
                cached = _write_cache.get(key)
                if cached is not None:
                    return _replay_write(item, cached)
                pending = _write_inflight.get(key)
                if pending is not None:
                    prior = await asyncio.shield(pending)
                    if prior is not None:
                        return _replay_write(item, prior)
                    continue
                future: asyncio.Future[dict[str, Any] | None] = loop.create_future()
                if _write_inflight.get(key) is not None:
                    continue
                _write_inflight[key] = future
                break
            try:
                result = await _execute(item, resolved_args, remaining)
                if result.get("ok"):
                    _write_cache[key] = result
                    future.set_result(result)
                else:
                    future.set_result(None)
                return result
            finally:
                if _write_inflight.get(key) is future:
                    _write_inflight.pop(key, None)
                if not future.done():
                    future.set_result(None)

        async def _run_one(item: dict[str, Any]) -> dict[str, Any]:
            result = await _run_one_inner(item)
            await _notify_plan("step", result)
            return result

        if has_dependencies:
            # 依赖图执行：同一波次内互不依赖，可并行；依赖失败/被跳过时，
            # 后继步骤不执行并明确回执，绝不把“没跑”记成“跑过”。
            by_id = {item["id"]: item for item in prepared}
            status: dict[str, bool] = {}
            # 同一函数里上面已注解过同名表：这里只重新初始化（重复注解会触发 mypy no-redef）。
            by_id_results = {}
            for batch in batches:
                ready: list[dict[str, Any]] = []
                for step_id in batch:
                    item = by_id[step_id]
                    blocked_deps = []
                    for dep in item.get("depends_on") or []:
                        dep_status = status.get(dep)
                        if dep_status is True:
                            continue
                        # 允许失败依赖的步骤，在前置明确“未成功”（失败/被跳过）时仍放行；
                        # 缺键代表尚未轮到，继续拦，避免把“没跑”当“跑过”。
                        if dep_status is False and item.get("allow_failed_dependency"):
                            continue
                        blocked_deps.append(dep)
                    if blocked_deps:
                        by_id_results[step_id] = {
                            "id": step_id,
                            "tool": item["tool"],
                            "ok": False,
                            "errorCode": "SKIPPED_DEPENDENCY_FAILED",
                            "error": "前置步骤未成功，已跳过: " + "、".join(blocked_deps),
                            "duration_ms": 0.0,
                        }
                        status[step_id] = False
                    else:
                        ready.append(item)
                if not ready:
                    continue
                if parallel:
                    batch_results = await asyncio.gather(
                        *(_run_one(item) for item in ready)
                    )
                else:
                    batch_results = []
                    for index, item in enumerate(ready):
                        result = await _run_one(item)
                        batch_results.append(result)
                        if fail_fast and not result.get("ok"):
                            for skipped in ready[index + 1 :]:
                                batch_results.append(
                                    {
                                        "id": skipped["id"],
                                        "tool": skipped["tool"],
                                        "ok": False,
                                        "errorCode": "SKIPPED_AFTER_FAILURE",
                                        "error": "前序步骤失败，按 fail_fast 跳过",
                                        "duration_ms": 0.0,
                                    }
                                )
                            break
                for result in batch_results:
                    step_id = str(result.get("id") or "")
                    if step_id:
                        by_id_results[step_id] = result
                        status[step_id] = bool(result.get("ok"))
            results = [
                by_id_results.get(item["id"])
                or {
                    "id": item["id"],
                    "tool": item["tool"],
                    "ok": False,
                    "errorCode": "SKIPPED_DEPENDENCY_FAILED",
                    "error": "依赖未满足，未执行",
                    "duration_ms": 0.0,
                }
                for item in prepared
            ]
        elif parallel:
            results = await asyncio.gather(*(_run_one(item) for item in prepared))
        else:
            results = []
            for index, item in enumerate(prepared):
                result = await _run_one(item)
                results.append(result)
                if fail_fast and not result.get("ok"):
                    for skipped in prepared[index + 1 :]:
                        results.append(
                            {
                                "id": skipped["id"],
                                "tool": skipped["tool"],
                                "ok": False,
                                "errorCode": "SKIPPED_AFTER_FAILURE",
                                "error": "前序步骤失败，按 fail_fast 跳过",
                            }
                        )
                    break

        success_count = sum(1 for item in results if item.get("ok"))
        completed_step_ids = [
            str(item.get("id") or "") for item in results if item.get("ok")
        ]
        # 预算/单步超时未完成的步骤：显式回执比“整单失败”更有用 —— 模型下一次
        # 只需补交这些步骤，参数可继续引用已完成步骤的结果，不用从头重跑。
        remaining_step_ids = [
            str(item.get("id") or "")
            for item in results
            if item.get("errorCode") == "TOOL_PLAN_TIMEOUT"
        ]
        payload: dict[str, Any] = {
            "ok": success_count == len(results),
            "parallel": parallel,
            "count": len(results),
            "success_count": success_count,
            "failed_count": len(results) - success_count,
            "total_budget_s": total_budget,
            "results": results,
        }
        if completed_step_ids:
            payload["completed_step_ids"] = completed_step_ids
        if remaining_step_ids:
            payload["remaining_step_ids"] = remaining_step_ids
            payload["resume_hint"] = (
                "以下步骤因计划预算/单步超时未完成："
                + "、".join(remaining_step_ids[:12])
                + "。下一次只提交这些步骤，不要重跑已成功步骤；"
                "后一步需要前一步结果时继续用 {{steps.<步骤id>.result.<字段路径>}}。"
            )
        return payload

    plan_tool_names = sorted(
        name
        for name in scope
        if name not in _META_TOOL_NAMES and not _matches_high_risk_name(name)
    )
    plan_tool_schema: dict[str, Any] = {
        "type": "string",
        "description": "当前会话可见的工具名，必须取自枚举",
    }
    if plan_tool_names:
        plan_tool_schema["enum"] = plan_tool_names
    return ToolDefinition(
        name="run_tool_plan",
        description=(
            "程序化多工具执行：一次调用内按顺序或并行执行 2–12 个工具，每个步骤先做参数 "
            "schema 校验；只读工具直接执行，含写步骤时宿主会先弹一次整计划审批，"
            "批准后才执行。高危工具/元工具不可经本工具调用。"
            "适合“列目录再读文件”“查 A 再查 B 再汇总”这类多步任务，减少模型往返。"
            "有先后关系时用 depends_on 标出前置步骤；无依赖的步骤可并行。"
            "需要把前一步结果传给后一步时，在 arguments 里写 "
            "{{steps.<步骤id>.result.<字段路径>}}（如 "
            "{{steps.s1.result.data.id}}），计划器会自动把该步设为后继依赖。"
            "用户明确说“先搜索再读取”或点出多个动作时，每个动作必须单独成步；"
            "不能因为已经知道文件路径、或觉得某步“没必要”，就跳过用户要求的前置步骤。"
            "返回 {ok, parallel, count, success_count, failed_count, total_budget_s, "
            "results:[{id, tool, ok, result?, error?, errorCode?}]}。"
        ),
        parameters={
            "type": "object",
            "properties": {
                "steps": {
                    "type": "array",
                    "minItems": 1,
                    "maxItems": _TOOL_PLAN_MAX_STEPS,
                    "items": {
                        "type": "object",
                        "properties": {
                            "id": {"type": "string", "description": "步骤标识，默认 step-N"},
                            "tool": plan_tool_schema,
                            "arguments": {
                                "type": "object",
                                "description": (
                                    "该工具的参数对象；可写 "
                                    "{{steps.<id>.result.<路径>}} 引用前序步骤回执，"
                                    "失败补偿可引用 .error / .errorCode / .ok"
                                ),
                                "additionalProperties": True,
                            },
                            "depends_on": {
                                "type": "array",
                                "items": {"type": "string"},
                                "maxItems": _TOOL_PLAN_MAX_STEPS,
                                "description": (
                                    "前置步骤 id；同一波次内互不依赖的步骤可并行。"
                                    "前置失败时本步会明确标记跳过，不会把没跑记成跑过。"
                                ),
                            },
                            "allow_failed_dependency": {
                                "type": "boolean",
                                "default": False,
                                "description": (
                                    "true=前置步骤未成功（失败/被跳过）时仍执行本步，"
                                    "用于补偿/通知/清理，可引用 {{steps.<id>.error}} 读取失败原因"
                                ),
                            },
                        },
                        "required": ["tool", "arguments"],
                        "additionalProperties": False,
                    },
                },
                "parallel": {
                    "type": "boolean",
                    "default": False,
                    "description": "true=并行执行，false=按顺序执行",
                },
                "fail_fast": {
                    "type": "boolean",
                    "default": True,
                    "description": "顺序模式下遇错是否跳过剩余步骤",
                },
            },
            "required": ["steps"],
            "additionalProperties": False,
        },
        executor=_run,
    )


def _compact_search_hit(hit: Any) -> dict[str, Any]:
    """两阶段装载的轻量候选卡：不带 input_schema，只留选择所需信息。"""
    return {
        "name": getattr(hit, "name", ""),
        "description": (getattr(hit, "description", "") or "")[:600],
        "score": round(float(getattr(hit, "score", 0.0)), 4),
        "schema_loaded": False,
    }


def _search_tool_cards(
    hits: list[Any],
    two_stage: bool,
    schema_returned: set[str] | None = None,
) -> list[dict[str, Any]]:
    """渐进装载：两阶段下只给 Top-1 预装 schema，其余候选留轻量卡。

    纯两阶段（全部候选都不带 schema）会让模型多走一轮 get_tool_schema，
    实测把 `list_files` 从 4 轮拉到 5 轮。Top-1 预装是更好的折中：检索第一名
    通常就是目标，模型可以直接 invoke_tool；只有 Top-1 不对时才需要为后续候选
    拉 schema。相对旧版“5 条候选全带 schema”，仍砍掉 4 份完整契约。

    `schema_returned` 非 None 时按“本会话已返回过完整 schema”短路：同一查询重复
    检索不再重贴同一份参数，只回一行说明（对齐 CLI 的响应经济学）。刚给出去又
    收回会逼模型多走一轮，所以短路只作用于**上一次已给过**的那一枚。
    """
    if not two_stage:
        return [hit.as_dict() for hit in hits]
    cards = [_compact_search_hit(hit) for hit in hits]
    if cards:
        top_name = str(getattr(hits[0], "name", "") or "")
        if schema_returned is not None and top_name in schema_returned:
            cards[0]["schema_already_returned"] = True
        else:
            cards[0]["input_schema"] = dict(getattr(hits[0], "input_schema", None) or {})
            cards[0]["schema_loaded"] = True
            if schema_returned is not None:
                schema_returned.add(top_name)
    return cards


def _filter_admin_only_tool_defs(tools: list[Any], user_role: int) -> list[Any]:
    """role=0 不暴露 admin-only 工具面，并丢弃结构非法的工具 schema。

    这是 2026-11-29 真实 E2E 暴露的模型路由问题：未限定工具面时，普通用户请求
    “列出当前目录文件”会被常驻 `run_command` 吸引；`call_tool` 虽然会 fail-closed
    拒绝，但模型已经浪费一轮并让用户看到权限错误。角色 >=1 的工具面保持原样，
    管理员能力不受影响。过滤器放在装配出口，`tool_search` 的索引同样从过滤后的
    清单构建，避免检索层再把 admin 工具召回给 role=0。

    结构非法的 schema 不再进入模型请求：这类坏 schema 会让 provider 直接 400，
    连正常工具都无法被调用，属于整包污染，必须在装配层 fail-closed。
    """
    from ..services.mcp_server import _ADMIN_ONLY_TOOLS

    filtered: list[Any] = []
    for tool in tools:
        name = getattr(tool, "name", None)
        if name in _DEPRECATED_TOOL_ALIASES:
            continue
        if user_role < 1 and name in _ADMIN_ONLY_TOOLS:
            continue
        parameters = getattr(tool, "parameters", None)
        if parameters is None:
            parameters = getattr(tool, "input_schema", None)
        if not _is_valid_tool_parameters(parameters):
            logger.warning("drop tool with invalid parameters schema: %s", name)
            continue
        filtered.append(tool)
    return filtered


async def _build_loop_v2_tools(
    tool_names: list[str] | None,
    user_role: int = 0,
    user_id: str = "",
    session_key: str = "",
    factory_sink: dict[str, Any] | None = None,
) -> list[Any]:
    """把 MCP 工具包装为 AgentLoopV2 的 ToolDefinition 列表(白名单过滤)。

    工具执行器走 mcp_server.call_tool(与 v1 agent_executor 同源),
    失败抛异常由 AgentLoopV2 的瞬时错误重试/错误分类机制处理。

    V3 #47 第二格(2026-09-26):`user_role` 必须透传到 `call_tool`。此前两条装配支路
    (内置直连 / 超级工具聚合)都按 `call_tool` 的形参默认值 0 调用,于是**连管理员在
    引擎线程里也永远拿不到** run_command / write_file —— 反方向的坏:授权判定对
    三条执行内核给出不同答案。规矩与 `app/services/capability_gate.py` 立的那条同源:
    "Principal.role 透传给 call_tool(替代硬编码 user_role=0)"。默认 0 保持 fail-closed。

    超级工具聚合(AGENT_SUPERTOOL_ENABLED,默认开启):存在已连接外部 MCP server
    时,内置 _TOOLS 与外部工具经 MCPSuperToolAggregator 去重/仲裁后以统一 manifest
    暴露;无外部 server 或聚合异常时降级到下方现有路径(工具清单逐字节等价)。

    工具定义 deferral(瘦身,默认开启):当 TOOL_DEFERRAL=on 时,描述压缩为一行 ≤120
    字符(保留"何时使用"语义);参数面**分层**处理 —— 内置 `_TOOLS` 与 UI/页面桥接
    **保留原始 parameters 一条不裁**,api_* 长尾保留 properties/type/required、仅删
    字段级 description。此前一刀切把 parameters 置为最小占位("type": "object"),模型
    看不到 run_command 需要 `command`,于是判"没有这个工具"退化成纯文本 —— 这是本
    策略要修的病灶(注意:该病灶此前**不可观测**,因为 tools 从未进入模型请求,见
    `_make_loop_v2_llm` 那条根因;两边都修好,瘦身才真正成立)。
    get_tool_schema 必须保持完整 schema 且无论 tool_names 过滤如何都强制纳入,
    模型仍可反查 api_* 被删掉的字段说明。env 关闭时行为与历史完全一致。
    """
    pool = await _build_supertool_pool(tool_names, user_id)
    if pool is not None:
        tool_defs = _filter_admin_only_tool_defs(
            _with_spill_reader(
                _supertool_tools_from_pool(
                    pool, tool_names, user_role, user_id, session_key
                ),
                user_role=user_role,
                session_key=session_key,
                user_id=user_id,
            ),
            user_role,
        )
        by_name = {getattr(tool, "name", ""): tool for tool in tool_defs}
        scope = {
            name for name in by_name if name and name not in _META_TOOL_NAMES
        }
        tool_defs.append(
            _build_run_tool_plan_tool(
                scope=scope,
                by_name=by_name,
                user_role=user_role,
                user_id=user_id,
                session_key=session_key,
            )
        )
        return _filter_admin_only_tool_defs(tool_defs, user_role)

    # —— 现有路径(无外部 server / 开关关闭 / 聚合异常时逐字节等价) ——
    from ..services.agent_loop_v2 import ToolDefinition
    from ..services.mcp_server import mcp_server

    all_tools = _filter_admin_only_tool_defs(list(mcp_server.list_tools()), user_role)
    # 显式白名单按“本次实际可见数”判阈值(2026-12-03):否则清单只点名 1 枚工具，
    # 也会因注册表 159 枚被路由到检索装载，而常驻核心不含被点名的长尾 —— 白名单
    # 等于被静默清空，执行器根本拿不到。只有可见面真的超过阈值才值得启用检索。
    visible_count = (
        sum(1 for tool in all_tools if tool.name in set(tool_names))
        if tool_names
        else len(all_tools)
    )
    if _is_tool_search_enabled(visible_count):
        return _with_spill_reader(
            await _build_tool_search_tools(
                all_tools,
                tool_names,
                user_role,
                session_key,
                user_id,
                factory_sink=factory_sink,
            ),
            user_role=user_role,
            session_key=session_key,
            user_id=user_id,
        )

    defer = _is_tool_deferral_enabled()
    tools: list[Any] = []
    # deferral 开启时,get_tool_schema 自身必须保持完整 schema,故强制纳入。
    forced = {"get_tool_schema"} if defer else set()

    for mt in all_tools:
        if tool_names and mt.name not in tool_names and mt.name not in forced:
            continue

        async def _exec(args: dict[str, Any], _name: str = mt.name, _mt: Any = mt) -> Any:
            invalid = _validate_tool_arguments(
                getattr(_mt, "input_schema", None), args, tool_name=_name
            )
            if invalid is not None:
                return invalid
            # 角色是宿主事实,随工具定义一起固化(与聚合支路 _invoke 同一形态)
            # D201(2026-10-02):session_key 一并过桥 —— mcp_server.call_tool 用它
            # 注入该会话的附加目录覆盖层(多根工作区);缺省 None = 无会话覆盖层,
            # 行为与历史逐字节一致(fail-closed 不受影响)。
            # 2026-11-29:user_id 同桥 —— 否则 edu_* 等工具在真实执行面拿不到
            # JWT 主体,只能返回 INTERNAL_AUTH_UNAVAILABLE。
            return await mcp_server.call_tool(
                _name,
                args,
                user_role=user_role,
                user_id=user_id or None,
                session_id=session_key or None,
            )

        if defer and mt.name != "get_tool_schema":
            tools.append(
                ToolDefinition(
                    name=mt.name,
                    description=_with_output_contract(
                        _deferral_tool_description(mt.description), mt.output_schema
                    ),
                    parameters=_closed_tool_parameters(_deferral_tool_parameters(mt.name, mt.input_schema)),
                    executor=_exec,
                )
            )
        else:
            tools.append(
                ToolDefinition(
                    name=mt.name,
                    description=_with_output_contract(
                        mt.description, mt.output_schema
                    ),
                    parameters=_closed_tool_parameters(mt.input_schema),
                    executor=_exec,
                )
            )
    by_name = {getattr(tool, "name", ""): tool for tool in tools}
    scope = {name for name in by_name if name and name not in _META_TOOL_NAMES}
    plan_tool = _build_run_tool_plan_tool(
        scope=scope,
        by_name=by_name,
        user_role=user_role,
        user_id=user_id,
        session_key=session_key,
    )
    # deferral on 时元工具描述同尺压缩(2026-12-03):此前 run_tool_plan 独带 178 字长描述，
    # 与同批工具 120 字上限不一致，模型面 token 预算也会被这一枚单独撑破。
    if defer:
        plan_tool.description = _deferral_tool_description(plan_tool.description)
    tools.append(plan_tool)
    return _filter_admin_only_tool_defs(
        _with_spill_reader(tools, user_role=user_role, session_key=session_key),
        user_role,
    )


def _with_spill_reader(
    tools: list[Any], *, user_role: int, session_key: str, user_id: str = ""
) -> list[Any]:
    """批次 2:确保 `read_tool_output` 始终随清单暴露(只读,零副作用)。

    理由:工具输出落盘后,正文会给出 `output_artifact_id` 让模型续读;若本会话的
    工具是调用方显式白名单(`tool_names`),这个续读工具会被过滤掉 —— 模型拿着
    续读凭据却无工具可用,长输出等于永久截断。把它定为"无论白名单如何都纳入"的
    第二枚强制工具(第一枚是 deferral 下的 get_tool_schema),只读属性由 plan_mode
    READONLY_TOOLS 同处保证。
    """
    if any(getattr(t, "name", "") == "read_tool_output" for t in tools):
        return tools
    from ..services.agent_loop_v2 import ToolDefinition
    from ..services.mcp_server import mcp_server

    meta = next(
        (mt for mt in mcp_server.list_tools() if mt.name == "read_tool_output"), None
    )
    if meta is None:
        return tools

    async def _exec(args: dict[str, Any]) -> Any:
        return await mcp_server.call_tool(
            "read_tool_output",
            args,
            user_role=user_role,
            user_id=user_id or None,
            session_id=session_key or None,
        )

    # 2026-12-06 修:这枚注入工具此前绕过主路径的两道硬化 —— 描述直接取源(127 字,
    # 破 deferral 的 120 上限)、参数不过闭包。它同样进模型面,必须与同批工具同尺。
    desc = (
        _deferral_tool_description(meta.description)
        if _is_tool_deferral_enabled()
        else meta.description
    )
    return [
        *tools,
        ToolDefinition(
            name=meta.name,
            description=desc,
            parameters=_closed_tool_parameters(meta.input_schema),
            executor=_exec,
        ),
    ]


class _LLMGatewayResponseError(RuntimeError):
    """网关返回 error dict / error 事件时抛出(2026-10-18)。

    根因修复:llm_gateway.complete/astream 把上游失败兜成优雅 error dict
    ({"error": True, "errorCode": ...})而不抛异常;agent loop 原先把该 dict
    当"正常空响应"继续走完并记 stop_reason=completed —— 假成功,且
    ihui_agent_loop_llm_retries_total / ihui_agent_loop_errors_total 一根毛
    都不动。改为在此处抛错,让网关级失败与 raise 型失败同走既有
    _llm_call_with_retry 重试与 run() 外层 errors 计数链路(语义对齐:
    上游真失败就该重试、就该计错),零新指标、零行为面外溢。"""


def _raise_if_gateway_error(payload: dict[str, Any], *, stream: bool) -> None:
    """网关失败形态两族:非流式 dict(error/errorCode)与流式事件(type=error)。"""
    if stream:
        err_code = payload.get("errorCode") or "LLM_ERROR"
        msg = payload.get("message") or "llm gateway stream error"
    else:
        if not payload.get("error"):
            return
        err_code = payload.get("errorCode") or "LLM_ERROR"
        msg = payload.get("error_message") or "llm gateway error"
    raise _LLMGatewayResponseError(f"[{err_code}] {msg}")


def _make_loop_v2_llm(model: str | None) -> Any:
    """构造 AgentLoopV2 的 llm_complete_fn(包装 llm_gateway.complete/astream)。

    P0-B(2026-09-18):签名新增 on_chunk 关键字参数——AgentLoopV2 经签名探测
    (_detect_on_chunk_support)判定支持后,首试传入流式回调走 astream 通道:
    逐 chunk 回调(→ thinking.delta 增量),流结束聚合 content/usage/model 一次性
    返回;on_chunk 未传(重试降级轮)维持 complete 阻塞调用,行为与旧闭包一致。

    2026-12-17:显式模型通道整体失败(异常或网关 error dict/error 事件)时,
    自动切跨厂商 auto 路由兜底一次,避免单条模型通道故障把整轮执行判失败;
    一旦切过 auto,同一闭包后续轮次沿用 auto,不再反复撞坏通道。请求模型本身就是
    auto/空时不做二次兜底(已是最宽路由,再切无意义)。
    """
    _active_model: list[str | None] = [model]

    def _is_auto_route(m: str | None) -> bool:
        return not m or str(m).strip().lower() == "auto"

    async def _llm(
        messages: list[dict[str, Any]],
        tools: list[Any],
        *,
        on_chunk: Any = None,
        **model_kwargs: Any,
    ) -> dict[str, Any]:
        """model_kwargs(2026-09-18 第二批):AgentLoopV2 传入的生成参数透传面
        (temperature/top_p/max_tokens/reasoning_effort/...),经 llm_gateway
        的 **kwargs 直达 litellm;未配置时为空,签名与现状逐零差异。"""
        from ..core.llm_gateway import llm_gateway

        # G-200:AgentLoopV2 经 **kwargs 传入的 finish_reason 回写槽。必须在转发前
        # pop 掉——它属于本包装的私有协议,透给 llm_gateway.complete(**kwargs) 会
        # 被当成 litellm 参数(未知键报错/上游 400)。取不到槽 = 调用方不支持续写判据,
        # 行为与旧闭包逐零差异。
        _finish_sink = model_kwargs.pop("_finish_reason_sink", None)
        # 2026-12-05:executed_tool_calls 回灌键是循环↔包装器的私有协议，必须在
        # 转发前 pop —— 透给 litellm 会被当成未知参数（上游 400/参数校验失败）。
        # 本包装不消费该账本，取到即丢；缺省路径与旧闭包逐零差异。
        model_kwargs.pop("executed_tool_calls_metadata", None)

        # 【根因修复 2026-11-09】此前 `tools` 形参在本闭包**收了不用**:两条转发分支
        # 都只带 messages/model,工具 schema 从未进入模型请求。后果是模型侧根本没有
        # function calling 可用,于是它按训练习惯把调用写成**纯文本**的 tool_name /
        # tool_args 片段,而 AgentLoopV2 只认结果里的 `tool_calls` 字段 ⇒ 一轮即止、
        # status=completed、零工具执行、exitCode 永远取不到 —— 且这条失败**不报错**。
        # 观察事实(2026-11-09 现读):同期在飞的另一支改动面落在 llm_gateway /
        # key_pool_selector / model_sync / subagent-dispatch 上,而那支的 agents.py 里
        # 本行这段转发**同样不存在** —— 即两侧都在绕着这根断线找原因;推断部分(他们
        # 为何选那些文件)本注释不作答。本条与工具个数、schema 形态**无关**:全量 451
        # 条与白名单 4 条两种实验都必然复现同一结果,因为线是断的。
        #
        # 判序:tools 为空 ⇒ **不注入该键**,无工具路径与历史逐字节等价(不因本修复顺带
        # 改变网关的压缩/选路行为);非空 ⇒ 只透传 OpenAI function 形状的条目,网关据
        # `has_tools=True` 自动跳过消息压缩并走厂商原生适配器分支。
        tools_payload = [
            t
            for t in (tools or [])
            if isinstance(t, dict) and isinstance(t.get("function"), dict)
        ]
        tools_kwargs: dict[str, Any] = {"tools": tools_payload} if tools_payload else {}

        if on_chunk is None:
            try:
                result = await llm_gateway.complete(
                    messages, model=_active_model[0], **tools_kwargs, **model_kwargs
                )
                _raise_if_gateway_error(result, stream=False)
                if not str(result.get("content") or "").strip() and not result.get("tool_calls"):
                    raise RuntimeError("模型返回空回复")
            except Exception as exc:
                if _is_auto_route(_active_model[0]):
                    raise
                logger.warning(
                    "AgentLoopV2 主模型 %s 调用失败,自动切换 auto 路由重试: %s",
                    _active_model[0],
                    exc,
                )
                _active_model[0] = "auto"
                result = await llm_gateway.complete(
                    messages, model="auto", **tools_kwargs, **model_kwargs
                )
                _raise_if_gateway_error(result, stream=False)
                if (
                    not str(result.get("content") or "").strip()
                    and not result.get("tool_calls")
                ):
                    raise RuntimeError("auto 兜底返回空回复")
            if _finish_sink is not None:
                _finish_sink["finish_reason"] = result.get("finish_reason")
            return {
                "content": result.get("content", ""),
                "tool_calls": _convert_openai_tool_calls(result.get("tool_calls")),
                "usage": result.get("usage"),
                "model": result.get("model", ""),
            }

        # 流式通道:chunk 事件逐个回调;astream 已把分片 tool_calls 聚合为
        # tool_calls 事件、done 事件带 usage/model,结束一次性返回。
        # astream 异常原样上抛,由 AgentLoopV2._llm_call_with_retry 统一重试
        # (重试轮自动退化非流式,防增量重复拼接)。
        content_parts: list[str] = []
        raw_tool_calls: list[dict[str, Any]] = []
        usage: dict[str, Any] | None = None
        model_used = ""
        try:
            async for evt in llm_gateway.astream(
                messages,
                model=_active_model[0],
                tool_call_args_stream=True,
                **tools_kwargs,
                **model_kwargs,
            ):
                evt_type = evt.get("type")
                if evt_type == "chunk":
                    text = evt.get("content") or ""
                    if text:
                        content_parts.append(text)
                        await on_chunk(text)
                elif evt_type == "tool-call-args-delta":
                    # 2026-12-07 流式预执行：参数完整的只读工具在流未结束时就先跑，
                    # 回调挂在 on_chunk 上（鸭子类型）；包装器失败不影响主链路。
                    if evt.get("argsComplete"):
                        _ready = getattr(on_chunk, "on_tool_args_ready", None)
                        if _ready is not None:
                            try:
                                await _ready(
                                    str(evt.get("name") or ""),
                                    evt.get("args"),
                                    str(evt.get("id") or ""),
                                )
                            except Exception:  # noqa: BLE001 - 预执行失败降级为不预取
                                logger.debug("流式预执行回调失败(降级跳过)")
                elif evt_type == "tool_calls":
                    raw_tool_calls = evt.get("tool_calls") or []
                elif evt_type == "done":
                    usage = evt.get("usage")
                    model_used = evt.get("model", "")
                    if _finish_sink is not None:
                        _finish_sink["finish_reason"] = evt.get("finishReason")
                elif evt_type == "error":
                    # 网关流式失败事件(过去被静默忽略 → 空响应假成功),
                    # 抛错交给 _llm_call_with_retry 计 retries、耗尽计 errors。
                    _raise_if_gateway_error(evt, stream=True)
        except Exception as exc:
            if _is_auto_route(_active_model[0]):
                raise
            logger.warning(
                "AgentLoopV2 流式主模型 %s 调用失败,自动切换 auto 路由非流式兜底: %s",
                _active_model[0],
                exc,
            )
            _active_model[0] = "auto"
            emitted = "".join(content_parts)
            result = await llm_gateway.complete(
                messages, model="auto", **tools_kwargs, **model_kwargs
            )
            _raise_if_gateway_error(result, stream=False)
            if (
                not str(result.get("content") or "").strip()
                and not result.get("tool_calls")
            ):
                raise RuntimeError("auto 兜底返回空回复")
            if _finish_sink is not None:
                _finish_sink["finish_reason"] = result.get("finish_reason")
            fallback_content = result.get("content", "")
            if not isinstance(fallback_content, str):
                fallback_content = "" if fallback_content is None else str(fallback_content)
            if fallback_content:
                # 已流出前缀与兜底正文有重叠时只补缺口,避免前端拼接重复;
                # 完全不重叠时补发整段,宁可重一点也要把这一轮完整收口。
                suffix = (
                    fallback_content[len(emitted):]
                    if emitted and fallback_content.startswith(emitted)
                    else fallback_content
                )
                if suffix:
                    await on_chunk(suffix)
            return {
                "content": fallback_content,
                "tool_calls": _convert_openai_tool_calls(result.get("tool_calls")),
                "usage": result.get("usage"),
                "model": result.get("model", ""),
            }
        content = "".join(content_parts)
        converted_tool_calls = _convert_openai_tool_calls(raw_tool_calls)
        if (
            not content.strip()
            and not converted_tool_calls
            and not _is_auto_route(_active_model[0])
        ):
            logger.warning(
                "AgentLoopV2 流式主模型 %s 返回空回复,自动切换 auto 路由非流式兜底",
                _active_model[0],
            )
            _active_model[0] = "auto"
            result = await llm_gateway.complete(
                messages, model="auto", **tools_kwargs, **model_kwargs
            )
            _raise_if_gateway_error(result, stream=False)
            if (
                not str(result.get("content") or "").strip()
                and not result.get("tool_calls")
            ):
                raise RuntimeError("auto 兜底返回空回复")
            if _finish_sink is not None:
                _finish_sink["finish_reason"] = result.get("finish_reason")
            fallback_content = result.get("content", "")
            if not isinstance(fallback_content, str):
                fallback_content = "" if fallback_content is None else str(fallback_content)
            if fallback_content:
                await on_chunk(fallback_content)
            return {
                "content": fallback_content,
                "tool_calls": _convert_openai_tool_calls(result.get("tool_calls")),
                "usage": result.get("usage"),
                "model": result.get("model", ""),
            }
        return {
            "content": content,
            "tool_calls": converted_tool_calls,
            "usage": usage,
            "model": model_used,
        }

    return _llm


def _is_loop_v2_enabled() -> bool:
    """生产执行器开关(三档语义,Phase 0 W1 默认翻转为 v2)。

    env AGENT_EXECUTOR 取值:
    - 缺省(未设置)→ True:默认启用 AgentLoopV2(完整 ReAct 循环 + checkpoint 续跑
      + 高危工具审批流 + 记忆/画像闭环 + GraphRAG/consolidate/Skill 自进化出口)。
    - "loop_v2" / "v2" → True:显式启用 v2。
    - "langgraph" → False:走 LangGraph 工作流,异常时降级 v1 run_stream 兜底。
    - "v1" / "legacy" → False:仅走 v1 单轮 run_stream(旧行为)。

    任何未识别值一律视为 False(回退到 langgraph/v1 旧链路),避免误配字面量
    直接命中 v2 主链路导致行为漂移。
    """
    val = os.environ.get("AGENT_EXECUTOR")
    if val is None:
        return True
    return val.strip().lower() in ("loop_v2", "v2")


async def _load_restored_plan(
    session_id: str | None,
    task_text: str | None,
) -> dict[str, Any] | None:
    """取同会话上一轮未收口且与本轮目标相关的计划快照（唯一装配判定点）。

    普通新用户轮“继续/补上”才继承；新开无关任务不继承。取不到 checkpoint
    或快照损坏一律按无计划降级，绝不阻塞本轮。
    """
    if not session_id:
        return None
    try:
        from ..services.agent_checkpoint import get_agent_checkpoint_manager
        from ..services.task_reasoning import PlanLedger, should_restore_plan

        checkpoint = await get_agent_checkpoint_manager().load_latest_by_session(
            session_id
        )
        if checkpoint is None or not isinstance(checkpoint.metadata, dict):
            return None
        raw_plan = checkpoint.metadata.get("plan_ledger")
        ledger = PlanLedger.from_dict(raw_plan)
        if ledger.audit() and should_restore_plan(ledger.goal, task_text):
            return raw_plan if isinstance(raw_plan, dict) else None
    except Exception as exc:  # noqa: BLE001 - 继承失败降级，不阻塞本轮
        logger.warning("跨轮计划继承失败(session=%s): %s", session_id, exc)
    return None


async def _new_v2_loop(
    *,
    model: str | None,
    task_text: str | None = None,
    tools: list[str] | None,
    max_iterations: int | None,
    session_id: str | None,
    current_user: str,
    user_role: int,
    permission_mode: str | None = None,
    # 79 号票(2026-10-18 立):权限双轴解析结果;None = 不携带双轴 ⇒ 循环内裁决门
    # 整段跳过(与旧 resume 构造同语义,零行为变化)。类型标注为 object:
    # 真类型 AxisResolution 属 core.permission_axis_gate,本模块刻意不 import 它
    # (路由层只做解析与传递,不参与判定 —— 判定权归执行面一个出口)。
    axis_resolution: "_AxisResolution | None" = None,
    durable_horizon_seconds: int | None = None,
    # 2026-12-17 根治:非流式 execute/resume 没有提问上行通道,必须显式传 False,
    # 让循环摘掉 ask_user_question 并按「文字反问」收敛;否则模型调用提问工具会
    # 空等 300 秒再绕圈(hy4flash 036 实测 410s 后 doom_loop)。流式端点显式传 True。
    interactive_user: bool = True,
) -> "AgentLoopV2":
    """构造 AgentLoopV2 的**唯一**入口(D144③ 2026-09-29 从 execute/stream 抽出)。

    为什么必须是函数而不是"各调用点各写一份参数表":本文件此前有两处内联构造
    (execute/stream 的 v2 分支、`_resume_agent_loop_from_checkpoint`),两处参数表
    已经漂开 —— resume 那份没有 `permission_mode`,于是 G-161 修掉的"端上选了档
    却永远走 default"在断点续跑链上原地复发。第三处(非流式 execute)如果再抄一遍,
    就会长出第四个真相。§3「同一件事只许一处交集实现」在这条链上的落点就是本函数。

    Args:
        model: 请求模型名(用于 llm 包装与 V3 #55 压缩上限的动态解析)。
        tools: 客户端请求的工具白名单(经 `_build_loop_v2_tools` 过角色/矩阵)。
        max_iterations: 请求显式轮次上限;为空时沿用**请求级兜底 8**(与两处旧构造
            逐字同值)。注意它与引擎构造器默认档 `core/doom_loop.py`
            `AGENT_MAX_ITERATIONS=10` **不是同一档** —— 这一格差异由
            `scripts/check-doom-loop-parity.mjs` 的 P4 登记表逐条写明理由与到期日,
            不得读成"已归一"。
        session_id: 会话 ID;resume 链上不传(由 loop 自己从 checkpoint 恢复)。
        current_user: **令牌主体**(O19:审批属主登记与记忆隔离都据此),不得取请求体自报值。
        user_role: V3 #47 的角色桥;取不到 = 0 = 普通用户。
        permission_mode: G-161 权限档;None 时沿用 env 默认(与旧 resume 构造同语义)。
        axis_resolution: 79 号票双轴解析结果;None = 不携带 ⇒ 裁决门跳过。**必须经由
            本函数传入** —— 三处调用点若各自把双轴接进循环,就会长出第二个真相
            (与 D144③ 抽本函数的同一条理由:permission_mode 就是在 resume 那份
            参数表里被漏掉才复发的)。
        durable_horizon_seconds: V3 #84 生产者侧的视野声明(秒);None = 非耐久,
            构造出的循环不写耐久键(与现状逐零差异)。

    Returns:
        构造好的 AgentLoopV2 实例(调用方负责 run / resume_from_checkpoint 与属主登记)。
    """
    from app.core.model_context_window import resolve_with_env_priority

    from ..core.hook_runtime import build_registered_hook_runtime
    from ..core.token_baseline import CHAIN_MAIN
    from ..services.agent_loop_v2 import AgentLoopV2, instructional_inputs_from_env

    # 动态装载(2026-12-09):装配层把"按名取真工具"的工厂交给循环 —— 循环只在
    # tool_search / get_tool_schema 命中高危工具后调用它,把工具装进**下一轮**面。
    # 工厂只认 scope 内真名,权限与白名单过滤已在装配层完成。
    _tool_factory_sink: dict[str, Any] = {}
    _loop_tools = await _build_loop_v2_tools(
        tools,
        user_role=user_role,
        user_id=current_user,
        factory_sink=_tool_factory_sink,
    )

    # 跨用户轮计划继承：同会话上一轮若留下未收口计划，且本轮目标明确是
    # “继续/补上”或与旧目标有实质重合，就把台账带进新循环；新开无关任务
    # 不继承，避免旧失败压住新问题。取不到 checkpoint 一律按无计划降级。
    _restored_plan = await _load_restored_plan(session_id, task_text)

    return AgentLoopV2(
        _make_loop_v2_llm(
            model
            or default_chat_model_for_task(session_id or None, task_text)
        ),
        tools=_loop_tools,
        tool_factory=_tool_factory_sink.get("factory"),
        user_role=user_role,
        session_id=session_id,
        max_iterations=max_iterations or 8,
        enable_checkpoint=True,
        # 接线批(2026-11-01):生命周期钩子运行时注入。此前 HookRuntime 批30 移植后
        # 消费侧判据面全量在位(agent_loop_v2 PRE_TOOL_USE deny/上下文注入),但构造/
        # 注入方全仓为 0 ⇒ self._hook_runtime 恒 None ⇒ 可编程拦截从未生效。
        # 登记表为空时 build_registered_hook_runtime() 产出无钩子 runtime,run() 返回
        # 空 outcome,与注入前逐零差异;登记口 register_lifecycle_hook 只在服务端代码,
        # 客户端请求面无通道(不构成可信主体绕过)。engine/agent_plan 两处构造同批接线。
        hook_runtime=build_registered_hook_runtime(),
        # G-161:此前根本没把请求里的 permission_mode 传进来 →
        # 端上选的权限档在这条主执行链上永远是 default。
        permission_mode=permission_mode,
        # 79 号票:双轴解析结果透传进执行面(与 permission_mode 同位置、同失效方向)。
        axis_resolution=axis_resolution,
        # O19:principal 贯通到执行路径 —— 高危工具审批条目据此登记属主
        # (agent_loop_v2._request_approval → self._user_id),并启用 P1-6
        # 记忆闭环的用户隔离。
        user_id=current_user,
        # V3 #55(2026-09-26):压缩上限缺省按请求模型动态解析
        # (env AGENT_COMPACTION_CONTEXT_LIMIT 显式配置仍优先;彻底关压缩
        # 走灰度总闸 AGENT_COMPACTION_MODE=off,语义正确且可放量)。
        # 此前缺省 0=永不压缩,放量基建(灰度/指标/回退)齐备但线上从未生效。
        compaction_context_limit=resolve_with_env_priority(model),
        # V3 #84 生产者侧:耐久视野声明透传(唯一构造入口,三处调用点共用这一份)。
        durable_horizon_seconds=durable_horizon_seconds,
        # G-941(2026-10-22):链标签落生产者侧 —— 本构造点是主执行链,标 "main"。
        # 账本增量基线按 (chain, tool_name) 分桶(G-816021),此前生产无传参点导致
        # 条目 chain 恒空、子代理与主链共用 llm 桶而少计。run_id 不可作判别维度:
        # recorder 的 run 键回退 session_id,子代理经编排共享父会话 ⇒ 同键不可分。
        # G-941 取证收口(goal-20261026-b14r2):取唯一常量源,不落字面量。
        chain=CHAIN_MAIN,
        # 装载口补齐批(2026-11-01):参数化指令片段的声明面(唯一读口 = 服务端 env
        # AGENT_INSTRUCTIONAL_INPUTS;未设置 ⇒ {}= 八枚全不注入,与接线前逐零差异)。
        # 注入判定/开关仍在 agent_loop_v2._inject_instructional_fragments 一处,
        # 本行只把**构造入参**交进去,不新增第二份注入路径。
        instructional_inputs=instructional_inputs_from_env(),
        # 跨轮计划继承(2026-12-11):只吃装配层判过“同会话且目标相关”的快照。
        restored_plan=_restored_plan,
        # 2026-12-17:交互通道有无由调用链显式声明,不再让非流式端点误用默认 True。
        interactive_user=interactive_user,
        # 注意:幂等键**不跨用户轮继承**。只有 resume_from_checkpoint 从
        # checkpoint.metadata 恢复;普通新用户轮说“再建一张”是真实意图。
    )


def _v2_result_to_execute_payload(session_id: str, result: Any) -> dict[str, Any]:
    """AgentLoopResult → 非流式 execute 的既有响应形状(**键集一字未改**)。

    D144③ 归一执行内核时,对外契约必须逐键保持 `agent_loop.py` V1 的形态:
    task_id / session_id / status / iterations / steps / result / error。
    调用方(apps/api 的 automations agent 执行器、packages/api-client 的
    `executeAgent`、v1-ai-core 的 /v1/agents/execute)读的就是这几个键,
    换内核不等于换响应形状 —— 新增键一律不加(加就是对外契约变化,另计票)。
    """
    stop_reason = getattr(result, "stop_reason", "") or ""
    success = bool(getattr(result, "success", False))
    if success:
        status = "completed"
    elif stop_reason in (
        TurnStopReason.CANCELLED,  # 新拼写(V2 循环产出)
        TurnStopReason.CANCELED,  # 旧拼写(V1 兼容档;两式都认 —— 收口不清零)
        TurnStopReason.PAUSED,
    ):
        # V1 的取消态用单 l("canceled"),这里两种拼写都归到既有取值上
        status = "canceled"
    else:
        status = "failed"

    steps: list[dict[str, Any]] = []
    for it in getattr(result, "iterations", []) or []:
        idx = getattr(it, "iteration", len(steps) + 1)
        reasoning = getattr(it, "reasoning", "") or ""
        if reasoning:
            steps.append(
                {
                    "iteration": idx,
                    "type": "assistant",
                    "tool_name": None,
                    "tool_args": None,
                    "content": reasoning,
                    "status": "completed",
                }
            )
        args_by_id = {
            str(getattr(tc, "id", "")): getattr(tc, "args", None)
            for tc in (getattr(it, "tool_calls", None) or [])
        }
        for tr in getattr(it, "tool_results", []) or []:
            err = getattr(tr, "error", None)
            steps.append(
                {
                    "iteration": idx,
                    "type": "tool",
                    "tool_name": getattr(tr, "name", ""),
                    # 2026-12-08:此前恒为 None,排障时拿不到模型真实入参,只能靠
                    # 复现猜字段名(实测"月薪 12000 被写成哪个键"整轮查不到)。
                    # 键集不变,只是把留白字段填上真值。
                    "tool_args": args_by_id.get(str(getattr(tr, "tool_call_id", ""))),
                    "content": err if err else getattr(tr, "result", ""),
                    "status": "failed" if err else "completed",
                }
            )

    error: str | None = getattr(result, "error", None)
    if error is None and not success:
        # 无 error 文本却未成功(如 max_iterations / budget_exceeded):把停止原因
        # 如实写进既有的 error 字段,而不是新增一个键或伪装成成功。
        error = f"stop_reason={stop_reason}" if stop_reason else "agent 未成功完成"
    return {
        # V2 没有 V1 的 task 自增号;task_id 由 session 派生,稳定且可在响应里回显。
        # ⚠️ 已知后果(如实登记):`/agents/{task_id}/status|cancel` 与 `/agents/running`
        # 读的是 V1 执行器的 `_running`,V2 跑法不在那张表里 ⇒ 归一后这些端点对
        # V2 run 返回 404。V2 时代的在飞索引是 `agent_run_control`(本端点已登记),
        # 把那几个端点改指它是**另一票**(不在 D144"只归一一处出口"的口径内)。
        "task_id": f"task-{session_id}",
        "session_id": session_id,
        "status": status,
        "iterations": len(getattr(result, "iterations", []) or []),
        "steps": steps,
        "result": getattr(result, "final_response", "") or "",
        "error": error,
    }


# 单一事实源迁移(2026-09-17):映射表移至 services/agent_events.HOOK_EVENT_TO_SSE
# (补齐 session.end/permission.mode/message.send 映射),此处保留别名供既有
# 调用点与 tests/test_agents.py 引用。
_map_hook_event_to_sse = map_hook_event_to_sse


@router.get("/agents/tasks/stream")
async def stream_agent_tasks(
    request: Request,
    agentId: str = "",
    current_user: str = Depends(require_request_user_id),
) -> StreamingResponse:
    """L5-10(2026-08-12):AgentLoopV2 实时事件订阅(workbench runtime 视图)。

    通过 hook_engine 订阅器实时推送 tool_call/tool_result/error/session 事件
    (按 agentId=session_id 过滤)。AgentLoopV2 执行器启用(AGENT_EXECUTOR=loop_v2)
    后,execute/stream 的事件会在此实时可见;未启用时无事件源(静默心跳)。

    O19(2026-09-21)属主过滤:hook_engine 是**进程级广播**,旧实现只在 agentId 非空时
    过滤,agentId="" 即把全站正在跑的会话事件(含工具入参/结果预览)推给任意订阅者。
    现在:
      ① 必须登录(拿不到 principal 直接 401,不再依赖中间件白名单是否放行);
      ② 只转发属主==当前请求者的事件,**无属主记录的事件一律不转发**(fail-closed;
         登记表 run_ownership 只在同进程 run 启动时写入,重启/跨进程查不到 ⇒ 不转发,
         宁可用不上实时视图也不泄漏他人事件);
      ③ 显式传 agentId 且该会话属主是**别人**(可判定)→ 403,让误用可见而非静默空流。
         属主未知(非本进程启动的会话)不进 403 分支,由 ② 兜住。
    心跳保留,连接不因过滤而关闭。
    """
    if agentId:
        known_owner = owner_of(agentId)
        if known_owner is not None and known_owner != current_user:
            raise HTTPException(
                status_code=403, detail="该会话不属于当前用户,无法订阅其事件流"
            )

    async def event_generator() -> AsyncIterator[str]:
        from ..services.hook_engine import hook_engine

        subs: dict[str, asyncio.Queue[Any]] = {}
        # 统一订阅集合(2026-09-17):services/agent_events.AGENT_SUBSCRIBE_EVENTS,
        # 补齐 message.receive/session.end/permission.mode(与另两个 SSE 端点一致)。
        for evt in AGENT_SUBSCRIBE_EVENTS:
            subs[evt] = hook_engine.subscribe(evt)
        try:
            # 心跳保活(30s) + 事件转发
            last_beat = asyncio.get_running_loop().time()
            while True:
                if await request.is_disconnected():
                    break
                got = False
                for evt, q in subs.items():
                    try:
                        payload = q.get_nowait()
                    except asyncio.QueueEmpty:
                        continue
                    got = True
                    # P0-5:thinking.delta/plan.step payload 以 run_id(=workbench
                    # session_id)承载,无 session_id 键 → 回退 run_id 参与会话过滤
                    key = str(payload.get("session_id") or payload.get("run_id") or "")
                    if agentId and key != agentId:
                        continue
                    # O19:属主不等于请求者(含"查无属主")一律不转发
                    if owner_of(key) != current_user:
                        continue
                    sse_evt = {
                        "type": map_hook_event_to_sse(evt),
                        "payload": payload,
                    }
                    yield f"event: {sse_evt['type']}\ndata: {json.dumps(with_frame_trace_id(str(sse_evt['type']), sse_evt), ensure_ascii=False)}\n\n"
                now = asyncio.get_running_loop().time()
                if not got and now - last_beat > 30:
                    yield ": keep-alive\n\n"
                    last_beat = now
                await asyncio.sleep(0.2)
        finally:
            for evt, q in subs.items():
                hook_engine.unsubscribe(evt, q)

    return StreamingResponse(
        _closing_event_stream(event_generator(), label="agents.event_generator"),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


@router.get("/agents/{agent_id}/stream")
async def stream_agent_logs(
    request: Request,
    agent_id: str,
    current_user: str = Depends(require_request_user_id),
) -> StreamingResponse:
    """L5-12(2026-08-12):Agent 运行日志 SSE(AgentRuntimeLog 断线修复)。

    按 agent_id(=session_id)过滤 hook_engine 事件,映射为前端 AgentRuntimeLog
    期望的 LogEntry 格式 {type, content, ts, success}。此前双端无此路由,
    workbench AgentRuntimeLog 组件 404 断线——与 tasks/stream 同一事件源,
    不同展示格式(日志型 vs 事件型)。

    O19:与 tasks/stream 同一套属主过滤(共用 run_ownership 登记表)——
    ① 必须登录;② 属主可判定且非请求者 → 403;③ 逐事件 fail-closed,
    无属主记录的事件不转发(旧实现只比 session_id 字面量,猜到他人 session_id
    即可旁听其实时工具事件,这一层现在补上)。
    """
    known_owner = owner_of(agent_id)
    if known_owner is not None and known_owner != current_user:
        raise HTTPException(
            status_code=403, detail="该会话不属于当前用户,无法订阅其运行日志"
        )

    async def event_generator() -> AsyncIterator[str]:
        from ..services.hook_engine import hook_engine

        subs: dict[str, asyncio.Queue[Any]] = {}
        # 统一订阅集合(2026-09-17):补齐 thinking.delta/plan.step/session.end/
        # permission.mode(与 tasks/stream、execute/stream 一致)。
        for evt in AGENT_SUBSCRIBE_EVENTS:
            subs[evt] = hook_engine.subscribe(evt)
        try:
            last_beat = asyncio.get_running_loop().time()
            while True:
                if await request.is_disconnected():
                    break
                got = False
                for evt, q in subs.items():
                    try:
                        payload = q.get_nowait()
                    except asyncio.QueueEmpty:
                        continue
                    got = True
                    # thinking.delta/plan.step 以 run_id(=session_id)承载,无 session_id 键
                    key = str(payload.get("session_id") or payload.get("run_id") or "")
                    if key != agent_id or owner_of(key) != current_user:
                        continue
                    entry = _map_hook_event_to_log_entry(evt, payload)
                    if entry is None:
                        continue
                    yield f"data: {json.dumps(with_frame_trace_id(str(entry.get('type', '')), entry), ensure_ascii=False)}\n\n"
                now = asyncio.get_running_loop().time()
                if not got and now - last_beat > 30:
                    yield ": keep-alive\n\n"
                    last_beat = now
                await asyncio.sleep(0.2)
        finally:
            for evt, q in subs.items():
                hook_engine.unsubscribe(evt, q)

    return StreamingResponse(
        _closing_event_stream(event_generator(), label="agents.event_generator"),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


def _map_hook_event_to_log_entry(event: str, payload: dict[str, Any]) -> dict[str, Any] | None:
    """hook_engine 事件 → AgentRuntimeLog LogEntry 格式 {type, content, ts, success}。"""
    now = payload.get("ts") or payload.get("timestamp") or ""
    ts = now if isinstance(now, str) else ""
    content = ""
    success: bool | None = None
    if event == HOOK_SESSION_START:
        content = f"session {payload.get('session_id', '')} started"
    elif event == HOOK_SESSION_END:
        # 统一订阅补齐(2026-09-17):session 结束(success/stop_reason/迭代数)
        content = (
            f"session {payload.get('session_id', '')} ended"
            f"(success={payload.get('success')}, stop_reason={payload.get('stop_reason', '')})"
        )
        success = bool(payload.get("success"))
    elif event == HOOK_TOOL_APPROVAL:
        content = (
            f"工具 {payload.get('tool_name', '')} 请求审批"
            f"(danger={payload.get('danger_level', 'high')})"
        )
        success = None
    elif event == HOOK_TOOL_BEFORE:
        tools_count = payload.get("tools_count", "")
        content = f"LLM 推理完成,准备调用工具(tools_count={tools_count})"
    elif event == HOOK_TOOL_AFTER:
        results = payload.get("tool_results") or []
        if results:
            # 每个工具结果一行(含重试/错误分类明细)
            lines = []
            for tr in results:
                if not isinstance(tr, dict):
                    continue
                status = tr.get("status", "")
                name = tr.get("name", "")
                line = f"tool {name} -> {status}"
                if tr.get("error"):
                    line += f" error={str(tr['error'])[:120]}"
                if tr.get("error_type"):
                    line += f" [{tr['error_type']}]"
                if tr.get("retry_count"):
                    line += f" (retry x{tr['retry_count']})"
                if tr.get("duration_ms") is not None:
                    line += f" {tr['duration_ms']}ms"
                lines.append(line)
            content = "; ".join(lines)
            success = all(
                isinstance(tr, dict) and tr.get("status") == "success"
                for tr in results
            )
        else:
            content = "工具执行完成"
            success = None
    elif event == HOOK_MESSAGE_RECEIVE:
        content = f"回复完成(content_length={payload.get('content_length', '')})"
        success = True
    elif event == HOOK_SELF_HEAL:
        # 2-3(2026-09-12):自愈触发/完成(heal 引擎内联集成事件)
        if payload.get("phase") == "started":
            content = f"self-heal 触发: {str(payload.get('command', ''))[:120]}"
            success = None
        else:
            content = (
                f"self-heal 完成(ok={payload.get('ok')}, "
                f"attempts={payload.get('attempts')})"
            )
            success = bool(payload.get("ok"))
    elif event == HOOK_PERMISSION_MODE:
        # 统一订阅补齐(2026-09-17):权限模式决策(auto-deny/allow 等)
        content = (
            f"权限 {payload.get('mode', '')} → {payload.get('decision', '')}"
            f"(tool={payload.get('tool', '')})"
        )
        success = None
    elif event == HOOK_THINKING_DELTA:
        # 统一订阅补齐(2026-09-17):reasoning 整段透出(截断预览,正文走 thinking 事件)
        content = f"thinking: {str(payload.get('content', ''))[:120]}"
        success = None
    elif event == HOOK_PLAN_STEP:
        # 统一订阅补齐(2026-09-17):工具步骤时间线(started/completed)
        content = (
            f"plan step {payload.get('step_index', '')} "
            f"{payload.get('tool_name', '')} -> {payload.get('status', '')}"
        )
        success = payload.get("status") == "completed"
    elif event == HOOK_ERROR:
        content = f"error[{payload.get('error_type', 'unknown')}]: {str(payload.get('message', payload.get('error', '')))[:300]}"
        success = False
    else:
        return None
    return {"type": map_hook_event_to_sse(event), "content": content, "ts": ts, "success": success}

# ---------------------------------------------------------------------------
# Trace 存储(进程内 LRU,供 agent 执行轨迹可视化)
# ---------------------------------------------------------------------------

_trace_store: dict[str, dict[str, Any]] = {}
_MAX_TRACES = 100


def store_trace(session_id: str, trace_data: dict[str, Any]) -> None:
    """存储 agent 执行 trace。"""
    _trace_store[session_id] = trace_data
    if len(_trace_store) > _MAX_TRACES:
        oldest = min(_trace_store.keys(), key=lambda k: _trace_store[k].get("timestamp", 0))
        del _trace_store[oldest]


# ---------------------------------------------------------------------------
# 请求模型
# ---------------------------------------------------------------------------


class GoalCriterionIn(BaseModel):
    """一条执行前声明的硬性指标(§8"验证标准:命令退出码 / 测试输出 / 文件状态 / HTTP 响应")。

    `probeCommand` 非空 = 这条由**机器证据**定案(本轮必须真跑过该命令,退出码即结论,
    校验模型碰不到它);为空 = 只能靠语义,交独立校验轮逐条判 met/unmet 并引用证据 id。
    字段名沿用 goal_verification 端点的 camelCase 口径(同一机制的两种入口,不得两制)。
    """

    id: str = Field(min_length=1, max_length=64)
    statement: str = Field(min_length=1, max_length=2000)
    evidence_kind: str = Field(default="manual", max_length=32)
    required: bool = True
    probe_command: str = Field(default="", max_length=2000)
    expected_exit_code: int = 0

    def to_spec(self) -> GoalCriterionSpec:
        return GoalCriterionSpec(
            id=self.id,
            statement=self.statement,
            evidence_kind=self.evidence_kind,
            required=self.required,
            probe_command=self.probe_command,
            expected_exit_code=self.expected_exit_code,
        )


class AgentExecuteRequest(BaseModel):
    """执行 agent 请求。"""

    goal: str = Field(..., description="agent 目标/用户输入")
    session_id: str | None = Field(None, description="会话 ID,为空则新建")
    model: str | None = Field(None, description="指定模型,为空使用默认")
    max_iterations: int | None = Field(None, description="最大迭代次数")
    tools: list[str] | None = Field(None, description="允许调用的工具名列表")
    # V3 #76(2026-09-28 立):知识卡自动蒸馏的归属仓库。**刻意不做**服务端推断 ——
    # 卡片 repoName 在库侧 notNull,猜错就是把 A 仓的经验写进 B 仓的知识库。
    # 为空时回落到部署级 settings.knowledge_card_default_repo;仍为空则跳过蒸馏并打日志。
    repo_name: str | None = Field(
        None,
        max_length=200,
        description="知识卡蒸馏归属仓库名(为空则用部署级默认;默认也未配则跳过蒸馏)",
    )
    # G-161(2026-09-22):此字段此前**根本不存在**,apps/api 转发的 permission_mode
    # 被 Pydantic 静默丢弃 —— 客户端以为设了权限档,服务端一直按 default 跑。
    # 现声明并归一到唯一真源(app/core/permission_mode.py)。
    permission_mode: str | None = Field(
        None,
        description="权限模式:default / acceptEdits / bypassPermissions / plan / manual"
        "(历史别名 auto / accept-edits / accept-all / read-only / plan-only 自动归一)",
    )
    # 79 号票(2026-10-18 立):权限双轴的两轴。与 permission_mode 是**同一个域的两代
    # 表示**(双轴 = 单轴的语义分解,经 PERMISSION_MODE_TO_AXIS 显式映射),不是两个开关:
    # 同时给时以双轴为准(单轴只作为 Legacy 兜底),因为双轴能表达单轴表达不了的
    # 组合(如 workspace-write × on-failure)。
    # 未声明 = 不携带双轴 ⇒ 裁决门整段跳过(旧客户端零行为变化)。
    # 非法值**拒 400 而不是静默丢弃**:G-161 那一课的原话是"发了必须与生效同义",
    # 静默丢弃会让"我选了 read-only"变成"按默认跑",是方向相反的失真。
    sandbox_mode: str | None = Field(
        None,
        description="沙箱轴:read-only / workspace-write / danger-full-access",
    )
    approval_policy: str | None = Field(
        None,
        description="审批轴:untrusted / on-failure / on-request / never",
    )
    # DSH dsh-permission-presets:命名预设把两轴捆绑为一个选择面;与显式双轴
    # 互斥(同给会被拒 400),避免"预设说 A、显式轴说 B"的静默覆盖。
    permission_preset: str | None = Field(
        None,
        description="命名权限预设:readOnly / auto / fullAccess;与显式双轴互斥",
    )
    # DSH dsh-agent-preset:一个 preset 名字展开为 model + tools + max_iterations +
    # permission_preset 的完整组合。与上述任一显式字段**互斥**(同给 400),避免
    # "preset 说 A、显式字段说 B"的静默覆盖。
    agent_preset: str | None = Field(
        None,
        description="Agent 组合预设:general / researcher / coder / reviewer / architect / debugger;与显式 model/tools/max_iterations/权限字段互斥",
    )
    # AGENTS.md §8 第 3 步的调用点(2026-09-25 立):执行**前**声明的硬性指标。
    # 声明了才启用独立校验闸门;不声明 = 非 goal 模式,done 帧行为与接线前逐零差异。
    hard_criteria: list[GoalCriterionIn] | None = Field(
        None,
        description=(
            "goal 模式的硬性指标(执行前声明)。非空时,循环自宣完成后必须先过一次"
            "独立校验轮才允许把 done 帧的 success 写成 true;"
            "校验判未达成 / 未判定一律 success=false。"
        ),
        max_length=40,
    )
    # V3 #84 生产者侧(2026-10-07):发起侧耐久视野声明(秒)。声明后本 run 落的每行
    # checkpoint 元数据都带 durable_horizon_seconds + durable_launched_at,#84 的续期闸
    # 才有"这一行点名要耐久"的判据(此前判据全量在位、唯独没人写键,声明即轮空)。
    # 上限=7 天(DURABLE_HORIZON_MAX_SECONDS 唯一真源,续期侧对超限拒续并点名);
    # 省略 = 不声明 = 非耐久任务,与现状逐零差异。不做 env 全局缺省:
    # "要活多久"只能由点名要耐久的这一次请求自己说,服务端不代决定。
    durable_horizon_seconds: int | None = Field(
        None,
        ge=1,
        le=int(DURABLE_HORIZON_MAX_SECONDS),
        description=(
            "耐久任务视野声明(秒,1 ~ 7天)。声明后 checkpoint 元数据带耐久视野"
            "与发起时刻,停手等人回来时可按 #84 续期闸补差额;省略 = 非耐久任务"
        ),
    )
    # 2026-12-17(P0-1 评测影子沙箱):只在评测实例(env AGENT_EVAL_SHADOW=1)可用 ——
    # 工作区切到影子目录 + 真副作用工具走模拟回执,让 via-agent 产品分能覆盖写盘/
    # 执行类用例而不产生任何副作用。生产实例未设该 env ⇒ 带 eval_shadow=true 一律 400。
    eval_shadow: bool = Field(
        default=False,
        description=(
            "评测影子沙箱:仅评测实例(AGENT_EVAL_SHADOW=1)可用;工作区切到影子目录,"
            "生图/记忆/定时/终端等副作用工具回模拟成功回执"
        ),
    )


def _resolved_permission_mode(raw: str | None) -> str | None:
    """permission_mode → 规范标识;省略返回 None(交给 env/默认),认不出拒 400。

    绝不静默回退 default —— "发了"与"生效"必须同义,这是 G-161 的立规依据。
    """
    if raw is None or not raw.strip():
        return None
    from ..core.permission_mode import normalize_permission_mode, permission_mode_error

    mode = normalize_permission_mode(raw)
    if mode is None:
        raise HTTPException(status_code=400, detail=permission_mode_error(raw))
    return mode


def _resolved_axis_resolution(
    sandbox_mode: str | None,
    approval_policy: str | None,
    permission_mode: str | None = None,
    permission_preset: str | None = None,
) -> "_AxisResolution | None":
    """双轴 wire 三输入 → AxisResolution;**两个轴字段都不给时取 config profiles**。

    与 _resolved_permission_mode 同一条规矩:认不出拒 400,绝不静默丢弃。
    区别只在失效形状 —— 双轴允许"只给一轴"(另一轴保持未指定,由上层/全局
    配置决定),而**不允许"给了但认不出"**:后者会把用户明确写的 read-only
    静默降级成"未指定"(方向相反的失真,与 G-161 同型)。

    wire 未携带双轴时(79 号票遗留格,2026-10-25):按裁决器头注的优先级第 2 档
    读 config profiles 的选中档案(core/config_profiles.py,来源设置
    CONFIG_PROFILES/CONFIG_PROFILE)。未配置 / 空档案 / 档位不存在 / 轴值认不出
    ⇒ 返回 None(整段跳过)= 接线前行为;配置面的坏文本不判请求 400 —— 那是
    服务端配置告警,不是调用方请求错。

    返回类型写成 object(避免本模块 import 执行面类型):真正的类型是
    core.permission_axis_gate.AxisResolution,唯一的消费方是 AgentLoopV2。
    """
    if permission_preset is not None:
        # 命名预设与显式双轴同给 = 两个真源;拒绝而不是让后者静默压过前者。
        if not str(permission_preset).strip():
            raise HTTPException(status_code=400, detail="permission_preset 不可为空字符串")
        if sandbox_mode is not None or approval_policy is not None:
            raise HTTPException(
                status_code=400,
                detail="permission_preset 与 sandbox_mode/approval_policy 不能同时给",
            )
        from ..core.permission_axis_gate import resolve_axis_resolution

        res = resolve_axis_resolution(
            preset=permission_preset,
            permission_mode=permission_mode,
        )
        if res is None:
            raise HTTPException(
                status_code=400,
                detail=(
                    "未知或不可选的 permission_preset: %r"
                    "(可选 readOnly / auto / fullAccess;custom 只能推导不能选中)"
                    % (permission_preset,)
                ),
            )
        return res
    if sandbox_mode is None and approval_policy is None:
        from ..core.config_profiles import configured_axis_resolution

        return configured_axis_resolution()
    from ..core.permission_axis_gate import resolve_axis_resolution

    res = resolve_axis_resolution(
        sandbox_mode=sandbox_mode,
        approval_policy=approval_policy,
        permission_mode=permission_mode,
    )
    if res is None:
        raise HTTPException(
            status_code=400,
            detail=(
                "非法权限双轴: sandbox_mode=%r / approval_policy=%r / permission_mode=%r"
                "(取值须取自 @ihui/types 的 SANDBOX_MODES × APPROVAL_POLICIES)"
            )
            % (sandbox_mode, approval_policy, permission_mode),
        )
    return res


def _apply_agent_preset(req: Any) -> Any:
    """把 ``agent_preset`` 展开进请求模型;与显式字段同给一律 400。"""
    preset_name = getattr(req, "agent_preset", None)
    if not preset_name:
        return req
    from ..core.agent_presets import AgentPresetError, expand_agent_preset

    try:
        expanded = expand_agent_preset(
            str(preset_name),
            model=getattr(req, "model", None),
            tools=getattr(req, "tools", None),
            max_iterations=getattr(req, "max_iterations", None),
            permission_preset=getattr(req, "permission_preset", None),
            sandbox_mode=getattr(req, "sandbox_mode", None),
            approval_policy=getattr(req, "approval_policy", None),
        )
    except AgentPresetError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None
    if getattr(req, "permission_mode", None) is not None:
        raise HTTPException(
            status_code=400,
            detail="agent_preset 与显式 permission_mode 互斥,不得同给",
        )
    updates = {
        key: expanded[key]
        for key in ("model", "tools", "max_iterations", "permission_preset")
        if getattr(req, key, None) is None and expanded.get(key) is not None
    }
    return req.model_copy(update=updates)


class AgentResumeRequest(BaseModel):
    """resume agent 请求(checkpoint 断点续跑)。"""

    checkpoint_id: str = Field(..., description="checkpoint id(由 pause/cancel/异常时返回)")
    model: str | None = Field(None, description="指定模型,为空使用默认")
    max_iterations: int | None = Field(None, description="最大迭代次数(续跑上限)")
    tools: list[str] | None = Field(None, description="允许调用的工具名列表")
    # b76-11(2026-09-30):断点续跑重建 runtime 时必须沿用 create 的权限面 —— 此前
    # 本模型没有这个字段,请求里的档位被 Pydantic 静默丢弃(G-161 同型),resume 链
    # 永远走 env 默认档。省略 = 沿用 env 默认(与既有行为逐字同值,不动存量调用方)。
    permission_mode: str | None = Field(
        None,
        description="权限模式:default / acceptEdits / bypassPermissions / plan / manual"
        "(历史别名自动归一;省略沿用 env 默认)",
    )
    # 79 号票遗留格(2026-10-25):与 AgentExecuteRequest 同格的显式双轴。此前 resume
    # 链完全不读双轴,于是 config profiles 的选中档案在续跑时也不生效。两条 resume
    # 出口共用 `_resume_run_from_checkpoint`,字段面必须同形;取值顺序与主执行链
    # 一致:显式双轴优先,两轴都未携带时才由 config profiles 接管
    # (core/config_profiles.py;无档案/坏配置 ⇒ 不介入)。
    sandbox_mode: str | None = Field(
        None,
        description="沙箱轴:read-only / workspace-write / danger-full-access",
    )
    approval_policy: str | None = Field(
        None,
        description="审批轴:untrusted / on-failure / on-request / never",
    )
    permission_preset: str | None = Field(
        None,
        description="命名权限预设:readOnly / auto / fullAccess;与显式双轴互斥",
    )
    agent_preset: str | None = Field(
        None,
        description="Agent 组合预设:general / researcher / coder / reviewer / architect / debugger;与显式 model/tools/max_iterations/权限字段互斥",
    )
    # V3 #84 生产者侧(2026-10-07):与 AgentExecuteRequest 同格 —— 续跑重建的循环
    # 落新 checkpoint 时同样可声明耐久视野(两条 resume 出口共用
    # `_resume_run_from_checkpoint`,字段面必须同形,否则又是第二份漂开的参数表)。
    # 省略 = 不声明 = 重建循环不写耐久键,与现状逐零差异。
    durable_horizon_seconds: int | None = Field(
        None,
        ge=1,
        le=int(DURABLE_HORIZON_MAX_SECONDS),
        description="耐久任务视野声明(秒,1 ~ 7天);续跑重建的循环落盘时携带,省略 = 非耐久",
    )
    # 跨进程续跑:仅当崩溃落在"工具执行中"那一轮且存在无法判定的副作用调用时使用。
    # 409 响应的 blocked[].tool_call_id 是唯一合法键;缺一项则该项继续待确认(再回 409),
    # 不得默认放行。skip/accept 只写真实标记("崩溃后未执行,结果未知"/"已完成但输出丢失"),
    # 绝不伪造工具成功结果。
    resume_confirmations: dict[str, Literal["retry", "skip", "accept", "abort"]] | None = (
        Field(
            None,
            description=(
                "按 tool_call_id 给出的续跑处置:retry=重新执行 / skip=确认未执行并跳过 / "
                "accept=确认已完成(输出丢失)/ abort=放弃本次续跑;省略则对无法判定的"
                "副作用调用返回 HTTP 409 AGENT_RESUME_REQUIRES_CONFIRMATION"
            ),
        )
    )


class MemorySearchRequest(BaseModel):
    """记忆语义搜索请求。"""

    query: str = Field(..., description="搜索查询文本")
    top_k: int = Field(5, description="返回最相关的 N 条")
    session_id: str | None = Field(None, description="限定会话内搜索,为空则跨所有会话")


class ApprovalResponseRequest(BaseModel):
    """工具审批响应请求(2026-08-30 立;D84 2026-09-23 补作用域与原因)。"""

    approval_id: str = Field(..., description="审批请求 id(tool-approval SSE 事件返回)")
    decision: str = Field(..., description="决策: approve=批准 / reject=拒绝(其他值视为拒绝)")
    scope: Literal["once", "session", "always"] = Field(
        "session",
        description=(
            "D84 审批作用域:once=仅本次(不落授权) / session=本会话同键免弹窗(默认,兼容旧客户端) / "
            "always=跨会话同键免弹窗(approval_grants.db 持久行)。授权按 cache_key 精确匹配,不放大到全局。"
        ),
    )
    reason: str | None = Field(
        None,
        max_length=500,
        description="用户附带原因(可选,拒绝理由为主);仅进决策提示/审计,不参与判定。",
    )
    use_safer_alternative: bool = Field(
        False,
        description=(
            "V3 #80:用户勾选'改用 guardian 复核建议的更安全等价路径'。"
            "默认 False=维持原请求(合法出口);True 仅在复核结论存在通过确定性校验的"
            "同工具替代参数时生效(approve 与 reject 共用本字段,拒绝时无意义、被忽略)。"
        ),
    )


class SecurityConfigUpdateRequest(BaseModel):
    """安全配置更新请求(P0-3,2026-09-12 立)。部分更新,未传字段保持不变。"""

    prompt_guard_enabled: bool | None = Field(None, description="提示注入防护总开关")
    prompt_guard_policy: str | None = Field(None, description="注入防护策略: flag|sanitize|refuse")
    exec_policy_mode: str | None = Field(None, description="命令执行策略: enforce|audit|off")
    input_scan_enabled: bool | None = Field(None, description="危险入参扫描总开关")
    pipeline_record_enabled: bool | None = Field(None, description="安全管线步骤录制开关")


@router.get("/agent/command-hooks")
async def get_agent_command_hooks(
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """钩子配置**只读自述**(2026-11-20,第 31 项)。

    配置面此前只有"跑起来才发现没生效"这条观测路径:没建文件 / JSON 写坏 /
    哈希未登记 / 空表,四种结局在运行时都表现为"钩子没跑"。本端点把它们区分开
    (``status`` = not-configured / empty / invalid / untrusted / trusted),
    供前端面板与排障使用;判据单源在 ``core.command_hooks.describe_command_hooks``
    (复用形状解析/信任读取/内容哈希,不另写一套)。

    O19:必须登录 —— 配置路径与结构属进程级信息,匿名可读等于公开运维面。
    展示面有意**不带完整命令行**(只给可执行文件名 + 参数个数),见实现注释。
    """
    from ..core.command_hooks import describe_command_hooks

    return {"code": 0, "message": "ok", "data": describe_command_hooks()}


@router.get("/agent/hook-audit/summary")
async def get_agent_hook_audit_summary(
    session_id: str | None = Query(None, description="按会话过滤;省略 = 全台账累计"),
    max_lines: int = Query(20000, ge=1, le=200000, description="只读尾部 N 行"),
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """钩子审计台账**只读摘要**(2026-11-21 第 41 项)。

    第 39 项把 `hook.run` 落了盘,但只有写入口 —— 排障仍要人肉 tail 5MB 的 JSONL。
    本端点用同一份判据(`core.hook_audit.summarize_hook_audit`)聚合出
    total/ok/timeout/error/均值/峰值,供面板在"本会话内存态累计为 0"(刷新页面、
    重进会话)时回落显示落盘事实。

    边界:台账不存在 ⇒ `available=false` 且计数字段为 0(**不是**"零次运行"),
    前端据此区分"没跑过"与"取不到";只读尾部 `max_lines` 行,`truncated=true`
    表示更早的行未纳入聚合。必须登录 —— 台账含 session_id 与工具名,属运维面。
    """
    from ..core.hook_audit import summarize_hook_audit

    return {
        "code": 0,
        "message": "ok",
        "data": summarize_hook_audit(session_id=session_id, max_lines=max_lines),
    }


@router.get("/agent/security-config")
async def get_agent_security_config(
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """读取**当前调用者生效**的 Agent 安全配置(2026-10-21 起按用户解析)。

    口径 = 进程默认(env `AGENT_SECURITY_*` + PUT 的进程内更新)⊕ 该用户在
    `user_preferences(group='security', key='agentSecurity.*')` 的**显式表态**
    (唯一出口 `agent_security_prefs.resolve_security_config`)。没表过态 ⇒ 逐字段
    等于进程快照 ⇒ 与本次改造前一字不差。

    `data.explicit_by_user` 登记"这五个字段里哪几个是该用户自己定的":读面必须能
    自证"这个档位是谁定的",否则"用户说开关没生效"这件事在两端之间无从判定。

    O19(2026-09-21):补端点级"必须登录"。此前该 router 全靠 JWT 中间件的
    路径白名单把关 —— `.env` 里一条 `/api/agents/` 前缀就把整个执行面(含本端点)
    匿名放行。中间件侧已把 /api/agents 定为"永不可公开",这里再钉一层端点级门槛,
    白名单配错也不会漏。注:本端点只到"登录即可读",更细的管理员档位
    (roleId>=1)属 apps/api 侧的授权模型,ai-service 不重复实现。
    """
    from ..services.agent_security_prefs import (
        get_agent_security_prefs,
        resolve_security_config,
    )

    cfg = await resolve_security_config(current_user)
    prefs = await get_agent_security_prefs(current_user)
    data = cfg.to_dict()
    data["explicit_by_user"] = list(prefs.explicit_fields())
    return {"code": 0, "message": "ok", "data": data}


@router.put("/agent/security-config")
async def update_agent_security_config(
    req: SecurityConfigUpdateRequest,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """更新 Agent 安全配置(P0-3 安全三件套单一事实源)。

    部分更新:仅传入字段被修改;非法值(未知枚举)返回 400;
    进程内生效(不落盘,重启回 env 默认;持久化属后续 P1)。

    O19:必须登录 —— 这是**策略写操作**(可关掉注入防护/命令执行策略),
    匿名可调 = 任何人在全站安全门上拔插销。改动会记日志并带上操作者身份。
    """
    from ..services.security_config import set_security_config

    updates = {k: v for k, v in req.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="无更新字段")
    try:
        cfg = set_security_config(**updates)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    logger.info("Agent 安全配置已更新(user=%s): %s", current_user, cfg.to_dict())
    return {"code": 0, "message": "ok", "data": cfg.to_dict()}


# ---------------------------------------------------------------------------
# 端点
# ---------------------------------------------------------------------------


# 结算"已发生但没(再)写进去"的三态 → 409 说明。键 = `ApprovalOutcome` 的字面值
# (与 approval_generation_cas 的 REASON_* 逐字同形):本模块对执行内核只用函数内
# 延迟导入,故这里收字面量而不是 import 枚举成员,免得把主循环拉进模块导入期。
_APPROVAL_CONFLICT_MESSAGES: dict[str, str] = {
    "already_settled": "该审批已被第一次应答结算(本次未回写任何状态)",
    "superseded": "该审批已换代/已终态,旧弹窗作废,应重新发起审批",
    "snapshot_mismatch": "审批快照与盖章时不一致(决策对象不是当前快照)",
}


@router.post("/agents/approval-response")
async def agent_approval_response(
    req: ApprovalResponseRequest,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """工具审批响应端点(2026-08-30 立;O19 2026-09-21 补端点级属主鉴权)。

    前端审批弹窗点"批准/拒绝"后调用本端点,把用户决策写入审批注册表,
    唤醒 agent_loop_v2 中阻塞等待的高危工具执行协程。
    body: {approval_id, decision: "approve" | "reject"}

    O19 前的缺口:本端点零鉴权 —— 任何拿到 approval_id 的人(或盲猜)都能替他人
    批准高危工具,人工审批门形同虚设。现在决策只在**属主==当前请求者**时写入。

    返回(与 `ApprovalOutcome` 六态一一对应,不再让"未闭环"落到 200):
      200 code=0  accepted=true  → 决策已写入,工具按决策继续/跳过
      404                        → approval_id 不存在(已超时清理或从未发起)
      403                        → 审批存在但属主不符;**以及属主为 None 的审批**
        (由非 HTTP 上下文创建,如引擎线程/直接库调用)。后者刻意不给 HTTP 侧结算:
        无法证明它属于谁,就不能让任何登录用户点头 —— 这类审批只应由其创建通道
        (agent_engine 的 approval.respond)按自己的 principal 回填。
      409                        → 条目存在、属主也符,但**本次没有写进任何东西**:
        `already_settled`(结算名额已被第一次应答取走)/ `superseded`(持章结算
        被路由代锁拒:条目缺失/已终态/换代)/ `snapshot_mismatch`(代际相符但内容
        摘要与盖章时不一致)。三者语义各异故逐码返回 `code`,不并码;写入/结算
        语义本身一字未改 —— 本端点只是在既有只读判定上补一个诚实的 HTTP 形状。
    """
    from ..services.agent_loop_v2 import (
        ApprovalOutcome,
        resolve_approval_for_requester,
    )

    decision = "approve" if req.decision.lower() in ("approve", "allow", "approved") else "reject"
    outcome = resolve_approval_for_requester(
        req.approval_id,
        decision,
        current_user,
        scope=req.scope,
        reason=req.reason,
        # V3 #80:勾选"改用更安全等价路径"随 approve 决策一起写入;True 而复核没有
        # 可执行的同工具替代时会被 _request_approval 忽略(不猜、不放大)。
        accept_alternative=bool(req.use_safer_alternative),
    )
    if outcome is ApprovalOutcome.NOT_FOUND:
        raise HTTPException(status_code=404, detail="approval not found or expired")
    if outcome is ApprovalOutcome.FORBIDDEN:
        raise HTTPException(
            status_code=403, detail="该审批请求不属于当前用户(或无可证明的属主)"
        )
    # G-637 第四态 + G-816004 第五/六态的 HTTP 形状(此前 fall-through 成
    # 200 accepted=true,状态虽未被第二次改写,回执读起来却像改写成功)。
    # 三码各自携带原 code:它们**不是**同一个结论(superseded 要重问,
    # snapshot_mismatch 要丢弃,already_settled 是重复点击),并码会让客户端猜。
    conflict_message = _APPROVAL_CONFLICT_MESSAGES.get(outcome.value)
    if conflict_message is not None:
        raise HTTPException(
            status_code=409,
            detail={"code": outcome.value, "message": conflict_message},
        )
    logger.info(
        "工具审批响应: approval_id=%s decision=%s user=%s",
        req.approval_id,
        decision,
        current_user,
    )
    return {
        "code": 0,
        "message": "ok",
        "data": {"accepted": True, "approval_id": req.approval_id, "decision": decision},
    }


@router.post("/agents/execute")
async def execute_agent(
    req: AgentExecuteRequest,
    request: Request,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """执行 agent(同步返回结果)。

    O19(2026-09-21):必须登录,且把 principal 贯通到执行路径 ——
    ① `user_id` 传给执行器,会话记忆按 P1-6 复合 key(memory:{user}:{sid})读写,
       本端点与 GET /agents/sessions* 的隔离口径一致;
    ② run 期间把 session→user 登记进 run_ownership,供事件流按属主过滤,run 结束即释放。

    D144③(2026-09-29 归一):执行内核改指 **AgentLoopV2**,与 execute/stream 共用
    `_new_v2_loop` 这一份构造 —— 此前本端点**无条件**调用 V1 的 `agent_executor.run`,
    于是"同一个 agent 有两种跑法"由入口决定而不是由部署档位决定:V1 从不构造 V2,
    所以 G-161 的审批门、V3 #55 的压缩上限、V3 #65 的 checkpoint/暂停控制面在这里
    全部缺席。V1 只保留为**显式**回退档(env `AGENT_EXECUTOR=v1|legacy|langgraph`),
    灰度出口一字未改;响应键集逐字不变(见 `_v2_result_to_execute_payload`)。

    本次(2026-11-09 非流式审批投递通道):审批投递通道已接进本端点 —— 带
    `session_id` 时审批条目以 thread_id=session_id 登记,可由
    `GET /api/agent/decisions/pending?session_id=…` 取件、
    `POST /api/agents/approval-response` 回执。因此权限档/审批轴的 400 判据
    收窄为**只拒"没有投递地址"的请求**(见下方 delivery_address),有地址即放行。
    """
    req = _apply_agent_preset(req)
    owned: list[str] = []
    # G-161:本端点过去走的是已弃用的单轮执行器(AgentExecutor),它从不构造 AgentLoopV2,
    # 因此权限档在此**无法生效**。此前 permission_mode 字段干脆不存在 → 被静默丢弃,
    # 客户端以为自己设了 bypassPermissions。宁可拒 400,也不允许"发了≠生效"。
    # D144③ 归一后本端点已接上 V2 内核,拒答的判据随之从"有没有通道"收窄为
    # **"有没有可寻址的回执地址"**:V2 的审批条目以 thread_id=session_id 登记
    # (D193 收件箱按它收窄,`GET /api/agent/decisions/pending?session_id=…` 才取得到),
    # 用户决策经 `POST /api/agents/approval-response` 回执。没有 session_id ⇒
    # 审批窗口内没有任何可寻址的回执出口 ⇒ 仍是"发了≠生效",继续拒 400;有则放行。
    # 地址判据只有一条:**strip 后非空**(空串/空白等于没给)。
    resolved_mode = _resolved_permission_mode(req.permission_mode)
    delivery_address = (req.session_id or "").strip()
    if resolved_mode is not None and resolved_mode != "default" and not delivery_address:
        raise HTTPException(
            status_code=400,
            detail=(
                "permissionMode=%s 需要 session_id 作为审批投递地址(thread_id=session_id),"
                "否则审批窗口内无法回执"
            )
            % resolved_mode,
        )
    # 79 号票(2026-10-18 立):双轴的**审批轴**同一条规矩,且只针对一档 ——
    # approval_policy=untrusted 是双轴里唯一会产出 REQUIRE_APPROVAL 的档。
    # 沙箱轴**不拒**:read-only 只产出 FORBID(直接拒绝,不需要人在场),
    # 在本端点同样成立且语义完整。缺地址时失效方向一律是拒绝,不是放行。
    if (req.approval_policy or "").strip().lower() == "untrusted" and not delivery_address:
        raise HTTPException(
            status_code=400,
            detail=(
                "approvalPolicy=untrusted 需要 session_id 作为审批投递地址(thread_id=session_id),"
                "否则审批窗口内无法回执"
            ),
        )
    # 同一条"发了≠生效就不许发"的规矩(§8 第 3 步):独立校验闸门只接在流式端点上,
    # 因为它是唯一留下 iterations 当机器事实入口的执行路径。此处若不拒,声明了
    # hard_criteria 的调用方会拿到一个"从没被校验过却写着 success"的结果 —— 那正是
    # 本票要堵的 fail-open,不能因为走了另一个入口就又开了。
    if req.hard_criteria:
        raise HTTPException(
            status_code=400,
            detail=(
                "hard_criteria 仅在 POST /agents/execute/stream 生效"
                "(独立校验闸门未接在非流式端点上,单轮响应不产出可取证的工具调用记录)"
            ),
        )
    if req.session_id:
        record_ownership(req.session_id, current_user)
        owned.append(req.session_id)

    # 2026-12-17(P0-1 评测影子沙箱):进程级开关未开 ⇒ 请求级 eval_shadow 一律 400,
    # 绝不放行;开启时工作区根在 _new_v2_loop / loop.run 的 await 链内切到影子目录。
    _shadow_ws = ""
    if req.eval_shadow:
        from ..core import eval_shadow as _eval_shadow_mod

        if not _eval_shadow_mod.env_enabled():
            raise HTTPException(
                status_code=400,
                detail="eval_shadow 仅在评测实例可用(需进程 env AGENT_EVAL_SHADOW=1)",
            )
        _shadow_ws = _eval_shadow_mod.env_workspace()
        if not _shadow_ws:
            raise HTTPException(
                status_code=400,
                detail="评测实例未配置 AGENT_EVAL_SHADOW_WORKSPACE(影子工作区目录)",
            )
        os.makedirs(_shadow_ws, exist_ok=True)

    if _is_loop_v2_enabled():
        # D144③ 主路径:与 execute/stream 同一份构造、同一个 run 控制面登记口径
        # (owner 取令牌主体 current_user,不是 req.session_id 之类的自报值)。
        session_id = req.session_id or f"session-{asyncio.get_running_loop().time()}"
        if session_id not in owned:
            record_ownership(session_id, current_user)
            owned.append(session_id)
        registered = False
        _shadow_tokens = None
        if req.eval_shadow:
            from ..core import eval_shadow as _eval_shadow_mod

            _shadow_tokens = _eval_shadow_mod.activate(_shadow_ws)
        try:
            loop = await _new_v2_loop(
                model=req.model,
                task_text=req.goal,
                tools=req.tools,
                max_iterations=req.max_iterations,
                session_id=session_id,
                current_user=current_user,
                user_role=resolve_request_role_id(request),
                permission_mode=resolved_mode,
                # 79 号票:双轴经唯一构造入口传入(与 permission_mode 同位置)。
                axis_resolution=_resolved_axis_resolution(
                    req.sandbox_mode,
                    req.approval_policy,
                    req.permission_mode,
                    permission_preset=req.permission_preset,
                ),
                # V3 #84 生产者侧:耐久视野声明透传(省略 = None = 非耐久,零差异)。
                durable_horizon_seconds=req.durable_horizon_seconds,
                # 2026-12-17 根治:非流式 execute 无实时提问通道,必须摘掉
                # ask_user_question,让模型直接用带问号的文字向用户确认。
                interactive_user=False,
            )
            registration = await register_run(
                session_id, owner_user_id=current_user, loop=loop
            )
            # AIS-005:同会话已有未终态的 run 时不得覆盖登记(覆盖会让原 run 失去控制面
            # 载体);本轮仍按既有语义继续执行,只是不接管 pause/resume 的登记面。
            registered = registration not in (
                RunRegistration.REUSED,
                RunRegistration.CONFLICT,
            )
            if not registered:
                logger.warning(
                    "同会话已有在飞 run,本次不接管控制面登记:session=%s user=%s outcome=%s",
                    session_id,
                    current_user,
                    registration,
                )
            v2_result = await loop.run([{"role": "user", "content": req.goal}])
        finally:
            if _shadow_tokens is not None:
                from ..core import eval_shadow as _eval_shadow_mod

                _eval_shadow_mod.reset(_shadow_tokens)
            if registered:
                await detach_run(session_id, owner_user_id=current_user)
            for sid in owned:
                release_ownership(sid)
        return _v2_result_to_execute_payload(session_id, v2_result)

    try:
        result = await agent_executor.run(
            goal=req.goal,
            session_id=req.session_id,
            model=req.model,
            max_iterations=req.max_iterations,
            tools=req.tools,
            user_id=current_user,
            # V3 #47 第二格:admin 专属工具的判定需要调用者角色;不传则一律按 0 处理,
            # 管理员经 V1 回退档也永远拿不到 admin 工具(与流式分支 1613 行同源)。
            user_role=resolve_request_role_id(request),
            repo_name=req.repo_name,
        )
        # 未显式传 session_id 时由执行器生成,补登记(此后同进程订阅者可判定属主)
        # 刻意不叫 `sid`:上面 v2 分支的 `for sid in owned` 已把该名字钉成 str,
        # 而复用同名会让 mypy 报"Any|None 赋给 str"——那是名字重叠的假冲突,不是缺陷。
        produced_sid = result.get("session_id")
        if isinstance(produced_sid, str) and produced_sid and produced_sid not in owned:
            record_ownership(produced_sid, current_user)
            owned.append(produced_sid)
        return result
    finally:
        for sid in owned:
            release_ownership(sid)


def _format_sse(event_id: str, event: dict[str, Any]) -> str:
    """格式化 SSE 事件(含 id + event + data 三行)。

    event 字段取自 payload 的 type,客户端可用 addEventListener 分发。

    D174/R3:任务流的帧此前**不带**帧级 traceId —— 注入点在 llm 的路由里,而这里是第二条
    拼帧路径。两处各写一遍迟早漂开,所以注入逻辑已提到 `core/sse_frames.py`,两条流共用一份
    (症状不是报错,是"主对话流的帧能对上对账键、任务流的帧对不上")。
    """
    event_type = event.get("type", SSE_MESSAGE)
    framed = with_frame_trace_id(event_type, event)
    return f"id: {event_id}\nevent: {event_type}\ndata: {json.dumps(framed, ensure_ascii=False)}\n\n"


@router.post("/agents/execute/stream")
async def execute_agent_stream(
    req: AgentExecuteRequest,
    request: Request,
    current_user: str = Depends(require_request_user_id),
) -> StreamingResponse:
    """流式执行 agent,通过 SSE 返回增量结果,支持断线重连重放。

    执行器(D6 第 1 步 2026-09-19 归一):AgentLoopV2 为唯一执行事实源——
    真流式(后台 run task + hook_engine 订阅转发),含完整 ReAct + checkpoint。
    原「LangGraph 工作流 → v1 run_stream」双兜底死分支已删除;显式关闭 v2
    (env AGENT_EXECUTOR≠loop_v2)时返回 EXECUTOR_DISABLED 错误帧,不再静默降级。

    断线重连机制:
    - 每个事件携带 id 字段,客户端重连时发送 Last-Event-ID header
    - 服务端通过 sse_buffer 缓冲事件:每 task 有双上限(500 条 / 1 MiB,溢出丢最旧并计数)
      与两条到期锚点(空闲 5 分钟 TTL + 首事件起 30 分钟存活上限)
    - 重连时按三态判定(hit / not_resumable / unknown_task):只有锚点仍在缓冲内才重放其后的
      事件;锚点不可用时**不重放历史**,结论与丢弃条数一并写进 start 帧的 `resume` 块,
      客户端改走会话快照 GET /api/agents/sessions/{session_id}/messages 重建界面
    - 所有事件使用 SSE event: 字段(取自 payload type),客户端可 addEventListener 分发
    """
    req = _apply_agent_preset(req)
    last_event_id = request.headers.get("last-event-id")
    # 硬性指标的声明层面校验放在**开始流式之前**:声明不合法是请求错(422),
    # 不该以一个 SSE 错误帧的形式让客户端在流里猜。校验口径复用 gate 的 validate_specs,
    # 不在端点里再抄一份"重复 id 怎么判"。
    if req.hard_criteria is not None:
        try:
            validate_specs([c.to_spec() for c in req.hard_criteria])
        except GoalCriterionSpecError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    async def event_generator() -> AsyncIterator[str]:
        task_id = f"task-{asyncio.get_running_loop().time()}"
        # O19:本次 run 登记进 run_ownership 的会话标识,finally 统一释放(防泄漏)
        owned_sessions: list[str] = []
        # V3 #65:登记进 run 控制面(agent_run_control)的会话标识,与上面同生命周期
        registered_sessions: list[str] = []
        # AIS-005:后台 run 句柄必须在 finally 可见 —— 断线时只有生成器被 aclose,
        # 不取消 run_task 的话 LLM/工具会在后台继续执行(改文件、发消息、耗额度),
        # 客户端重连再起一轮即同会话双跑。
        run_task: asyncio.Task[Any] | None = None

        # 断线重连: 先按**三态**判定续传(2026-09-27 修;病灶全文见 core/sse_buffer.py 头注)
        #   hit            ⇒ 锚点在缓冲内,只发其后的事件(与旧行为一致)
        #   not_resumable  ⇒ 锚点已被缓冲上限丢弃 / 不属于本 task。**一帧历史都不发** ——
        #                    旧实现在这里"返回全部(保守策略)",于是客户端按 id 追加就
        #                    出现"会话内容翻倍",而它自己的 docstring 承诺的恰恰是返回空
        #   unknown_task   ⇒ task 不存在或已到期(与旧行为一致:接着开一次新 run)
        # 三态结论一律随 start 帧的 `resume` 块回给客户端,不可续传时同时给出重取快照的
        # 出口 —— 让客户端知道"这次没给你历史是因为给不了",而不是让它以为拿到的是全量。
        resume: dict[str, Any] | None = None
        if last_event_id:
            # 从 last_event_id 所在的 task 提取(格式 task_id-seq)
            replay_task_id = last_event_id.rsplit("-", 1)[0] if "-" in last_event_id else task_id
            outcome = sse_buffer.replay_outcome(replay_task_id, last_event_id)
            resume = {
                "status": outcome.status,
                "replayed_events": len(outcome.events) if outcome.resumable else 0,
                # 该 task 至今被上限丢弃的累计条数 —— 少了多少必须说,静默变短等于伪造完整性
                "dropped_events": outcome.dropped,
                "reason": outcome.reason,
                # 回退通道(客户端用法):status 非 hit 时**不要**期待补齐历史,改为
                # 按 session_id 重取已落库的消息快照(GET /api/agents/sessions/{id}/messages)
                # 重建界面,再接本条流的实时事件;长 run 的断点续跑走 checkpoint
                # (POST /api/agents/execute/resume),不是走 SSE 内存缓冲。
                "snapshot_endpoint": (
                    f"/api/agents/sessions/{req.session_id}/messages" if req.session_id else None
                ),
            }
            if outcome.status == REPLAY_HIT:
                for item in outcome.events:
                    yield _format_sse(item["id"], item["event"])
                # 如果有重放事件且最后一个事件是 done/error,直接结束
                if outcome.events and outcome.events[-1]["event"].get("type") in (SSE_DONE, SSE_ERROR):
                    return
            else:
                logger.warning(
                    "SSE 续传不可用(status=%s): last_event_id=%s task=%s dropped=%d reason=%s",
                    outcome.status,
                    last_event_id,
                    replay_task_id,
                    outcome.dropped,
                    outcome.reason,
                )
            # 本次新 run 自己若发生溢出,当前读数是 0(还没写),它会在**下一次重连**的
            # resume.dropped_events 里现形 —— 丢弃数按 task 累计,不靠单条流的生命周期。

        try:
            # 发送开始事件(携带 resume_from 供客户端判断是否为重连;resume 块带三态续传结论)
            start_event: dict[str, Any] = {
                "type": SSE_START,
                "task_id": task_id,
                "session_id": req.session_id,
                "resume_from": last_event_id,
            }
            if resume is not None:
                start_event["resume"] = resume
            eid = sse_buffer.append(task_id, start_event)
            yield _format_sse(eid, start_event)

            # D1047(机主 2026-10-10 拍板口径 A;agent 任务流侧 2026-10-13 先行):
            # 重连时重放**仍待决**的审批弹窗。病灶(D131 取证①):续传按游标只补
            # "锚点之后",而审批帧几乎总在锚点之前 ⇒ 断线窗口里"已下发未应答"的
            # 弹窗丢失,用户重连后既看不到弹窗也答不了,工具只能在服务端超时默认拒。
            # 修法:显式查待决注册表(agent_loop_v2._approval_registry,thread_id 即
            # 发起流的 session_id,属主精确相等与审批结算同一判据),把仍待决条目以
            # 同形 tool-approval 帧重发给本连接(replay:true 标记,前端按 approvalId
            # 幂等渲染)。已决条目不重放(二次弹窗=副作用);旧 run 已死/已超时 ⇒ 条目
            # 已被 finally pop,天然缺席;session_id 缺省的连接无可过滤键,不重放。
            # D690(方案 A,2026-10-22)收两笔:
            # ① 闸从"带续传游标"放宽到"有会话键"——游标是客户端内存变量(刷新即失),
            #    而待决条目活过页面刷新;原闸把"刷新后恢复会话"这一形态挡在门外,弹窗
            #    照样丢。放宽不扩权:取数侧仍是 session_id 精确相等 ∧ 属主精确相等 ∧
            #    仍待决三道 fail-closed 闸,纯只读 ⇒ 每次订阅至多一帧、前端按
            #    approvalId 幂等渲染,重连 N 次不新增条目也不产生第二次执行。
            # ② 主对话流(llm.py::_approval_sessions)那一半**已落地**(同票:
            #    `_approval_replay_frames`);它的僵尸 run 顾虑由网关"等新生流首字节
            #    到达再 abort 原上游"解掉(见 apps/api/src/routes/ai-chat-stream.ts 的
            #    会话复用臂),故本条不再写"须与 sse_contract 同批"的旧出路。
            if req.session_id:
                from ..services.agent_loop_v2 import pending_approval_replays

                for _replay in pending_approval_replays(
                    session_id=req.session_id, owner_user_id=current_user
                ):
                    _frame: dict[str, Any] = {"type": "tool-approval", **_replay, "replay": True}
                    _eid = sse_buffer.append(task_id, _frame)
                    yield _format_sse(_eid, _frame)

            # 2026-11-17(AskUserQuestion 重连重放):与上面审批重放同一条纪律 ——
            # 闸是"有会话键"而不是"带游标"(刷新即失),取数三道 fail-closed:
            # 会话精确相等 ∧ 属主精确相等 ∧ 仍 pending(判据住在 ask_user_question,
            # 与 resolve_question 的归属判定同一份,不在这里另写);纯只读 ⇒ 每次订阅
            # 至多一帧/问,前端按 questionId 幂等渲染,重连 N 次不新增卡片、不产生
            # 第二次结算。已决条目不重放(二次弹窗=副作用)。
            if req.session_id:
                from ..services.ask_user_question import pending_question_frames

                for _q_frame in pending_question_frames(req.session_id, current_user):
                    _qeid = sse_buffer.append(task_id, _q_frame)
                    yield _format_sse(_qeid, _q_frame)

            # L5-10(2026-08-12):AgentLoopV2 执行器(env AGENT_EXECUTOR=loop_v2 启用)。
            # 重试/错误分类/元学习/事件总线,SSE 事件经 hook_engine 订阅器按 session 过滤。
            if _is_loop_v2_enabled():
                from ..services.hook_engine import hook_engine

                session_id = req.session_id or f"session-{asyncio.get_running_loop().time()}"

                # V3 #47 第二格(2026-09-26):角色必须过桥。此前本端点从不读
                # request.state.role_id ⇒ `_build_loop_v2_tools` 与 call_tool 都按默认 0
                # 走,admin 在主执行链上永远拿不到 `_ADMIN_ONLY_TOOLS` 里的能力;
                # 而引擎自带工具连矩阵都不经过 —— 两头同时错。取不到角色 = 0 = 普通用户。
                user_role = resolve_request_role_id(request)
                # D144③(2026-09-29):构造参数表从本处**移出**到 `_new_v2_loop`,
                # 与非流式 execute、断点续跑三处共用一份 —— 逐参数取值一字未改。
                loop = await _new_v2_loop(
                    model=req.model,
                    task_text=req.goal,
                    tools=req.tools,
                    max_iterations=req.max_iterations,
                    session_id=session_id,
                    current_user=current_user,
                    user_role=user_role,
                    permission_mode=_resolved_permission_mode(req.permission_mode),
                    # 79 号票:双轴经唯一构造入口传入(流式端点有审批投递通道,
                    # 故这里是双轴唯一真正能生效的入口)。
                    axis_resolution=_resolved_axis_resolution(
                        req.sandbox_mode, req.approval_policy, req.permission_mode
                    ),
                    # V3 #84 生产者侧:耐久视野声明透传(省略 = None = 非耐久,零差异)。
                    durable_horizon_seconds=req.durable_horizon_seconds,
                    # 流式端点有 SSE question/question-resolved 上行通道,保留实时提问。
                    interactive_user=True,
                )
                # V3 #65(2026-09-28):把这枚在飞循环登记进 run 控制面,`pause()` 从此
                # 才有人能够得着 —— 此前 loop 实例是生成器的局部变量,HTTP 面无任何
                # session→loop 索引,所以 loop_v2 里那个 `pause()` 是零调用方的死代码。
                # owner 取的是令牌主体 current_user,不是 req.session_id 之类的自报值。
                registration = await register_run(
                    session_id, owner_user_id=current_user, loop=loop
                )
                if registration in (RunRegistration.REUSED, RunRegistration.CONFLICT):
                    # AIS-005:同会话已有一个未终态的 run。此时既不能覆盖它的登记
                    # (原 run 会失去暂停/续跑载体),也不能再起第二轮(双跑双写)。
                    # 拒绝本轮并显式告知客户端,让它稍后重试而不是以为任务已接单。
                    logger.warning(
                        "同会话在途冲突,拒绝本轮流:session=%s user=%s outcome=%s",
                        session_id,
                        current_user,
                        registration,
                    )
                    busy_event: dict[str, Any] = {
                        "type": SSE_ERROR,
                        "task_id": task_id,
                        "session_id": session_id,
                        "message": "该会话已有一个执行中的任务,本次请求未启动(请稍后重试)",
                        "errorCode": "SESSION_BUSY",
                    }
                    busy_eid = sse_buffer.append(task_id, busy_event)
                    yield _format_sse(busy_eid, busy_event)
                    return
                # O19:登记属主,供 tasks/stream 与 /agents/{id}/stream 做事件级属主过滤。
                # 放在登记成功之后:被拒的连接不得覆盖/释放在飞 run 的属主记录。
                record_ownership(session_id, current_user)
                owned_sessions.append(session_id)
                registered_sessions.append(session_id)
                # 订阅事件 → SSE(统一订阅集合 agent_events.AGENT_SUBSCRIBE_EVENTS,
                # 补齐 thinking.delta/plan.step/session.end/permission.mode,
                # 只转发本 session 的 hook 事件)
                subs: dict[str, asyncio.Queue[Any]] = {}
                for evt in AGENT_SUBSCRIBE_EVENTS:
                    subs[evt] = hook_engine.subscribe(evt)
                try:
                    # L5-10 打磨(2026-08-12):run() 与事件转发并发——
                    # 此前 run() 完成后才消费队列(3s 窗口),SSE 不实时;
                    # 现 run 在后台任务执行,主流程边跑边转发(真流式)。
                    run_task = asyncio.create_task(
                        loop.run([{"role": "user", "content": req.goal}])
                    )
                    while not run_task.done() or any(
                        not q.empty() for q in subs.values()
                    ):
                        drained = False
                        for evt, q in subs.items():
                            try:
                                payload = q.get_nowait()
                            except asyncio.QueueEmpty:
                                continue
                            drained = True
                            # thinking.delta/plan.step 以 run_id(=session_id)承载,无 session_id 键
                            if (payload.get("session_id") or payload.get("run_id")) not in (session_id, ""):
                                continue
                            sse_evt = {
                                "type": map_hook_event_to_sse(evt),
                                "session_id": session_id,
                                "payload": payload,
                            }
                            eid2 = sse_buffer.append(task_id, sse_evt)
                            yield _format_sse(eid2, sse_evt)
                        if not drained:
                            if run_task.done():
                                break
                            await asyncio.sleep(0.05)
                    result = run_task.result()
                    # ── AGENTS.md §8 第 3 步的调用点(2026-09-25 立)────────────────
                    # 循环在"LLM 不再发 tool_calls"那一轮就返回 success=True
                    # (agent_loop_v2.py:3574-3586) —— 那正是 §8 禁止的"模型自评 yes"。
                    # 声明了硬性指标时,达成宣告必须先过独立校验轮:闸门只允许把
                    # True 收成 False,任何"未判定"都不构成通过。异常同样 fail-closed
                    # (闸门内部已收敛,这里再兜一层防止 done 帧整个丢掉)。
                    verification_payload: dict[str, Any] | None = None
                    frame_success = result.success
                    frame_stop_reason = result.stop_reason
                    if req.hard_criteria:
                        try:
                            decision = await gate_goal_completion(
                                session_id=session_id,
                                specs=[c.to_spec() for c in req.hard_criteria],
                                iterations=result.iterations,
                                final_response=result.final_response,
                                executor_model=req.model,
                                loop_success=result.success,
                                loop_stop_reason=result.stop_reason,
                            )
                        except Exception as exc:  # noqa: BLE001 - 判不了就等于没达成
                            logger.exception("goal 独立校验闸门调用失败(按未判定处理)")
                            frame_success = False
                            frame_stop_reason = STOP_VERIFICATION_UNDETERMINED
                            verification_payload = {
                                "status": "not_run",
                                "goal_status": "undetermined",
                                "treat_as_complete": False,
                                "criteria": [],
                                "independent_request_made": False,
                                "judge_model": None,
                                "unavailable_reason": (
                                    f"独立校验闸门调用失败: {type(exc).__name__}: {exc}"
                                ),
                                "independence_warnings": [],
                                "consecutive_failures": 0,
                                "max_consecutive_failures": 0,
                            }
                        else:
                            skip_apply = False
                            if _should_goal_rerun(result, decision) and not getattr(
                                loop, "_cancel_requested", False
                            ):
                                # 2026-11-14(遵循统一工程规范):
                                # 续跑不能只复读原始目标 —— 必须带轮次、事实来源与证据收口纪律,
                                # 否则模型会把"上一轮说过了"当成"这一轮做完了"。
                                _round_state = getattr(decision, "round_state", None)
                                _round_no = int(getattr(_round_state, "rounds", 0) or 0) + 1
                                result = await loop.run(
                                    [
                                        {
                                            "role": "user",
                                            "content": render_goal_round_prompt(
                                                req.goal, _round_no
                                            ),
                                        }
                                    ]
                                )
                                frame_success = result.success
                                frame_stop_reason = result.stop_reason
                                for evt, q in subs.items():
                                    while True:
                                        try:
                                            payload = q.get_nowait()
                                        except asyncio.QueueEmpty:
                                            break
                                        if (
                                            payload.get("session_id") or payload.get("run_id")
                                        ) not in (session_id, ""):
                                            continue
                                        sse_evt = {
                                            "type": map_hook_event_to_sse(evt),
                                            "session_id": session_id,
                                            "payload": payload,
                                        }
                                        eid_extra = sse_buffer.append(task_id, sse_evt)
                                        yield _format_sse(eid_extra, sse_evt)
                                try:
                                    decision = await gate_goal_completion(
                                        session_id=session_id,
                                        specs=[c.to_spec() for c in req.hard_criteria],
                                        iterations=result.iterations,
                                        final_response=result.final_response,
                                        executor_model=req.model,
                                        loop_success=result.success,
                                        loop_stop_reason=result.stop_reason,
                                    )
                                except Exception as exc:  # noqa: BLE001 - 判不了就等于没达成
                                    logger.exception("goal 独立校验闸门调用失败(按未判定处理)")
                                    frame_success = False
                                    frame_stop_reason = STOP_VERIFICATION_UNDETERMINED
                                    verification_payload = {
                                        "status": "not_run",
                                        "goal_status": "undetermined",
                                        "treat_as_complete": False,
                                        "criteria": [],
                                        "independent_request_made": False,
                                        "judge_model": None,
                                        "unavailable_reason": (
                                            f"独立校验闸门调用失败: {type(exc).__name__}: {exc}"
                                        ),
                                        "independence_warnings": [],
                                        "consecutive_failures": 0,
                                        "max_consecutive_failures": 0,
                                    }
                                    skip_apply = True
                            if not skip_apply:
                                verification_payload = (
                                    dict(decision.payload) if decision.payload else None
                                )
                                if not decision.allowed_complete:
                                    frame_success = False
                                    if decision.stop_reason:
                                        frame_stop_reason = decision.stop_reason
                    # G-815977 回合终态值域闭合判据:done 帧的 stop_reason 只允许封闭集
                    # 内的档位(上游 turn-machine.transition() 对非法相位 throw 的同构
                    # 落点)。今天全部生产者的取值都在集内 ⇒ 逐零差异;未来任何一处直接
                    # 写裸字面量而不先登记,在此抛错点名,而不是静默放行第 4 份档位。
                    frame_stop_reason = ensure_turn_stop_reason(frame_stop_reason)
                    # §30(2026-10-31):done 帧带出「失败结局 + 停摆位置」。输入只取**类型化**
                    # 信号 —— 倒着找最后一个真的带 error_type 的工具结果(那是循环里唯一
                    # 一处会显式盖章的失败族);找不到就交 None,判定模块据此记 undetermined,
                    # 绝不拿 result.error 的中文散文去猜档(§禁止文本判流程)。
                    _last_error_family: str | None = None
                    for _iter in reversed(list(getattr(result, "iterations", None) or [])):
                        for _tr in reversed(list(getattr(_iter, "tool_results", None) or [])):
                            _et = getattr(_tr, "error_type", None)
                            if isinstance(_et, str) and _et:
                                _last_error_family = _et
                                break
                        if _last_error_family is not None:
                            break
                    _failure_keys = _failure_signal(
                        success=frame_success,
                        last_error_family=_last_error_family,
                    )
                    # 批次 3(2026-11-06):预算硬停终态帧 —— 原先 agent 循环中途
                    # 超限只把 stop_reason=budget_exceeded 塞进 done,端上无法区分
                    # "任务失败"与"预算护栏主动停下"。命名帧 event: budget,level=stopped,
                    # 网关据 reasonCode 落库、前端出一句话说明;正式 done 帧仍照发,
                    # 两帧顺序为 budget 在 done 之前(终态原因先交代)。
                    if frame_stop_reason == "budget_exceeded":
                        _budget_raw = getattr(result, "budget", None)
                        _budget_info: dict[str, Any] = (
                            _budget_raw if isinstance(_budget_raw, dict) else {}
                        )
                        _bd_code = str(_budget_info.get("reason_code") or "")
                        if not _bd_code:
                            # 兼容旧构造点(尚未写 reason_code 的 budget 摘要):
                            # 从 error 散文归一,绝不下发空码。
                            _bd_code = normalize_budget_reason(
                                str(getattr(result, "error", "") or "")
                            )
                        _bd_scope = str(
                            _budget_info.get("scope") or scope_for_budget_reason(_bd_code)
                        )
                        _bd_pct = _budget_info.get("usage_percent")
                        budget_evt: dict[str, Any] = {
                            "type": "budget",
                            "level": "stopped",
                            "task_id": task_id,
                            "session_id": session_id,
                            "reasonCode": _bd_code,
                            "scope": _bd_scope,
                        }
                        if isinstance(_budget_info.get("pillar"), str):
                            budget_evt["pillar"] = _budget_info["pillar"]
                        if isinstance(_bd_pct, (int, float)) and not isinstance(_bd_pct, bool):
                            # governor 内部是**比率**(1.0 = 100%);契约这一格是 0~100
                            # 百分数(可 >100),换算只在这一处,不在网关再乘。
                            budget_evt["usagePercent"] = round(float(_bd_pct) * 100.0, 2)
                        if isinstance(_budget_info.get("remaining_tokens"), int):
                            budget_evt["remainingTokens"] = _budget_info["remaining_tokens"]
                        if isinstance(_budget_info.get("stopped_at_iteration"), int):
                            budget_evt["stoppedAtIteration"] = _budget_info[
                                "stopped_at_iteration"
                            ]
                        eid_budget = sse_buffer.append(task_id, budget_evt)
                        yield _format_sse(eid_budget, budget_evt)
                    # 结果事件(唯一 done,含 success/stop_reason/output)
                    # 2026-09-17 修复:去掉 [:2000] 截断——长回复被静默截断,
                    # 前端拿不到完整 final_response;SSE 行大小由网关层保证。
                    result_evt = {
                        "type": SSE_DONE,
                        "task_id": task_id,
                        "session_id": session_id,
                        "success": frame_success,
                        "stop_reason": frame_stop_reason,
                        # 失败结局二分 + 停摆位置(词表封闭集;成功回合两键为 null,
                        # 判不出为 "undetermined" —— 消费方不得把它读成"重试没用")。
                        "failure_outcome": _failure_keys["failure_outcome"],
                        "stall_stage": _failure_keys["stall_stage"],
                        "output": getattr(result, "final_response", ""),
                        # W9#7(2026-09-18):done 回传 checkpoint_id —— 前端无需再
                        # 二次查询 /checkpoints 即可定位可回滚点(paused/cancelled/
                        # 异常中断时 AgentLoopResult 均携带;正常完成通常为 None)
                        "checkpoint_id": getattr(result, "checkpoint_id", None),
                        # §8 第 3 步:校验结论必须到人,不得只进日志。None = 本次未启用
                        # 独立校验(非 goal 模式);启用时逐条 verdict + reason 都在这里,
                        # 前端按 goal_status 渲染 goal 状态行即可。
                        "verification": verification_payload,
                        "goal_status": (
                            verification_payload.get("goal_status")
                            if verification_payload
                            else None
                        ),
                    }
                    eid3 = sse_buffer.append(task_id, result_evt)
                    yield _format_sse(eid3, result_evt)
                finally:
                    for evt, q in subs.items():
                        hook_engine.unsubscribe(evt, q)
                return

            # D6 第 1 步(2026-09-19 立):后端栈归一——langgraph fallback 与 v1 兜底已删除。
            # agent_loop_v2 为唯一执行事实源(审计报告 outputs/AI能力深度对齐分析报告-2026-09-19.md):
            # 原「LangGraph 工作流 → v1 run_stream 降级」双兜底为死分支(langgraph_service 仅剩
            # 此处与 a2a_service 两处运行时消费),统一收敛到 AgentLoopV2。
            # 显式关闭 v2(env AGENT_EXECUTOR≠loop_v2)时返回错误帧,不再静默降级到旧引擎
            # (SSE 事件序列契约不变:错误帧与 done/error 语义一致,Last-Event-ID 重放兼容)。
            else:
                err_event = {
                    "type": SSE_ERROR,
                    "task_id": task_id,
                    "message": "agent executor disabled: AgentLoopV2 is the only supported executor (set AGENT_EXECUTOR=loop_v2)",
                    "errorCode": "EXECUTOR_DISABLED",
                }
                eid = sse_buffer.append(task_id, err_event)
                yield _format_sse(eid, err_event)

            # 发送结束事件
            done_event = {"type": SSE_DONE, "task_id": task_id}
            eid = sse_buffer.append(task_id, done_event)
            yield _format_sse(eid, done_event)
        except Exception as e:
            err_event = {"type": SSE_ERROR, "message": str(e)}
            eid = sse_buffer.append(task_id, err_event)
            yield _format_sse(eid, err_event)
        finally:
            # AIS-005:断开/收尾都必须收敛后台 run。取消后 await 等它真正退出
            # (return_exceptions 吃掉 CancelledError),避免取消信号滞后到
            # detach_run 之后还在跑的窗口。
            if run_task is not None and not run_task.done():
                run_task.cancel()
                await asyncio.gather(run_task, return_exceptions=True)
            # AIS-005:收尾**不再**立即 clear(task_id)。缓冲原本的语义就是"任务结束后
            # 仍有空闲 TTL 秒的重放窗口"(SSEEventBuffer.ttl_seconds,见 core/sse_buffer.py
            # 的 _cleanup:空闲 TTL + 存活上限两条锚点),而收尾一 clear 就把该窗口事实上
            # 关死:断线重连带旧 Last-Event-ID 只能判 UNKNOWN_TASK,客户端拿不到
            # done/usage/error 终态,还会按新 task_id 再起一轮(同会话双跑)。
            # 内存不靠这里回收:单 task 双上限(500 条 / 1 MiB)+ TTL/存活上限本就兜底,
            # 且清理是惰性的 —— 不引入新定时器。
            # V3 #65:解绑控制面里的 loop 引用。paused 记录**故意保留**
            # (detach_run 内部判定):流式作用域一退出,run_ownership 就被下面释放,
            # 若把暂停记录一并删掉,resume 就失去进程内属主依据、只能退回持久层。
            for sid in registered_sessions:
                await detach_run(sid, owner_user_id=current_user)
            # O19:run 结束即释放属主登记(与 record_ownership 成对;TTL 只作兜底)
            for sid in owned_sessions:
                release_ownership(sid)

    return StreamingResponse(
        _closing_event_stream(event_generator(), label="agents.event_generator"),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # 禁用 Nginx 缓冲,确保实时流式
        },
    )


async def _resume_run_from_checkpoint(
    checkpoint_id: str,
    *,
    model: str | None,
    max_iterations: int | None,
    tools: list[str] | None,
    request: Request,
    current_user: str,
    permission_mode: str | None = None,
    axis_resolution: "_AxisResolution | None" = None,
    durable_horizon_seconds: int | None = None,
    resume_confirmations: "Mapping[str, str] | None" = None,
) -> "AgentLoopResult":
    """构造与 execute/stream 同参的 AgentLoopV2 并从 checkpoint 续跑(**全仓唯一实现**)。

    V3 #65(2026-09-28)从 `resume_agent_execute` 体内抽出:新增的"按会话续跑"出口要跑
    的是同一件事,复制一份构造参数就会长出第二个真相 —— 漏掉其中任一参数就是
    V3 #47 / V3 #55 那两条"resume 链上被静默降档"的洞的再版本(§3 共享层优先)。

    Args:
        axis_resolution: 79 号票双轴解析结果;None = 调用方未提供 ⇒ 按 config
            profiles 的选中档案接管(冷恢复直调路径),仍无档案 ⇒ None(裁决门
            整段跳过,与接线前逐字节同)。**必须经由本函数传入 `_new_v2_loop`**。
        resume_confirmations: 崩溃轮"无法判定"调用的处置(见 AgentResumeRequest)。
            省略 ⇒ 有副作用且判不出时抛 `ResumeBlockedError`,由调用方映射成 409。

    Raises:
        ValueError: checkpoint 不存在 / 已过期,由 `resume_from_checkpoint` 抛出;
            调用方各自映射成自己的响应形态(不在此层决定 HTTP 语义)。
        ResumeBlockedError: 崩溃轮需要人工确认(载荷原样向上,不在此层改写)。
        UnknownConfirmationError: resume_confirmations 含不在待确认清单内的 id。
    """
    # V3 #47 第二格:角色在此取一次,下面两处(工具装配 + 循环构造)共用同一个值,
    # 不允许各取各的 —— 两次读取之间若身份被改,就会出现"工具按 A 角色装配、
    # 执行按 B 角色判定"的分叉。
    resumed_role = resolve_request_role_id(request)

    if axis_resolution is None:
        # 79 号票遗留格(2026-10-25):resume 链此前整段不读 profiles。两个 HTTP 出口
        # 先按"显式双轴优先"解析再传入;冷恢复直调本函数时由这里接管 —— 无档案 /
        # 坏配置 ⇒ None(整段跳过,与接线前逐字节同),绝不补默认档。
        from ..core.config_profiles import configured_axis_resolution

        axis_resolution = configured_axis_resolution()

    # b76-11(2026-09-30):resume 站现在真的带上权限档 —— 由两条 resume 出口
    # (/agents/execute/resume、/agents/{session_id}/resume)各自从请求解析后传入,
    # 冷恢复重建 runtime 时沿用 create 的权限面,不再永远回落 env 默认。
    # None = 请求没带 = 沿用 env 默认(与归一前行为逐字同值)。
    loop = await _new_v2_loop(
        model=model,
        tools=tools,
        max_iterations=max_iterations,
        session_id=None,
        current_user=current_user,
        user_role=resumed_role,
        permission_mode=permission_mode,
        # 79 号票:双轴与 permission_mode 同位置透传;三个 resume 出口共用本函数,
        # 双轴只允许在这里接进循环(各自接就会长出第二个真相)。
        axis_resolution=axis_resolution,
        # V3 #84 生产者侧:耐久视野声明透传(省略 = None = 非耐久,零差异)。
        durable_horizon_seconds=durable_horizon_seconds,
        # 2026-12-17 根治:resume 两条 HTTP 出口都是非流式,同样没有提问通道。
        interactive_user=False,
    )
    return await loop.resume_from_checkpoint(
        checkpoint_id, resume_confirmations=resume_confirmations
    )


def _resume_result_payload(
    result: "AgentLoopResult", requested_checkpoint_id: str
) -> dict[str, Any]:
    """续跑结果的响应体(两条 resume 出口共用,免得同一结果长出两种形状)。"""
    return {
        "success": result.success,
        "final_response": getattr(result, "final_response", ""),
        "stop_reason": result.stop_reason,
        # 续跑成功后 result.checkpoint_id 为 None(仅 pause/cancel/failed 落盘),
        # 故回显本次 resume 请求的 checkpoint_id,便于前端对齐续跑来源。
        "checkpoint_id": result.checkpoint_id or requested_checkpoint_id,
        "error": result.error,
        "total_iterations": len(result.iterations),
        "total_duration_ms": result.total_duration_ms,
    }


@router.post("/agents/execute/resume")
async def resume_agent_execute(
    req: AgentResumeRequest,
    request: Request,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """从 checkpoint 断点续跑 agent(MCP 工具包装 + AgentLoopV2.resume_from_checkpoint)。

    与 execute/stream 的 v2 分支使用同一套 AgentLoopV2 构造方式
    (_make_loop_v2_llm / _build_loop_v2_tools / enable_checkpoint=True),
    重建循环后调用 resume_from_checkpoint 从 checkpoint.iteration+1 继续执行。

    body: {checkpoint_id, model?, max_iterations?, tools?, permission_mode?}
    返回:{code:0, message:"ok", data:{success, final_response, stop_reason,
          checkpoint_id, error, total_iterations, total_duration_ms}}

    checkpoint 不存在 / 已过期 → code=404(与 v2 的 ValueError 语义对齐)。

    崩溃落在"工具执行中"那一轮且有副作用调用判不出结果时 → **HTTP 409**
    `{code:"AGENT_RESUME_REQUIRES_CONFIRMATION", checkpoint_id, iteration, blocked[],
    allowed_decisions:["retry","skip","accept","abort"]}`;带上 `resume_confirmations`
    再调一次即可。`resume_confirmations` 里出现本次清单外的 id → HTTP 400。

    b76-11(2026-09-30):body 新增 permission_mode?—— 冷恢复重建 runtime 时沿用
    create 的权限面(此前请求档位被静默丢弃,永远回落 env 默认档)。注意本链仍是
    非流式:没有审批投递通道,default/acceptEdits 下若撞到需审批工具,按 V2 自带
    超时判**不执行**(失效方向是拒绝,不是放行);bypassPermissions 显式跳过审批,
    与创建时的选择同义。

    O19(2026-09-21):必须登录;principal 贯通到重建的循环(续跑期新产生的高危
    审批据此登记属主)。属主判定按可信度两级:
      ① **持久属主**:checkpoint 落盘时写入 `metadata.owner_user_id`(save_checkpoint
         的 owner_user_id 参数,由 AgentLoopV2 用 self._user_id 传入)—— 跨进程/重启
         后依然可判定,查得且非请求者 → 403;
      ② **在飞登记**:老 checkpoint(改造前写入)无 owner 字段,退到 run_ownership
         进程内登记比对;两者都判不出时只剩"必须登录"这一层地板(如实标注,不假装)。
    """
    req = _apply_agent_preset(req)
    from ..services.agent_checkpoint import get_agent_checkpoint_manager

    # b76-11(2026-09-30):档位在入口解析一次(认不出的值 400,绝不静默回落 default
    # —— G-161 立规),再贯通到 `_resume_run_from_checkpoint` → `_new_v2_loop`。
    resolved_mode = _resolved_permission_mode(req.permission_mode)
    # 79 号票遗留格(2026-10-25):双轴同样在入口解析一次 —— 显式双轴优先,两轴都
    # 未携带时才由 config profiles 接管;认不出的显式值 400。放在属主探测/存储 I/O
    # 之前,与 permission_mode 同一条"请求写错了不伪装成资源没了"的纪律。
    axis_resolution = _resolved_axis_resolution(
        req.sandbox_mode,
        req.approval_policy,
        req.permission_mode,
        permission_preset=req.permission_preset,
    )

    # (V3 #65)AgentLoopV2 的构造已随续跑逻辑移入 `_resume_run_from_checkpoint`,
    # 本函数不再直接引它 —— 留着就是一句 F401,而它会让人误以为这里还有一份参数表。

    resumed_session: str | None = None
    try:
        existing = await get_agent_checkpoint_manager().load_checkpoint(
            req.checkpoint_id
        )
    except Exception as e:  # noqa: BLE001 - 探测失败按"属主不可判定"处理,不放大权限
        logger.warning("resume 属主探测失败(按不可判定继续,仅登录门槛): %s", e)
        existing = None
    if existing is not None:
        resumed_session = getattr(existing, "session_id", None) or None
        # ① 持久属主优先(跨进程可判定);② 无 owner 的旧数据退回在飞登记
        persistent_owner = existing.owner_user_id
        known_owner = persistent_owner or owner_of(resumed_session)
        if known_owner is not None and known_owner != current_user:
            raise HTTPException(
                status_code=403, detail="该 checkpoint 所属会话不属于当前用户"
            )
        # G-1058610③(2026-10-05 机主拍板):两级都判不出属主 ⇒ **不放行自动续跑**。
        # 旧口径是"只剩登录地板即放行"并顺手 record_ownership 把会话登记给请求者 ——
        # 那等于让第一个按下续跑的人无声取得归属。现在停在原地:报 409 等人确认归属,
        # **不登记归属**(登记即放行,放行即本次要关掉的那个口)。
        if known_owner is None:
            raise HTTPException(
                status_code=409,
                detail=(
                    "AGENT_RESUME_OWNER_UNVERIFIABLE: 该 checkpoint 没有可判定的属主"
                    "(既无持久 owner_user_id,也无进程内在飞登记),按机主拍板不自动放行续跑 —— "
                    "请先人工确认这条会话的归属再续跑"
                ),
            )
        if resumed_session:
            record_ownership(resumed_session, current_user)

    try:
        # V3 #65:构造 + 续跑已抽到 `_resume_run_from_checkpoint`(全仓唯一实现),
        # 与新的"按会话续跑"出口共用,不再有两份参数表。
        result = await _resume_run_from_checkpoint(
            req.checkpoint_id,
            model=req.model,
            max_iterations=req.max_iterations,
            tools=req.tools,
            request=request,
            current_user=current_user,
            permission_mode=resolved_mode,
            # 79 号票:显式双轴优先;都未携带时由上面解析出的 config profiles 决议接管。
            axis_resolution=axis_resolution,
            # V3 #84 生产者侧:耐久视野声明透传(省略 = None = 非耐久,零差异)。
            durable_horizon_seconds=req.durable_horizon_seconds,
            # 跨进程续跑:崩溃轮"无法判定"调用的处置(省略 ⇒ 需要时回 409)。
            resume_confirmations=req.resume_confirmations,
        )
    except ResumeBlockedError as e:
        # 崩溃轮有副作用调用无法判定(或用户选择 abort):续跑**没有**发生,
        # checkpoint 仍停在原处。载荷由 semantics 唯一构造,这里只做 HTTP 映射。
        raise HTTPException(status_code=409, detail=dict(e.payload)) from e
    except UnknownConfirmationError as e:
        # ValueError 子类,必须排在 ValueError 之前 —— 否则客户端写错 id 会被
        # 伪装成 404 "checkpoint 不存在"。
        raise HTTPException(
            status_code=400,
            detail={
                "errorCode": "AGENT_RESUME_CONFIRMATION_UNKNOWN_ID",
                "message": str(e),
                "tool_call_ids": e.tool_call_ids,
            },
        ) from e
    except ValueError as e:
        return {
            "code": 404,
            "message": str(e),
            "data": None,
        }
    finally:
        if resumed_session:
            release_ownership(resumed_session)
    return {
        "code": 0,
        "message": "ok",
        "data": _resume_result_payload(result, req.checkpoint_id),
    }


# ---------------------------------------------------------------------------
# V3 #65(2026-09-28):按会话暂停 / 续跑 —— pause 的对外出口
# ---------------------------------------------------------------------------


class AgentSessionPauseRequest(BaseModel):
    """暂停请求(POST /agents/{session_id}/pause)。

    会话由 **路径** 寻址,身份由 **令牌** 提供 —— 本 body 里刻意没有任何
    `user_id` / `owner` 字段可填:可填就等于可冒充。
    """

    reason: str | None = Field(
        None,
        max_length=500,
        description="暂停原因(可选);仅进审计日志,不参与任何判定或鉴权",
    )


class AgentSessionResumeRequest(BaseModel):
    """续跑请求(POST /agents/{session_id}/resume)。"""

    model: str | None = Field(None, description="指定模型,为空沿用暂停时的默认解析")
    max_iterations: int | None = Field(
        None, ge=1, le=200, description="续跑轮次上限(越界拒 422,不做静默钳位)"
    )
    tools: list[str] | None = Field(None, description="允许调用的工具名列表")
    # b76-11(2026-09-30):与 AgentResumeRequest 同格 —— 冷恢复沿用 create 的权限面;
    # 两条 resume 出口共用 `_resume_run_from_checkpoint`,字段面也必须同形,否则
    # "按 checkpoint 续跑能带档、按会话续跑不能"就是第两份漂开的参数表。
    permission_mode: str | None = Field(
        None,
        description="权限模式:default / acceptEdits / bypassPermissions / plan / manual"
        "(历史别名自动归一;省略沿用 env 默认)",
    )
    # 79 号票遗留格(2026-10-25):与 AgentResumeRequest 同格,同因 —— 双轴取值面
    # 三条 resume 出口必须同形。显式双轴优先,两轴都未携带时才由 config profiles
    # 接管(无档案/坏配置 ⇒ 不介入)。
    sandbox_mode: str | None = Field(
        None,
        description="沙箱轴:read-only / workspace-write / danger-full-access",
    )
    approval_policy: str | None = Field(
        None,
        description="审批轴:untrusted / on-failure / on-request / never",
    )
    permission_preset: str | None = Field(
        None,
        description="命名权限预设:readOnly / auto / fullAccess;与显式双轴互斥",
    )
    agent_preset: str | None = Field(
        None,
        description="Agent 组合预设:general / researcher / coder / reviewer / architect / debugger;与显式 model/tools/max_iterations/权限字段互斥",
    )
    # V3 #84 生产者侧(2026-10-07):与 AgentResumeRequest 同格,同因 —— 耐久视野
    # 声明面两条 resume 出口必须同形。省略 = 不声明 = 重建循环不写耐久键。
    durable_horizon_seconds: int | None = Field(
        None,
        ge=1,
        le=int(DURABLE_HORIZON_MAX_SECONDS),
        description="耐久任务视野声明(秒,1 ~ 7天);续跑重建的循环落盘时携带,省略 = 非耐久",
    )
    # 跨进程续跑:与 AgentResumeRequest 同格,同因 —— 两条 resume 出口共用
    # `_resume_run_from_checkpoint`,处置面也必须同形。省略 ⇒ 无法判定的副作用调用
    # 回 409(该会话仍停在暂停点,处置后可以再 resume)。
    resume_confirmations: dict[str, Literal["retry", "skip", "accept", "abort"]] | None = (
        Field(
            None,
            description=(
                "按 tool_call_id 给出的续跑处置:retry=重新执行 / skip=确认未执行并跳过 / "
                "accept=确认已完成(输出丢失)/ abort=放弃本次续跑"
            ),
        )
    )


_PAUSE_STATUS_BY_OUTCOME: dict[PauseOutcome, int] = {
    PauseOutcome.NOT_RUNNING: 409,
    PauseOutcome.UNKNOWN_SESSION: 404,
    PauseOutcome.FORBIDDEN: 403,
    PauseOutcome.CHECKPOINT_UNAVAILABLE: 503,
}

_RESUME_STATUS_BY_OUTCOME: dict[ResumeOutcome, int] = {
    ResumeOutcome.FORBIDDEN: 403,
    ResumeOutcome.NO_CHECKPOINT: 404,
    ResumeOutcome.NOT_PAUSED: 409,
    ResumeOutcome.OWNER_UNVERIFIABLE: 409,
    ResumeOutcome.NEEDS_CONFIRMATION: 409,
    ResumeOutcome.RESUME_FAILED: 503,
}


def _pause_http_error(outcome: PauseOutcome, detail: str | None) -> HTTPException:
    """把非成功格映射成 HTTP 错误。

    状态码按结论枚举逐格映射,**不做 default→400 的兜底**:新增一格而忘了在这里
    登记,必须表现为一次 KeyError(测试立即红),而不是被悄悄归进一个通用码 ——
    那正是"响应分不出是哪一型失败"的成因。
    """
    status = _PAUSE_STATUS_BY_OUTCOME[outcome]
    return HTTPException(
        status_code=status,
        detail={"errorCode": f"AGENT_PAUSE_{outcome.name}", "message": detail or outcome.value},
    )


@router.post("/agents/{session_id}/pause")
async def pause_agent_session(
    session_id: str,
    req: AgentSessionPauseRequest | None = None,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """暂停某个会话正在跑的 agent loop(V3 #65 补的那一格 HTTP 出口)。

    `AgentLoopV2.pause()` 自 2026-09-18 起就在 `agent_loop_v2.py:4057`,但全仓零调用方、
    HTTP 面也没有本路由 —— loop 层的机制在位,外面没有人能够得着它。本端点接的正是
    这一格(`agent_run_control.register_run` 在流式执行处把在飞循环登记进控制面)。

    属主鉴权:判定发生在 `agent_run_control.pause_session` 里,**先判属主再动 I/O**,
    属主取令牌主体(`require_request_user_id`)与控制面登记时写入的那份比对;
    路径里的 `session_id` 只是被寻址的键,不构成任何身份声明。

    响应(每格可分辨,不把"没动"写成"动了"):
      200 code=0 outcome="paused"            changed=true  + checkpoint_id
      200 code=0 outcome="already_paused"    changed=false + checkpoint_id(幂等)
      403 AGENT_PAUSE_FORBIDDEN              会话属于别人(且未发出任何查询)
      404 AGENT_PAUSE_UNKNOWN_SESSION        本实例不认识该会话
      409 AGENT_PAUSE_NOT_RUNNING            认识但它现在不在跑
      503 AGENT_PAUSE_CHECKPOINT_UNAVAILABLE  暂停标志已置位而检查点没落盘
        —— 这一格刻意不记成功:run 会停下,但**没有恢复点**,后续 resume 必然
        拿不到东西。"改了 0 却回成功"是守门 134 立项的那一型,不得在这里复活。

    一次暂停会落两个检查点(loop 层既有形状,详见 `agent_run_control.pause_session`
    的注释):响应带回的是**按下暂停那一刻**的 `checkpoint_stage="eager"` 快照,循环
    随后在轮次边界还会落一个更完整的暂停点。因此续跑一律**按会话取最新暂停点**
    (`/agents/{session_id}/resume`),不要拿这里的 id 去 `/agents/execute/resume`,
    那会重跑一轮工具调用。
    """
    verdict = await pause_session(session_id, current_user)
    if verdict.outcome not in (PauseOutcome.PAUSED, PauseOutcome.ALREADY_PAUSED):
        raise _pause_http_error(verdict.outcome, verdict.detail)
    if req is not None and req.reason:
        # 只进审计日志;不回显到响应,避免把用户输入原样倒回前端(与 §5 凭据面同一取向)
        logger.info(
            "agent 暂停原因:user=%s session=%s reason=%s",
            current_user,
            session_id,
            req.reason,
        )
    return {
        "code": 0,
        "message": "ok",
        "data": {
            "session_id": session_id,
            "outcome": verdict.outcome.value,
            "changed": verdict.changed,
            "checkpoint_id": verdict.checkpoint_id,
            # "eager" = 这是**按下暂停那一刻**存的快照;循环随后在轮次边界还会再存一个
            # 更完整的暂停点,而"按会话续跑"取的是那一个。前端若要把 id 存下来自己续跑,
            # 必须知道它可能已被更新一轮的快照取代 —— 不标注就是让调用方拿旧 id 去 resume,
            # 结果是**重跑一轮工具调用**(带副作用的工具重跑一次就是真实事故)。
            "checkpoint_stage": (
                "eager"
                if verdict.outcome is PauseOutcome.PAUSED
                else "recorded"
            ),
        },
    }


@router.post("/agents/{session_id}/resume")
async def resume_agent_session(
    session_id: str,
    req: AgentSessionResumeRequest,
    request: Request,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """按**会话**从暂停点续跑(V3 #65)。

    与 `POST /agents/execute/resume` 的分工:那条按 `checkpoint_id` 续跑,要求调用方
    自己存住暂停时返回的 id;本条只需会话标识 —— 暂停点由控制面/持久层按 session 定位,
    前端"暂停 → 继续"不必先把 checkpoint_id 落地再传回来。
    两条共用同一个续跑实现 `_resume_run_from_checkpoint`,不存在第二份参数表。

    属主:进程内暂停记录在位时**零查询**即可拒绝他人;记录随进程重启消失时退回
    checkpoint 的持久属主(`metadata.owner_user_id`),与 `resume_agent_execute`
    的两级口径同形。

    响应:
      200 code=0 outcome="resumed"      + data.result(与 execute/resume 同形状)
      403 AGENT_RESUME_FORBIDDEN        会话/检查点属于别人
      404 AGENT_RESUME_NO_CHECKPOINT    没有可续跑的暂停点
      409 AGENT_RESUME_NOT_PAUSED       它正在跑(或最新检查点已不是 paused 态)
      409 AGENT_RESUME_REQUIRES_CONFIRMATION  崩溃轮有副作用调用判不出结果,载荷为
                                        blocked[] + allowed_decisions(处置后会话仍暂停,
                                        带 resume_confirmations 再调本端点即可)
      503 AGENT_RESUME_RESUME_FAILED    存储/循环不可用(含"查不了"不等于"查不到")
    """
    req = _apply_agent_preset(req)

    # b76-11(2026-09-30):与 /agents/execute/resume 同一口径 —— 档位在入口解析
    # (认不出的值 400),解析失败发生在动任何存储之前;不放进 _runner,那里把
    # 异常一律映射成 404/503,会把"请求写错了"伪装成"资源没了"。
    resolved_mode = _resolved_permission_mode(req.permission_mode)
    # 79 号票遗留格(2026-10-25):与 /agents/execute/resume 同一口径 —— 双轴在入口
    # 解析一次(显式双轴优先,两轴都未携带时才由 config profiles 接管;认不出的
    # 显式值 400),与档位一起放在动任何存储之前。
    axis_resolution = _resolved_axis_resolution(
        req.sandbox_mode,
        req.approval_policy,
        req.permission_mode,
        permission_preset=req.permission_preset,
    )

    async def _runner(
        checkpoint: AgentLoopCheckpoint, requester: str
    ) -> dict[str, object]:
        try:
            result = await _resume_run_from_checkpoint(
                checkpoint.checkpoint_id,
                model=req.model,
                max_iterations=req.max_iterations,
                tools=req.tools,
                request=request,
                current_user=requester,
                permission_mode=resolved_mode,
                # 79 号票:显式双轴优先;都未携带时由 config profiles 决议接管。
                axis_resolution=axis_resolution,
                # V3 #84 生产者侧:耐久视野声明透传(省略 = None = 非耐久,零差异)。
                durable_horizon_seconds=req.durable_horizon_seconds,
                # 跨进程续跑:崩溃轮"无法判定"调用的处置(省略 ⇒ 需要时回 409)。
                resume_confirmations=req.resume_confirmations,
            )
        except ValueError as exc:
            # resume_from_checkpoint 的"这个 checkpoint 没了"在这里是**取用前的竞态失效**
            # (状态判定阶段已经确认它是 paused)。转成 SessionNotFoundError 交回控制面,
            # 由它判成 404 而不是 503 —— 两格的处置动作不同,不得合并。
            raise SessionNotFoundError(str(exc)) from exc
        return dict(_resume_result_payload(result, checkpoint.checkpoint_id))

    verdict = await resume_session(session_id, current_user, runner=_runner)
    if verdict.outcome is ResumeOutcome.NEEDS_CONFIRMATION:
        # 控制面已把 `ResumeBlockedError` 收成结论并保留暂停记录(处置后可再 resume);
        # 载荷原样交给调用方,不再套一层 errorCode。
        raise HTTPException(status_code=409, detail=verdict.result)
    if verdict.outcome is not ResumeOutcome.RESUMED:
        raise HTTPException(
            status_code=_RESUME_STATUS_BY_OUTCOME[verdict.outcome],
            detail={
                "errorCode": f"AGENT_RESUME_{verdict.outcome.name}",
                "message": verdict.detail or verdict.outcome.value,
            },
        )
    return {
        "code": 0,
        "message": "ok",
        "data": {
            "session_id": session_id,
            "outcome": verdict.outcome.value,
            "changed": verdict.changed,
            "checkpoint_id": verdict.checkpoint_id,
            "result": verdict.result,
        },
    }


# ---------------------------------------------------------------------------
# O19(2026-09-21)端点级属主辅助
# ---------------------------------------------------------------------------


def _assert_session_access(session_id: str | None, current_user: str) -> None:
    """尽力校验会话属主:可判定且不是请求者 → 403。

    **刻意不 fail-closed 到 403**:run_ownership 只登记本进程在飞的 run,进程重启 /
    跨实例 / 数据源本身无属主概念(如 checkpoint 表、_trace_store、deliverables LRU)
    时查不到记录,此时只能保留"必须登录"这一层地板。调用点必须在注释里如实写明
    "属主不可判定 ⇒ 不校验",不得把这条辅助当完整属主鉴权用。
    """
    if not session_id:
        return
    known_owner = owner_of(session_id)
    if known_owner is not None and known_owner != current_user:
        raise HTTPException(status_code=403, detail="该会话不属于当前用户")


def _owned_by_current_user(session_id: object, current_user: str) -> bool:
    """聚合视图的可见性判定:属主可判定且非请求者 → 不可见;属主未知 → 保留。

    用于 /agents/running、/agent/traces 这类"整表返回"的端点:它们的数据源
    (v1 AgentExecutor._running / 进程内 _trace_store)**没有 user_id 字段**,
    无法在写入侧归属;只能拿 run_ownership 的在飞登记做正向排除。
    属主未登记的条目仍会出现在结果里 —— 这是聚合视图的既有限制,已在各端点
    docstring 明示,不作为"已按属主隔离"的结论。
    """
    if not isinstance(session_id, str) or not session_id:
        return True
    known_owner = owner_of(session_id)
    return known_owner is None or known_owner == current_user


@router.get("/agents/running")
async def list_running(
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """列出所有运行中/已完成任务。

    O19:必须登录 + 正向排除他人任务。task 记录本身无 user_id 字段(v1 执行器
    不落属主),故只能按 run_ownership 在飞登记排除"确定属于别人"的条目;
    未登记的条目无法判定 ⇒ 仍可见 —— 返回的是聚合运行态视图,不是按用户隔离的清单。
    """
    tasks = agent_executor.list_running()
    visible = {
        task_id: info
        for task_id, info in tasks.items()
        if _owned_by_current_user(info.get("session_id"), current_user)
    }
    return {"tasks": visible}


@router.get("/agents/sessions")
async def list_sessions(
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """列出**当前用户**的会话 ID。

    O19:此前一处 user_id 都不传 ⇒ memory_store.list_sessions() 走"不传=列全站"
    分支,等于把所有人的 session id 泄露给匿名调用方。现在传 current_user,
    复用 memory.py 既有的 P1-6 复合 key 隔离(`memory:{user_id}:{session_id}`),
    不新造隔离机制。legacy 无前缀键(改造前写入的历史数据)因此不再可见 ——
    这是收口的预期代价,不得靠"回退列全站"绕过。
    """
    sessions = await memory_store.list_sessions(user_id=current_user)
    return {"sessions": sessions, "count": len(sessions)}


@router.get("/agents/sessions/{session_id}/messages")
async def get_session_messages(
    session_id: str,
    limit: int = 100,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """获取指定会话的消息列表(按 current_user 的复合 key 读取,P1-6 隔离)。

    他人会话在隔离 key 下读不到内容;属主可判定为正错时直接 403(见
    _assert_session_access 的能力边界说明)。
    """
    _assert_session_access(session_id, current_user)
    messages = await memory_store.get(session_id, limit=limit, user_id=current_user)
    return {"session_id": session_id, "messages": messages, "count": len(messages)}


@router.get("/agents/sessions/{session_id}/deliverables")
async def get_session_deliverables(
    session_id: str,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """D27(2026-09)获取指定会话的任务完成交付清单。

    未命中(任务未成功结束 / 被 LRU 淘汰 / 进程重启)也返回 200,
    deliverables 为 null,前端按「暂无交付清单」渲染。

    O19:必须登录 + 属主可判定时正向排除(agent_deliverables 是进程内 LRU,
    存储本身没有 user_id 列 ⇒ 属主未知时只能退到"登录地板")。
    """
    _assert_session_access(session_id, current_user)
    return {"session_id": session_id, "deliverables": get_deliverables(session_id)}


@router.delete("/agents/sessions/{session_id}")
async def clear_session(
    session_id: str,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """清除指定会话的全部消息(按 current_user 的复合 key 删除,P1-6 隔离)。

    O19:向量层同样按属主裁剪 —— `vector_memory.clear(session_id, user_id)` 只删
    "该会话且属主为 current_user"的条目。改造前写入的无属主旧条目不会被本调用清除
    (也无从判定属于谁),但它们在按属主检索时已 fail-closed 不可见,不构成泄漏面。
    """
    _assert_session_access(session_id, current_user)
    await memory_store.clear(session_id, user_id=current_user)
    await vector_memory.clear(session_id, user_id=current_user)
    return {"session_id": session_id, "cleared": True}


@router.get("/agents/permission-presets")
async def list_permission_presets(
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """命名权限预设目录(DSH dsh-permission-presets 兼容面)。

    只返回可选预设的静态目录与默认项,以及仅用于展示的 ``custom``;
    ``custom`` 不可被选中,当前组合是否 custom 由调用方按两轴现场推导。
    """
    from ..core.permission_presets import DEFAULT_CATALOG

    return {"code": 0, "message": "success", "data": DEFAULT_CATALOG.as_dict()}


@router.get("/agents/agent-presets")
async def list_agent_presets(
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """Agent 组合预设目录(DSH dsh-agent-preset 兼容面)。

    每个预设展开 model + tools + maxIterations + permissionPreset;选择后请求里
    不要再给这些显式字段(同给 400)。
    """
    from ..core.agent_presets import DEFAULT_AGENT_PRESETS

    return {"code": 0, "message": "success", "data": DEFAULT_AGENT_PRESETS.as_dict()}


@router.post("/agents/memory/search")
async def search_memory(
    req: MemorySearchRequest,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """语义搜索记忆(向量检索,按属主裁剪)。

    通过 LLM 嵌入向量 + 余弦相似度检索当前用户自己的历史记忆。
    O19(2026-09-21)收口:vector_memory 条目带 user_id 属主标记,search() 按
    认证身份精确过滤,不再返回全站聚合结果。兼容性:改造前写入的旧条目无
    user_id(属主未知),fail-closed 对任何用户不可见(漏返回只是功能降级,
    漏过滤就是跨用户泄漏)。req.session_id 仅为检索范围提示,不做属主校验
    (越权面已由属主过滤收敛)。
    """
    query_embedding = await vector_memory.embed(req.query)
    results = await vector_memory.search(
        query_embedding=query_embedding,
        top_k=req.top_k,
        user_id=current_user,
    )
    return {"query": req.query, "results": results, "count": len(results)}


@router.get("/agents/{task_id}/status")
async def get_task_status(
    task_id: str,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """查询任务状态。

    O19:必须登录;task 记录里带 session_id ⇒ 属主可判定时比对(见
    _assert_session_access 的能力边界)。v1 执行器不把 user_id 落到 task 记录,
    且 run 结束后 run_ownership 即释放 ⇒ 历史任务状态无法回溯属主。
    """
    info = agent_executor.status(task_id)
    if not info:
        raise HTTPException(status_code=404, detail=f"任务不存在: {task_id}")
    _assert_session_access(info.get("session_id"), current_user)
    return info


@router.post("/agents/{task_id}/cancel")
async def cancel_task(
    task_id: str,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """取消任务。

    O19:必须登录 + 属主可判定时比对。取消是**写操作**,但 v1 的 task 记录无
    user_id ⇒ 属主未知的在飞任务只能靠"必须登录"兜住(敞口已上报)。
    """
    info = agent_executor.status(task_id)
    if not info:
        raise HTTPException(status_code=404, detail=f"任务不存在: {task_id}")
    _assert_session_access(info.get("session_id"), current_user)
    ok = agent_executor.cancel(task_id)
    latest_info = agent_executor.status(task_id)
    return {"task_id": task_id, "canceled": ok, "status": latest_info["status"] if latest_info else "cancelled"}


@router.post("/agents/skill-evolution")
async def trigger_skill_evolution(
    request: Request,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """手动触发 Skill 自进化评估。

    body: SkillEvolutionRequest 字典
    (taskId/sessionId/goal/steps/finalResult/existingSkills)。

    O19:必须登录(该端点会**消耗 LLM 并产出可复用 Skill**,匿名触发即白嫖 + 污染
    共享技能库)。body 里的 taskId/sessionId 由客户端自述,服务端无属主索引 ⇒
    不做属主比对(不假装能校验);Skill 归属维度属后续改造。
    """
    body = await request.json()
    result = await skill_evolution_service.evaluate(body)
    return {"code": 0, "message": "ok", "data": result}


@router.post("/agents/debate")
async def agent_debate(
    request: Request,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """多 Agent 协商辩论(debate/vote/critique 三模式,P1-2)。

    body: AgentDebateRequest 字典(mode/agents/topic/maxRounds/sessionId/modelOverride)。
    - mode="debate":多 Agent 多轮交替发言,LLM 综合结论
    - mode="vote":每个 Agent 出方案,所有 Agent 投票选最佳
    - mode="critique":第一个 Agent 出方案,其余批判,迭代改进

    O19:必须登录(一次调用 = N 个 Agent × maxRounds 轮 LLM 消耗,匿名可被刷)。
    body.sessionId 只是编排器的会话标签,无属主索引 ⇒ 不做属主比对。
    """
    body = await request.json()
    mode = body.get("mode", "debate")
    agents = body.get("agents", [])
    topic = body.get("topic", "")
    max_rounds = int(body.get("maxRounds", 3))
    session_id = body.get("sessionId")
    model_override = body.get("modelOverride")

    if len(agents) < 2:
        return {"code": 400, "message": "至少需要 2 个 Agent", "data": None}

    # 请求级 cwd/env:debate/vote/critique 的内层 agent 调用全部继承该作用域。
    # 护栏不是沙箱(同 OS 用户仍可绕过绝对路径),说明见 core/worker_exec_context.py。
    try:
        scope = worker_exec_scope(build_worker_exec_context(body.get("cwd"), body.get("env")))
    except WorkerExecContextError as e:
        return {"code": 400, "message": str(e), "data": None}

    with scope:
        if mode == "debate":
            result = await agent_orchestrator.run_debate(
                agents, topic, max_rounds, session_id, model_override
            )
        elif mode == "vote":
            result = await agent_orchestrator.run_vote(
                agents, topic, session_id, model_override
            )
        elif mode == "critique":
            result = await agent_orchestrator.run_critique(
                agents, topic, max_rounds, session_id, model_override
            )
        else:
            return {"code": 400, "message": f"不支持的 mode: {mode}", "data": None}

    return {
        "code": 0,
        "message": "ok",
        "data": AgentOrchestrator.orchestration_to_dict(result),
    }


@router.get("/agent/trace/{session_id}")
async def get_agent_trace(
    session_id: str,
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """获取 Agent 执行轨迹。

    返回该 session 的完整 trace(每轮迭代的推理/工具调用/结果/耗时)。
    数据由 AgentLoopV2 执行完成后通过 store_trace 写入。

    O19:必须登录 + 属主可判定时比对。_trace_store 是进程内 LRU 且条目**不含
    user_id**,故进程重启后(或该 run 不是本进程起的)属主无从判定 —— 此时只剩
    "必须登录"这一层地板,不假装已完成属主隔离。trace 含用户原文,是最需要
    属主绑定的数据面;根治要在 store_trace 时落 owner。
    """
    _assert_session_access(session_id, current_user)
    trace = _trace_store.get(session_id)
    if not trace:
        raise HTTPException(status_code=404, detail="Trace not found")
    return {"code": 0, "message": "success", "data": trace}


@router.get("/agent/traces")
async def list_agent_traces(
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """列出所有可用的 Agent 执行轨迹。

    返回每个 trace 的元数据（session_id、timestamp、goal/task 摘要等），
    按 timestamp 降序排列，最多返回 50 条。

    O19:必须登录 + 正向排除"确定属于别人"的条目(见 _owned_by_current_user:
    trace 表无 owner 字段 ⇒ 未登记的条目仍可见,这是聚合清单的既有限制)。
    """
    traces: list[dict[str, Any]] = []
    for session_id, trace_data in _trace_store.items():
        if not _owned_by_current_user(session_id, current_user):
            continue
        goal_raw = trace_data.get("goal", "")
        goal = (goal_raw[:100] + "...") if len(goal_raw) > 100 else goal_raw
        traces.append({
            "session_id": session_id,
            "timestamp": trace_data.get("timestamp", 0),
            "goal": goal,
            "steps": trace_data.get("iterations", 0) or len(trace_data.get("steps", [])),
            "status": trace_data.get("status", "completed"),
        })

    traces.sort(key=lambda t: t["timestamp"], reverse=True)
    return {"code": 0, "message": "success", "data": traces[:50]}


@router.get("/agents/{agent_id}/tool-calls")
async def get_agent_tool_calls(
    agent_id: str,
    range: str = "24h",
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """Agent 工具调用链(agent-runtime ToolCallTree 数据源,2026-08-12 补缺)。

    此前 web 端调用 /api/agents/{id}/tool-calls 在 8802/8803 均 404。
    数据源:checkpoint trace(messages 中 assistant.tool_calls + tool 结果),
    缺失时降级进程内 _trace_store。

    O19:必须登录;agent_id 即 session_id ⇒ 在飞会话可按 run_ownership 比对属主。
    checkpoint / trace 存储本身无 user_id 列 ⇒ 属主未知的历史条目退化为"仅需登录"。
    """
    _assert_session_access(agent_id, current_user)
    calls: list[dict[str, Any]] = []
    try:
        from ..services.agent_checkpoint import get_agent_checkpoint_manager

        cp = await get_agent_checkpoint_manager().load_latest_by_session(agent_id)
        if cp and cp.messages:
            for msg in cp.messages:
                if msg.get("role") == "assistant" and msg.get("tool_calls"):
                    for tc in msg["tool_calls"]:
                        calls.append({
                            "id": tc.get("id", ""),
                            "name": tc.get("name", ""),
                            "args": tc.get("args", {}),
                            "status": "called",
                            "result": "",
                        })
                elif msg.get("role") == "tool":
                    content = str(msg.get("content", ""))
                    matched = next(
                        (c for c in reversed(calls)
                         if c.get("id") == msg.get("tool_call_id")
                         and c.get("status") == "called"),
                        None,
                    )
                    if matched:
                        matched["status"] = "error" if "error" in content[:200] else "ok"
                        matched["result"] = content[:500]
    except Exception as e:
        logger.warning("get_agent_tool_calls checkpoint 提取失败(降级): %s", e)
    if not calls:
        trace = _trace_store.get(agent_id)
        if trace:
            for step in (trace.get("steps") or []):
                if isinstance(step, dict) and step.get("tool"):
                    calls.append({
                        "id": str(step.get("tool_call_id", "")),
                        "name": str(step.get("tool", "")),
                        "args": step.get("args", {}),
                        "status": "error" if step.get("error") else "ok",
                        "result": str(step.get("result", ""))[:500],
                    })
    return {"code": 0, "message": "success", "data": {"toolCalls": calls}}


@router.get("/agents/{agent_id}/errors")
async def get_agent_errors(
    agent_id: str,
    range: str = "24h",
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """Agent 错误事件(agent-runtime ErrorHeatmap 数据源,2026-08-12 补缺)。

    数据源:checkpoint(failed 状态 + metadata.error + tool 消息 error)。

    O19:必须登录 + 在飞会话按属主比对(同 tool-calls;checkpoint 无 user_id 列,
    属主未知的历史条目只剩登录地板)。
    """
    _assert_session_access(agent_id, current_user)
    errors: list[dict[str, Any]] = []
    try:
        from ..services.agent_checkpoint import get_agent_checkpoint_manager

        cp = await get_agent_checkpoint_manager().load_latest_by_session(agent_id)
        if cp:
            meta = cp.metadata or {}
            if cp.status == "failed" or meta.get("error"):
                errors.append({
                    "type": str(meta.get("error_type", "unknown")),
                    "message": str(meta.get("error", "agent_loop failed"))[:300],
                    "timestamp": cp.created_at,
                })
            for msg in (cp.messages or []):
                if msg.get("role") == "tool":
                    content = str(msg.get("content", ""))
                    if content.startswith('{"error"'):
                        errors.append({
                            "type": "tool_error",
                            "message": content[:300],
                            "timestamp": cp.created_at,
                        })
    except Exception as e:
        logger.warning("get_agent_errors checkpoint 提取失败(降级): %s", e)
    if not errors:
        trace = _trace_store.get(agent_id)
        if trace:
            for step in (trace.get("steps") or []):
                if isinstance(step, dict) and step.get("error"):
                    errors.append({
                        "type": "step_error",
                        "message": str(step.get("error", ""))[:300],
                        "timestamp": trace.get("timestamp", 0),
                    })
    return {"code": 0, "message": "success", "data": {"errors": errors}}


@router.get("/agents/{agent_id}/sessions")
async def get_agent_sessions(
    agent_id: str,
    range: str = "24h",
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """Agent 会话树(agent-runtime SessionTree 数据源,2026-08-12 补缺)。

    此前 web 端调用 /api/agents/{id}/sessions 在 8802/8803 均 404
    (8802 的 sessions 注册在 /api/agent-runtime/ 前缀,路径不匹配)。
    数据源:checkpoint manager 按 session 过滤(created_at 升序),
    缺失时降级进程内 _trace_store。

    O19:必须登录 + 在飞会话按属主比对(checkpoint 无 user_id 列 ⇒ 历史条目
    属主不可判定)。
    """
    _assert_session_access(agent_id, current_user)
    nodes: list[dict[str, Any]] = []
    try:
        from ..services.agent_checkpoint import get_agent_checkpoint_manager

        cps = await get_agent_checkpoint_manager().list_checkpoints(session_id=agent_id)
        for cp in cps:
            status_map = {
                "completed": "completed",
                "running": "active",
                "paused": "active",
                "failed": "error",
                "cancelled": "archived",
            }
            nodes.append({
                "id": cp.checkpoint_id,
                "startedAt": _ts_to_iso(cp.created_at),
                "messageCount": len(cp.messages or []),
                "status": status_map.get(cp.status, "archived"),
            })
    except Exception as e:
        logger.warning("get_agent_sessions checkpoint 提取失败(降级): %s", e)
    if not nodes:
        trace = _trace_store.get(agent_id)
        if trace:
            nodes.append({
                "id": agent_id,
                "startedAt": _ts_to_iso(trace.get("timestamp", 0)),
                "messageCount": len(trace.get("steps") or []),
                "status": "completed" if trace.get("status") != "failed" else "error",
            })
    return {"code": 0, "message": "success", "data": {"sessions": nodes}}


@router.get("/agents/{agent_id}/token-usage")
async def get_agent_token_usage(
    agent_id: str,
    range: str = "24h",
    current_user: str = Depends(require_request_user_id),
) -> dict[str, Any]:
    """Agent Token 用量(agent-runtime TokenUsageChart 数据源,2026-08-12 补缺)。

    此前 web 端调用 /api/agents/{id}/token-usage 在 8802/8803 均 404。
    数据源:checkpoint messages 按轮估算(prompt=输入/工具结果,completion=
    输出),缺失时降级 _trace_store。第十五批起估算统一走
    ``app.core.token_meter``:固定密度 + 结构块 / 工具调用开销 + system/tools/
    messages 三块构成,并与压缩、占用显示共用同一估算器;不再用 ``len//4``
    另抄一套。2026-11-24 起 checkpoint 保存时已落 ``metadata.tokenMeter``,
    路由优先复用其中的 provider 基线;旧 checkpoint 才现场估算。
    **这不是计费记录**:provider 未上报 usage 时它是确定性近似。

    O19:必须登录 + 在飞会话按属主比对。用量本身是配额/计费口径数据,但
    checkpoint 无 user_id 列 ⇒ 历史条目属主不可判定(敞口已上报)。
    """
    _assert_session_access(agent_id, current_user)
    items: list[dict[str, Any]] = []
    try:
        from ..core.token_meter import measure_messages, prompt_completion_tokens
        from ..services.agent_checkpoint import get_agent_checkpoint_manager

        cps = await get_agent_checkpoint_manager().list_checkpoints(session_id=agent_id)
        for cp in cps:
            messages = cp.messages or []
            prompt, completion = prompt_completion_tokens(messages)
            # 2026-11-24:优先复用 checkpoint 保存时落下的 tokenMeter。它可能带
            # provider_usage 基线（保存时锚点与测量共用同一信封键）；旧 checkpoint
            # 没有这个键时才回退到现场估算。
            saved_meter = getattr(cp, "metadata", None)
            saved_meter = saved_meter.get("tokenMeter") if isinstance(saved_meter, dict) else None
            if isinstance(saved_meter, dict) and isinstance(saved_meter.get("totalTokens"), int):
                provider_usage = saved_meter.get("tokenUsage")
                if isinstance(provider_usage, dict):
                    prompt = int(provider_usage.get("promptTokens") or 0)
                    completion = int(provider_usage.get("outputTokens") or 0)
                    chart_total = int(provider_usage.get("totalTokens") or prompt + completion)
                else:
                    chart_total = int(saved_meter["totalTokens"])
                item: dict[str, Any] = {
                    "sessionLabel": f"I{cp.iteration}",
                    "prompt": prompt,
                    "completion": completion,
                    "totalTokens": chart_total,
                    "surfaceTokens": int(saved_meter.get("surfaceTokens") or 0),
                    "contextBreakdown": saved_meter.get("contextBreakdown") or {},
                    "baseline": str(saved_meter.get("baseline") or "estimated"),
                }
                if saved_meter.get("envelopeKey") is not None:
                    item["envelopeKey"] = saved_meter["envelopeKey"]
                if isinstance(provider_usage, dict):
                    item["tokenUsage"] = provider_usage
                items.append(item)
                continue
            if prompt or completion:
                meter = measure_messages(messages)
                item = {
                    "sessionLabel": f"I{cp.iteration}",
                    "prompt": prompt,
                    "completion": completion,
                    "totalTokens": meter.total_tokens,
                    "surfaceTokens": meter.surface_tokens,
                    "contextBreakdown": meter.breakdown.as_dict(),
                    "baseline": meter.baseline,
                }
                if meter.envelope_key is not None:
                    item["envelopeKey"] = meter.envelope_key
                items.append(item)
    except Exception as e:
        logger.warning("get_agent_token_usage checkpoint 提取失败(降级): %s", e)
    if not items:
        trace = _trace_store.get(agent_id)
        if trace:
            prompt = 0
            completion = 0
            for step in (trace.get("steps") or []):
                if isinstance(step, dict):
                    prompt += max(1, len(str(step.get("args", ""))) // 4)
                    completion += max(1, len(str(step.get("result", ""))) // 4)
            if prompt or completion:
                items.append({
                    "sessionLabel": agent_id[:8],
                    "prompt": prompt,
                    "completion": completion,
                    "totalTokens": prompt + completion,
                    "surfaceTokens": prompt + completion,
                    "contextBreakdown": {
                        "systemTokens": 0,
                        "toolsTokens": 0,
                        "messageTokens": prompt + completion,
                    },
                    "baseline": "estimated",
                })
    return {"code": 0, "message": "success", "data": {"tokenUsage": items}}


def _ts_to_iso(ts: Any) -> str:
    """时间戳(秒) → ISO8601(带 Z);非数值原样返回。"""
    if isinstance(ts, (int, float)) and ts > 0:
        import datetime as _dt

        return _dt.datetime.fromtimestamp(ts, tz=_dt.UTC).isoformat()
    return ""
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
