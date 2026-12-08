# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="assignment"

"""Hook 引擎 — 事件总线 + 触发器匹配 + 执行器 + 日志记录(2026-07-22 立)。

自研 Hooks:agent 行为事件触发 → 执行自定义脚本/动作。

核心组件:
  - HookEngine:内存/Redis 存储 Hook 配置(单例,LRU 日志最近 1000 条)
  - emit(event, context):事件总线入口,agent_loop 在 tool.before/after 等位置调用
  - 条件匹配:JSONLogic 简化实现(== / != / contains / and / or / not 六种操作符)
  - 执行器:
    - webhook: httpx 异步发请求,超时 5s,支持 HMAC-SHA256 签名 + 失败重试
    - script: sh -c / cmd /c(经 shell 展开 HOOK_* 环境变量),超时 10s,stdout/stderr 截断 1KB,支持重试
    - log: 写到 logs/hooks.log(不重试)
    - notify: toast/email/webhook 三渠道,默认重试 1 次
  - 持久化:Redis 优先(hooks:configs + hooks:logs:{id}),降级内存

设计:
  - 配置与日志均存内存,Redis 可用时持久化(进程重启不丢)
  - 所有动作异步执行,emit 不阻塞调用方(失败仅记录日志)
  - script 在 .ihui-agent/tmp/hooks/ 沙箱内执行,禁止访问敏感路径
  - HMAC 签名向后兼容:secret 为空时不签名
  - 重试指数退避:retry_delay * (2 ** attempt),log 不重试 / notify 重试 1 次 / webhook/script 按 config
"""

from __future__ import annotations

import asyncio
import contextlib
import copy
import hashlib
import hmac
import json
import logging
import os
import re
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, cast

from app.core.background_tasks import spawn
from app.core.config import settings

from ._load_lifecycle import (
    DECISION_BACKOFF as _DECISION_BACKOFF,
)
from ._load_lifecycle import (
    DECISION_GAVE_UP as _DECISION_GAVE_UP,
)
from ._load_lifecycle import (
    decide_attempt as _decide_attempt,
)
from ._load_lifecycle import (
    monotonic as _lifecycle_monotonic,
)
from ._load_lifecycle import (
    state_after_failure as _state_after_failure,
)
from ._load_lifecycle import (
    state_after_success as _state_after_success,
)

logger = logging.getLogger(__name__)

# ====================== 常量 ======================

HOOK_EVENTS: tuple[str, ...] = (
    "tool.before",
    "tool.after",
    "tool.approval",  # 2026-08-30:高危工具执行前请求用户审批(agent_loop_v2 审批门)
    "patch.applied",  # 2026-09-18:PostApplyPatch——LLM 补丁应用结果(agent_loop_v2 自愈路径发出)
    "message.send",
    "message.receive",
    "session.start",
    "session.end",
    "error",
    "permission.mode",  # 2026-09-02:权限三模式生效事件(plan 拦截/auto 免审批,agent_loop_v2 发出)
    # 2-3(2026-09-12):agent_loop_v2 内联自愈触发/完成事件(_maybe_self_heal 发出,
    # agents.py 三个 SSE 端点均已订阅 self_heal;此前缺失导致事件被 emit() 白名单
    # 拦截丢弃,前端 self-heal 呈现无数据源)
    "self_heal",
    # P0-5(2026-09-13):工作台链路 thinking/plan-step 事件(agent_loop_v2 发出,
    # agents.py /agents/tasks/stream 订阅并映射为 SSE thinking/plan-step,
    # 供 use-agent-runtime 呈现 reasoning 与工具步骤 started/completed)
    "thinking.delta",
    "plan.step",
    # P0-B(2026-09-18):终端实时输出事件(mcp_server run_command 逐行 stdout/stderr,
    # agents.py SSE 端点订阅并映射为 terminal-delta,供前端 TerminalSection 实时渲染)
    "terminal.delta",
    # 2026-09-18 第十二批:遵循统一工程规范
    # Stop/Interrupt 四个生命周期事件(engine 侧发出;此前仅协议事件无钩子入口)
    "subagent.start",
    "subagent.stop",
    "agent.stop",
    "agent.interrupt",
    # W9(2026-09-18):压缩发生 + pause/cancel 过渡事件(agent_loop_v2 发出,
    # agents.py SSE 端点订阅并映射为 compaction/agent-status,前端可实时呈现
    # "上下文压缩中/正在暂停/正在取消"状态而非只有最终 done)
    "compaction",
    "agent.status",
    # 2026-09-18 第二批:LLM 调用重试/限流事件(_llm_call_with_retry 发出,对齐
    # Codex StreamError;payload 含 attempt/error_type/rate_limited/backoff)
    "llm.retry",
    # 2026-09-18 第三批:工具重试事件(_execute_single 瞬时失败重试时发出)与
    # 模型改道事件(llm_gateway auto 路由改道时发出,遵循统一工程规范)
    "tool.retry",
    "model.reroute",
    # 2026-09-18 第七批:压缩生命周期事件(_compact_thread 前后发出,对齐
    # Codex PreCompactHook/PostCompactHook;payload 含 trigger/strategy)
    "context.pre_compact",
    "context.post_compact",
    # 2026-11-08:AskUserQuestion 闭环(工作台 agent 侧阻塞提问与结局帧,
    # agent_loop_v2 发出,agents.py 三端点经 AGENT_SUBSCRIBE_EVENTS 订阅)
    "question",
    "question-resolved",
)

HOOK_ACTION_TYPES: tuple[str, ...] = ("webhook", "script", "log", "notify")

# ---------------------------------------------------------------------------
# G-87 补链(2026-10-29):hook 失败的可观测出口。
#
# 判据层 `packages/shared/src/chat/hook-failures.ts`(2026-09-24 立)早就写好了六态卡与
# 脱敏出口,但**数据面一直空着**:失败信息只落 `_make_log` 与 DLQ,`hook.failed` 只发
# orchestration_hub(内部编排总线,不进任何 SSE 通道)⇒ 界面上 hook 挂了完全不可见。
#
# 本段补的正是"缺失的那一环"的源头:失败时同时向 **hook_engine 订阅者**
# (`subscribe()` 的分队列,agents.py 三个 SSE 端点都订阅它)广播 `hook.failed`,
# 载荷补齐前端六态卡要的六字段。
#
# 三条纪律:
#   ① **不走 `emit()`**:`emit()` 是"触发用户 hook 的总线",把 hook.failed 塞进去等于
#      允许"hook 失败"去点火别的 hook,一次失败能自激成环;而且 `HOOK_EVENTS` 是用户
#      可配的触发器白名单,不该混进系统事实。故直接 `_broadcast()`,与 emit 的订阅面
#      同一批队列、语义各自独立。
#   ② **载荷必须自带 session_id**:agents.py 的转发按 `session_id`/`run_id` 过滤,
#      不带键的帧在 tasks/stream 会被属主过滤 fail-closed 丢掉(且丢得无声)。
#   ③ **出库脱敏**:stderr/command 会进浏览器,可能含路径与凭据片段,统一过既有出口
#      `app.core.output_cleaning.redact_secrets`(全仓唯一的出库脱敏实现,不另写正则)。
HOOK_FAILED_EVENT = "hook.failed"

# 失败帧里 stderr 的字符上限(与 `error[:200]` 之外单独给一档:证据要有,但不能撑爆帧)
HOOK_FAILED_STDERR_MAX = 2000
HOOK_FAILED_COMMAND_MAX = 500


def _redact_event_text(value: str | None, limit: int) -> str:
    """出库脱敏(**复用** `app.core.output_cleaning.redact_secrets`,不写第二套正则)。

    取不到脱敏器时返回**空串而不是原文**:少一格证据好过漏一次凭据,调用方据此把该字段
    整键省略(前端对缺席字段不渲染空标签,与"确实为空"在类型上可分)。
    """
    text = value or ""
    if not text:
        return ""
    try:
        from app.core.output_cleaning import redact_secrets as _redact_secrets

        return _redact_secrets(text)[:limit]
    except Exception:  # noqa: BLE001 - 脱敏器不可用绝不回落原文
        logger.warning("[hook_engine] 脱敏器不可用,该字段按未取得处理(不回落原文)")
        return ""

# P0-5 高危动作白名单(2026-08-05):script(任意命令 RCE)/webhook(任意外发 SSRF)默认禁用,
# 必须显式出现在 settings.hook_allowed_actions(逗号分隔)中才允许创建。
HIGH_RISK_ACTIONS: frozenset[str] = frozenset({"script", "webhook"})


def _action_allowed(action_type: str) -> bool:
    """P0-5:高危动作必须显式加入白名单(settings.hook_allowed_actions)。"""
    if action_type not in HIGH_RISK_ACTIONS:
        return True
    allowed = {a.strip() for a in settings.hook_allowed_actions.split(",") if a.strip()}
    return action_type in allowed


def _effective_high_risk_action(action_type: str, channel: str | None = None) -> str | None:
    """AIS-036:算出这条动作实际要过白名单判定的高危档(非高危返回 None)。

    notify 的 **webhook 渠道**与 type=webhook 同档:执行时同样把请求打向配置的
    任意地址,若仍按 "notify" 走判定就成了绕过 HOOK_ALLOWED_ACTIONS 的旁路。
    创建闸(routers/hooks.py `_validate_action`)与执行兜底 `_execute_hook` 共用
    本函数 —— 判据只此一处(§0.6 单源纪律)。
    """
    if action_type == "notify" and (channel or "toast") == "webhook":
        action_type = "webhook"
    return action_type if action_type in HIGH_RISK_ACTIONS else None


def _owned_by(entity: dict[str, Any], owner_id: str) -> bool:
    """归属判据的**唯一实现**:这条资源(Hook 或 A/B 测试)是否属于 `owner_id`。

    住在模块级而不是每个方法里各抄一遍 `x.get("owner_id") == owner_id` —— 两处算同一件
    事必漂移(本仓记过多次)。`owner_id` 为 None 的条目按既有约定是**系统级**,它与任何
    真实主体都不匹配,所以"管理员 = 不过滤"那一档留在调用方判(`if owner_id is not None`),
    本函数只在主体已确定时调用 —— 分档不是判据,判据只有这一份。

    G-258 B 组:新增 `emit()` 的触发集合过滤与 A/B 测试的读/停过滤都走这里,不开第二种写法。
    """
    return entity.get("owner_id") == owner_id


# Redis 持久化用 `str(v)` 把整条记录转成字符串,故"无属主"在 hash 里长成 `""` 或 `"None"`。
_ABTEST_NO_OWNER_TOKENS = frozenset({"", "None"})


def _abtest_owner_from_raw(raw: dict[str, str]) -> str | None:
    """把 Redis hash 里的 owner_id 字段还原成 `str | None`(与内存降级面同形)。

    不归一有两个后果:① 同一个 A/B 测试在"Redis 可用"与"Redis 降级"两条路上返回的
    `owner_id` 不同形(None vs 字符串 "None"),响应体随基础设施状态而变;② 系统级条目
    在数据面上被伪装成"一个叫 None 的用户"。判定本身不会因此放宽("None" 同样匹配不上
    任何真实主体),坏的是可读性与可审计性 —— 而属主字段正是用来审计的。
    """
    value = raw.get("owner_id")
    if value is None or value in _ABTEST_NO_OWNER_TOKENS:
        return None
    return value


MAX_LOGS = 1000
WEBHOOK_TIMEOUT = 5.0
SCRIPT_TIMEOUT = 10.0
SCRIPT_MAX_OUTPUT = 1024  # 1KB

# 重试默认配置(2026-07-22 立)
DEFAULT_RETRY_COUNT = 0
MAX_RETRY_COUNT = 3
DEFAULT_RETRY_DELAY = 1.0  # 秒,指数退避 base(1s, 2s, 4s)

# Redis key 前缀(2026-07-22 立)
REDIS_HOOKS_KEY = "hooks:configs"
REDIS_LOGS_KEY_PREFIX = "hooks:logs:"  # + hook_id
REDIS_LOGS_MAX = 1000  # 每个 hook 保留最近 1000 条日志
REDIS_DLQ_KEY_PREFIX = "hooks:dlq:"  # + hook_id
DLQ_MAX_ENTRIES = 100  # 每个 hook 的 DLQ 保留最近 100 条

# A/B 测试 Redis key(2026-07-23 立,超越创新功能)
REDIS_ABTEST_KEY_PREFIX = "hooks:abtest:"  # + test_id(Redis hash)
REDIS_ABTEST_IDS_KEY = "hooks:abtest:ids"  # Redis set,所有 ab_test ID

# 通知渠道(2026-07-22 扩展,toast/email/webhook + notification 兼容)
NOTIFY_CHANNELS: tuple[str, ...] = ("toast", "email", "webhook", "notification")

# 健康检查阈值(2026-07-22 立)
HEALTH_WINDOW_HOURS = 24  # 健康检查时间窗口(24h)
HEALTH_STALE_DAYS = 30  # 超过 30 天未触发 → stale
HEALTHY_THRESHOLD = 0.95  # 24h 成功率 ≥ 95% → healthy
DEGRADED_THRESHOLD = 0.80  # 24h 成功率 ≥ 80% → degraded,否则 unhealthy

# 沙箱目录(AGENTS.md §15 工作区卫生规则的临时目录 .ihui-agent/tmp/hooks/)
_PROJECT_ROOT = Path(__file__).resolve().parents[4]
SANDBOX_DIR = _PROJECT_ROOT / ".ihui-agent" / "tmp" / "hooks"
LOG_FILE = _PROJECT_ROOT / "logs" / "hooks.log"

# 敏感路径正则(script 命令禁止包含以下模式)
# 注意:/ 和 . 不是 word 字符,\b 在它们前后不生效,改用 (?<!\w) 负向后顾
SENSITIVE_PATTERNS = [
    r"/etc/passwd",
    r"/etc/shadow",
    r"\.ssh",
    r"\.env\b",
    r"\bcredentials\b",
    r"\bAPI_KEY\b",
    r"\bSECRET\b",
    r"rm\s+-rf\s+/",
    r"\bmkfs\b",
    r"\bdd\s+if=",
]
_SENSITIVE_RE = re.compile("|".join(SENSITIVE_PATTERNS), re.IGNORECASE)

# 模板变量替换正则
_TEMPLATE_RE = re.compile(r"\{\{\s*(\w+)\s*\}\}")

# redis 包未安装时降级为纯内存模式(与 memory.py / agent_comm.py 一致)
try:
    import redis.asyncio as aioredis
except ImportError:
    aioredis = None


# ====================== 预置模板(2026-07-23 立,超越创新功能) ======================

HOOK_TEMPLATES: dict[str, dict[str, Any]] = {
    "webhook-notify": {
        "name": "Webhook 通知",
        "description": "事件触发后调用外部 webhook 通知",
        "event": "tool.after",
        "action": {
            "type": "webhook",
            "config": {
                "method": "POST",
                "url": "",
                "headers": {"Content-Type": "application/json"},
            },
        },
    },
    "error-retry": {
        "name": "错误自动重试",
        "description": "工具执行失败时自动重试 3 次(指数退避)",
        "event": "error",
        "action": {
            "type": "script",
            "config": {"command": ""},
            "retry_count": 3,
            "retry_delay": 2,
        },
    },
    "daily-report": {
        "name": "每日报告",
        "description": "每天定时生成执行报告",
        "event": "schedule.trigger",
        "schedule": "0 9 * * *",
        "action": {
            "type": "notify",
            "config": {"channel": "email", "subject": "每日报告"},
        },
    },
    "ci-cd": {
        "name": "CI/CD 集成",
        "description": "代码提交后触发 CI/CD 流水线",
        "event": "tool.after",
        "action": {
            "type": "webhook",
            "config": {"method": "POST", "url": "", "secret": ""},
        },
    },
    "content-moderation": {
        "name": "内容审核",
        "description": "消息发送前进行内容审核",
        "event": "message.send",
        "action": {"type": "script", "config": {"command": ""}},
    },
}


# ====================== A/B 测试配置(2026-07-23 立,超越创新功能) ======================


@dataclass
class AbTestConfig:
    """A/B 测试配置 dataclass(类型文档,实际存储用 dict)。

    - hook_a_id / hook_b_id:版本 A / B 的 hook_id
    - traffic_split:0.0-1.0,A 占比
    - user_bucketing:hash(默认)/ random / sticky
    - status:running / stopped / completed
    - owner_id:创建者(G-258 B 组)。None = 系统级,仅管理员可见/可停;
      与 Hook 本体的归属约定同形,读/停两端按它过滤。
    """

    hook_a_id: str
    hook_b_id: str
    traffic_split: float
    user_bucketing: str = "hash"
    started_at: str = ""
    ended_at: str = ""
    status: str = "running"
    owner_id: str | None = None


# ====================== 条件匹配(JSONLogic 简化版) ======================


def _resolve_path(data: dict[str, Any], path: str) -> Any:
    """按点分路径解析 data 中的值。如 'args.path' → data['args']['path']。"""
    cur: Any = data
    for seg in path.split("."):
        if isinstance(cur, dict) and seg in cur:
            cur = cur[seg]
        else:
            return None
    return cur


def _apply_operator(op: str, left: Any, right: Any, data: dict[str, Any]) -> bool:
    """应用单个 JSONLogic 操作符。"""
    if op == "==":
        return cast(bool, left == right)
    if op == "!=":
        return cast(bool, left != right)
    if op == "contains":
        if left is None:
            return False
        if isinstance(left, (list, tuple, set)):
            return right in left
        if isinstance(left, str):
            return str(right) in left
        if isinstance(left, dict):
            return str(right) in str(left)
        return False
    if op == "and":
        return all(_eval_logic(c, data) for c in left)
    if op == "or":
        return any(_eval_logic(c, data) for c in left)
    if op == "not":
        return not _eval_logic(left, data)
    logger.warning("[hook_engine] 未知操作符: %s", op)
    return False


def _eval_logic(expr: Any, data: dict[str, Any]) -> bool:
    """递归求值 JSONLogic 表达式。"""
    if isinstance(expr, bool):
        return expr
    if expr is None:
        return True  # None 视为无条件
    if not isinstance(expr, dict):
        return bool(expr)
    if len(expr) != 1:
        # 多 key 不是合法 JSONLogic,降级为 truthy
        return bool(expr)
    op, args = next(iter(expr.items()))
    if op in ("and", "or"):
        return _apply_operator(op, args, None, data)
    if op == "not":
        return _apply_operator("not", args, None, data)
    # 二元操作符:args = [field_path, value]
    if not isinstance(args, list) or len(args) != 2:
        return False
    field_path, expected = args
    actual = _resolve_path(data, field_path) if isinstance(field_path, str) else field_path
    return _apply_operator(op, actual, expected, data)


def evaluate_condition(condition: str | None, context: dict[str, Any]) -> bool:
    """求值条件表达式。空 condition 视为无条件(返回 True)。"""
    if not condition or not condition.strip():
        return True
    try:
        expr = json.loads(condition)
    except json.JSONDecodeError as e:
        logger.warning("[hook_engine] 条件 JSON 解析失败: %s", e)
        return False
    try:
        return _eval_logic(expr, context)
    except Exception as e:
        logger.warning("[hook_engine] 条件求值异常: %s", e)
        return False


# ====================== 模板变量替换 ======================


def render_template(template: str | None, context: dict[str, Any]) -> str:
    """渲染 {{var}} 模板,缺失变量替换为空字符串。"""
    if not template:
        return ""

    def repl(m: re.Match[str]) -> str:
        key = m.group(1)
        val = context.get(key)
        if val is None:
            return ""
        if isinstance(val, (dict, list)):
            try:
                return json.dumps(val, ensure_ascii=False)
            except Exception as e:
                logger.warning("hook_engine.render_template 失败: %s", e, exc_info=True)
                return str(val)
        return str(val)

    return _TEMPLATE_RE.sub(repl, template)


# ====================== Hook 引擎主体 ======================


class HookEngine:
    """Hook 引擎:配置存储 + 事件总线 + 执行器 + 日志。

    单例模式(hook_engine),Redis 可用时持久化配置与日志,降级内存。
    日志 LRU 保留最近 1000 条(内存)+ Redis list 1000 条/hook。
    CRUD 方法保持同步(兼容现有 router),持久化通过 fire-and-forget 异步任务。
    """

    def __init__(self, redis_client: Any = None) -> None:
        # Hook 配置:hook_id → hook_dict
        self._hooks: dict[str, dict[str, Any]] = {}
        # 日志:list(LRU,超出 MAX_LOGS 删最旧)
        self._logs: list[dict[str, Any]] = []
        # DLQ 死信队列(内存降级):{hook_id: [entry, ...]}
        self._dlq: dict[str, list[dict[str, Any]]] = {}
        # Redis 客户端(可选,降级内存)
        self._redis: Any = redis_client
        self._use_redis = redis_client is not None
        # 2026-09-08:settings 探测只做一次(失败永久降级内存)。此前失败后
        # _use_redis=False/_redis=None,下次调用会再走探测分支 → 每次操作
        # 都重连(连接拒绝约 2s/次,110 次 DLQ 推送 ≈ 220s,直接卡死测试)。
        self._redis_probed = redis_client is not None
        # 是否已从 Redis 加载配置(惰性,首次 emit 时触发)
        self._loaded = False
        # G-758(2026-10-03):加载生命周期标量(判定住在 _load_lifecycle,唯一一份)。
        # _loaded=False ∧ _load_failures>0 ⇒ "读不到"(待重试/已放弃自动重试),绝不等于空。
        self._load_failures: int = 0
        self._load_next_attempt_s: float = 0.0
        self._load_give_up_logged: bool = False
        # L5-9(2026-08-12):SSE 实时订阅器(单进程内存实现,event → [Queue])
        self._subscribers: dict[str, list[asyncio.Queue[Any]]] = {}

    # ---------- L5-9 SSE 实时订阅器(2026-08-12 立) ----------

    def subscribe(
        self, event: str, queue_factory: Callable[[], Any] | None = None
    ) -> asyncio.Queue[Any]:
        """订阅事件,返回 Queue(SSE 端点消费)。

        单进程内存实现(多实例需换 Redis pub/sub)。emit() 时向订阅者
        广播 context 载荷,队列满时丢弃最旧(防慢消费者阻塞)。

        queue_factory(2026-09-18 立,可选):自定义订阅队列工厂;不传时行为与
        历史完全一致(asyncio.Queue,500 上限)。Agent Engine 借它注入带全局
        入队序号的队列代理 —— 广播路径只依赖 full/put_nowait/get_nowait
        三个方法,故无需在广播里加分支。
        """
        # 变量按声明返回类型标注(而非 Any):工厂可能返回 duck-typed 代理队列,
        # 直接 return Any 会触发 mypy no-any-return(push 门 blocking)。
        q: asyncio.Queue[Any] = (
            queue_factory() if queue_factory is not None else asyncio.Queue(maxsize=500)
        )
        self._subscribers.setdefault(event, []).append(q)
        return q

    def unsubscribe(self, event: str, q: asyncio.Queue[Any]) -> None:
        """取消订阅(SSE 断开时清理)。"""
        subs = self._subscribers.get(event)
        if subs and q in subs:
            subs.remove(q)

    def _broadcast(self, event: str, payload: dict[str, Any]) -> None:
        """向订阅者广播(非阻塞,异常隔离;队列满丢弃最旧)。"""
        subs = self._subscribers.get(event)
        if not subs:
            return
        for q in list(subs):
            try:
                if q.full():
                    with contextlib.suppress(asyncio.QueueEmpty):
                        q.get_nowait()
                q.put_nowait(payload)
            except Exception:
                pass

    def publish_observation(self, event: str, payload: dict[str, Any]) -> None:
        """系统观察事实下行(2026-11-20 立)。

        只走订阅面,**刻意不进 `HOOK_EVENTS`**:那张表是"用户可配的触发器白名单",
        往里面塞系统事实等于允许"钩子运行结果"去点火用户钩子 —— 每跑一枚钩子就
        再发一次 `hook.run`,自激成环。与 `hook.failed` 同一条纪律(直接 `_broadcast`)。

        2026-11-21 第 39 项:`hook.run` 在这里顺带落审计(唯一观察者出口,两条腿
        ——agent_loop 与子代理派发——本就都汇到此处)。落盘失败只 warning,
        绝不反向打断下行;前端内存态(50 条 FIFO + 会话累计)仍是实时视图,
        台账只回答"会话结束后还能查到什么"。
        """
        if event.strip().lower() == "hook.run":
            try:
                from app.core.hook_audit import record_hook_run

                record_hook_run(payload)
            except Exception:  # noqa: BLE001 —— 审计层不许成为新的单点故障
                pass
        self._broadcast(event, payload)

    # ---------- Redis 持久化 ----------

    def set_redis_client(self, client: Any) -> None:
        """注入 Redis 客户端(供 main.py lifespan 或测试调用)。"""
        self._redis = client
        self._use_redis = client is not None
        self._loaded = False  # 重置加载标记,下次 emit 重新加载

    async def _ensure_redis(self) -> Any:
        """确保 Redis 客户端可用,惰性从 settings.redis_url 创建(探测一次,失败永久降级)。"""
        if self._redis is not None:
            return self._redis
        if not self._use_redis:
            if self._redis_probed:
                return None
            self._redis_probed = True
            # 尝试从 settings 创建(仅首次调用)
            try:
                from ..core.config import settings
                if not settings.redis_url or aioredis is None:
                    self._use_redis = False
                    return None
                # protocol=2 强制 RESP2:redis-py 8.x 默认 RESP3(HELLO 3 协商),
                # 老 Redis/Memurai 4.x 不支持会 unknown command HELLO(同 im_bridge)
                self._redis = aioredis.from_url(settings.redis_url, decode_responses=True, protocol=2, socket_connect_timeout=2)
                await self._redis.ping()
                self._use_redis = True
                logger.info("[hook_engine] Redis 已连接,启用持久化")
            except Exception as e:
                logger.warning("[hook_engine] Redis 不可用,降级内存: %s", e)
                self._use_redis = False
                self._redis = None
                return None
        return self._redis

    async def _load_hooks(self) -> None:
        """从 Redis 加载 Hook 配置(启动后首次 emit 时调用,失败降级内存)。

        G-758(2026-10-03,取代旧口径"未读先置真"):旧写法在尝试**前**就把 _loaded
        置真,Redis 读失败 ⇒ "试过了但没读到"被记成"已加载"且余生不再重试 ——
        与 G-748 收口的"finally 置真"是同一型的变体。判定收进 _load_lifecycle
        (唯一一份):读到成功(含空键 = 权威空)或确认内存模式(Redis 不可用是
        **权威语义**,不是"没读到")才固化;读失败不置 loaded,指数退避,到上限停。
        """
        if self._loaded:
            return
        now = _lifecycle_monotonic()
        decision = _decide_attempt(
            loaded=self._loaded,
            failures=self._load_failures,
            next_attempt_s=self._load_next_attempt_s,
            now=now,
        )
        if decision == _DECISION_GAVE_UP:
            if not self._load_give_up_logged:
                self._load_give_up_logged = True
                logger.warning(
                    "[hook_engine] _load_hooks 连续 %d 次读取失败,停止自动重试(状态=读不到,非空表)",
                    self._load_failures,
                )
            return
        if decision == _DECISION_BACKOFF:
            return  # 退避窗口内:本次调用不打 IO
        redis = await self._ensure_redis()
        if redis is None:
            # 内存模式是权威语义(持久化确认不可用 ≠ 没读到)⇒ 固化为已加载
            self._loaded, self._load_failures, self._load_next_attempt_s = _state_after_success()
            return
        try:
            raw = await redis.get(REDIS_HOOKS_KEY)
            if raw:
                data = json.loads(raw)
                if isinstance(data, dict):
                    self._hooks.update(data)
                    logger.info("[hook_engine] 从 Redis 加载 %d 个 Hook 配置", len(data))
            self._loaded, self._load_failures, self._load_next_attempt_s = _state_after_success()
        except Exception as e:
            self._load_failures, self._load_next_attempt_s = _state_after_failure(
                self._load_failures, now
            )
            logger.warning(
                "[hook_engine] 从 Redis 加载 Hook 配置失败(本次降级内存,退避后自动重试): %s", e
            )

    async def _persist_hooks(self) -> None:
        """配置变更时异步写入 Redis(fire-and-forget 调用)。"""
        redis = await self._ensure_redis()
        if redis is None:
            return
        try:
            await redis.set(REDIS_HOOKS_KEY, json.dumps(self._hooks, ensure_ascii=False))
        except Exception as e:
            logger.warning("[hook_engine] 持久化 Hook 配置到 Redis 失败: %s", e)

    async def _persist_log(self, hook_id: str, log_entry: dict[str, Any]) -> None:
        """日志写入 Redis list(LPUSH + LTRIM 保留 1000 条)。"""
        redis = await self._ensure_redis()
        if redis is None:
            return
        try:
            key = f"{REDIS_LOGS_KEY_PREFIX}{hook_id}"
            await redis.lpush(key, json.dumps(log_entry, ensure_ascii=False))
            await redis.ltrim(key, 0, REDIS_LOGS_MAX - 1)
        except Exception as e:
            logger.warning("[hook_engine] 持久化 Hook 日志到 Redis 失败: %s", e)

    def _schedule_persist_hooks(self) -> None:
        """调度异步持久化(fire-and-forget,无事件循环时跳过)。"""
        try:
            spawn(self._persist_hooks(), name="hook-persist-hooks")
        except RuntimeError:
            # 没有运行中的事件循环(如模块加载时),跳过
            pass

    def _schedule_persist_log(self, hook_id: str, log_entry: dict[str, Any]) -> None:
        """调度异步日志持久化(fire-and-forget)。"""
        try:
            spawn(self._persist_log(hook_id, log_entry), name="hook-persist-log")
        except RuntimeError:
            pass

    # ---------- CRUD ----------

    def list_hooks(self, event: str | None = None, owner_id: str | None = None) -> list[dict[str, Any]]:
        """列出 Hook(可选按 event 过滤;P0-5 支持按 owner_id 过滤)。"""
        hooks = list(self._hooks.values())
        if event:
            hooks = [h for h in hooks if h["event"] == event]
        if owner_id is not None:
            # 归属过滤:无 owner_id 字段的历史 Hook 视为系统级,仅管理员可见
            hooks = [h for h in hooks if _owned_by(h, owner_id)]
        # 按创建时间倒序
        hooks.sort(key=lambda h: h["createdAt"], reverse=True)
        return hooks

    def get_hook(self, hook_id: str, owner_id: str | None = None) -> dict[str, Any] | None:
        hook = self._hooks.get(hook_id)
        if hook is None:
            return None
        if owner_id is not None and not _owned_by(hook, owner_id):
            return None
        return hook

    def create_hook(
        self, payload: dict[str, Any], owner_id: str | None = None
    ) -> dict[str, Any]:
        # 等价替代弃用的 datetime.utcnow()（naive UTC 语义不变，2026-09-19 技术债清理）
        now = datetime.now(UTC).replace(tzinfo=None).isoformat() + "Z"
        hook: dict[str, Any] = {
            "id": f"hk-{uuid.uuid4().hex[:12]}",
            "name": payload["name"],
            "description": payload.get("description"),
            "event": payload["event"],
            "condition": payload.get("condition"),
            "action": payload["action"],
            "enabled": payload.get("enabled", True),
            "owner_id": owner_id,  # P0-5 归属:None = 系统级(仅管理员可见/可管)
            "createdAt": now,
            "updatedAt": now,
        }
        self._hooks[hook["id"]] = hook
        logger.info("[hook_engine] 创建 Hook: id=%s name=%s event=%s", hook["id"], hook["name"], hook["event"])
        self._schedule_persist_hooks()
        return hook

    def update_hook(
        self,
        hook_id: str,
        patch: dict[str, Any],
        owner_id: str | None = None,
        *,
        allow_script: bool = False,
    ) -> dict[str, Any] | None:
        hook = self._hooks.get(hook_id)
        if hook is None:
            return None
        if owner_id is not None and not _owned_by(hook, owner_id):
            return None
        # AIS-038 第二道闸:路由层漏判时,引擎也拒绝把动作改成 script(默认拒绝)。
        action = patch.get("action")
        if (
            isinstance(action, dict)
            and action.get("type") == "script"
            and not allow_script
        ):
            logger.warning(
                "[hook_engine] 拒绝非管理员把 Hook 改为 script: id=%s", hook_id
            )
            return None
        for k in ("name", "description", "event", "condition", "action", "enabled"):
            if k in patch:
                hook[k] = patch[k]
        hook["updatedAt"] = datetime.now(UTC).replace(tzinfo=None).isoformat() + "Z"
        self._schedule_persist_hooks()
        return hook

    def delete_hook(self, hook_id: str, owner_id: str | None = None) -> bool:
        hook = self._hooks.get(hook_id)
        if hook is None:
            return False
        if owner_id is not None and not _owned_by(hook, owner_id):
            return False
        ok = self._hooks.pop(hook_id, None) is not None
        if ok:
            self._schedule_persist_hooks()
        return ok

    def toggle_hook(
        self, hook_id: str, enabled: bool, owner_id: str | None = None
    ) -> dict[str, Any] | None:
        hook = self._hooks.get(hook_id)
        if hook is None:
            return None
        if owner_id is not None and not _owned_by(hook, owner_id):
            return None
        hook["enabled"] = enabled
        hook["updatedAt"] = datetime.now(UTC).replace(tzinfo=None).isoformat() + "Z"
        self._schedule_persist_hooks()
        return hook

    # ---------- 日志 ----------

    def list_logs(
        self,
        hook_id: str | None = None,
        limit: int = 100,
        event: str | None = None,
        success: bool | None = None,
        duration_min: int | None = None,
        duration_max: int | None = None,
        since: str | None = None,
        until: str | None = None,
        owner_id: str | None = None,
    ) -> list[dict[str, Any]]:
        """列出日志(支持多维过滤:event/success/duration/时间范围)。

        Args:
            hook_id: 按 Hook ID 过滤
            limit: 返回最大条数(1-1000)
            event: 按触发事件过滤
            success: 按成功/失败过滤
            duration_min: 耗时下限(ms,含)
            duration_max: 耗时上限(ms,含)
            since: 起始时间(ISO 字符串比较,含)
            until: 截止时间(ISO 字符串比较,含)
            owner_id: 归属过滤(None = 管理员/系统级不过滤;非 None 只回该主体名下 Hook
                的日志)。`GET /hooks/logs` 的全量档必须传它,否则等于把全站执行日志
                (含 url/command 上下文与失败原因)端给任何已登录用户。
        """
        logs = self._logs
        if hook_id:
            logs = [l for l in logs if l["hookId"] == hook_id]
        if owner_id is not None:
            # 归属过滤(批 63 / G-258 A 组):`GET /hooks/logs` 的全量档过去把**全站**Hook
            # 的执行日志(含 url/command 上下文与失败原因)端给任何已登录用户。约定与本
            # 模块其它 owner 过滤同形(`list_hooks:528`):None = 管理员/系统级,不过滤。
            # 副作用如实登记:hook 被删后其日志不再出现在任何人的列表里(那批行已无属主
            # 可对账)—— 与 get_hook 的 404 同一条口径,宁可少给不可多给。
            owned = {h["id"] for h in self._hooks.values() if _owned_by(h, owner_id)}
            logs = [l for l in logs if l["hookId"] in owned]
        if event:
            logs = [l for l in logs if l.get("event") == event]
        if success is not None:
            logs = [l for l in logs if l.get("success") is success]
        if duration_min is not None:
            logs = [l for l in logs if l.get("duration", 0) >= duration_min]
        if duration_max is not None:
            logs = [l for l in logs if l.get("duration", 0) <= duration_max]
        if since:
            logs = [l for l in logs if l.get("triggeredAt", "") >= since]
        if until:
            logs = [l for l in logs if l.get("triggeredAt", "") <= until]
        # 倒序(最新在前)
        sorted_logs = sorted(logs, key=lambda l: l["triggeredAt"], reverse=True)
        return sorted_logs[: max(1, min(limit, MAX_LOGS))]

    def get_stats(self, hook_id: str | None = None) -> dict[str, Any]:
        """计算 Hook 执行统计(可选按 hook_id 过滤)。

        Returns:
            {total, success, failed, avgDuration}
        """
        logs = self._logs
        if hook_id:
            logs = [l for l in logs if l["hookId"] == hook_id]
        total = len(logs)
        if total == 0:
            return {"total": 0, "success": 0, "failed": 0, "avgDuration": 0}
        success_count = sum(1 for l in logs if l.get("success"))
        failed_count = total - success_count
        total_duration = sum(l.get("duration", 0) for l in logs)
        avg_duration = round(total_duration / total, 2) if total else 0
        return {
            "total": total,
            "success": success_count,
            "failed": failed_count,
            "avgDuration": avg_duration,
        }

    def _append_log(self, log_entry: dict[str, Any]) -> None:
        self._logs.append(log_entry)
        # LRU:超出上限删最旧
        if len(self._logs) > MAX_LOGS:
            self._logs = self._logs[-MAX_LOGS:]
        # 异步持久化到 Redis(fire-and-forget)
        self._schedule_persist_log(log_entry["hookId"], log_entry)

    # ---------- 事件总线 ----------

    async def emit(
        self, event: str, context: dict[str, Any], owner_id: str | None = None
    ) -> list[dict[str, Any]]:
        """事件总线:触发所有匹配该事件的 Hook。

        - event: HookEvent 字符串(如 'tool.before')
        - context: 上下文字典(tool/args/result/sessionId/userId 等)
        - owner_id: **调用方主体**(G-258 B 组 / 本票)。非 None 时只触发该主体名下的
          Hook。不传(None)= 不按归属收窄,与改动前逐字同行为 —— 进程内调用方
          (`agent_loop_v2` / `agent_engine` / `llm_gateway` / `mcp_server`)因此完全不受影响;
          它们本来就以"系统总线"的身份代发事件,手里也没有一个可传给这里的用户主体。
          **HTTP 面 `POST /hooks/emit` 必须传**(由 router 用令牌主体传),否则等于
          "任何已登录用户都能点火别人的 webhook 或脚本" —— 别人的脚本里带着别人的
          凭据与外部地址,触发的副作用与执行证据都记在别人头上(账面还回 200)。

        返回本次触发产生的日志列表(条件不匹配的 Hook 不触发,不记日志)。
        所有动作异步执行,失败仅记录 error 日志,不抛错。
        """
        if event not in HOOK_EVENTS:
            logger.warning("[hook_engine] 未知事件: %s", event)
            return []

        # 惰性加载 Redis 配置(首次 emit 时触发)
        await self._load_hooks()

        # L5-9(2026-08-12):向 SSE 订阅者广播(非阻塞,异常隔离,不丢主流程)
        try:
            self._broadcast(event, context)
        except Exception:
            logger.debug("[hook_engine] broadcast 失败(降级,不阻塞): event=%s", event)

        triggered_logs: list[dict[str, Any]] = []
        # 取所有 enabled 且 event 匹配的 Hook(快照,避免执行过程中被修改),
        # 并按调用方主体收窄(G-258 B 组)。归属判据走 `_owned_by` 那一份实现,与
        # list_hooks/get_hook 同形:`owner_id=None` 的条目(历史遗留/系统级)对任何真实
        # 主体都不匹配 —— 所以经 HTTP 口触发的普通用户**不再点火系统级 Hook**。
        # 这是有意的行为收紧,如实登记:系统级 Hook 现在只能由进程内总线或管理员点火。
        candidates = [
            h
            for h in self._hooks.values()
            if h["enabled"]
            and h["event"] == event
            and (owner_id is None or _owned_by(h, owner_id))
        ]
        for hook in candidates:
            try:
                matched = evaluate_condition(hook.get("condition"), context)
                if not matched:
                    continue
                log = await self._execute_hook(hook, event, context)
                triggered_logs.append(log)
                self._append_log(log)
            except Exception as e:
                logger.exception("[hook_engine] Hook 执行异常: hook_id=%s err=%s", hook["id"], e)
                err_log = self._make_log(
                    hook["id"], event, success=False, duration=0, error=str(e)
                )
                triggered_logs.append(err_log)
                self._append_log(err_log)
        # 发射 hook.emitted 事件
        try:
            from .orchestration_hub import orchestration_hub
            await orchestration_hub.emit(
                event_type="hook.emitted",
                source_pillar="hook",
                payload={
                    "event": event,
                    "hook_count": len(triggered_logs),
                    "success_count": sum(1 for r in triggered_logs if r.get("success")),
                },
                severity="info",
            )
        except Exception:
            logger.exception("[hook_engine] hook_emitted_event_failed: event=%s", event)
        return triggered_logs

    async def _execute_hook(
        self, hook: dict[str, Any], event: str, context: dict[str, Any],
        replay: bool = False,
    ) -> dict[str, Any]:
        """执行单个 Hook(已通过条件匹配),返回日志条目。带指数退避重试。

        重试策略:
          - log 动作不重试
          - notify 动作重试 1 次
          - webhook/script 动作按 config.retry_count(默认 0,最大 3)
          - 重试间隔:retry_delay * (2 ** attempt) 指数退避(1s, 2s, 4s)
        """
        action = hook.get("action", {})
        action_type = action.get("type")
        config = action.get("config", {}) or {}
        start = time.time()

        # P0-5 执行侧兜底(2026-10-28 安全审计立):创建门禁(routers/hooks.py)只拦新实体,
        # 2026-08-05 策略生效前入库的 script/webhook 存量、以及绕过创建接口直改 Redis 的记录,
        # 此前在 HOOK_ALLOWED_ACTIONS 为空时仍会照常执行 —— 判据仍走 _action_allowed 单源
        # (§0.6),失效方向是"拒绝并记失败日志"(静默放行与假装成功都不许)。
        # AIS-036:notify 的 webhook 渠道经 _effective_high_risk_action 归入 webhook 档,
        # 不再以 "notify" 之名绕过白名单;低风险 notify(toast/notification/email)不受影响。
        # 早退不入 DLQ:白名单拒绝是终态裁决,DLQ 重处理回到这里仍会被拒,重试无意义。
        gated_type = _effective_high_risk_action(action_type, config.get("channel"))
        if gated_type is not None and not _action_allowed(gated_type):
            logger.warning(
                "[hook_engine] 高危动作执行被白名单拒绝: hook_id=%s type=%s channel=%s (HOOK_ALLOWED_ACTIONS 未含该项)",
                hook.get("id"),
                action_type,
                config.get("channel"),
            )
            return self._make_log(
                hook_id=hook["id"],
                event=event,
                success=False,
                duration=0,
                result=None,
                error=f"高危动作 {gated_type} 未获执行授权:需服务端 HOOK_ALLOWED_ACTIONS 白名单显式放行(2026-08-05 P0-5 策略,执行侧兜底)",
                input_payload=context,
                replay=replay,
            )

        # 解析重试配置
        retry_count = self._resolve_retry_count(action_type, config)
        retry_delay = self._resolve_retry_delay(config)

        success = False
        last_result: str | None = None
        last_err: str | None = None
        # G-87 补链:失败现场的**可举证事实**出参(目前只有 script 执行器回填 exit_code/stderr;
        # 其余动作类型不回填任何键 —— 前端对缺席字段不渲染,而不是显示一个编出来的 0)。
        facts: dict[str, Any] = {}

        for attempt in range(retry_count + 1):
            result_str: str | None = None
            err_str: str | None = None
            try:
                if action_type == "webhook":
                    result_str, err_str = await self._run_webhook(config, event, context)
                elif action_type == "script":
                    result_str, err_str = await self._run_script(
                        config, event, context, facts
                    )
                elif action_type == "log":
                    result_str, err_str = self._run_log(config, event, context)
                elif action_type == "notify":
                    result_str, err_str = await self._run_notify(config, event, context)
                else:
                    err_str = f"未知动作类型: {action_type}"
                if err_str is None:
                    success = True
                    last_result = result_str
                    last_err = None
                    break
                # 失败:记录错误,准备重试
                last_result = result_str
                last_err = err_str
            except Exception as e:
                last_err = str(e)

            # 重试逻辑(本次失败且还有重试机会)
            if attempt < retry_count:
                delay = retry_delay * (2 ** attempt)
                logger.info(
                    "[hook_engine] Hook 重试: hook_id=%s attempt=%d/%d err=%s next_retry_in=%.1fs",
                    hook["id"], attempt + 1, retry_count, last_err, delay,
                )
                await asyncio.sleep(delay)

        duration_ms = int((time.time() - start) * 1000)
        log = self._make_log(
            hook_id=hook["id"],
            event=event,
            success=success,
            duration=duration_ms,
            result=last_result,
            error=last_err,
            input_payload=context,
            replay=replay,
        )
        # 重试耗尽仍失败 → 入 DLQ(2026-07-22 立)
        if not success:
            await self._push_dlq(hook["id"], context, last_err or "未知错误", retry_count)
            self._broadcast_hook_failed(
                hook=hook,
                event=event,
                context=context,
                error=last_err or "未知错误",
                duration_ms=duration_ms,
                action_type=action_type,
                config=config,
                facts=facts,
            )
            # 发射 hook.failed 事件(重试耗尽后)
            try:
                from .orchestration_hub import orchestration_hub
                await orchestration_hub.emit(
                    event_type="hook.failed",
                    source_pillar="hook",
                    payload={
                        "hook_id": hook["id"],
                        "event": event,
                        "error": (last_err or "未知错误")[:200],
                    },
                    severity="warning",
                )
            except Exception:
                logger.exception("[hook_engine] hook_failed_event_emit_failed: hook_id=%s event=%s", hook["id"], event)
        return log

    def _broadcast_hook_failed(
        self,
        *,
        hook: dict[str, Any],
        event: str,
        context: dict[str, Any],
        error: str,
        duration_ms: int,
        action_type: Any,
        config: dict[str, Any],
        facts: dict[str, Any],
    ) -> None:
        """向 hook 订阅者广播 `hook.failed`(G-87 缺环的源头;2026-10-29 立)。

        **为什么不走 `emit()`**:见上方 `HOOK_FAILED_EVENT` 段头注 ① —— `emit()` 会去
        匹配并执行用户配置的 hook,把"hook 失败"当成触发源会让一次失败自激成环;
        且 `HOOK_EVENTS` 是触发器白名单,系统事实不该混进去。这里直接走订阅面。

        载荷逐字段的**取得与取不到**,如实登记(前端六态卡按 `HookFailureContext` 六字段收):
          · hookId     —— 恒有(`hook["id"]`);
          · hookName   —— 恒有(`hook.get("name")`,用户创建时的名字);
          · hookEvent  —— 恒有(触发事件名,如 `tool.before`);
          · command    —— **只有 script 动作有**;取 `config["command"]` 并过脱敏出口;
                          其它动作类型整键省略(webhook 的 url 不外泄到端上);
          · stderr     —— **只有 script 动作真失败回填了才能取到**;timeout/命令未配置/
                          被敏感模式拒/子进程启动失败这几档都**没有 stderr 可给**,
                          此时整键省略(不补空串 —— 空串会被读成"命令确实没输出");
          · exitCode   —— 同上,只有真跑完且非零才有;超时被杀进程**无退出码**;
          · durationMs —— 恒有(墙钟,含重试与退避等待,是"用户实际等了多久");
          · failedAt   —— 恒有。
        `state` 取 `timedOut` / `failed` 两档:timeout 由执行器的事实位 `facts["timeout"]`
        给出(不在散文里找"超时"二字 —— 文案一改就静默失效)。
        """
        try:
            session_id = str(context.get("session_id") or context.get("run_id") or "")
            payload: dict[str, Any] = {
                "type": HOOK_FAILED_EVENT,
                "hook_id": str(hook.get("id") or ""),
                "hook_name": str(hook.get("name") or ""),
                "event": event,
                "state": "timedOut" if facts.get("timeout") else "failed",
                "error": error[:HOOK_FAILED_STDERR_MAX],
                "duration_ms": int(duration_ms),
                "failed_at": datetime.now(UTC).replace(tzinfo=None).isoformat() + "Z",
                # 转发层(tasks/stream / {agent_id}/stream)按这两个键过滤归属,
                # 缺了就是被 fail-closed 静默丢掉(`""` 只对 execute/stream 的宽松档成立)。
                "session_id": session_id,
                "run_id": session_id,
                "action_type": str(action_type or ""),
            }
            if action_type == "script":
                command = _redact_event_text(
                    str(config.get("command") or ""), HOOK_FAILED_COMMAND_MAX
                )
                if command:
                    payload["command"] = command
            raw_stderr = facts.get("stderr")
            stderr = _redact_event_text(
                raw_stderr if isinstance(raw_stderr, str) else None, HOOK_FAILED_STDERR_MAX
            )
            if stderr:
                payload["stderr"] = stderr
            exit_code = facts.get("exit_code")
            if isinstance(exit_code, int):
                payload["exit_code"] = exit_code
            self._broadcast(HOOK_FAILED_EVENT, payload)
        except Exception:  # noqa: BLE001 - 观测面失败绝不阻塞 hook 主链路
            logger.exception(
                "[hook_engine] hook_failed_broadcast_failed: hook_id=%s event=%s",
                hook.get("id"),
                event,
            )

    def _resolve_retry_count(self, action_type: str, config: dict[str, Any]) -> int:
        """解析重试次数:log 不重试,notify 重试 1 次,webhook/script 按 config.retry_count。"""
        if action_type == "log":
            return 0
        if action_type == "notify":
            return 1
        # webhook / script:从 config 读取,默认 0,最大 3
        raw = config.get("retry_count", DEFAULT_RETRY_COUNT)
        try:
            count = int(raw)
        except (TypeError, ValueError):
            count = DEFAULT_RETRY_COUNT
        return max(0, min(count, MAX_RETRY_COUNT))

    def _resolve_retry_delay(self, config: dict[str, Any]) -> float:
        """解析重试延迟(指数退避 base,秒)。"""
        raw = config.get("retry_delay", DEFAULT_RETRY_DELAY)
        try:
            delay = float(raw)
        except (TypeError, ValueError):
            delay = DEFAULT_RETRY_DELAY
        return max(0.0, delay)

    # ---------- 执行器 ----------

    async def _run_webhook(
        self, config: dict[str, Any], event: str, context: dict[str, Any]
    ) -> tuple[str | None, str | None]:
        url = config.get("url")
        if not url:
            return None, "webhook url 未配置"
        # AIS-036 SSRF 防线(出站前必过,notify(channel=webhook) 经 _run_notify 复用本
        # 函数同受此闸):复用 screenshot_service._validate_url_ssrf 单源 —— 仅 http/https、
        # 禁显式非白名单端口、私网/回环/链路本地/云元数据地址一律拒绝,域名过 DNS 校验。
        # 被拒即早退,不发任何请求(httpx 客户端尚未创建)。
        from .screenshot_service import _validate_url_ssrf

        ok_ssrf, ssrf_reason = _validate_url_ssrf(str(url))
        if not ok_ssrf:
            logger.warning(
                "[hook_engine] webhook 出站被 SSRF 策略拒绝: url=%s reason=%s",
                url,
                ssrf_reason,
            )
            return None, f"webhook URL 被 SSRF 策略拒绝: {ssrf_reason}"
        method = config.get("method", "POST").upper()
        headers = dict(config.get("headers") or {"Content-Type": "application/json"})
        body_template = config.get("body")
        # 渲染 body 模板
        body_text = render_template(body_template, context) if body_template else json.dumps(
            {"event": event, "context": context}, ensure_ascii=False
        )
        # HMAC-SHA256 签名(secret 为空时不签名,向后兼容)
        secret = config.get("secret")
        if secret:
            signature = hmac.new(
                secret.encode("utf-8"),
                body_text.encode("utf-8"),
                hashlib.sha256,
            ).hexdigest()
            headers["X-Hook-Signature"] = f"sha256={signature}"
        try:
            import httpx
        except ImportError:
            return None, "httpx 未安装,无法执行 webhook"
        try:
            async with httpx.AsyncClient(timeout=WEBHOOK_TIMEOUT) as client:
                response = await client.request(
                    method,
                    url,
                    headers=headers,
                    content=body_text if method != "GET" else None,
                )
                result = f"HTTP {response.status_code}"
                if response.status_code >= 400:
                    return result, f"webhook 返回错误状态: {response.status_code}"
                return result, None
        except httpx.TimeoutException:
            return None, f"webhook 超时({WEBHOOK_TIMEOUT}s)"
        except Exception as e:
            return None, f"webhook 失败: {e}"

    async def _run_script(
        self, config: dict[str, Any], event: str, context: dict[str, Any],
        facts: dict[str, Any] | None = None,
    ) -> tuple[str | None, str | None]:
        """执行 script 动作。

        `facts`(2026-10-29 G-87 补链,可选出参):把"失败现场里可举证的事实"回填给调用方,
        供 `hook.failed` 事件携带。此前 exitCode 与 stderr 只被拼进错误散文
        (`script 退出码 N: ...`)—— 前端六态卡要的是分字段证据,从散文反解析既脆、又会
        在文案改动时静默失效。取值口径:
          · exit_code —— 只在子进程**真跑完并返回非零**时写入;超时被杀进程没有退出码,
            那一格留空(由 state='timedOut' 表达),绝不补 0;
          · stderr    —— 原始解码文本(未脱敏),脱敏由发射点统一过一次既有出口。
        """
        command = config.get("command")
        if not command:
            return None, "script command 未配置"
        # 安全检查:禁止访问敏感路径
        if _SENSITIVE_RE.search(command):
            return None, "script 命令包含敏感模式,被安全策略拒绝"
        # 注入环境变量(只读 context)
        # 2026-10-31 安全强化第 14 批:此前是 os.environ.copy() —— hook 脚本由用户配置,
        # 完整继承等于把 provider API key / JWT_SECRET / 内部共享密钥交给脚本。
        # 判据取 core/exec_env 六步构造器单源(CORE 白名单 + KEY/SECRET/TOKEN 形名排除),
        # 与 generate_test / task_executors 同档。
        from app.core.exec_env import (
            ShellEnvironmentPolicy,
            ShellEnvironmentPolicyInherit,
            populate_env,
        )

        env = populate_env(
            list(os.environ.items()),
            ShellEnvironmentPolicy(
                inherit=ShellEnvironmentPolicyInherit.CORE,
                ignore_default_excludes=False,
            ),
        )
        env["HOOK_EVENT"] = event
        env["HOOK_CONTEXT"] = json.dumps(context, ensure_ascii=False)
        # 沙箱目录
        try:
            SANDBOX_DIR.mkdir(parents=True, exist_ok=True)
        except Exception:
            logger.exception("[hook_engine] sandbox_dir_create_failed: path=%s", str(SANDBOX_DIR))
        try:
            # Windows 用 cmd /c,Unix 用 sh -c
            if os.name == "nt":
                proc = await asyncio.create_subprocess_exec(
                    "cmd", "/c", command,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                    cwd=str(SANDBOX_DIR),
                    env=env,
                )
            else:
                # 2026-09-10 修复:改用 sh -c 执行。原实现 shlex.split + exec 不经
                # shell,导致 $HOOK_EVENT/$HOOK_CONTEXT 环境变量注入形同虚设
                # (子进程收到字面量 "$HOOK_EVENT")。与 Windows 分支 cmd /c 对齐,
                # 保留 _SENSITIVE_RE 敏感模式拦截(在进入本函数前已执行)。
                proc = await asyncio.create_subprocess_exec(
                    "sh", "-c", command,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                    cwd=str(SANDBOX_DIR),
                    env=env,
                )
            try:
                stdout_bytes, stderr_bytes = await asyncio.wait_for(
                    proc.communicate(), timeout=SCRIPT_TIMEOUT
                )
            except TimeoutError:
                proc.kill()
                await proc.wait()
                if facts is not None:
                    # 超时是**可举证的事实位**(不在散文里找"超时"二字):被杀进程没有退出码,
                    # exit_code 与 stderr 都不写 —— 前端据 state='timedOut' 表达终态,
                    # 不拿编出来的 0 冒充"跑完了但退出码是 0"。
                    facts["timeout"] = True
                return None, f"script 超时({SCRIPT_TIMEOUT}s)"
            stdout_text = (stdout_bytes or b"").decode("utf-8", errors="replace")[:SCRIPT_MAX_OUTPUT]
            stderr_text = (stderr_bytes or b"").decode("utf-8", errors="replace")[:SCRIPT_MAX_OUTPUT]
            # mypy strict:proc.returncode 的类型是 int | None(进程未被 wait 过时为 None)。
            # 这里已经 communicate() 返回 => 进程确实退出、值必然有;显式收窄成 int,
            # 不写 `or 0`(0 是成功退出这个肯定结论,拿它兜未知值就是把没判写成判过)。
            _rc = proc.returncode
            if _rc is None:
                return None, "script 启动后未取得退出码(进程状态未知)"
            if _rc != 0:
                if facts is not None:
                    # 只回填**真观测到**的退出码(stderr 原文交给发射点脱敏)
                    facts["exit_code"] = int(_rc)
                    facts["stderr"] = stderr_text
                return stdout_text or None, f"script 退出码 {_rc}: {stderr_text}"
            return stdout_text or "OK", None
        except Exception as e:
            return None, f"script 执行失败: {e}"

    def _run_log(
        self, config: dict[str, Any], event: str, context: dict[str, Any]
    ) -> tuple[str | None, str | None]:
        message = render_template(config.get("message"), context) or json.dumps(
            {"event": event, "context": context}, ensure_ascii=False
        )
        try:
            LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
            with LOG_FILE.open("a", encoding="utf-8") as f:
                line = f"[{datetime.now(UTC).replace(tzinfo=None).isoformat()}Z] event={event} msg={message}\n"
                f.write(line)
            return f"written {len(message)} chars", None
        except Exception as e:
            return None, f"log 写入失败: {e}"

    async def _run_notify(
        self, config: dict[str, Any], event: str, context: dict[str, Any]
    ) -> tuple[str | None, str | None]:
        """通知动作:支持 toast / email / webhook 三渠道(默认 toast)。

        toast:写入 app.state["notifications"] 队列(前端轮询 /api/notifications 获取)
        email:本服务**没有**邮件出口 ⇒ 一律如实返回失败(2026-11-01 改判;原先"降级视为成功"
            会让每枚 notify(email) 在从未投递的情况下报绿。到人邮件的唯一通道在
            apps/api/scripts/notify-deploy-failure.ts,见 AGENTS §5e)
        webhook:复用 webhook 执行器发送通知
        notification:视为 toast 的别名(兼容旧配置)
        """
        channel = config.get("channel", "toast")
        message = render_template(config.get("message"), context) or f"Hook 触发: {event}"

        if channel in ("toast", "notification"):
            await self._notify_toast(event, message, context)
            return f"notify({channel})", None

        if channel == "email":
            err = await self._notify_email(config, event, message, context)
            if err:
                return None, f"notify(email) 失败: {err}"
            return "notify(email)", None

        if channel == "webhook":
            # 复用 webhook 执行器
            webhook_config = {
                "url": config.get("url"),
                "method": config.get("method", "POST"),
                "headers": config.get("headers"),
                "body": config.get("body") or message,
                "secret": config.get("secret"),
            }
            result, err = await self._run_webhook(webhook_config, event, context)
            if err:
                return result, f"notify(webhook) 失败: {err}"
            return f"notify(webhook): {result}", None

        return None, f"未知通知渠道: {channel}"

    async def _notify_toast(
        self, event: str, message: str, context: dict[str, Any]
    ) -> None:
        """toast 通知:写入 app.state["notifications"] 队列(前端轮询获取)。

        通过惰性导入 fastapi_app 获取 app.state(避免循环导入)。
        app.state 不存在 notifications 属性时惰性创建。
        """
        try:
            from ..main import fastapi_app
            if not hasattr(fastapi_app.state, "notifications"):
                fastapi_app.state.notifications = []
            fastapi_app.state.notifications.append({
                "id": f"ntf-{uuid.uuid4().hex[:12]}",
                "event": event,
                "message": message,
                "createdAt": datetime.now(UTC).replace(tzinfo=None).isoformat() + "Z",
                "read": False,
            })
        except Exception as e:
            logger.warning("[hook_engine] toast 通知写入失败(降级日志): %s", e)
        logger.info("[hook_engine] notify(toast): event=%s msg=%s", event, message)

    async def _notify_email(
        self, config: dict[str, Any], event: str, message: str, context: dict[str, Any]
    ) -> str | None:
        """email 通知:本服务**没有**邮件出口,一律如实返回失败(2026-11-01 改)。

        Returns:
            None=成功,str=错误信息(投递未发生就必须是 str,不能是 None)
        """
        to = config.get("to") or config.get("email")
        subject = config.get("subject") or f"Hook 通知: {event}"
        try:
            from ..services.email_service import send_email
            await send_email(to=to, subject=subject, body=message)
            logger.info("[hook_engine] notify(email) 已发送: to=%s subject=%s", to, subject)
            return None
        except ImportError:
            # 2026-11-01 安全强化:原先这里 `return None  # 降级视为成功` —— 而本进程**没有**
            # email_service 这个模块(全仓 0 命中),于是每一枚 `notify: email` hook 都在
            # "从未投递"的情况下报告成功。Hook 是审计/告警到人通道(本仓到人只有邮件一条,
            # 见 AGENTS §5e),假绿等于把告警整条埋掉 —— 本仓反复实测到的失效形态正是"安静"。
            # 判据失效时唯一的出路是多要一次显式说明,绝不能是"看起来成功"。
            logger.error(
                "[hook_engine] notify(email) 未投递:本服务无 email_service 出口"
                " —— 到人邮件请走 apps/api/scripts/notify-deploy-failure.ts(AGENTS §5e):"
                " to=%s subject=%s",
                to,
                subject,
            )
            return (
                "email_service 不存在,notify(email) 未投递"
                "(ai-service 无邮件出口;到人邮件唯一通道 = apps/api 的 notify-deploy-failure,"
                "见 AGENTS §5e)"
            )
        except Exception as e:
            return f"email 发送失败: {e}"

    # ---------- 测试接口 ----------

    async def test_hook(
        self, hook_id: str, event: str, context: dict[str, Any]
    ) -> dict[str, Any]:
        """测试 Hook:模拟触发,返回日志(不写入持久日志)。

        返回 {triggered: bool, logs: [HookLog]}
        """
        hook = self._hooks.get(hook_id)
        if hook is None:
            return {"triggered": False, "logs": []}
        # 临时强制 event 为参数传入的 event(忽略 hook.event 字段)
        # 条件匹配
        if not evaluate_condition(hook.get("condition"), context):
            return {"triggered": False, "logs": []}
        # 临时启用并执行
        original_enabled = hook["enabled"]
        original_event = hook["event"]
        hook["enabled"] = True
        hook["event"] = event
        try:
            log = await self._execute_hook(hook, event, context)
        finally:
            hook["enabled"] = original_enabled
            hook["event"] = original_event
        return {"triggered": True, "logs": [log]}

    # ---------- 工具 ----------

    def _make_log(
        self,
        hook_id: str,
        event: str,
        success: bool,
        duration: int,
        result: str | None = None,
        error: str | None = None,
        input_payload: dict[str, Any] | None = None,
        replay: bool = False,
        skipped: bool = False,
    ) -> dict[str, Any]:
        return {
            "id": f"hl-{uuid.uuid4().hex[:12]}",
            "hookId": hook_id,
            "event": event,
            "triggeredAt": datetime.now(UTC).replace(tzinfo=None).isoformat() + "Z",
            "success": success,
            "duration": duration,
            "result": result,
            "error": error,
            "inputPayload": input_payload,
            "replay": replay,
            "skipped": skipped,
        }

    # ---------- DLQ 死信队列(2026-07-22 立)----------

    async def _push_dlq(
        self, hook_id: str, payload: dict[str, Any], error: str, retry_count: int
    ) -> None:
        """失败 Hook 入 DLQ(Redis list LPUSH + LTRIM 100,降级内存)。"""
        entry = {
            "id": f"dlq-{uuid.uuid4().hex[:12]}",
            "hookId": hook_id,
            "originalPayload": payload,
            "error": error,
            "failedAt": datetime.now(UTC).replace(tzinfo=None).isoformat() + "Z",
            "retryCount": retry_count,
        }
        redis = await self._ensure_redis()
        if redis is not None:
            try:
                key = f"{REDIS_DLQ_KEY_PREFIX}{hook_id}"
                await redis.lpush(key, json.dumps(entry, ensure_ascii=False))
                await redis.ltrim(key, 0, DLQ_MAX_ENTRIES - 1)
                return
            except Exception as e:
                logger.warning("[hook_engine] DLQ 写入 Redis 失败,降级内存: %s", e)
        # 内存降级
        self._dlq.setdefault(hook_id, []).insert(0, entry)
        if len(self._dlq[hook_id]) > DLQ_MAX_ENTRIES:
            self._dlq[hook_id] = self._dlq[hook_id][:DLQ_MAX_ENTRIES]

    async def list_dlq(self, hook_id: str) -> list[dict[str, Any]]:
        """返回指定 Hook 的 DLQ 列表(最新在前)。"""
        redis = await self._ensure_redis()
        if redis is not None:
            try:
                key = f"{REDIS_DLQ_KEY_PREFIX}{hook_id}"
                raw = await redis.lrange(key, 0, DLQ_MAX_ENTRIES - 1)
                return [json.loads(item) for item in raw]
            except Exception as e:
                logger.warning("[hook_engine] DLQ 读取 Redis 失败,降级内存: %s", e)
        return list(self._dlq.get(hook_id, []))

    async def reprocess_dlq(self, hook_id: str, entry_id: str) -> dict[str, Any] | None:
        """从 DLQ 重新处理指定条目(重新执行 + 移除 DLQ 条目)。"""
        entries = await self.list_dlq(hook_id)
        target = next((e for e in entries if e["id"] == entry_id), None)
        if target is None:
            return None
        hook = self._hooks.get(hook_id)
        if hook is None:
            return None
        # 重新执行(replay 标记)
        log = await self._execute_hook(
            hook, "dlq.reprocess", target["originalPayload"], replay=True
        )
        self._append_log(log)
        # 从 DLQ 移除该条目
        await self._remove_dlq_entry(hook_id, entry_id)
        return log

    async def _remove_dlq_entry(self, hook_id: str, entry_id: str) -> None:
        """从 DLQ 移除指定条目。"""
        redis = await self._ensure_redis()
        if redis is not None:
            try:
                key = f"{REDIS_DLQ_KEY_PREFIX}{hook_id}"
                raw_list = await redis.lrange(key, 0, -1)
                for raw in raw_list:
                    entry = json.loads(raw)
                    if entry.get("id") == entry_id:
                        await redis.lrem(key, 1, raw)
                        return
            except Exception as e:
                logger.warning("[hook_engine] DLQ 移除 Redis 失败: %s", e)
        # 内存降级
        if hook_id in self._dlq:
            self._dlq[hook_id] = [e for e in self._dlq[hook_id] if e["id"] != entry_id]

    async def clear_dlq(self, hook_id: str) -> int:
        """清空指定 Hook 的 DLQ,返回清除条数。"""
        redis = await self._ensure_redis()
        if redis is not None:
            try:
                key = f"{REDIS_DLQ_KEY_PREFIX}{hook_id}"
                count = await redis.llen(key)
                await redis.delete(key)
                return cast(int, count)
            except Exception as e:
                logger.warning("[hook_engine] DLQ 清空 Redis 失败: %s", e)
        count = len(self._dlq.get(hook_id, []))
        self._dlq.pop(hook_id, None)
        return count

    # ---------- Webhook 重放(2026-07-22 立)----------

    async def replay_log(self, hook_id: str, log_id: str) -> dict[str, Any] | None:
        """重放指定日志记录:从日志读取 input_payload,重新执行。"""
        hook = self._hooks.get(hook_id)
        if hook is None:
            return None
        log = next(
            (l for l in self._logs if l["id"] == log_id and l["hookId"] == hook_id),
            None,
        )
        if log is None:
            return None
        payload = log.get("inputPayload") or {}
        event = log.get("event", "replay")
        new_log = await self._execute_hook(hook, event, payload, replay=True)
        self._append_log(new_log)
        return new_log

    async def replay_all(
        self, hook_id: str, since: str | None = None, until: str | None = None
    ) -> list[dict[str, Any]]:
        """批量重放时间范围内的所有触发(since/until 为 ISO 字符串,含)。"""
        hook = self._hooks.get(hook_id)
        if hook is None:
            return []
        logs = [l for l in self._logs if l["hookId"] == hook_id]
        if since:
            logs = [l for l in logs if l.get("triggeredAt", "") >= since]
        if until:
            logs = [l for l in logs if l.get("triggeredAt", "") <= until]
        results: list[dict[str, Any]] = []
        for log in logs:
            payload = log.get("inputPayload") or {}
            event = log.get("event", "replay")
            new_log = await self._execute_hook(hook, event, payload, replay=True)
            self._append_log(new_log)
            results.append(new_log)
        return results

    # ---------- 健康检查(2026-07-22 立)----------

    def health_check(self, hook_id: str | None = None) -> dict[str, Any]:
        """所有 Hook 健康检查(可选按 hook_id 过滤)。

        Returns:
            {summary: {total, healthy, degraded, unhealthy, stale}, hooks: [...]}
        """
        hooks = list(self._hooks.values())
        if hook_id:
            hooks = [h for h in hooks if h["id"] == hook_id]
        results = [self._check_one_health(h) for h in hooks]
        summary = {
            "total": len(results),
            "healthy": sum(1 for r in results if r["status"] == "healthy"),
            "degraded": sum(1 for r in results if r["status"] == "degraded"),
            "unhealthy": sum(1 for r in results if r["status"] == "unhealthy"),
            "stale": sum(1 for r in results if r["status"] == "stale"),
        }
        # 发射 hook.health_degraded 事件(非 healthy 状态)
        for r in results:
            status = r.get("status", "healthy")
            if status == "healthy":
                continue
            try:
                from .orchestration_hub import orchestration_hub
                severity = "warning" if status == "degraded" else "critical"
                try:
                    spawn(orchestration_hub.emit(
                        event_type="hook.health_degraded",
                        source_pillar="hook",
                        payload={
                            "hook_id": r.get("hookId", ""),
                            "status": status,
                            "success_rate": r.get("successRate", 0.0),
                        },
                        severity=severity,
                    ), name="hook-health-degraded")
                except RuntimeError:
                    pass  # 无运行中的事件循环,跳过
            except Exception:
                logger.exception("[hook_engine] hook_health_degraded_event_failed: hook_id=%s status=%s", r.get("hookId", ""), status)
        return {"summary": summary, "hooks": results}

    def _check_one_health(self, hook: dict[str, Any]) -> dict[str, Any]:
        """单个 Hook 健康检查:24h 成功率 + 平均耗时 + 最后触发 + stale 判定。"""
        now = datetime.now(UTC).replace(tzinfo=None)
        window_start = now.timestamp() - HEALTH_WINDOW_HOURS * 3600
        stale_threshold = now.timestamp() - HEALTH_STALE_DAYS * 86400

        all_logs = [l for l in self._logs if l["hookId"] == hook["id"]]
        # 24h 内日志
        recent: list[dict[str, Any]] = []
        for l in all_logs:
            try:
                ts = datetime.fromisoformat(l["triggeredAt"].rstrip("Z")).timestamp()
                if ts >= window_start:
                    recent.append(l)
            except Exception as e:
                logger.warning("hook_engine._check_one_health 失败: %s", e, exc_info=True)
                continue

        total = len(recent)
        success_count = sum(1 for l in recent if l.get("success"))
        success_rate = round(success_count / total, 4) if total > 0 else 0.0
        avg_duration = (
            round(sum(l.get("duration", 0) for l in recent) / total, 2) if total > 0 else 0
        )

        # 最后触发时间 + stale 判定
        last_triggered = max((l["triggeredAt"] for l in all_logs), default=None)
        is_stale = False
        if last_triggered:
            try:
                last_ts = datetime.fromisoformat(last_triggered.rstrip("Z")).timestamp()
                if last_ts < stale_threshold:
                    is_stale = True
            except Exception:
                logger.exception("[hook_engine] hook_last_triggered_parse_failed: last_triggered=%s", last_triggered)
        elif not all_logs:
            is_stale = True  # 从未触发 → stale

        # 健康分级
        if is_stale:
            status = "stale"
        elif total == 0:
            status = "healthy"  # 24h 内无触发但 30d 内有 → 视为 healthy(空闲)
        elif success_rate >= HEALTHY_THRESHOLD:
            status = "healthy"
        elif success_rate >= DEGRADED_THRESHOLD:
            status = "degraded"
        else:
            status = "unhealthy"

        return {
            "hookId": hook["id"],
            "name": hook["name"],
            "status": status,
            "successRate": success_rate,
            "avgDuration": avg_duration,
            "totalRuns": total,
            "lastTriggeredAt": last_triggered,
            "isStale": is_stale,
        }

    # ---------- 超越创新功能(2026-07-23 立)----------
    # 5 大功能:智能编排 + A/B 测试 + Gantt 可视化 + 预置模板 + 健康预测

    # ===== LLM 调用辅助 =====

    async def _call_llm(self, system_prompt: str, user_prompt: str, max_tokens: int = 2000) -> str:
        """调用 LLM,失败返回空字符串(降级)。复用现有 llm_gateway。"""
        try:
            from ..core.llm_gateway import llm_gateway

            messages: list[dict[str, Any]] = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]
            result = await llm_gateway.complete(messages)
            content = str(result.get("content", "") or "")
            return content
        except Exception as e:
            logger.warning("[hook_engine] LLM 调用失败,降级: %s", e)
            return ""

    def _extract_json(self, text: str) -> str | None:
        """从 LLM 响应中提取 JSON(可能包裹在 ```json 代码块中)。"""
        if not text:
            return None
        text = text.strip()
        # 尝试直接解析
        if text.startswith("{") or text.startswith("["):
            return text
        # 尝试提取 ```json ... ``` 代码块
        match = re.search(r"```(?:json)?\s*\n?(.*?)\n?```", text, re.DOTALL)
        if match:
            return match.group(1).strip()
        # 尝试找到第一个 { 和最后一个 }
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            return text[start : end + 1]
        return None

    # ===== 1. 智能编排 =====

    async def auto_orchestrate(self, requirement: str, event: str | None = None) -> dict[str, Any]:
        """智能编排:用 LLM 分析自然语言需求,生成 Hook + DAG 依赖图。

        LLM 失败时降级:基于关键词匹配(通知→notify, 重试→retry, 定时→schedule)。
        返回 {hooks, dependencies, rationale, degraded}。
        """
        system_prompt = (
            "你是 Hook 编排专家。分析用户需求,生成 Hook 配置 + DAG 依赖关系。\n"
            "返回 JSON 格式:\n"
            "{\n"
            '  "hooks": [{"name": "", "description": "", "event": "", '
            '"action": {"type": "webhook|script|log|notify", "config": {}}, "schedule": ""}],\n'
            '  "dependencies": [{"from": "hook_name", "to": "hook_name"}],\n'
            '  "rationale": "编排理由"\n'
            "}\n"
            "事件类型: tool.before, tool.after, message.send, message.receive, "
            "session.start, session.end, error, schedule.trigger\n"
            "动作类型: webhook, script, log, notify"
        )
        user_prompt = f"需求: {requirement}\n"
        if event:
            user_prompt += f"目标事件: {event}\n"
        user_prompt += "请生成 Hook 编排方案(仅返回 JSON):"

        content = await self._call_llm(system_prompt, user_prompt)
        if content:
            json_str = self._extract_json(content)
            if json_str:
                try:
                    data = json.loads(json_str)
                    return {
                        "hooks": data.get("hooks", []),
                        "dependencies": data.get("dependencies", []),
                        "rationale": data.get("rationale", ""),
                        "degraded": False,
                    }
                except (json.JSONDecodeError, Exception) as e:
                    logger.warning("[hook_engine] LLM 返回 JSON 解析失败,降级: %s", e)

        # 降级:基于关键词匹配
        return self._auto_orchestrate_fallback(requirement, event)

    def _auto_orchestrate_fallback(
        self, requirement: str, event: str | None = None
    ) -> dict[str, Any]:
        """降级:基于关键词匹配生成 Hook 配置。"""
        req_lower = requirement.lower()
        hooks: list[dict[str, Any]] = []

        if "通知" in requirement or "notify" in req_lower:
            hooks.append({
                "name": "通知 Hook",
                "description": "事件触发后发送通知",
                "event": event or "tool.after",
                "action": {
                    "type": "notify",
                    "config": {"channel": "toast", "message": "Hook 触发"},
                },
            })
        if "重试" in requirement or "retry" in req_lower:
            hooks.append({
                "name": "重试 Hook",
                "description": "失败时自动重试",
                "event": event or "error",
                "action": {
                    "type": "script",
                    "config": {"command": ""},
                    "retry_count": 3,
                    "retry_delay": 2,
                },
            })
        if "定时" in requirement or "schedule" in req_lower or "每天" in requirement:
            hooks.append({
                "name": "定时 Hook",
                "description": "定时触发",
                "event": "schedule.trigger",
                "schedule": "0 9 * * *",
                "action": {"type": "log", "config": {"message": "定时触发"}},
            })
        if "webhook" in req_lower or "回调" in requirement:
            hooks.append({
                "name": "Webhook Hook",
                "description": "事件触发后调用 webhook",
                "event": event or "tool.after",
                "action": {"type": "webhook", "config": {"method": "POST", "url": ""}},
            })

        # 无匹配 → 默认 log hook
        if not hooks:
            hooks.append({
                "name": "默认 Hook",
                "description": "记录事件日志",
                "event": event or "tool.after",
                "action": {"type": "log", "config": {"message": "事件触发: {{event}}"}},
            })

        return {
            "hooks": hooks,
            "dependencies": [],
            "rationale": f"基于关键词匹配的降级编排(需求: {requirement[:100]})",
            "degraded": True,
        }

    # ===== 2. A/B 测试 =====

    def _ab_tests_store(self) -> dict[str, dict[str, Any]]:
        """A/B 测试内存存储(惰性初始化,避免修改 __init__)。"""
        if not hasattr(self, "_ab_tests"):
            self._ab_tests: dict[str, dict[str, Any]] = {}
        return self._ab_tests

    async def _persist_ab_test(self, ab_test: dict[str, Any]) -> None:
        """持久化 A/B 测试到 Redis hash,降级内存。"""
        redis = await self._ensure_redis()
        if redis is not None:
            try:
                key = f"{REDIS_ABTEST_KEY_PREFIX}{ab_test['id']}"
                # HSET 存储所有字段(值转 str)
                mapping = {k: str(v) for k, v in ab_test.items()}
                await redis.hset(key, mapping=mapping)
                # 添加到 ID 集合
                await redis.sadd(REDIS_ABTEST_IDS_KEY, ab_test["id"])
                return
            except Exception as e:
                logger.warning("[hook_engine] A/B 测试持久化 Redis 失败,降级内存: %s", e)
        # 内存降级
        self._ab_tests_store()[ab_test["id"]] = ab_test

    def _parse_ab_test(self, raw: dict[str, str]) -> dict[str, Any]:
        """解析 Redis hash 数据为 ab_test dict(类型转换)。"""
        return {
            "id": raw.get("id", ""),
            "hook_a_id": raw.get("hook_a_id", ""),
            "hook_b_id": raw.get("hook_b_id", ""),
            "traffic_split": float(raw.get("traffic_split", 0.5)),
            "user_bucketing": raw.get("user_bucketing", "hash"),
            "started_at": raw.get("started_at", ""),
            "ended_at": raw.get("ended_at", ""),
            "status": raw.get("status", "running"),
            # G-258 B 组:属主字段。经 `_abtest_owner_from_raw` 归一,使 Redis 面与内存
            # 降级面对同一条记录给出同形的 owner_id(否则 "None" 字符串会被下游当成一个用户)。
            "owner_id": _abtest_owner_from_raw(raw),
        }

    async def create_ab_test(
        self, config: dict[str, Any], owner_id: str | None = None
    ) -> dict[str, Any]:
        """创建 A/B 测试,存 Redis hash 'hooks:abtest:{id}'。

        `owner_id` 必须盖章:这张字典过去没有任何属主概念,于是 `list/get/stop` 三向
        对任何已登录主体都全量开放 —— 别人实验的分组、样本量、失败率一律可读可停
        (批 63 / G-258 在 Hook 本体与日志面已收口过的同一型)。约定与本模块一致:
        None = 系统级(仅管理员可见/可停),故调用方**必须**显式传创建者。
        """
        test_id = f"ab-{uuid.uuid4().hex[:12]}"
        now = datetime.now(UTC).replace(tzinfo=None).isoformat() + "Z"
        ab_test: dict[str, Any] = {
            "id": test_id,
            "hook_a_id": config["hook_a_id"],
            "hook_b_id": config["hook_b_id"],
            "traffic_split": float(config.get("traffic_split", 0.5)),
            "user_bucketing": config.get("user_bucketing", "hash"),
            "started_at": now,
            "ended_at": "",
            "status": "running",
            "owner_id": owner_id,
        }
        await self._persist_ab_test(ab_test)
        logger.info(
            "[hook_engine] 创建 A/B 测试: id=%s a=%s b=%s split=%.2f owner=%s",
            test_id, ab_test["hook_a_id"], ab_test["hook_b_id"], ab_test["traffic_split"],
            owner_id,
        )
        return ab_test

    async def stop_ab_test(
        self, test_id: str, owner_id: str | None = None
    ) -> dict[str, Any] | None:
        """停止 A/B 测试,设 status=stopped。非属主与"不存在"**同形**(都返回 None)。"""
        ab_test = await self.get_ab_test(test_id, owner_id=owner_id)
        if ab_test is None:
            return None
        ab_test["status"] = "stopped"
        ab_test["ended_at"] = datetime.now(UTC).replace(tzinfo=None).isoformat() + "Z"
        await self._persist_ab_test(ab_test)
        logger.info("[hook_engine] 停止 A/B 测试: id=%s", test_id)
        return ab_test

    async def list_ab_tests(self, owner_id: str | None = None) -> list[dict[str, Any]]:
        """列出 A/B 测试(None = 管理员/系统级不过滤;非 None 只回该主体名下的实验)。"""
        redis = await self._ensure_redis()
        if redis is not None:
            try:
                ids = await redis.smembers(REDIS_ABTEST_IDS_KEY)
                result: list[dict[str, Any]] = []
                for tid in ids:
                    key = f"{REDIS_ABTEST_KEY_PREFIX}{tid}"
                    raw = await redis.hgetall(key)
                    if raw:
                        parsed = self._parse_ab_test(raw)
                        # 归属判据只在**取到内容之后**筛一次(与 list_logs 同形);
                        # 提前按 id 猜不做 —— id 里没有属主信息。
                        if owner_id is None or _owned_by(parsed, owner_id):
                            result.append(parsed)
                return result
            except Exception as e:
                logger.warning("[hook_engine] A/B 测试列表读取 Redis 失败,降级内存: %s", e)
        # 内存降级
        tests = list(self._ab_tests_store().values())
        if owner_id is not None:
            tests = [t for t in tests if _owned_by(t, owner_id)]
        return tests

    async def get_ab_test(
        self, test_id: str, owner_id: str | None = None
    ) -> dict[str, Any] | None:
        """A/B 测试详情(含 A/B 各自 stats 对比)。

        非属主一律返回 None,与"这条不存在"**同形**(同一返回类型、同一取值路径):
        分成两种答案,这个端点就成了"别人有没有在做实验"的存在性预言机。
        归属判定排在 stats 取数**之前** —— 先取后判等于把别人的样本量与失败率读出来了
        再决定给不给(与守门 134/批 63"判定必须早于副作用"同一条)。
        """
        ab_test: dict[str, Any] | None = None
        redis = await self._ensure_redis()
        if redis is not None:
            try:
                key = f"{REDIS_ABTEST_KEY_PREFIX}{test_id}"
                raw = await redis.hgetall(key)
                if raw:
                    ab_test = self._parse_ab_test(raw)
            except Exception as e:
                logger.warning("[hook_engine] A/B 测试详情读取 Redis 失败,降级内存: %s", e)
        if ab_test is None:
            ab_test = self._ab_tests_store().get(test_id)
        if ab_test is None:
            return None
        if owner_id is not None and not _owned_by(ab_test, owner_id):
            return None
        # 附加 A/B 各自 stats 对比
        ab_test["stats_a"] = self.get_stats(ab_test["hook_a_id"])
        ab_test["stats_b"] = self.get_stats(ab_test["hook_b_id"])
        return ab_test

    async def _get_ab_test_variant(
        self, event: str, context: dict[str, Any]
    ) -> dict[str, Any] | None:
        """A/B 测试分流:根据 event 查找 running 的 ab_test,按 traffic_split 选择 hook。

        返回选中的 hook 配置 dict,或 None(无 ab_test 或 Hook 不存在)。
        此方法供 emit() 集成调用(当前 emit 未集成,需主 agent 后续接入)。

        G-258 B 组留话:这里取的是**总线全量**实验(list_ab_tests() 不传主体),因为它
        现在只服务进程内链路。将来把它接进 `emit()` 时,必须把同一个 `owner_id` 传下去
        并按它过滤 —— 否则"用别人的实验分组决定自己这次触发哪一个 hook"会随接线一起出现。
        """
        ab_tests = await self.list_ab_tests()
        running_tests = [t for t in ab_tests if t.get("status") == "running"]
        if not running_tests:
            return None

        for test in running_tests:
            hook_a = self._hooks.get(test["hook_a_id"])
            if hook_a and hook_a["event"] == event:
                selected_id = self._select_ab_test_variant(test, context)
                return self._hooks.get(selected_id)
        return None

    def _select_ab_test_variant(
        self, ab_test: dict[str, Any], context: dict[str, Any]
    ) -> str:
        """按 traffic_split 和 user_bucketing 选择 A 或 B。"""
        traffic_split = float(ab_test.get("traffic_split", 0.5))
        bucketing = ab_test.get("user_bucketing", "hash")

        if bucketing == "random":
            import random
            return cast(str, ab_test["hook_a_id"] if random.random() < traffic_split else ab_test["hook_b_id"])

        # hash(默认)/ sticky:基于标识 hash 分流
        if bucketing == "sticky":
            sticky_key = context.get("sessionId") or context.get("userId") or ""
        else:
            sticky_key = ""
        hash_input = sticky_key or json.dumps(context, sort_keys=True, default=str)
        bucket = int(hashlib.md5(hash_input.encode("utf-8")).hexdigest(), 16) % 100
        return cast(str, ab_test["hook_a_id"] if bucket < traffic_split * 100 else ab_test["hook_b_id"])

    # ===== 3. Gantt 可视化 =====

    async def execution_timeline(
        self, hook_id: str, since: str | None = None
    ) -> list[dict[str, Any]]:
        """Gantt 可视化数据:返回 hook 执行时间线。

        读取 logs(hook_id),提取 {hook_id, start_time, end_time, duration_ms, status, event}。
        按 start_time 排序(正序,最早在前)。
        """
        logs = self.list_logs(hook_id=hook_id, limit=1000, since=since)
        timeline: list[dict[str, Any]] = []
        for log in logs:
            start_time = log.get("triggeredAt", "")
            duration_ms = int(log.get("duration", 0))
            end_time = self._compute_end_time(start_time, duration_ms)
            timeline.append({
                "hook_id": hook_id,
                "log_id": log.get("id"),
                "start_time": start_time,
                "end_time": end_time,
                "duration_ms": duration_ms,
                "status": "success" if log.get("success") else "failed",
                "event": log.get("event"),
            })
        # 按 start_time 排序(正序)
        timeline.sort(key=lambda t: t["start_time"])
        return timeline

    def _compute_end_time(self, start_time: str, duration_ms: int) -> str:
        """计算结束时间 = 开始时间 + 持续时间。"""
        try:
            start = datetime.fromisoformat(start_time.rstrip("Z"))
            end = start + timedelta(milliseconds=duration_ms)
            return end.isoformat() + "Z"
        except Exception as e:
            logger.warning("hook_engine._compute_end_time 失败: %s", e, exc_info=True)
            return start_time  # 解析失败,返回 start_time

    # ===== 4. 预置模板 =====

    def list_templates(self) -> list[dict[str, Any]]:
        """返回 5 个预置模板。"""
        result: list[dict[str, Any]] = []
        for tid, tmpl in HOOK_TEMPLATES.items():
            result.append({"id": tid, **tmpl})
        return result

    async def instantiate_template(
        self,
        template_id: str,
        overrides: dict[str, Any],
        owner_id: str | None = None,
        *,
        allow_script: bool = True,
    ) -> dict[str, Any]:
        """用模板创建 hook(overrides 覆盖 url/command 等)。

        `owner_id` 必须传:模板造出来的 hook 与手建的是同一种资源,过去统一落成
        `owner_id=None`(系统级)⇒ 对所有用户生效且谁都能管(批 63 / G-258)。
        """
        tmpl = HOOK_TEMPLATES.get(template_id)
        if tmpl is None:
            return {"error": f"模板不存在: {template_id}"}
        payload = copy.deepcopy(tmpl)
        # 应用 overrides(顶层字段)
        for k in ("name", "description", "event", "schedule", "condition", "enabled"):
            if k in overrides:
                payload[k] = overrides[k]
        # 覆盖 action.config 中的字段(url/command/headers 等)
        if "action" in overrides and isinstance(overrides["action"], dict):
            action_override = overrides["action"]
            if "config" in action_override and isinstance(action_override["config"], dict):
                payload.setdefault("action", {}).setdefault("config", {}).update(
                    action_override["config"]
                )
            if "type" in action_override:
                payload.setdefault("action", {})["type"] = action_override["type"]
        # 便捷方式:直接覆盖 action.config 字段
        if "config" in overrides and isinstance(overrides["config"], dict):
            payload.setdefault("action", {}).setdefault("config", {}).update(overrides["config"])
        # 创建 hook
        # 2026-10-31 安全强化第 14 批:模板/overrides 都可能带 script 动作(以服务账号执行
        # `sh -c`)。是否允许由调用方按角色决定(路由层传 allow_script=_is_admin),
        # 禁止在创建之后再回滚 —— 检查必须排在 create_hook 之前。
        if not allow_script and (payload.get("action") or {}).get("type") == "script":
            return {"error": "script 动作仅管理员可创建"}
        return self.create_hook(payload, owner_id=owner_id)

    # ===== 5. 健康预测 =====

    async def health_forecast(self, hook_id: str, days: int = 7) -> dict[str, Any]:
        """健康预测:LLM 分析历史日志趋势,预测未来失败率/延迟。

        LLM 失败时降级:基于日志的简单线性回归(失败率 / 延迟 的趋势)。
        返回 {hook_id, current_health, predicted_failure_rate, predicted_latency, trend, recommendation, degraded}。
        """
        logs = self.list_logs(hook_id=hook_id, limit=1000)
        if not logs:
            return {
                "hook_id": hook_id,
                "current_health": "unknown",
                "predicted_failure_rate": 0.0,
                "predicted_latency": 0,
                "trend": "stable",
                "recommendation": "无历史数据,无法预测",
                "degraded": True,
            }

        # 计算当前健康状态
        stats = self.get_stats(hook_id)
        current_failure_rate = (
            round(1 - (stats["success"] / stats["total"]), 4) if stats["total"] > 0 else 0.0
        )
        current_latency = stats["avgDuration"]

        # 准备日志摘要给 LLM
        log_summary = self._summarize_logs_for_forecast(logs)

        system_prompt = (
            "你是 Hook 健康预测专家。分析历史执行日志趋势,预测未来失败率和延迟。\n"
            "返回 JSON:\n"
            "{\n"
            '  "predicted_failure_rate": 0.0-1.0,\n'
            '  "predicted_latency": 数字(ms),\n'
            '  "trend": "improving|stable|degrading",\n'
            '  "recommendation": "建议"\n'
            "}"
        )
        user_prompt = (
            f"Hook ID: {hook_id}\n"
            f"当前失败率: {current_failure_rate}\n"
            f"当前平均延迟: {current_latency}ms\n"
            f"预测天数: {days}\n"
            f"日志摘要:\n{log_summary}"
        )

        content = await self._call_llm(system_prompt, user_prompt)
        if content:
            json_str = self._extract_json(content)
            if json_str:
                try:
                    data = json.loads(json_str)
                    return {
                        "hook_id": hook_id,
                        "current_health": self._health_grade(current_failure_rate),
                        "predicted_failure_rate": float(data.get("predicted_failure_rate", 0)),
                        "predicted_latency": int(data.get("predicted_latency", 0)),
                        "trend": data.get("trend", "stable"),
                        "recommendation": data.get("recommendation", ""),
                        "degraded": False,
                    }
                except (json.JSONDecodeError, Exception) as e:
                    logger.warning(
                        "[hook_engine] 健康预测 LLM 返回解析失败,降级: %s", e
                    )

        # 降级:简单线性回归
        return self._health_forecast_fallback(
            hook_id, logs, current_failure_rate, current_latency, days
        )

    def _health_grade(self, failure_rate: float) -> str:
        """根据失败率返回健康等级。"""
        if failure_rate <= 0.05:
            return "healthy"
        if failure_rate <= 0.20:
            return "degraded"
        return "unhealthy"

    def _summarize_logs_for_forecast(self, logs: list[dict[str, Any]]) -> str:
        """汇总日志数据供 LLM 分析(按天分组)。"""
        daily_stats: dict[str, dict[str, Any]] = {}
        for log in logs:
            day = log.get("triggeredAt", "")[:10]  # YYYY-MM-DD
            if not day:
                continue
            if day not in daily_stats:
                daily_stats[day] = {"total": 0, "failed": 0, "durations": []}
            daily_stats[day]["total"] += 1
            if not log.get("success"):
                daily_stats[day]["failed"] += 1
            daily_stats[day]["durations"].append(log.get("duration", 0))

        lines: list[str] = []
        for day, stats in sorted(daily_stats.items()):
            failure_rate = stats["failed"] / stats["total"] if stats["total"] > 0 else 0
            avg_dur = (
                sum(stats["durations"]) / len(stats["durations"])
                if stats["durations"]
                else 0
            )
            lines.append(
                f"{day}: total={stats['total']}, failed={stats['failed']}, "
                f"failure_rate={failure_rate:.2%}, avg_latency={avg_dur:.0f}ms"
            )
        return "\n".join(lines) if lines else "无可用日志数据"

    def _health_forecast_fallback(
        self,
        hook_id: str,
        logs: list[dict[str, Any]],
        current_failure_rate: float,
        current_latency: float,
        days: int,
    ) -> dict[str, Any]:
        """降级:基于日志的简单线性回归预测。"""
        # 按天分组
        daily_stats: dict[str, dict[str, Any]] = {}
        for log in logs:
            day = log.get("triggeredAt", "")[:10]
            if not day:
                continue
            if day not in daily_stats:
                daily_stats[day] = {"total": 0, "failed": 0, "durations": []}
            daily_stats[day]["total"] += 1
            if not log.get("success"):
                daily_stats[day]["failed"] += 1
            daily_stats[day]["durations"].append(log.get("duration", 0))

        sorted_days = sorted(daily_stats.keys())
        daily_failure_rates: list[tuple[int, float]] = []
        daily_latencies: list[tuple[int, float]] = []
        for i, day in enumerate(sorted_days):
            stats = daily_stats[day]
            fr = stats["failed"] / stats["total"] if stats["total"] > 0 else 0
            avg_dur = (
                sum(stats["durations"]) / len(stats["durations"])
                if stats["durations"]
                else 0
            )
            daily_failure_rates.append((i, fr))
            daily_latencies.append((i, avg_dur))

        # 线性回归预测
        target_x = len(sorted_days) + days - 1
        pred_failure_rate = self._linear_regression_predict(daily_failure_rates, target_x)
        pred_latency = self._linear_regression_predict(daily_latencies, target_x)

        # 趋势判断
        if len(daily_failure_rates) >= 2:
            fr_slope = self._linear_slope(daily_failure_rates)
            lat_slope = self._linear_slope(daily_latencies)
            if fr_slope > 0.01 or lat_slope > 5:
                trend = "degrading"
            elif fr_slope < -0.01 or lat_slope < -5:
                trend = "improving"
            else:
                trend = "stable"
        else:
            trend = "stable"

        # 建议
        if trend == "degrading":
            recommendation = (
                f"失败率/延迟呈上升趋势,建议检查 Hook 配置和依赖服务,"
                f"预测 {days} 天后失败率可达 {pred_failure_rate:.1%}"
            )
        elif trend == "improving":
            recommendation = "失败率/延迟呈下降趋势,Hook 运行状态良好"
        else:
            recommendation = "Hook 运行稳定,无显著趋势变化"

        return {
            "hook_id": hook_id,
            "current_health": self._health_grade(current_failure_rate),
            "predicted_failure_rate": round(max(0.0, min(1.0, pred_failure_rate)), 4),
            "predicted_latency": round(max(0, pred_latency), 2),
            "trend": trend,
            "recommendation": recommendation,
            "degraded": True,
        }

    def _linear_slope(self, points: list[tuple[int, float]]) -> float:
        """简单线性回归斜率。"""
        n = len(points)
        if n < 2:
            return 0.0
        sum_x = sum(p[0] for p in points)
        sum_y = sum(p[1] for p in points)
        sum_xy = sum(p[0] * p[1] for p in points)
        sum_x2 = sum(p[0] ** 2 for p in points)
        denom = n * sum_x2 - sum_x**2
        if denom == 0:
            return 0.0
        return (n * sum_xy - sum_x * sum_y) / denom

    def _linear_regression_predict(
        self, points: list[tuple[int, float]], target_x: int
    ) -> float:
        """线性回归预测。"""
        n = len(points)
        if n == 0:
            return 0.0
        if n < 2:
            return points[0][1]
        slope = self._linear_slope(points)
        mean_x = sum(p[0] for p in points) / n
        mean_y = sum(p[1] for p in points) / n
        return mean_y + slope * (target_x - mean_x)


# 全局单例
hook_engine = HookEngine()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
