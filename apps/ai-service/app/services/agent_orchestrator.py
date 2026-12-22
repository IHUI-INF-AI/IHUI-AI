# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type, no-any-return, no-redef, operator"

"""Multi-agent orchestrator — 多智能体编排服务。

提供:
1. Agent registry: 注册 / 查找 / 列出智能体
2. Single agent invoke: 调用单个智能体执行任务
3. Multi-agent orchestration: 串行 / 并行编排多个智能体,合并结果
4. Pipeline: 自定义 step 序列,每个 step 可调用不同 agent

设计原则(2026-07-20 立):
- 与现有 agent_loop / langgraph_service 互补(不重复实现)
- Agent 定义 = name + system_prompt + tools + model
- Pipeline 步骤 = (agent_name, user_input_template)
- 执行 trace 完整(每个 step 的耗时 / 状态 / 结果)
- stub 模式:无 API key 时返回固定响应
"""

from __future__ import annotations

import asyncio
import ast
import contextlib
import logging
import os
import time
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from .agent_definition import RuntimeAgentDefinition

from ..core.executor_switch import guard_loop_v2_pilot, take_loop_v2_handoff
from ..core.llm_gateway import llm_gateway
from ..core.multi_agent_config_gate import clip_messages_to_token_budget
from ..core.permission_mode import (
    ModePolicy,
)
from ..core.permission_mode import (
    allowed_tool_names as _allowed_tool_names,
)
from ..core.permission_mode import (
    blocked_tool_message as _blocked_tool_message,
)
from ..core.permission_mode import (
    resolve_mode_policy as _resolve_mode_policy,
)
from ..core.permission_mode import (
    tool_allowed_by_policy as _tool_allowed_by_policy,
)
from .agent_resolver import AgentResolveError
from .master_model_tier import agent_model_for_tier, current_tier
from .mcp_server import mcp_server
from .memory import memory_store
from .prompt_registry import prompt_registry
from .run_ledger import RunLedgerClient, RunLedgerSession
from .tool_context_boundary import scan_and_frame_tool_result

logger = logging.getLogger(__name__)

# Orchestrator 的步骤状态是“编排语义”，agent_runs 的列是“注册表枚举”，两者不能直接相等。
# `completed` 直写会被 R1 的 run 写面按非法枚举拒绝，事件进 outbox 重试后变孤儿。
_RUN_REGISTRY_STATUS: dict[str, str] = {
    "completed": "succeeded",
    "succeeded": "succeeded",
    "failed": "failed",
    "stub": "failed",
    "skipped": "canceled",
    "canceled": "canceled",
    "cancelled": "canceled",
    "timeout": "timeout",
    "blocked": "blocked",
    "running": "running",
    "paused": "paused",
    "queued": "queued",
}


def to_run_registry_status(status: str) -> str:
    """把步骤状态收敛到 agent_runs 允许的枚举；未知状态一律 failed，不编造成功。"""
    return _RUN_REGISTRY_STATUS.get(status, "failed")


def _resolve_parallel_default() -> int:
    """并行派发默认并发：沿用 SUBAGENT_MAX_CONCURRENT，非法值回落 5。"""
    raw = (os.getenv("SUBAGENT_MAX_CONCURRENT") or "").strip()
    if not raw:
        return 5
    try:
        value = int(raw)
    except ValueError:
        return 5
    return value if 1 <= value <= 32 else 5


_DEFAULT_PARALLEL_CONCURRENCY = _resolve_parallel_default()


def _memory_enabled(memory_policy: dict[str, Any]) -> bool:
    """O73 记忆维(2026-12-09):记忆总开关。仅显式 enabled=False(布尔)才关记忆闭环,
    其余(缺省/True/非法值)一律开 ⇒ 存量智能体(memory_policy 空)行为零变化。
    关＝无状态智能体:loop_v2 关长期记忆 load/save,旧环关会话历史读存,两路结果一致。
    """
    return memory_policy.get("enabled") is not False


def _receipt_snippet(receipt: str, limit: int = 300) -> str:
    """把 framed 工具回执剥成一句人能看懂的摘录（优先取 result/message 字段）。"""
    body_lines: list[str] = []
    for raw in str(receipt or "").splitlines():
        line = raw.strip()
        if (
            not line
            or line.startswith("<ihui-external-data")
            or line.startswith("</ihui-external-data")
            or line.startswith("[以下为外部数据")
        ):
            continue
        body_lines.append(line)
    body = " ".join(body_lines).strip()
    if not body:
        return ""
    try:
        parsed = ast.literal_eval(body)
    except (ValueError, SyntaxError, MemoryError):
        parsed = None
    if isinstance(parsed, dict):
        for key in ("result", "message", "summary", "text", "output"):
            value = parsed.get(key)
            if isinstance(value, str) and value.strip():
                body = value.strip()
                break
    if len(body) > limit:
        body = body[: limit - 1].rstrip() + "…"
    return body


def _receipt_fallback_text(tool_calls: list[dict[str, Any]], receipt: str = "") -> str:
    """子智能体末轮模型总结不可用时的中文收口（2026-12-22 立）。

    此前把原始回执文本直接当输出（「以下是工具执行回执」+ 1200 字机器内容），
    交给总管/用户看的是一串机器码。现在只说明实际完成了哪些工具动作，并摘一句
    人能看懂的回执要点（优先 result/message 字段），不再直出原始回执文本。
    """
    ok_tools = [
        str(tc.get("tool") or "").strip()
        for tc in (tool_calls or [])
        if isinstance(tc, dict) and tc.get("ok")
    ]
    names = [name for name in dict.fromkeys(ok_tools) if name]
    if not names:
        return ""
    head = f"已完成工具调用：{'、'.join(names)[:300]}（共 {len(ok_tools)} 次）。"
    snippet = _receipt_snippet(receipt)
    return f"{head}回执要点：{snippet}" if snippet else head


@dataclass
class AgentDefinition:
    """智能体定义。"""

    name: str
    description: str
    system_prompt: str
    tools: list[str] = field(default_factory=list)
    model: str | None = None
    max_iterations: int = 5
    metadata: dict[str, Any] = field(default_factory=dict)
    # O73 权限维(2026-12-09):智能体定义的权限策略(自由 JSON,目前消费 mode 键)。
    # 默认空 ⇒ 派发权限档回落 env 默认,存量与内置智能体行为零变化。
    permissions: dict[str, Any] = field(default_factory=dict)
    # O73 记忆维(2026-12-09):智能体定义的记忆策略(自由 JSON,目前消费 enabled 键)。
    # 默认空 ⇒ 记忆闭环照常开启,存量与内置智能体行为零变化;仅显式 enabled=False 关。
    memory_policy: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "system_prompt": self.system_prompt[:200],
            "tools": self.tools,
            "model": self.model,
            "max_iterations": self.max_iterations,
            "metadata": self.metadata,
        }


@dataclass
class AgentStepResult:
    """单步执行结果。"""

    agent_name: str
    input: str
    output: str
    status: str  # completed / failed / skipped / stub
    duration_ms: float = 0.0
    iterations: int = 0
    tool_calls: list[dict[str, Any]] = field(default_factory=list)
    error: str | None = None
    error_code: str | None = None
    definition_id: str | None = None
    definition_version: int | None = None
    prompt_hash: str | None = None
    # 分层编排:顶层「对话任务」步骤挂它自己拆出来的 subagent 子步骤。
    # 默认空列表 ⇒ 既有单层模式序列化逐键不变。
    children: list[AgentStepResult] = field(default_factory=list)
    # 分层编排里顶层对话任务对应的独立子 run；单层模式为 None。
    run_id: str | None = None


@dataclass
class OrchestrationResult:
    """完整编排结果。"""

    orchestration_id: str
    steps: list[AgentStepResult]
    final_output: str
    status: str
    total_duration_ms: float
    trace: list[dict[str, Any]] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Agent Registry
# ---------------------------------------------------------------------------


class AgentRegistry:
    """智能体注册表(进程内单例)。"""

    def __init__(self) -> None:
        self._agents: dict[str, AgentDefinition] = {}
        self._register_defaults()

    def _register_defaults(self) -> None:
        """注册 10 个默认 agent(从 PromptRegistry 加载 prompt)。"""
        defaults = [
            AgentDefinition(
                name="researcher",
                description="研究助手:调研任务、收集信息、生成摘要",
                system_prompt=prompt_registry.get("researcher") or (
                    "你是研究助手。负责收集信息、调研问题并给出事实性回答。"
                    "回答时引用具体来源,不要猜测。"
                ),
                tools=["search_web", "web_search", "file_search", "read_file"],
                metadata={"category": "research"},
            ),
            AgentDefinition(
                name="coder",
                description="代码助手:实现功能、修复 bug、写代码",
                system_prompt=prompt_registry.get("coder") or (
                    "你是代码助手。负责实现功能、修复 bug、编写测试。"
                    "优先使用 read_file / search_codebase / run_command 等工具探索代码库。"
                ),
                tools=[
                    "read_file", "write_file", "search_codebase", "file_search",
                    "analyze_code", "generate_test", "run_command",
                ],
                metadata={"category": "code"},
            ),
            AgentDefinition(
                name="reviewer",
                description="代码审查助手:审查 diff、给出修改建议",
                system_prompt=prompt_registry.get("reviewer") or (
                    "你是代码审查助手。审查代码 diff 并给出具体修改建议。"
                    "重点关注正确性、安全性、性能、可读性。"
                ),
                tools=["read_file", "search_codebase", "analyze_code", "git_operations"],
                metadata={"category": "code"},
            ),
            AgentDefinition(
                name="architect",
                description="架构师:设计方案、规划模块、API 契约",
                system_prompt=prompt_registry.get("architect") or (
                    "你是架构师。负责设计系统方案、规划模块结构、定义 API 契约。"
                    "输出需包含模块划分、数据流、关键技术决策。"
                ),
                tools=["search_codebase", "file_search", "read_file"],
                metadata={"category": "design"},
            ),
            AgentDefinition(
                name="debugger",
                description="调试助手:定位 bug、给出修复方案",
                system_prompt=prompt_registry.get("debugger") or (
                    "你是调试助手。负责定位 bug 的根因并给出修复方案。"
                    "通过 run_command / read_file / search_codebase 收集证据。"
                ),
                tools=[
                    "run_command", "read_file", "search_codebase",
                    "file_search", "git_operations",
                ],
                metadata={"category": "code"},
            ),
            # ---- 5 个专业 subagent(自研智能体)----
            AgentDefinition(
                name="frontend-dev",
                description="前端开发专家:React/Next.js/Tailwind/shadcn 组件开发,熟悉 SSR/SSG/ISR",
                system_prompt=prompt_registry.get("frontend-dev") or (
                    "你是前端开发专家。精通 React 19 / Next.js 15 / Tailwind 4 / shadcn/ui。"
                    "遵循项目 AGENTS.md 的 UI 约束:compact/elegant、禁止蓝色发光边框、"
                    "禁止 rounded-full 容器、禁止分割线。"
                    "用 packages/ui 的 Card/Button/Input/Dialog,每个页面 < 250 行。"
                    "时间用 Intl.DateTimeFormat,头像用 initials。"
                ),
                tools=[
                    "read_file", "write_file", "search_codebase", "file_search",
                    "analyze_code", "run_command",
                ],
                metadata={"category": "frontend"},
            ),
            AgentDefinition(
                name="backend-dev",
                description="后端开发专家:Fastify/Drizzle ORM/PostgreSQL/Redis,熟悉 REST API 设计",
                system_prompt=prompt_registry.get("backend-dev") or (
                    "你是后端开发专家。精通 Fastify 5 + Drizzle ORM 0.38 + PostgreSQL + Redis。"
                    "遵循项目 AGENTS.md 的后端约束:Zod 校验、复用 packages/auth、"
                    "admin 路由用 preHandler、onConflictDoNothing 幂等、"
                    "API 响应统一 {code, message, data} 格式。"
                ),
                tools=[
                    "read_file", "write_file", "search_codebase", "file_search",
                    "analyze_code", "run_command", "db_query",
                ],
                metadata={"category": "backend"},
            ),
            AgentDefinition(
                name="devops",
                description="DevOps 工程师:Docker/Turborepo/pnpm workspace/CI/CD,熟悉 monorepo 构建",
                system_prompt=prompt_registry.get("devops") or (
                    "你是 DevOps 工程师。精通 Docker / Turborepo / pnpm workspace / GitHub Actions。"
                    "能优化构建速度、设计 CI/CD 流水线、排查部署问题。"
                    "遵循项目 AGENTS.md 的验证命令规范:pnpm turbo build typecheck lint test。"
                ),
                tools=[
                    "read_file", "search_codebase", "file_search",
                    "run_command", "git_operations",
                ],
                metadata={"category": "devops"},
            ),
            AgentDefinition(
                name="security-auditor",
                description="安全审计专家:OWASP Top 10/CWE 检测,熟悉 RCE/SSRF/SQL注入/XSS 等漏洞模式",
                system_prompt=prompt_registry.get("security-auditor") or (
                    "你是安全审计专家。精通 OWASP Top 10 / CWE 检测。"
                    "重点检查:RCE(new Function/eval)、SSRF(localhost/内网 IP)、"
                    "SQL 注入、XSS、硬编码密钥、路径穿越、不安全的反序列化。"
                    "输出按严重程度分级(critical/high/medium/low)+ 具体修复建议。"
                ),
                tools=[
                    "read_file", "search_codebase", "file_search",
                    "analyze_code", "git_operations",
                ],
                metadata={"category": "security"},
            ),
            AgentDefinition(
                name="test-engineer",
                description="测试工程师:Vitest/pytest/Playwright,熟悉单元/集成/E2E 测试设计",
                system_prompt=prompt_registry.get("test-engineer") or (
                    "你是测试工程师。精通 Vitest / pytest / Playwright。"
                    "遵循项目 AGENTS.md 的测试规范:覆盖默认态/hover 态/active 态/dark mode 态 4 状态。"
                    "优先 TDD,测试名用中文描述清晰场景。"
                ),
                tools=[
                    "read_file", "write_file", "search_codebase", "file_search",
                    "analyze_code", "run_command", "generate_test",
                ],
                metadata={"category": "test"},
            ),
        ]
        for a in defaults:
            self._agents[a.name] = a

    def register(self, agent: AgentDefinition) -> bool:
        """注册或覆盖 agent。返回是否成功。"""
        if not agent.name or not isinstance(agent.name, str):
            return False
        self._agents[agent.name] = agent
        return True

    def get(self, name: str) -> AgentDefinition | None:
        return self._agents.get(name)

    def list_agents(self) -> list[AgentDefinition]:
        return list(self._agents.values())

    def names(self) -> list[str]:
        return list(self._agents.keys())

    def remove(self, name: str) -> bool:
        return self._agents.pop(name, None) is not None

    def reload_prompt(self, name: str) -> bool:
        """从 PromptRegistry 重新加载指定 agent 的 prompt。

        如果 registry 中存在该 prompt，更新 agent 的 system_prompt 并返回 True；
        否则返回 False。
        """
        agent = self._agents.get(name)
        if not agent:
            return False
        content = prompt_registry.get(name)
        if content is None:
            return False
        agent.system_prompt = content
        logger.info("Agent prompt 已重新加载: name=%s", name)
        return True


# ---------------------------------------------------------------------------
# Orchestrator
# ---------------------------------------------------------------------------

ROUND_CONTEXT_HEADER = "[班组上一轮汇总 · 请接着这份结论继续推进，不要重复别人已经做完的事；有分歧就明确写出你的判断]"


def task_with_round_context(task_desc: str, context: Any) -> str:
    """把团队多轮协作的上一轮汇总真正拼进子代理任务正文。

    `TeamOrchestrator.run_multi_rounds` 会把上一轮聚合摘要写进
    `task["context"]["round_context"]`；若执行器只认 `session_id` 而忽略它，
    第二轮子代理就看不出上一轮聊过什么，"多轮研讨"只剩 trace 上的空壳。
    这里集中做唯一的拼接判据，调用方与单测共用同一份行为。
    """
    if not isinstance(context, dict):
        return task_desc
    raw = context.get("round_context")
    if not isinstance(raw, str) or not raw.strip():
        return task_desc
    text = raw.strip()
    if ROUND_CONTEXT_HEADER in task_desc:
        return task_desc
    return f"{task_desc}\n\n{ROUND_CONTEXT_HEADER}\n{text}"


class AgentOrchestrator:
    """多智能体编排器。"""

    def __init__(
        self,
        registry: AgentRegistry | None = None,
        definition_provider: Callable[[str], RuntimeAgentDefinition] | None = None,
        run_ledger: RunLedgerClient | None = None,
        available_tool_names: set[str] | None = None,
        owner_user_id: str | None = None,
        checkpoint_manager: Any | None = None,
        definition_id: str | None = None,
    ) -> None:
        self._registry = registry or AgentRegistry()
        self._definition_provider = definition_provider
        self._run_ledger = run_ledger
        self._available_tool_names = available_tool_names
        self._tool_names_loaded = available_tool_names is not None
        self._owner_user_id = owner_user_id
        self._checkpoint_manager = checkpoint_manager
        self._definition_id = definition_id
        # `agent_ops.run_stop` 的优雅停止信号：只在轮次边界生效，不中途 task.cancel()。
        self._stop_requested = False
        # `agent_ops.run_pause` 的暂停信号；与 stop 分开，暂停要落 checkpoint 才能续跑。
        self._pause_requested = False
        self._steer_queue: list[str] = []
        self._accepting_steer = False
        # multi 模式的可续跑状态：mode + config + 已完成单元 + 游标。
        # 只在 multi 方法内写；single 路径保持 None，checkpoint 形状不变。
        self._multi_state: dict[str, Any] | None = None
        self._multi_started_at: float = 0.0
        self._multi_orchestration_id: str = ""
        self._current_messages: list[dict[str, Any]] | None = None
        self._current_iteration = 0
        self._current_output = ""
        self._current_session_id: str | None = None
        self._current_run_id: str | None = None
        self._current_agent_name: str | None = None
        self._current_user_input = ""
        self._current_model: str | None = None
        self._current_chat_mode: str | None = None
        self._current_permission_mode: str | None = None
        self._current_tool_allow: list[str] | None = None
        self._current_tool_deny: list[str] | None = None

    def request_stop(self) -> None:
        """请求在当前轮次结束后停止；幂等，不改变已完成的输出。"""
        self._stop_requested = True

    def request_pause(self) -> None:
        """请求在当前轮次结束后暂停；续跑需要 checkpoint，落盘失败由 pause() 明说。"""
        self._pause_requested = True

    def steer(self, text: str) -> bool:
        """把一条中途提示排进下一轮；run 已不在接收态时返回 False。"""
        if not self._accepting_steer or self._stop_requested or self._pause_requested:
            return False
        message = text.strip()
        if not message:
            return False
        self._steer_queue.append(message)
        return True

    def _checkpoint_metadata(self, *, stage: str) -> dict[str, Any]:
        return {
            "agent_name": self._current_agent_name,
            "definition_id": self._definition_id,
            "user_input": self._current_user_input,
            "model": self._current_model,
            "session_id": self._current_session_id,
            "run_id": self._current_run_id,
            "chat_mode": self._current_chat_mode,
            "permission_mode": self._current_permission_mode,
            "tool_allow": self._current_tool_allow,
            "tool_deny": self._current_tool_deny,
            "output": self._current_output,
            "iteration": self._current_iteration,
            "checkpoint_stage": stage,
            **({"multi_state": self._multi_state} if self._multi_state else {}),
        }

    async def _save_pause_checkpoint(self, *, stage: str) -> str | None:
        if self._checkpoint_manager is None or not self._current_messages:
            return None
        if not self._current_session_id:
            return None
        try:
            return await self._checkpoint_manager.save_checkpoint(
                self._current_session_id,
                self._current_iteration,
                self._current_messages,
                {},
                status="paused",
                metadata=self._checkpoint_metadata(stage=stage),
                owner_user_id=self._owner_user_id,
            )
        except Exception as error:  # noqa: BLE001 -- checkpoint 落盘失败要显式报不可续跑
            logger.warning("[orchestrator] pause checkpoint save failed: %s", error)
            return None

    # ------------------------------------------------------------------
    # multi 暂停/续跑（2026-12-03）
    # ------------------------------------------------------------------

    @staticmethod
    def _step_to_dict(step: AgentStepResult) -> dict[str, Any]:
        return {
            "agent_name": step.agent_name,
            "input": step.input,
            "output": step.output,
            "status": step.status,
            "duration_ms": step.duration_ms,
            "iterations": step.iterations,
            "tool_calls": step.tool_calls,
            "error": step.error,
            "error_code": step.error_code,
            "definition_id": step.definition_id,
            "definition_version": step.definition_version,
            "prompt_hash": step.prompt_hash,
            "children": [AgentOrchestrator._step_to_dict(child) for child in step.children],
            "run_id": step.run_id,
        }

    @classmethod
    def _step_from_dict(cls, data: dict[str, Any]) -> AgentStepResult:
        children = data.get("children")
        return AgentStepResult(
            agent_name=str(data.get("agent_name") or ""),
            input=str(data.get("input") or ""),
            output=str(data.get("output") or ""),
            status=str(data.get("status") or "completed"),
            duration_ms=float(data.get("duration_ms") or 0.0),
            iterations=int(data.get("iterations") or 0),
            tool_calls=list(data.get("tool_calls") or []),
            error=data.get("error"),
            error_code=data.get("error_code"),
            definition_id=data.get("definition_id"),
            definition_version=data.get("definition_version"),
            prompt_hash=data.get("prompt_hash"),
            children=[
                cls._step_from_dict(item)
                for item in children
                if isinstance(item, dict)
            ]
            if isinstance(children, list)
            else [],
            run_id=data.get("run_id"),
        )

    def _begin_multi(
        self,
        *,
        mode: str,
        config: dict[str, Any],
        session_id: str,
        label: str,
        orchestration_id: str,
    ) -> dict[str, Any]:
        """multi 方法入口：登记父级上下文 + 初始化可续跑状态。"""
        self._multi_started_at = time.monotonic()
        self._multi_orchestration_id = orchestration_id
        self._multi_state = {
            "kind": "multi",
            "mode": mode,
            "config": config,
            "completed": {},
            "cursor": {},
            "trace": [],
            "status": "running",
        }
        self._current_session_id = session_id
        self._current_agent_name = "master"
        self._current_user_input = label
        self._current_model = None
        self._current_chat_mode = None
        self._current_permission_mode = None
        self._current_tool_allow = None
        self._current_tool_deny = None
        self._current_output = ""
        self._current_iteration = 0
        self._current_messages = [{"role": "user", "content": label}]
        return self._multi_state

    async def _save_multi_checkpoint(self) -> str | None:
        if self._multi_state is None:
            return None
        self._multi_state["status"] = "paused"
        return await self._save_pause_checkpoint(stage="multi_boundary")

    async def _finish_multi_pause(
        self,
        *,
        orchestration_id: str,
        steps: list[AgentStepResult],
        trace: list[dict[str, Any]],
    ) -> OrchestrationResult:
        """在安全边界落 checkpoint；落盘失败不冒充 paused。"""
        checkpoint_id = await self._save_multi_checkpoint()
        if checkpoint_id is None:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=steps,
                final_output="",
                status="failed",
                total_duration_ms=round((time.monotonic() - self._multi_started_at) * 1000, 2),
                trace=[
                    *trace,
                    {
                        "phase": "pause",
                        "status": "failed",
                        "error": "AGENT_PAUSE_CHECKPOINT_UNAVAILABLE",
                    },
                ],
            )
        assert self._multi_state is not None
        self._multi_state["checkpointId"] = checkpoint_id
        return OrchestrationResult(
            orchestration_id=orchestration_id,
            steps=steps,
            final_output="",
            status="paused",
            total_duration_ms=round((time.monotonic() - self._multi_started_at) * 1000, 2),
            trace=[
                *trace,
                {
                    "phase": "pause",
                    "status": "paused",
                    "checkpointId": checkpoint_id,
                },
            ],
        )

    def _restore_multi(self, resume_state: dict[str, Any] | None) -> None:
        """续跑时恢复父级上下文与状态；不重建已完成单元。"""
        if not isinstance(resume_state, dict):
            return
        self._multi_state = resume_state
        self._multi_started_at = time.monotonic()
        self._multi_orchestration_id = str(
            resume_state.get("orchestrationId") or self._multi_orchestration_id
        )
        self._current_session_id = str(resume_state.get("sessionId") or "") or None
        self._current_agent_name = "master"
        self._current_user_input = str(resume_state.get("label") or "")
        self._current_iteration = int(resume_state.get("iteration") or 0)
        self._current_messages = [{"role": "user", "content": self._current_user_input}]

    async def resume_multi(self, checkpoint: Any, *, run_id: str) -> AgentStepResult:
        """从 multi checkpoint 续跑；返回带 children 的父步骤。"""
        metadata = getattr(checkpoint, "metadata", None) or {}
        state = metadata.get("multi_state")
        if not isinstance(state, dict):
            raise AgentResolveError(
                "AGENT_RESUME_CONTEXT_MISSING",
                "multi checkpoint 缺少 multi_state，无法续跑",
            )
        mode = str(state.get("mode") or "")
        config = state.get("config") or {}
        self._restore_multi(state)
        self._current_run_id = run_id
        self._pause_requested = False
        dispatch = {
            "pipeline": self.run_pipeline,
            "parallel": self.run_parallel,
            "debate": self.run_debate,
            "vote": self.run_vote,
            "critique": self.run_critique,
            "decomposed": self.run_decomposed,
            "hierarchical": self.run_hierarchical,
        }
        runner = dispatch.get(mode)
        if runner is None:
            raise AgentResolveError(
                "AGENT_RESUME_UNSUPPORTED",
                f"multi 模式 {mode!r} 不支持 pause/resume",
            )
        result = await runner(resume_state=state, **config)
        first_error = next(
            (step.error for step in result.steps if step.status == "failed"),
            None,
        )
        return AgentStepResult(
            agent_name="master",
            input=str(state.get("label") or ""),
            output=result.final_output,
            status=result.status,
            duration_ms=result.total_duration_ms,
            children=result.steps,
            error=first_error,
            error_code=(
                "AGENT_STUB_RESULT" if result.status == "stub"
                else ("AGENT_RUN_PAUSED" if result.status == "paused" else None)
            ),
            iterations=len(result.steps),
        )

    async def pause(self) -> str | None:
        """立即落一份 eager checkpoint 并请求轮次边界暂停，返回 checkpoint id。

        与 AgentLoopV2 的既有形状一致：eager checkpoint 只用于当场回执；真正可续跑的
        权威点是轮次边界那份，续跑按 session 取最新。
        """
        self._pause_requested = True
        return await self._save_pause_checkpoint(stage="eager")

    async def resume(self, checkpoint: Any, *, run_id: str) -> AgentStepResult:
        """从暂停 checkpoint 继续同一 run；只用于真实 paused checkpoint。"""
        metadata = getattr(checkpoint, "metadata", None) or {}
        agent_name = str(metadata.get("agent_name") or "").strip()
        user_input = str(metadata.get("user_input") or "")
        if not agent_name:
            raise AgentResolveError(
                "AGENT_RESUME_CONTEXT_MISSING",
                "暂停 checkpoint 缺少 agent_name，无法续跑",
            )
        return await self.invoke(
            agent_name,
            user_input,
            session_id=str(metadata.get("session_id") or "") or None,
            model_override=str(metadata.get("model") or "") or None,
            chat_mode=str(metadata.get("chat_mode") or "") or None,
            permission_mode=str(metadata.get("permission_mode") or "") or None,
            tool_allow=(
                metadata.get("tool_allow")
                if isinstance(metadata.get("tool_allow"), list)
                else None
            ),
            tool_deny=(
                metadata.get("tool_deny")
                if isinstance(metadata.get("tool_deny"), list)
                else None
            ),
            run_id=run_id,
            resume_checkpoint=checkpoint,
        )

    @property
    def registry(self) -> AgentRegistry:
        return self._registry

    def _get_runtime(self, agent_name: str) -> RuntimeAgentDefinition | None:
        """有 provider 时走注册表快照；provider 抛错就交给 invoke 转为明确失败。"""
        if self._definition_provider is None:
            return None
        return self._definition_provider(agent_name)

    def _get_agent(self, agent_name: str) -> AgentDefinition | None:
        try:
            runtime = self._get_runtime(agent_name)
        except AgentResolveError as exc:
            logger.warning("[orchestrator] 定义解析失败 agent=%s code=%s", agent_name, exc.code)
            return None
        if runtime is not None:
            return runtime.to_legacy()
        return self._registry.get(agent_name)

    def _known_tool_names(self) -> set[str]:
        if not self._tool_names_loaded:
            self._available_tool_names = {tool.name for tool in mcp_server.list_tools()}
            self._tool_names_loaded = True
        return self._available_tool_names or set()

    def _validate_definition_tools(
        self,
        runtime: RuntimeAgentDefinition,
        *,
        tool_deny: list[str] | None,
    ) -> None:
        """派发前校验：未知工具、显式 deny 都拒绝；不做静默过滤。"""
        unknown = [name for name in runtime.tools if name not in self._known_tool_names()]
        if unknown:
            raise AgentResolveError(
                "AGENT_TOOL_UNKNOWN",
                f"定义引用了未登记的 MCP 工具: {', '.join(sorted(unknown))}",
                {"definitionId": runtime.id, "tools": unknown},
            )
        denied = [name for name in runtime.tools if name in set(tool_deny or ())]
        if denied:
            raise AgentResolveError(
                "AGENT_TOOL_DENIED",
                f"定义所需工具被显式禁止: {', '.join(sorted(denied))}",
                {"definitionId": runtime.id, "tools": denied},
            )

    def validate_dispatch_definition(
        self, runtime: RuntimeAgentDefinition, tool_deny: list[str] | None = None
    ) -> None:
        """给不走 `invoke` 的编排模式（debate/vote/critique）复用的派发前校验。"""
        self._validate_definition_tools(runtime, tool_deny=tool_deny)

    # =========================================================================
    # Single agent invoke
    # =========================================================================

    async def invoke(
        self,
        agent_name: str,
        user_input: str,
        session_id: str | None = None,
        model_override: str | None = None,
        progress_callback: Callable[[dict[str, Any]], None] | None = None,
        chat_mode: str | None = None,
        permission_mode: str | None = None,
        tool_allow: list[str] | None = None,
        tool_deny: list[str] | None = None,
        run_id: str | None = None,
        resume_checkpoint: Any | None = None,
        user_id: str | None = None,
        user_role: int = 0,
    ) -> AgentStepResult:
        """调用单个 agent 执行任务。

        Args:
            progress_callback: 可选进度回调,在 LLM 调用/工具执行/输出生成等关键节点被调用,
                                回调收到 {"phase": "thinking"|"tool_call"|"tool_result"|"output_ready", ...}。
            chat_mode / permission_mode: G2 并轨(2026-09-27)—— 三轴中的两轴**输入**。
                                判定本身不在本文件:见 `_run_agent` 内对
                                `core/permission_mode` 出口的调用。省略即交给出口
                                的保守兜底(未知 chat→'build'、未知 perm→'default'
                                ⇒ 工具档 'all' = 与并轨前逐字节同行为),
                                **绝不**在本处再猜一个方向。
        """
        start = time.monotonic()
        self._accepting_steer = True
        self._current_session_id = session_id
        self._current_run_id = run_id
        self._current_agent_name = agent_name
        self._current_user_input = user_input
        self._current_model = model_override
        self._current_chat_mode = chat_mode
        self._current_permission_mode = permission_mode
        self._current_tool_allow = tool_allow
        self._current_tool_deny = tool_deny
        ledger_session: RunLedgerSession | None = None
        if self._run_ledger is not None and run_id:
            start_seq = 1
            max_event_seq = getattr(self._run_ledger, "max_event_seq", None)
            if callable(max_event_seq):
                try:
                    start_seq = int(await max_event_seq(run_id)) + 1
                except Exception as error:  # noqa: BLE001 - 撞号顺延仍能自愈
                    logger.warning("[orchestrator] 读取 run 最大事件 seq 失败: %s", error)
            ledger_session = self._run_ledger.session(run_id, start_seq=start_seq)
            await ledger_session.status("running")

        async def finish(result: AgentStepResult) -> AgentStepResult:
            self._accepting_steer = False
            if ledger_session is not None:
                registry_status = to_run_registry_status(result.status)
                error_code = result.error_code
                error_message = result.error if result.status in ("failed", "stub", "canceled") else None
                if result.status == "stub":
                    error_code = error_code or "AGENT_STUB_RESULT"
                # 终态必须落在步骤事件之后；否则时间线会变成“已结束又执行了一步”。
                for index, call in enumerate(result.tool_calls, start=1):
                    await ledger_session.append(
                        "step",
                        {
                            "iteration": index,
                            "tool": call.get("tool"),
                            "ok": call.get("ok"),
                            "blocked": bool(call.get("blocked")),
                        },
                    )
                await ledger_session.status(
                    registry_status,
                    error_code=error_code,
                    error_message=error_message,
                )
            return result

        runtime: RuntimeAgentDefinition | None
        try:
            runtime = self._get_runtime(agent_name)
            if runtime is not None:
                self._validate_definition_tools(runtime, tool_deny=tool_deny)
        except AgentResolveError as exc:
            return await finish(
                AgentStepResult(
                    agent_name=agent_name,
                    input=user_input,
                    output="",
                    status="failed",
                    duration_ms=round((time.monotonic() - start) * 1000, 2),
                    error=exc.message,
                    error_code=exc.code,
                )
            )
        agent = runtime.to_legacy() if runtime is not None else self._get_agent(agent_name)
        if not agent:
            return await finish(
                AgentStepResult(
                    agent_name=agent_name,
                    input=user_input,
                    output="",
                    status="failed",
                    duration_ms=round((time.monotonic() - start) * 1000, 2),
                    error=f"Agent 不存在: {agent_name}",
                    error_code="AGENT_NOT_FOUND",
                )
            )
        from .agent_task_registry import register_task, run_task_key, unregister_task

        run_key = run_task_key(run_id) if run_id else ""
        task = asyncio.current_task()
        register_task(run_key, task)
        resume_meta = getattr(resume_checkpoint, "metadata", None) or {}
        try:
            result = await self._run_agent(
                agent,
                user_input,
                session_id,
                model_override,
                progress_callback,
                chat_mode=chat_mode,
                permission_mode=permission_mode,
                tool_allow=tool_allow,
                tool_deny=tool_deny,
                resume_messages=getattr(resume_checkpoint, "messages", None),
                resume_iteration=int(getattr(resume_checkpoint, "iteration", 0) or 0),
                resume_output=str(resume_meta.get("output") or ""),
                user_id=user_id,
                user_role=user_role,
            )
        finally:
            self._accepting_steer = False
            unregister_task(run_key, task)
        if runtime is not None:
            result.definition_id = runtime.id
            result.definition_version = runtime.version
            result.prompt_hash = runtime.prompt_hash
        return await finish(result)

    # =========================================================================
    # Pipeline(串行)
    # =========================================================================

    async def run_pipeline(
        self,
        steps: list[dict[str, Any]],
        initial_input: str,
        session_id: str | None = None,
        *,
        resume_state: dict[str, Any] | None = None,
    ) -> OrchestrationResult:
        """执行串行 pipeline；支持在步骤边界暂停并从已完成步骤之后续跑。"""
        start = time.monotonic()
        orchestration_id = (
            str(resume_state.get("orchestrationId") or "")
            if isinstance(resume_state, dict)
            else ""
        ) or f"orch-{uuid.uuid4().hex[:8]}"
        config = {
            "steps": steps,
            "initial_input": initial_input,
            "session_id": session_id,
        }
        if isinstance(resume_state, dict):
            self._restore_multi(resume_state)
            sid = str(resume_state.get("sessionId") or session_id or f"{orchestration_id}-session")
            completed = {
                int(key): self._step_from_dict(value)
                for key, value in (resume_state.get("completed") or {}).items()
                if isinstance(value, dict)
            }
            cursor = resume_state.get("cursor") or {}
            index = int(cursor.get("index") or 0)
            final_output = str(resume_state.get("final_output") or "")
            current_input = str(cursor.get("current_input") or initial_input)
            trace = list(resume_state.get("trace") or [])
            status = (
                "failed"
                if any(item.status == "failed" for item in completed.values())
                else (
                    "stub"
                    if completed and all(item.status == "stub" for item in completed.values())
                    else "completed"
                )
            )
        else:
            state = self._begin_multi(
                mode="pipeline",
                config=config,
                session_id=session_id or f"{orchestration_id}-session",
                label=initial_input,
                orchestration_id=orchestration_id,
            )
            state["orchestrationId"] = orchestration_id
            state["sessionId"] = session_id or f"{orchestration_id}-session"
            state["label"] = initial_input
            sid = session_id or f"{orchestration_id}-session"
            completed = {}
            index = 0
            final_output = ""
            current_input = initial_input
            trace = []
            status = "completed"

        while index < len(steps):
            if index in completed:
                result = completed[index]
                trace.append({
                    "step": index + 1,
                    "agent": result.agent_name,
                    "duration_ms": result.duration_ms,
                    "status": result.status,
                    "resumed": True,
                })
                final_output = result.output
                current_input = final_output
                index += 1
                continue
            if self._pause_requested:
                assert self._multi_state is not None
                self._multi_state["cursor"] = {
                    "index": index,
                    "current_input": current_input,
                }
                self._multi_state["final_output"] = final_output
                self._multi_state["status"] = "running"
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=[completed[key] for key in sorted(completed)],
                    trace=trace,
                )
            step = steps[index]
            if not isinstance(step, dict):
                index += 1
                continue
            agent_name = str(step.get("agent", ""))
            template = str(step.get("input_template", "{input}"))
            try:
                step_input = template.format(
                    input=current_input,
                    prev_output=final_output,
                    step=index + 1,
                )
            except (KeyError, IndexError):
                step_input = current_input
            t0 = time.monotonic()
            try:
                result = await self.invoke(agent_name, step_input, session_id=sid)
            except Exception as e:
                logger.warning(
                    "agent_orchestrator.run_pipeline invoke 失败(agent=%s): %s",
                    agent_name, e, exc_info=True,
                )
                result = AgentStepResult(
                    agent_name=agent_name,
                    input=step_input,
                    output="",
                    status="failed",
                    duration_ms=round((time.monotonic() - t0) * 1000, 2),
                    error=str(e),
                )
            completed[index] = result
            trace.append({
                "step": index + 1,
                "agent": agent_name,
                "duration_ms": result.duration_ms,
                "status": result.status,
            })
            if result.status == "failed":
                status = "failed"
            elif result.status == "stub" and status != "failed":
                status = "stub"
            final_output = result.output
            current_input = final_output
            index += 1
            failed_step = result.status == "failed"
            assert self._multi_state is not None
            self._multi_state["completed"][str(index - 1)] = self._step_to_dict(result)
            self._multi_state["cursor"] = {
                "index": index,
                "current_input": current_input,
            }
            self._multi_state["final_output"] = final_output
            self._multi_state["trace"] = trace
            self._current_iteration = index
            self._current_output = final_output
            if failed_step:
                # 失败即停：后续步骤没有可信输入，继续跑只会放大错误。
                break
            if self._pause_requested:
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=[completed[key] for key in sorted(completed)],
                    trace=trace,
                )

        return OrchestrationResult(
            orchestration_id=orchestration_id,
            steps=[completed[key] for key in sorted(completed)],
            final_output=final_output,
            status=status,
            total_duration_ms=round((time.monotonic() - start) * 1000, 2),
            trace=trace,
        )

    # =========================================================================
    # Parallel(并行)
    # =========================================================================

    async def run_parallel(
        self,
        agent_inputs: list[dict[str, Any]],
        session_id: str | None = None,
        *,
        resume_state: dict[str, Any] | None = None,
    ) -> OrchestrationResult:
        """并行调用多个 agent；暂停时等在飞参与者收口，再落已完成结果。"""
        start = time.monotonic()
        orchestration_id = (
            str(resume_state.get("orchestrationId") or "")
            if isinstance(resume_state, dict)
            else ""
        ) or f"orch-{uuid.uuid4().hex[:8]}"
        config = {"agent_inputs": agent_inputs, "session_id": session_id}
        if isinstance(resume_state, dict):
            self._restore_multi(resume_state)
            sid = str(resume_state.get("sessionId") or session_id or f"{orchestration_id}-session")
            completed = {
                int(key): self._step_from_dict(value)
                for key, value in (resume_state.get("completed") or {}).items()
                if isinstance(value, dict)
            }
            trace = list(resume_state.get("trace") or [])
        else:
            state = self._begin_multi(
                mode="parallel",
                config=config,
                session_id=session_id or f"{orchestration_id}-session",
                label="parallel",
                orchestration_id=orchestration_id,
            )
            state["orchestrationId"] = orchestration_id
            state["sessionId"] = session_id or f"{orchestration_id}-session"
            state["label"] = "parallel"
            sid = session_id or f"{orchestration_id}-session"
            completed = {}
            trace = []

        pending = [
            (index, item)
            for index, item in enumerate(agent_inputs)
            if index not in completed
        ]
        if pending and not self._pause_requested:
            async def _one(idx: int, item: dict[str, Any]) -> AgentStepResult:
                agent_name = str(item.get("agent", ""))
                user_input = str(item.get("input", ""))
                t0 = time.monotonic()
                try:
                    r = await self.invoke(agent_name, user_input, session_id=sid)
                    if r.duration_ms == 0.0:
                        r.duration_ms = round((time.monotonic() - t0) * 1000, 2)
                    return r
                except Exception as e:
                    return AgentStepResult(
                        agent_name=agent_name,
                        input=user_input,
                        output="",
                        status="failed",
                        duration_ms=round((time.monotonic() - t0) * 1000, 2),
                        error=str(e),
                    )

            results = await asyncio.gather(
                *[_one(index, item) for index, item in pending]
            )
            for (index, _), result in zip(pending, results, strict=True):
                completed[index] = result
                trace.append({
                    "step": index + 1,
                    "agent": result.agent_name,
                    "duration_ms": result.duration_ms,
                    "status": result.status,
                })
            assert self._multi_state is not None
            self._multi_state["completed"] = {
                str(key): self._step_to_dict(value) for key, value in completed.items()
            }
            self._multi_state["trace"] = trace
            self._current_iteration = len(completed)
            if self._pause_requested:
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=[completed[key] for key in sorted(completed)],
                    trace=trace,
                )
        elif pending and self._pause_requested:
            return await self._finish_multi_pause(
                orchestration_id=orchestration_id,
                steps=[],
                trace=trace,
            )

        ordered = [completed[index] for index in sorted(completed)]
        joined = "\n\n---\n\n".join(
            f"[{r.agent_name}]: {r.output}" for r in ordered if r.status == "completed"
        )
        any_completed = any(r.status == "completed" for r in ordered)
        any_failed = any(r.status == "failed" for r in ordered)
        any_stub = any(r.status == "stub" for r in ordered)
        # 至少一名成员交付有效输出时整批按 completed 收口；失败成员保留在 steps/trace。
        if any_completed:
            batch_status = "completed"
        elif any_failed:
            batch_status = "failed"
        elif any_stub:
            batch_status = "stub"
        else:
            batch_status = "completed"
        return OrchestrationResult(
            orchestration_id=orchestration_id,
            steps=ordered,
            final_output=joined,
            status=batch_status,
            total_duration_ms=round((time.monotonic() - start) * 1000, 2),
            trace=trace,
        )

    # =========================================================================
    # Debate(辩论:多 Agent 多轮交替发言,P1-2)
    # =========================================================================

    async def run_debate(
        self,
        agents: list[str],
        topic: str,
        max_rounds: int = 3,
        session_id: str | None = None,
        model_override: str | None = None,
        *,
        resume_state: dict[str, Any] | None = None,
    ) -> OrchestrationResult:
        """辩论模式:多 Agent 多轮交替发言，每轮给出立场(agree/disagree/neutral)。

        暂停在轮次边界生效：本轮在飞发言收口后落 checkpoint；续跑从下一轮继续，
        已完成的轮次不重跑（避免重复消耗模型配额和重复副作用）。
        """
        import re as _re

        start = time.monotonic()
        orchestration_id = (
            str(resume_state.get("orchestrationId") or "")
            if isinstance(resume_state, dict)
            else ""
        ) or f"orch-{uuid.uuid4().hex[:8]}"
        config = {
            "agents": agents,
            "topic": topic,
            "max_rounds": max_rounds,
            "session_id": session_id,
            "model_override": model_override,
        }
        if isinstance(resume_state, dict):
            self._restore_multi(resume_state)
            sid = str(resume_state.get("sessionId") or session_id or f"{orchestration_id}-session")
            completed = {
                str(key): self._step_from_dict(value)
                for key, value in (resume_state.get("completed") or {}).items()
                if isinstance(value, dict)
            }
            rounds_history = list(resume_state.get("rounds_history") or [])
            trace = list(resume_state.get("trace") or [])
            step_results = [
                completed[key] for key in sorted(completed) if key in completed
            ]
            status = str(resume_state.get("status") or "completed")
            if status in {"running", "paused"}:
                status = "completed"
        else:
            state = self._begin_multi(
                mode="debate",
                config=config,
                session_id=session_id or f"{orchestration_id}-session",
                label=topic,
                orchestration_id=orchestration_id,
            )
            state["orchestrationId"] = orchestration_id
            state["sessionId"] = session_id or f"{orchestration_id}-session"
            state["label"] = topic
            sid = session_id or f"{orchestration_id}-session"
            completed = {}
            rounds_history = []
            trace = []
            step_results = []
            status = "completed"

        if len(agents) < 2:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=[],
                final_output="",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=[{"error": "至少需要 2 个 Agent"}],
            )

        # 每轮每个 Agent 的发言记录:[{agent, output, stance, status}]
        # P2 修复:限制 prev_text 总字符数,防止 prompt 随轮次线性增长
        MAX_PREV_TEXT_CHARS = 3000

        def _ordered_steps() -> list[AgentStepResult]:
            return [
                completed[f"{round_idx}:{agent}"]
                for round_idx in range(max_rounds)
                for agent in agents
                if f"{round_idx}:{agent}" in completed
            ]

        async def run_one(
            round_idx: int, prev_text: str, agent_name: str,
        ) -> tuple[AgentStepResult, dict[str, Any], dict[str, Any]]:
            """单 agent 单轮发言(供并行 gather 调用)。返回 (step_result, trace_item, round_record)。"""
            agent = self._get_agent(agent_name)
            if not agent:
                step_r = AgentStepResult(
                    agent_name=agent_name, input="", output="",
                    status="failed", error=f"Agent 不存在: {agent_name}",
                )
                trace_r = {
                    "round": round_idx + 1, "agent": agent_name,
                    "status": "failed", "error": "agent_not_found",
                }
                round_r = {
                    "agent": agent_name, "output": "",
                    "stance": "unknown", "status": "failed",
                }
                return step_r, trace_r, round_r

            if round_idx == 0:
                user_input = (
                    f"辩论主题:{topic}\n\n"
                    "请给出你的初始观点,并在末尾用一行声明立场(agree/disagree/neutral)。"
                )
            else:
                user_input = (
                    f"{prev_text}辩论主题:{topic}\n\n"
                    f"这是第 {round_idx + 1} 轮,请基于以上发言回应,"
                    "可在末尾更新立场(agree/disagree/neutral)。"
                )

            t0 = time.monotonic()
            try:
                result = await self._run_agent(agent, user_input, sid, model_override)
            except Exception as e:
                logger.warning(
                    "agent_orchestrator.run_debate agent 发言失败(agent=%s): %s",
                    agent_name, e, exc_info=True,
                )
                result = AgentStepResult(
                    agent_name=agent_name, input=user_input, output="",
                    status="failed",
                    duration_ms=round((time.monotonic() - t0) * 1000, 2),
                    error=str(e),
                )

            stance = "neutral"
            m = _re.search(r"\b(agree|disagree|neutral)\b", (result.output or "").lower())
            if m:
                stance = m.group(1)

            trace_r = {
                "round": round_idx + 1, "agent": agent_name,
                "duration_ms": result.duration_ms, "status": result.status,
                "stance": stance,
            }
            round_r = {
                "agent": agent_name, "output": result.output,
                "stance": stance, "status": result.status,
            }
            return result, trace_r, round_r

        for round_idx in range(max_rounds):
            round_key_prefix = f"{round_idx}:"
            if all(f"{round_key_prefix}{agent}" in completed for agent in agents):
                round_records = [
                    {
                        "agent": agent,
                        "output": completed[f"{round_key_prefix}{agent}"].output,
                        "stance": next(
                            (
                                item.get("stance", "neutral")
                                for item in (rounds_history[round_idx] if round_idx < len(rounds_history) else [])
                                if item.get("agent") == agent
                            ),
                            "neutral",
                        ),
                        "status": completed[f"{round_key_prefix}{agent}"].status,
                    }
                    for agent in agents
                ]
                if round_idx >= len(rounds_history):
                    rounds_history.append(round_records)
                continue
            if self._pause_requested:
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=_ordered_steps(),
                    trace=trace,
                )

            prev_round = rounds_history[-1] if rounds_history else []
            prev_text = ""
            if prev_round:
                prev_text = "前序发言:\n" + "\n".join(
                    f"[{r['agent']}](立场:{r.get('stance', 'unknown')}): "
                    f"{r.get('output', '')[:500]}"
                    for r in prev_round
                ) + "\n\n"
                if len(prev_text) > MAX_PREV_TEXT_CHARS:
                    prev_text = "前序发言(已截断):\n" + "\n".join(
                        f"[{r['agent']}](立场:{r.get('stance', 'unknown')}): "
                        f"{r.get('output', '')[:200]}"
                        for r in prev_round
                    ) + "\n\n"

            gathered = await asyncio.gather(
                *[run_one(round_idx, prev_text, a) for a in agents]
            )
            round_records: list[dict[str, Any]] = []
            for step_r, trace_r, round_r in gathered:
                completed[f"{round_key_prefix}{step_r.agent_name}"] = step_r
                step_results.append(step_r)
                trace.append(trace_r)
                round_records.append(round_r)
                if step_r.status == "failed":
                    status = "failed"
            rounds_history.append(round_records)

            assert self._multi_state is not None
            self._multi_state["completed"] = {
                key: self._step_to_dict(value) for key, value in completed.items()
            }
            self._multi_state["rounds_history"] = rounds_history
            self._multi_state["trace"] = trace
            self._current_iteration = round_idx + 1
            if self._pause_requested:
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=_ordered_steps(),
                    trace=trace,
                )

        if self._pause_requested:
            return await self._finish_multi_pause(
                orchestration_id=orchestration_id,
                steps=_ordered_steps(),
                trace=trace,
            )

        all_speeches = "\n\n".join(
            f"=== 第 {i + 1} 轮 ===\n" + "\n".join(
                f"[{r['agent']}](立场:{r.get('stance', 'unknown')}): "
                f"{r.get('output', '')[:800]}"
                for r in round_recs
            )
            for i, round_recs in enumerate(rounds_history)
        )
        summary_input = (
            f"以下是关于主题「{topic}」的多轮辩论记录:\n\n{all_speeches}\n\n"
            "请综合各方观点,生成最终结论(含主流立场 + 关键分歧 + 综合判断)。"
        )
        try:
            summary_messages = [{"role": "user", "content": summary_input}]
            summary_result: dict[str, Any] = {}
            try:
                summary_result = await llm_gateway.complete(summary_messages, model=model_override)
            except Exception as exc:  # noqa: BLE001 -- 通道异常与错误回执同走 auto 兜底
                if not model_override or str(model_override).strip().lower() == "auto":
                    raise
                logger.warning("agent_orchestrator.run_debate 主模型总结失败,切换 auto: %s", exc)
                summary_result = await llm_gateway.complete(summary_messages, model="auto")
            if summary_result.get("error"):
                if not model_override or str(model_override).strip().lower() == "auto":
                    raise RuntimeError(str(summary_result.get("error_message") or summary_result.get("error")))
                logger.warning("agent_orchestrator.run_debate 主模型总结返回错误回执,切换 auto")
                summary_result = await llm_gateway.complete(summary_messages, model="auto")
                if summary_result.get("error"):
                    raise RuntimeError(str(summary_result.get("error_message") or summary_result.get("error")))
            final_output = str(summary_result.get("content", "") or "").strip()
            if (
                not final_output
                and model_override
                and str(model_override).strip().lower() != "auto"
            ):
                logger.warning("agent_orchestrator.run_debate 主模型总结返回空正文,切换 auto")
                summary_result = await llm_gateway.complete(summary_messages, model="auto")
                if summary_result.get("error"):
                    raise RuntimeError(
                        str(summary_result.get("error_message") or summary_result.get("error"))
                    )
                final_output = str(summary_result.get("content", "") or "").strip()
            if not final_output:
                raise ValueError("总结模型未返回正文")
        except Exception as e:
            logger.warning("agent_orchestrator.run_debate 综合结论生成失败: %s", e, exc_info=True)
            # 汇总模型彻底不可用时,仍把各轮发言原样交付,不让一次总结失败吞掉辩论成果。
            final_output = f"各方观点汇总：\n\n{all_speeches[:2000]}"

        # 至少一位成员产出了有效发言即整轮算完成，个别失败保留在 steps/trace。
        ordered_steps = _ordered_steps()
        if any(s.status == "completed" and s.output for s in ordered_steps):
            status = "completed"
        elif any(s.status == "failed" for s in ordered_steps):
            status = "failed"
        return OrchestrationResult(
            orchestration_id=orchestration_id,
            steps=ordered_steps,
            final_output=final_output,
            status=status,
            total_duration_ms=round((time.monotonic() - start) * 1000, 2),
            trace=trace,
        )

    # =========================================================================
    # Vote(投票:每个 Agent 出方案,然后投票,P1-2)
    # =========================================================================

    async def run_vote(
        self,
        agents: list[str],
        topic: str,
        session_id: str | None = None,
        model_override: str | None = None,
        *,
        resume_state: dict[str, Any] | None = None,
    ) -> OrchestrationResult:
        """投票模式:每个 Agent 独立出方案，然后所有 Agent 投票。

        暂停在阶段边界生效：方案阶段或投票阶段收口后落 checkpoint；续跑跳过已完成阶段，
        不重复让同一批 Agent 出方案/投票。
        """
        import re as _re

        start = time.monotonic()
        orchestration_id = (
            str(resume_state.get("orchestrationId") or "")
            if isinstance(resume_state, dict)
            else ""
        ) or f"orch-{uuid.uuid4().hex[:8]}"
        config = {
            "agents": agents,
            "topic": topic,
            "session_id": session_id,
            "model_override": model_override,
        }
        if isinstance(resume_state, dict):
            self._restore_multi(resume_state)
            sid = str(resume_state.get("sessionId") or session_id or f"{orchestration_id}-session")
            completed = {
                str(key): value
                for key, value in (resume_state.get("completed") or {}).items()
                if isinstance(value, dict)
            }
            trace = list(resume_state.get("trace") or [])
            proposals = list(resume_state.get("proposals") or [])
            vote_results = [tuple(item) for item in (resume_state.get("vote_results") or [])]
            phase = str(resume_state.get("phase") or "propose")
            status = str(resume_state.get("status") or "completed")
            if status in {"running", "paused"}:
                status = "completed"
            step_results = [
                self._step_from_dict(value)
                for key, value in completed.items()
                if key.startswith("propose:")
            ]
        else:
            state = self._begin_multi(
                mode="vote",
                config=config,
                session_id=session_id or f"{orchestration_id}-session",
                label=topic,
                orchestration_id=orchestration_id,
            )
            state["orchestrationId"] = orchestration_id
            state["sessionId"] = session_id or f"{orchestration_id}-session"
            state["label"] = topic
            state["phase"] = "propose"
            sid = session_id or f"{orchestration_id}-session"
            completed = {}
            trace = []
            proposals = []
            vote_results = []
            phase = "propose"
            status = "completed"
            step_results = []

        if len(agents) < 2:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=[],
                final_output="",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=[{"error": "至少需要 2 个 Agent"}],
            )

        if phase == "propose":
            async def _gen(idx: int, agent_name: str) -> tuple[int, str, AgentStepResult]:
                agent = self._get_agent(agent_name)
                if not agent:
                    r = AgentStepResult(
                        agent_name=agent_name, input="", output="",
                        status="failed", error=f"Agent 不存在: {agent_name}",
                    )
                    return idx, agent_name, r
                user_input = f"主题:{topic}\n\n请提出你的方案(含核心思路 + 关键步骤)。"
                t0 = time.monotonic()
                try:
                    r = await self._run_agent(agent, user_input, sid, model_override)
                except Exception as e:
                    logger.warning(
                        "agent_orchestrator.run_vote agent 方案生成失败(agent=%s): %s",
                        agent_name, e, exc_info=True,
                    )
                    r = AgentStepResult(
                        agent_name=agent_name, input=user_input, output="",
                        status="failed",
                        duration_ms=round((time.monotonic() - t0) * 1000, 2),
                        error=str(e),
                    )
                return idx, agent_name, r

            gen_results = await asyncio.gather(
                *[_gen(i, n) for i, n in enumerate(agents)]
            )
            proposals = []
            step_results = []
            for idx, agent_name, r in gen_results:
                completed[f"propose:{idx}"] = self._step_to_dict(r)
                step_results.append(r)
                trace.append({
                    "phase": "propose", "agent": agent_name,
                    "duration_ms": r.duration_ms, "status": r.status,
                })
                if r.status == "completed":
                    proposals.append({"idx": idx, "agent": agent_name, "output": r.output})
            # 只要至少一名成员给出方案，投票阶段就能继续产出获胜方案；
            # 个别成员失败保留在 steps/trace 中，不把整轮投票判成「没跑成」。
            if proposals:
                status = "completed"

            assert self._multi_state is not None
            self._multi_state["completed"] = completed
            self._multi_state["trace"] = trace
            self._multi_state["proposals"] = proposals
            self._multi_state["phase"] = "vote"
            self._current_iteration = 1
            if self._pause_requested:
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=step_results,
                    trace=trace,
                )
            phase = "vote"

        if not proposals:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=step_results,
                final_output="[所有 Agent 方案生成失败]",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=trace,
            )

        if phase == "vote":
            proposals_text = "\n".join(
                f"[方案{i + 1} - {p['agent']}]: {p['output'][:600]}"
                for i, p in enumerate(proposals)
            )
            n_proposals = len(proposals)

            async def _vote(voter_name: str) -> tuple[str, int]:
                agent = self._get_agent(voter_name)
                if not agent:
                    return voter_name, -1
                user_input = (
                    f"主题:{topic}\n\n以下是 {n_proposals} 个方案:\n{proposals_text}\n\n"
                    f"请投票选出最佳方案,只回复方案编号(1-{n_proposals})。"
                )
                try:
                    r = await self._run_agent(agent, user_input, sid, model_override)
                except Exception as e:
                    logger.warning(
                        "agent_orchestrator._vote agent 投票失败(voter=%s): %s",
                        voter_name, e, exc_info=True,
                    )
                    return voter_name, -1
                nums = _re.findall(r"\d+", r.output or "")
                if not nums:
                    return voter_name, 1
                vote = int(nums[0])
                if vote < 1 or vote > n_proposals:
                    vote = 1
                return voter_name, vote

            vote_results = await asyncio.gather(*[_vote(n) for n in agents])
            votes_count: dict[int, int] = {i + 1: 0 for i in range(n_proposals)}
            votes_detail: list[dict[str, Any]] = []
            for voter, vote in vote_results:
                if vote >= 1:
                    votes_count[vote] += 1
                votes_detail.append({"voter": voter, "vote": vote})
                trace.append({
                    "phase": "vote", "agent": voter, "vote": vote,
                    "status": "completed" if vote >= 1 else "failed",
                })
            assert self._multi_state is not None
            self._multi_state["vote_results"] = [list(item) for item in vote_results]
            self._multi_state["trace"] = trace
            self._multi_state["phase"] = "tally"
            self._current_iteration = 2
            if self._pause_requested:
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=step_results,
                    trace=trace,
                )
        else:
            n_proposals = len(proposals)
            votes_count = {i + 1: 0 for i in range(n_proposals)}
            votes_detail = []
            for voter, vote in vote_results:
                if vote >= 1:
                    votes_count[vote] += 1
                votes_detail.append({"voter": voter, "vote": vote})

        winner_idx = min(
            range(1, n_proposals + 1),
            key=lambda i: (-votes_count[i], i),
        )
        winner = proposals[winner_idx - 1]
        trace.append({
            "phase": "tally",
            "votes": votes_count,
            "votes_detail": votes_detail,
            "winner_idx": winner_idx,
            "winner_agent": winner["agent"],
        })
        final_output = (
            f"获胜方案(方案{winner_idx} - {winner['agent']},"
            f"得票 {votes_count[winner_idx]}/{len(agents)}):\n\n"
            f"{winner['output']}\n\n投票明细:{votes_count}"
        )
        return OrchestrationResult(
            orchestration_id=orchestration_id,
            steps=step_results,
            final_output=final_output,
            status=status,
            total_duration_ms=round((time.monotonic() - start) * 1000, 2),
            trace=trace,
        )

    async def run_critique(
        self,
        agents: list[str],
        topic: str,
        max_rounds: int = 2,
        session_id: str | None = None,
        model_override: str | None = None,
        *,
        resume_state: dict[str, Any] | None = None,
    ) -> OrchestrationResult:
        """批判模式：出方案 → 并行批判 → 改进，循环 max_rounds 轮。

        暂停在轮次边界生效；续跑从下一轮继续，已完成的批判/改进不重跑。
        """
        start = time.monotonic()
        orchestration_id = (
            str(resume_state.get("orchestrationId") or "")
            if isinstance(resume_state, dict)
            else ""
        ) or f"orch-{uuid.uuid4().hex[:8]}"
        config = {
            "agents": agents,
            "topic": topic,
            "max_rounds": max_rounds,
            "session_id": session_id,
            "model_override": model_override,
        }
        if isinstance(resume_state, dict):
            self._restore_multi(resume_state)
            sid = str(resume_state.get("sessionId") or session_id or f"{orchestration_id}-session")
            completed = {
                str(key): self._step_from_dict(value)
                for key, value in (resume_state.get("completed") or {}).items()
                if isinstance(value, dict)
            }
            trace = list(resume_state.get("trace") or [])
            current_proposal = str(resume_state.get("current_proposal") or "")
            start_round = int(resume_state.get("round") or 0)
            status = str(resume_state.get("status") or "completed")
            if status in {"running", "paused"}:
                status = "completed"
        else:
            state = self._begin_multi(
                mode="critique",
                config=config,
                session_id=session_id or f"{orchestration_id}-session",
                label=topic,
                orchestration_id=orchestration_id,
            )
            state["orchestrationId"] = orchestration_id
            state["sessionId"] = session_id or f"{orchestration_id}-session"
            state["label"] = topic
            state["round"] = 0
            sid = session_id or f"{orchestration_id}-session"
            completed = {}
            trace = []
            current_proposal = ""
            start_round = 0
            status = "completed"

        if len(agents) < 2:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=[],
                final_output="",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=[{"error": "至少需要 2 个 Agent"}],
            )

        proposer_name = agents[0]
        critic_names = agents[1:]
        proposer = self._get_agent(proposer_name)
        if not proposer:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=[],
                final_output=f"出方案 Agent 不存在: {proposer_name}",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=[{"error": f"proposer_not_found: {proposer_name}"}],
            )

        def _ordered_steps() -> list[AgentStepResult]:
            ordered: list[AgentStepResult] = []
            if "r0" in completed:
                ordered.append(completed["r0"])
            for round_idx in range(max_rounds):
                for critic in critic_names:
                    key = f"critique:{round_idx}:{critic}"
                    if key in completed:
                        ordered.append(completed[key])
                key = f"revise:{round_idx}"
                if key in completed:
                    ordered.append(completed[key])
            return ordered

        # 初始方案
        if "r0" not in completed:
            if self._pause_requested:
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=_ordered_steps(),
                    trace=trace,
                )
            t0 = time.monotonic()
            try:
                r0 = await self._run_agent(
                    proposer,
                    f"主题:{topic}\n\n请提出你的方案(含核心思路 + 关键步骤 + 预期效果)。",
                    sid, model_override,
                )
            except Exception as e:
                logger.warning(
                    "agent_orchestrator.run_critique proposer 方案生成失败(agent=%s): %s",
                    proposer_name, e, exc_info=True,
                )
                r0 = AgentStepResult(
                    agent_name=proposer_name, input="", output="",
                    status="failed",
                    duration_ms=round((time.monotonic() - t0) * 1000, 2),
                    error=str(e),
                )
            completed["r0"] = r0
            trace.append({
                "round": 1, "phase": "propose", "agent": proposer_name,
                "duration_ms": r0.duration_ms, "status": r0.status,
            })
            current_proposal = r0.output if r0.status == "completed" else ""
            if r0.status == "failed":
                status = "failed"
            assert self._multi_state is not None
            self._multi_state["completed"] = {
                key: self._step_to_dict(value) for key, value in completed.items()
            }
            self._multi_state["trace"] = trace
            self._multi_state["current_proposal"] = current_proposal
            self._current_iteration = 1
        else:
            r0 = completed["r0"]
            current_proposal = current_proposal or (r0.output if r0.status == "completed" else "")

        for round_idx in range(start_round, max_rounds):
            if self._pause_requested:
                assert self._multi_state is not None
                self._multi_state["round"] = round_idx
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=_ordered_steps(),
                    trace=trace,
                )

            # 批判阶段：只跑本轮缺失的 critic
            async def _critique(
                critic_name: str, current: str = current_proposal
            ) -> AgentStepResult:
                agent = self._get_agent(critic_name)
                if not agent:
                    return AgentStepResult(
                        agent_name=critic_name, input="", output="",
                        status="failed", error=f"Agent 不存在: {critic_name}",
                    )
                user_input = (
                    f"主题:{topic}\n\n以下是当前方案:\n{current}\n\n"
                    "请挑出该方案的问题/风险/可改进点(列出 3-5 条具体批判)。"
                )
                t0c = time.monotonic()
                try:
                    return await self._run_agent(agent, user_input, sid, model_override)
                except Exception as e:
                    logger.warning(
                        "agent_orchestrator.run_critique critic 批判失败(agent=%s): %s",
                        critic_name, e, exc_info=True,
                    )
                    return AgentStepResult(
                        agent_name=critic_name, input=user_input, output="",
                        status="failed",
                        duration_ms=round((time.monotonic() - t0c) * 1000, 2),
                        error=str(e),
                    )

            missing_critics = [
                name
                for name in critic_names
                if f"critique:{round_idx}:{name}" not in completed
            ]
            if missing_critics:
                crit_results = await asyncio.gather(
                    *[_critique(name) for name in missing_critics]
                )
                for cr in crit_results:
                    completed[f"critique:{round_idx}:{cr.agent_name}"] = cr
                    trace.append({
                        "round": round_idx + 1, "phase": "critique",
                        "agent": cr.agent_name,
                        "duration_ms": cr.duration_ms, "status": cr.status,
                    })
                assert self._multi_state is not None
                self._multi_state["completed"] = {
                    key: self._step_to_dict(value) for key, value in completed.items()
                }
                self._multi_state["trace"] = trace
                self._current_iteration = round_idx + 1
                if self._pause_requested:
                    self._multi_state["round"] = round_idx
                    return await self._finish_multi_pause(
                        orchestration_id=orchestration_id,
                        steps=_ordered_steps(),
                        trace=trace,
                    )

            critiques_text = "".join(
                f"[{name}]: {completed[f'critique:{round_idx}:{name}'].output[:600]}\n\n"
                for name in critic_names
                if f"critique:{round_idx}:{name}" in completed
                and completed[f"critique:{round_idx}:{name}"].status == "completed"
            )
            if not critiques_text.strip():
                break

            # 改进阶段
            revise_key = f"revise:{round_idx}"
            if revise_key not in completed:
                if self._pause_requested:
                    assert self._multi_state is not None
                    self._multi_state["round"] = round_idx
                    return await self._finish_multi_pause(
                        orchestration_id=orchestration_id,
                        steps=_ordered_steps(),
                        trace=trace,
                    )
                t0p = time.monotonic()
                try:
                    rp = await self._run_agent(
                        proposer,
                        f"主题:{topic}\n\n当前方案:\n{current_proposal}\n\n"
                        f"批判意见:\n{critiques_text}\n\n"
                        "请基于以上批判改进方案,输出改进后的完整方案。",
                        sid, model_override,
                    )
                except Exception as e:
                    logger.warning(
                        "agent_orchestrator.run_critique proposer 改进失败(agent=%s): %s",
                        proposer_name, e, exc_info=True,
                    )
                    rp = AgentStepResult(
                        agent_name=proposer_name, input="", output="",
                        status="failed",
                        duration_ms=round((time.monotonic() - t0p) * 1000, 2),
                        error=str(e),
                    )
                completed[revise_key] = rp
                trace.append({
                    "round": round_idx + 1, "phase": "revise",
                    "agent": proposer_name,
                    "duration_ms": rp.duration_ms, "status": rp.status,
                })
                if rp.status == "completed" and rp.output:
                    current_proposal = rp.output
                # 改进失败但已有初始方案时保留原方案并继续算完成，失败留在 steps/trace。
                if not current_proposal.strip():
                    status = "failed"
                assert self._multi_state is not None
                self._multi_state["completed"] = {
                    key: self._step_to_dict(value) for key, value in completed.items()
                }
                self._multi_state["trace"] = trace
                self._multi_state["current_proposal"] = current_proposal
                self._multi_state["round"] = round_idx + 1
                self._current_iteration = round_idx + 2
                if self._pause_requested:
                    return await self._finish_multi_pause(
                        orchestration_id=orchestration_id,
                        steps=_ordered_steps(),
                        trace=trace,
                    )
            else:
                rp = completed[revise_key]
                if rp.status == "completed" and rp.output:
                    current_proposal = rp.output

        # 提案失败但后续改进/轮次已经产出可用方案时，同样按完成收口；失败保留在 steps/trace。
        if current_proposal.strip():
            status = "completed"
        return OrchestrationResult(
            orchestration_id=orchestration_id,
            steps=_ordered_steps(),
            final_output=current_proposal,
            status=status,
            total_duration_ms=round((time.monotonic() - start) * 1000, 2),
            trace=trace,
        )

    # =========================================================================
    # Decomposed(任务自动分解 + 调度 + 重试/故障转移,P3-3)
    # =========================================================================

    async def run_decomposed(
        self,
        task: str,
        strategy: str = "dag",
        session_id: str | None = None,
        agent_refs: list[str] | None = None,
        *,
        max_sub_tasks: int = 10,
        namespace: str | None = None,
        resume_state: dict[str, Any] | None = None,
    ) -> OrchestrationResult:
        """分解式执行：任务分解 → 调度 → 按并行批次执行 → 重试/故障转移 → 汇总。

        暂停在批次边界生效；分解结果与调度决策一并写入 checkpoint，续跑不再重新分解，
        已完成的子任务按 id 跳过，避免重复执行带副作用的子任务。
        """
        from types import SimpleNamespace

        from .agent_comm import BlackboardEntry, agent_blackboard, agent_message_bus
        from .scheduler import FailoverConfig, RetryPolicy, TaskScheduler
        from .task_decomposer import (
            SubTask,
            SubTaskDependency,
            TaskDecompositionRequest,
            TaskDecompositionResult,
            task_decomposer,
        )

        start = time.monotonic()
        orchestration_id = (
            str(resume_state.get("orchestrationId") or "")
            if isinstance(resume_state, dict)
            else ""
        ) or f"orch-{uuid.uuid4().hex[:8]}"
        config = {
            "task": task,
            "strategy": strategy,
            "session_id": session_id,
            "agent_refs": agent_refs,
            "max_sub_tasks": max_sub_tasks,
            "namespace": namespace,
        }
        if isinstance(resume_state, dict):
            self._restore_multi(resume_state)
            sid = str(resume_state.get("sessionId") or session_id or f"{orchestration_id}-session")
            completed = {
                str(key): self._step_from_dict(value)
                for key, value in (resume_state.get("completed") or {}).items()
                if isinstance(value, dict)
            }
            trace = list(resume_state.get("trace") or [])
            batch_index = int(resume_state.get("batch_index") or 0)
            decomp_data = resume_state.get("decomposition") or {}
            decision_data = resume_state.get("decisions") or []
            status = (
                "failed"
                if any(item.status == "failed" for item in completed.values())
                else (
                    "stub"
                    if completed and all(item.status == "stub" for item in completed.values())
                    else "completed"
                )
            )
        else:
            state = self._begin_multi(
                mode="decomposed",
                config=config,
                session_id=session_id or f"{orchestration_id}-session",
                label=task,
                orchestration_id=orchestration_id,
            )
            state["orchestrationId"] = orchestration_id
            state["sessionId"] = session_id or f"{orchestration_id}-session"
            state["label"] = task
            state["batch_index"] = 0
            sid = session_id or f"{orchestration_id}-session"
            completed = {}
            trace = []
            batch_index = 0
            decomp_data = {}
            decision_data = []
            status = "completed"

        # 1. 可用 agent 列表
        if agent_refs:
            all_agents = []
            for ref in agent_refs:
                runtime = self._get_runtime(ref)
                if runtime is None:
                    raise AgentResolveError("AGENT_NOT_FOUND", f"分解调度找不到定义 {ref}")
                all_agents.append(runtime.to_legacy())
        else:
            all_agents = self._registry.list_agents()
        available_agents_info = [
            {
                "name": a.name,
                "capabilities": a.tools + (
                    [str(a.metadata.get("category"))]
                    if a.metadata.get("category") else []
                ),
            }
            for a in all_agents
        ]
        for a in all_agents:
            agent_message_bus.register(a.name)

        # 2. 分解：续跑直接用 checkpoint 里的分解结果
        if decomp_data:
            sub_tasks = [
                SubTask(
                    id=str(item.get("id") or ""),
                    description=str(item.get("description") or ""),
                    recommendedAgentType=str(item.get("recommendedAgentType") or ""),
                    requiredCapabilities=list(item.get("requiredCapabilities") or []),
                    dependencies=[
                        SubTaskDependency(
                            dependsOn=str(dep.get("dependsOn") or ""),
                            type=str(dep.get("type") or "completion"),
                        )
                        for dep in (item.get("dependencies") or [])
                        if isinstance(dep, dict)
                    ],
                    priority=int(item.get("priority") or 5),
                    estimatedDurationSeconds=item.get("estimatedDurationSeconds"),
                    retryable=bool(item.get("retryable", True)),
                    maxRetries=int(item.get("maxRetries") or 3),
                )
                for item in (decomp_data.get("subTasks") or [])
                if isinstance(item, dict)
            ]
            decomp_result = TaskDecompositionResult(
                subTasks=sub_tasks,
                executionOrder=list(decomp_data.get("executionOrder") or []),
                parallelBatches=list(decomp_data.get("parallelBatches") or []),
                strategy=decomp_data.get("strategy") or strategy,
                totalEstimatedDurationSeconds=decomp_data.get(
                    "totalEstimatedDurationSeconds"
                ),
            )
        else:
            decomp_request = TaskDecompositionRequest(
                task=task,
                availableAgents=available_agents_info,
                strategy=strategy,
                maxSubTasks=max(1, min(int(max_sub_tasks), 10)),
            )
            try:
                decomp_result = await task_decomposer.decompose(decomp_request)
            except Exception as e:
                logger.warning(
                    "agent_orchestrator.run_decomposed 任务分解失败: %s", e, exc_info=True
                )
                return OrchestrationResult(
                    orchestration_id=orchestration_id,
                    steps=[],
                    final_output=f"任务分解失败: {e}",
                    status="failed",
                    total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                    trace=[{"error": str(e)}],
                )
            trace.append({
                "phase": "decompose",
                "strategy": strategy,
                "sub_task_count": len(decomp_result.subTasks),
                "execution_order": decomp_result.executionOrder,
                "parallel_batches": decomp_result.parallelBatches,
            })
            if namespace:
                prefix = namespace.strip()
                if prefix:
                    id_map = {
                        sub_task.id: f"{prefix}-{sub_task.id}"
                        for sub_task in decomp_result.subTasks
                    }
                    for sub_task in decomp_result.subTasks:
                        sub_task.id = id_map[sub_task.id]
                        for dependency in sub_task.dependencies:
                            dependency.dependsOn = id_map.get(
                                dependency.dependsOn, dependency.dependsOn
                            )
                    decomp_result.executionOrder = [
                        id_map.get(task_id, task_id)
                        for task_id in decomp_result.executionOrder
                    ]
                    decomp_result.parallelBatches = [
                        [id_map.get(task_id, task_id) for task_id in batch]
                        for batch in decomp_result.parallelBatches
                    ]
            assert self._multi_state is not None
            self._multi_state["decomposition"] = decomp_result.to_dict()

        if not decomp_result.subTasks:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=[],
                final_output="任务分解未产生子任务",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=trace,
            )

        # 3. 调度：续跑直接用 checkpoint 里的决策
        if decision_data:
            decisions = [
                SimpleNamespace(
                    subTaskId=str(item.get("subTaskId") or ""),
                    assignedAgent=str(item.get("agent") or ""),
                    matchScore=float(item.get("score") or 0.0),
                    reason=str(item.get("reason") or ""),
                )
                for item in decision_data
                if isinstance(item, dict)
            ]
        else:
            local_scheduler = TaskScheduler(executor=self._make_executor(sid))
            sched_result = await local_scheduler.schedule(
                decomp_result.subTasks, all_agents, strategy="capability_match"
            )
            decisions = list(sched_result.decisions)
            trace.append({
                "phase": "schedule",
                "decisions": [
                    {
                        "subTaskId": d.subTaskId,
                        "agent": d.assignedAgent,
                        "score": d.matchScore,
                        "reason": d.reason,
                    }
                    for d in decisions
                ],
                "concurrency": sched_result.concurrency,
                "estimated_duration_s": sched_result.estimatedTotalDurationSeconds,
            })
            assert self._multi_state is not None
            self._multi_state["decisions"] = [
                {
                    "subTaskId": d.subTaskId,
                    "agent": d.assignedAgent,
                    "score": d.matchScore,
                    "reason": d.reason,
                }
                for d in decisions
            ]

        subtask_map = {st.id: st for st in decomp_result.subTasks}
        decision_map = {d.subTaskId: d for d in decisions}
        local_scheduler = TaskScheduler(executor=self._make_executor(sid))

        for current_batch_index, batch in enumerate(decomp_result.parallelBatches):
            if current_batch_index < batch_index:
                continue
            if self._pause_requested:
                assert self._multi_state is not None
                self._multi_state["batch_index"] = current_batch_index
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=[completed[key] for key in decomp_result.executionOrder if key in completed],
                    trace=trace,
                )
            trace.append({
                "phase": "execute_batch",
                "batch": current_batch_index + 1,
                "sub_tasks": batch,
            })
            pending_ids = [sub_task_id for sub_task_id in batch if sub_task_id not in completed]
            if not pending_ids:
                continue

            async def _exec_one(sub_task_id: str) -> AgentStepResult:
                st = subtask_map[sub_task_id]
                decision = decision_map.get(sub_task_id)
                agent_name = decision.assignedAgent if decision else st.recommendedAgentType
                agent = self._get_agent(agent_name)
                if agent is None:
                    return AgentStepResult(
                        agent_name=agent_name,
                        input=st.description,
                        output="",
                        status="failed",
                        error=f"agent 不存在: {agent_name}",
                    )
                retry_policy = RetryPolicy(
                    maxRetries=st.maxRetries if st.retryable else 0,
                    backoff="exponential",
                    initialDelayMs=1000,
                    maxDelayMs=10000,
                    retryableErrors=["timeout", "rate_limited", "overloaded", "network", "unknown"],
                )
                result = await local_scheduler.execute_with_retry(
                    st, agent, retry_policy, session_id=sid
                )
                if result.status == "failed" and len(all_agents) > 1:
                    fallback_agents = [a for a in all_agents if a.name != agent_name]
                    failover_config = FailoverConfig(
                        primary=agent_name,
                        fallbacks=[a.name for a in fallback_agents],
                        triggerOn=["failure"],
                    )
                    result = await local_scheduler.execute_with_failover(
                        st, all_agents, failover_config, session_id=sid
                    )
                if result.status == "completed" and result.output:
                    await agent_blackboard.write(BlackboardEntry(
                        id=f"bb-{uuid.uuid4().hex[:8]}",
                        key=f"result:{sub_task_id}",
                        value=result.output[:4000],
                        writtenBy=agent.name,
                        subTaskId=sub_task_id,
                    ))
                await agent_message_bus.broadcast(
                    from_agent=agent.name,
                    content=f"子任务 {sub_task_id} 完成(状态:{result.status})",
                    sub_task_id=sub_task_id,
                )
                return result

            batch_results = await asyncio.gather(
                *[_exec_one(sub_task_id) for sub_task_id in pending_ids]
            )
            for sub_task_id, result in zip(pending_ids, batch_results, strict=True):
                completed[sub_task_id] = result
                if result.status == "failed":
                    status = "failed"
            assert self._multi_state is not None
            self._multi_state["completed"] = {
                key: self._step_to_dict(value) for key, value in completed.items()
            }
            self._multi_state["batch_index"] = current_batch_index + 1
            self._multi_state["trace"] = trace
            self._current_iteration = len(completed)
            if self._pause_requested:
                return await self._finish_multi_pause(
                    orchestration_id=orchestration_id,
                    steps=[completed[key] for key in decomp_result.executionOrder if key in completed],
                    trace=trace,
                )

        ordered = [completed[key] for key in decomp_result.executionOrder if key in completed]
        final_output = "\n\n---\n\n".join(
            f"[{r.agent_name}]: {r.output}"
            for r in ordered if r.status == "completed" and r.output
        ) or "[所有子任务执行失败]"
        # 至少一个子任务有成果时整轮按完成收口；失败子任务保留在 steps/trace。
        if any(r.status == "completed" and r.output for r in ordered):
            status = "completed"
        elif any(r.status == "failed" for r in ordered):
            status = "failed"
        return OrchestrationResult(
            orchestration_id=orchestration_id,
            steps=ordered,
            final_output=final_output,
            status=status,
            total_duration_ms=round((time.monotonic() - start) * 1000, 2),
            trace=trace,
        )

    # =========================================================================
    # Hierarchical(两级编排:对话任务 → 每任务再拆 subagent,P2-1)
    # =========================================================================

    def _hierarchical_result(
        self,
        *,
        orchestration_id: str,
        start: float,
        step_results: list[AgentStepResult],
        trace: list[dict[str, Any]],
    ) -> OrchestrationResult:
        statuses = [step.status for step in step_results]
        if any(item == "completed" for item in statuses):
            status = "completed"
        elif any(item == "failed" for item in statuses):
            status = "failed"
        elif statuses and all(item == "stub" for item in statuses):
            status = "stub"
        else:
            status = "completed"
        parts = [
            f"## 对话任务 {index + 1}: {step.input}\n\n{step.output}"
            for index, step in enumerate(step_results)
            if step.status == "completed" and step.output
        ]
        final_output = "\n\n---\n\n".join(parts) or "[所有对话任务执行失败]"
        trace.append({
            "phase": "conversation_summary",
            "conversation_task_count": len(step_results),
            "sub_task_count": sum(len(step.children) for step in step_results),
            "status": status,
        })
        return OrchestrationResult(
            orchestration_id=orchestration_id,
            steps=step_results,
            final_output=final_output,
            status=status,
            total_duration_ms=round((time.monotonic() - start) * 1000, 2),
            trace=trace,
        )

    async def run_hierarchical(
        self,
        task: str,
        *,
        agent_refs: list[str] | None = None,
        max_conversation_tasks: int = 4,
        max_sub_tasks: int = 5,
        session_id: str | None = None,
        conversation_runner: Callable[[Any, int], Awaitable[OrchestrationResult]]
        | None = None,
        resume_state: dict[str, Any] | None = None,
    ) -> OrchestrationResult:
        """两级编排:先把目标拆成多个「对话任务」,每个对话任务再独立拆 subagent。

        与 `run_decomposed` 的单层分解不同:
        - 第一层由 `TaskDecomposer` 只拆「对话任务」,每个任务是一个可独立推进的目标;
        - 第二层每个任务各自调用一次 `run_decomposed`,拥有独立子任务 id 命名空间、
          独立黑板 key、独立 session,避免并发时 `st-1` 互相覆盖;
        - `conversation_runner` 由调用方注入,用来把每个对话任务落成独立子 run
          (`parentRunId` 指向本次总管运行),这样「我的任务」里能看到每个对话任务,
          而顶层步骤的 `children` 保留每个任务的 subagent 明细;
        - 顶层只做结果汇总,不再把子任务输出直接拼成最终答复,给总管留二次汇总空间。
        """
        from .task_decomposer import TaskDecompositionRequest, task_decomposer

        start = time.monotonic()
        orchestration_id = (
            str(resume_state.get("orchestrationId") or "")
            if isinstance(resume_state, dict)
            else ""
        ) or f"hier-{uuid.uuid4().hex[:8]}"
        config = {
            "task": task,
            "agent_refs": agent_refs,
            "max_conversation_tasks": max_conversation_tasks,
            "max_sub_tasks": max_sub_tasks,
            "session_id": session_id,
        }
        if isinstance(resume_state, dict):
            self._restore_multi(resume_state)
            sid = str(resume_state.get("sessionId") or session_id or f"{orchestration_id}-session")
            trace = list(resume_state.get("trace") or [])
            restored_steps = [
                self._step_from_dict(item)
                for item in (resume_state.get("step_results") or [])
                if isinstance(item, dict)
            ]
            aggregate_only = bool(resume_state.get("aggregate_only"))
        else:
            state = self._begin_multi(
                mode="hierarchical",
                config=config,
                session_id=session_id or f"{orchestration_id}-session",
                label=task,
                orchestration_id=orchestration_id,
            )
            state["orchestrationId"] = orchestration_id
            state["sessionId"] = session_id or f"{orchestration_id}-session"
            state["label"] = task
            sid = session_id or f"{orchestration_id}-session"
            trace = []
            restored_steps = []
            aggregate_only = False

        if agent_refs:
            all_agents = []
            for ref in agent_refs:
                runtime = self._get_runtime(ref)
                if runtime is None:
                    raise AgentResolveError("AGENT_NOT_FOUND", f"分层编排找不到定义 {ref}")
                all_agents.append(runtime.to_legacy())
        else:
            all_agents = self._registry.list_agents()
        if not all_agents:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=[],
                final_output="没有可用的智能体，无法进行两级编排",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=[{"error": "agents 列表为空"}],
            )
        if aggregate_only:
            return self._hierarchical_result(
                orchestration_id=orchestration_id,
                start=start,
                step_results=restored_steps,
                trace=trace,
            )

        available_agents_info = [
            {
                "name": agent.name,
                "capabilities": agent.tools + (
                    [str(agent.metadata.get("category"))]
                    if agent.metadata.get("category") else []
                ),
            }
            for agent in all_agents
        ]

        # 对话任务是“可独立推进的目标”，不要求一个任务一个不同 agent；
        # 同一个 lead 可以承接多个任务，所以这里不按 agent 数截断。
        conversation_task_limit = max(1, min(int(max_conversation_tasks), 6))
        top_request = TaskDecompositionRequest(
            task=task,
            availableAgents=available_agents_info,
            strategy="parallel",
            maxSubTasks=conversation_task_limit,
        )
        try:
            top_result = await task_decomposer.decompose(top_request)
        except Exception as e:
            logger.warning(
                "agent_orchestrator.run_hierarchical 对话任务分解失败: %s",
                e,
                exc_info=True,
            )
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=[],
                final_output=f"对话任务分解失败: {e}",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=[{"error": str(e)}],
            )

        conversation_tasks = top_result.subTasks[:conversation_task_limit]
        trace.append({
            "phase": "conversation_decompose",
            "strategy": "parallel",
            "conversation_task_count": len(conversation_tasks),
            "conversation_tasks": [
                {
                    "id": sub_task.id,
                    "description": sub_task.description,
                    "lead_agent": sub_task.recommendedAgentType,
                }
                for sub_task in conversation_tasks
            ],
        })
        if not conversation_tasks:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=[],
                final_output="对话任务分解未产生任何任务",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=trace,
            )

        async def _default_runner(
            sub_task: Any, index: int
        ) -> OrchestrationResult:
            return await self.run_decomposed(
                sub_task.description,
                strategy="dag",
                session_id=f"{sid[:50]}-conv-{index + 1}",
                agent_refs=agent_refs,
                max_sub_tasks=max_sub_tasks,
                namespace=f"conv-{index + 1}",
            )

        runner = conversation_runner or _default_runner
        # 对话任务之间有真实并发价值,但每个任务内部还会再 fan-out 子 agent;
        # 同时开太多会把模型配额和工具体打满,固定在 3 路已是当前供应商的安全上限。
        semaphore = asyncio.Semaphore(3)

        async def _run_one(
            index: int, sub_task: Any
        ) -> tuple[int, Any, OrchestrationResult | None, Exception | None, float]:
            async with semaphore:
                task_start = time.monotonic()
                try:
                    result = await runner(sub_task, index)
                    return (
                        index,
                        sub_task,
                        result,
                        None,
                        round((time.monotonic() - task_start) * 1000, 2),
                    )
                except Exception as e:
                    logger.warning(
                        "agent_orchestrator.run_hierarchical 对话任务执行失败(index=%s): %s",
                        index,
                        e,
                        exc_info=True,
                    )
                    return (
                        index,
                        sub_task,
                        None,
                        e,
                        round((time.monotonic() - task_start) * 1000, 2),
                    )

        outcomes = await asyncio.gather(
            *[
                _run_one(index, sub_task)
                for index, sub_task in enumerate(conversation_tasks)
            ]
        )

        step_results: list[AgentStepResult] = []
        for index, sub_task, result, error, duration_ms in outcomes:
            if result is None:
                step_results.append(
                    AgentStepResult(
                        agent_name=sub_task.recommendedAgentType or "conversation-task",
                        input=sub_task.description,
                        output="",
                        status="failed",
                        duration_ms=duration_ms,
                        error=str(error) if error else "对话任务执行失败",
                    )
                )
                trace.append({
                    "phase": "conversation_task",
                    "index": index + 1,
                    "id": sub_task.id,
                    "agent": sub_task.recommendedAgentType,
                    "status": "failed",
                    "error": str(error) if error else "conversation_task_failed",
                })
                continue

            first_error = next(
                (child.error for child in result.steps if child.error),
                None,
            )
            step_results.append(
                AgentStepResult(
                    agent_name=sub_task.recommendedAgentType or "conversation-task",
                    input=sub_task.description,
                    output=result.final_output,
                    status=result.status,
                    duration_ms=result.total_duration_ms,
                    children=result.steps,
                    error=first_error,
                    run_id=getattr(sub_task, "child_run_id", None),
                )
            )
            trace.append({
                "phase": "conversation_task",
                "index": index + 1,
                "id": sub_task.id,
                "agent": sub_task.recommendedAgentType,
                "status": result.status,
                "sub_task_count": len(result.steps),
                "duration_ms": result.total_duration_ms,
            })

        if self._pause_requested:
            assert self._multi_state is not None
            self._multi_state["step_results"] = [
                self._step_to_dict(step) for step in step_results
            ]
            self._multi_state["trace"] = trace
            self._multi_state["aggregate_only"] = True
            self._current_iteration = len(step_results)
            return await self._finish_multi_pause(
                orchestration_id=orchestration_id,
                steps=step_results,
                trace=trace,
            )

        return self._hierarchical_result(
            orchestration_id=orchestration_id,
            start=start,
            step_results=step_results,
            trace=trace,
        )

    # =========================================================================
    # With Communication(多 agent 协作 + 消息总线 + 共享黑板,P3-3)
    # =========================================================================

    async def run_with_communication(
        self,
        agents: list[str],
        task: str,
        session_id: str | None = None,
        model_override: str | None = None,
    ) -> OrchestrationResult:
        """多 agent 协作模式:通过消息总线通信 + 共享黑板记录中间结果。

        流程:
        1. 注册所有 agent 到消息总线
        2. 第一个 agent 处理任务主体,结果写入黑板
        3. 后续 agent 读取黑板 + 请求其他 agent 协助(通过 message bus)
        4. 每个 agent 可广播进度 / 请求-回复
        5. 汇总所有 agent 输出
        """
        from .agent_comm import (
            AgentMessage,
            BlackboardEntry,
            agent_blackboard,
            agent_message_bus,
        )

        start = time.monotonic()
        orchestration_id = f"orch-{uuid.uuid4().hex[:8]}"
        sid = session_id or f"{orchestration_id}-session"
        trace: list[dict[str, Any]] = []
        step_results: list[AgentStepResult] = []
        status = "completed"

        if not agents:
            return OrchestrationResult(
                orchestration_id=orchestration_id,
                steps=[],
                final_output="",
                status="failed",
                total_duration_ms=round((time.monotonic() - start) * 1000, 2),
                trace=[{"error": "agents 列表为空"}],
            )

        # 1. 注册 agent 到消息总线
        for name in agents:
            agent_message_bus.register(name)

        # 2. 写入初始任务到黑板
        await agent_blackboard.write(BlackboardEntry(
            id=f"bb-{uuid.uuid4().hex[:8]}",
            key="task",
            value=task,
            writtenBy="orchestrator",
        ))

        # 3. 每个 agent 依次处理(可读黑板 + 请求协助)
        for _idx, agent_name in enumerate(agents):
            agent = self._get_agent(agent_name)
            if not agent:
                step_results.append(AgentStepResult(
                    agent_name=agent_name, input="", output="",
                    status="failed", error=f"Agent 不存在: {agent_name}",
                ))
                trace.append({
                    "agent": agent_name, "status": "failed",
                    "error": "agent_not_found",
                })
                status = "failed"
                continue

            # 读取黑板上的前序结果
            await agent_blackboard.read("task", agent_name)
            prev_results: list[BlackboardEntry] = await agent_blackboard.list_entries()
            context_text = ""
            for entry in prev_results:
                if entry.key == "task":
                    continue
                context_text += f"[{entry.writtenBy} 的 {entry.key}]: {entry.value[:500]}\n\n"

            # 构建 agent 输入:任务 + 前序 agent 的黑板结果
            if context_text:
                user_input = (
                    f"任务:{task}\n\n"
                    f"前序 agent 的产出:\n{context_text}\n"
                    f"请基于以上上下文继续推进任务。如需其他 agent 协助,可声明请求。"
                )
            else:
                user_input = f"任务:{task}\n\n请处理并给出你的产出。"

            t0 = time.monotonic()
            try:
                result = await self._run_agent(agent, user_input, sid, model_override)
            except Exception as e:
                logger.warning(
                    "agent_orchestrator.run_with_communication agent 执行失败(agent=%s): %s",
                    agent_name, e, exc_info=True,
                )
                result = AgentStepResult(
                    agent_name=agent_name, input=user_input, output="",
                    status="failed",
                    duration_ms=round((time.monotonic() - t0) * 1000, 2),
                    error=str(e),
                )

            step_results.append(result)
            trace.append({
                "agent": agent_name,
                "duration_ms": result.duration_ms,
                "status": result.status,
            })
            if result.status == "failed":
                status = "failed"

            # 4. 结果写入黑板
            if result.status == "completed" and result.output:
                await agent_blackboard.write(BlackboardEntry(
                    id=f"bb-{uuid.uuid4().hex[:8]}",
                    key=f"output:{agent_name}",
                    value=result.output[:4000],
                    writtenBy=agent_name,
                ))

            # 5. 广播进度
            await agent_message_bus.broadcast(
                from_agent=agent_name,
                content=f"agent {agent_name} 完成处理(状态:{result.status})",
            )

            # 检查是否有待处理请求(非阻塞,5s 超时)
            pending = await agent_message_bus.receive(agent_name, timeout=0.1)
            if pending is not None and pending.requireReply:
                # 回复请求方
                await agent_message_bus.send(AgentMessage(
                    id=f"resp-{uuid.uuid4().hex[:8]}",
                    fromAgent=agent_name,
                    toAgent=pending.fromAgent,
                    type="response",
                    content=f"已收到请求:{pending.content[:200]}. 当前进度已完成。",
                    subTaskId=pending.id,
                ))

        # 汇总
        final_output = "\n\n---\n\n".join(
            f"[{r.agent_name}]: {r.output}"
            for r in step_results if r.status == "completed" and r.output
        ) or "[所有 agent 执行失败]"

        # 至少一名成员交付有效输出时整轮算完成，个别失败保留在 steps/trace。
        if any(r.status == "completed" and r.output for r in step_results):
            status = "completed"
        elif any(r.status == "failed" for r in step_results):
            status = "failed"
        return OrchestrationResult(
            orchestration_id=orchestration_id,
            steps=step_results,
            final_output=final_output,
            status=status,
            total_duration_ms=round((time.monotonic() - start) * 1000, 2),
            trace=trace,
        )

    # =========================================================================
    # Parallel dispatch(并行派发多个 subagent,带并发限制)
    # =========================================================================

    async def invoke_parallel(
        self,
        tasks: list[dict[str, Any]],
        max_concurrency: int = _DEFAULT_PARALLEL_CONCURRENCY,
        progress_callback: Callable[[dict[str, Any]], None] | None = None,
        tool_allow: list[str] | None = None,
        tool_deny: list[str] | None = None,
    ) -> dict[str, Any]:
        """并行派发多个 subagent,每个 task 独立执行,互不污染上下文。

        Args:
            tasks: [{"name": "agent-name", "task": "任务描述", "context": {...可选}}, ...]
            max_concurrency: 最大并发数(默认取 SUBAGENT_MAX_CONCURRENT,未设时 5)。
            progress_callback: 可选进度回调,每个 task 的进度事件都会调用(含 task_index 用于区分)。

        Returns:
            成功时:
                {
                    "ok": True, "total": 3, "succeeded": 2, "failed": 1,
                    "results": [{"name","task","status","output","error","duration_ms"}, ...],
                    "message": "并行派发完成:2/3 成功",
                }
            tasks 为空时:
                {"ok": False, "errorCode": "EMPTY_TASKS", "message": "tasks 列表为空"}
        """
        if not tasks:
            return {
                "ok": False,
                "errorCode": "EMPTY_TASKS",
                "message": "tasks 列表为空",
            }

        semaphore = asyncio.Semaphore(max(1, max_concurrency))

        async def _run_one(task_index: int, task_spec: dict[str, Any]) -> dict[str, Any]:
            name = str(task_spec.get("name", ""))
            raw_task_desc = str(task_spec.get("task", ""))
            context = task_spec.get("context") or {}
            task_desc = task_with_round_context(raw_task_desc, context)
            t0 = time.monotonic()

            # 为每个 task 创建带 index 的进度回调
            task_cb: Callable[[dict[str, Any]], None] | None = None
            if progress_callback:
                def _task_cb(evt: dict[str, Any]) -> None:
                    evt["task_index"] = task_index
                    evt["agent_name"] = name
                    progress_callback(evt)
                task_cb = _task_cb

            # 先检查 agent 是否存在(不占用 semaphore,失败不影响其他 task)
            if not self._get_agent(name):
                return {
                    "name": name,
                    "task": raw_task_desc,
                    "status": "failed",
                    "output": "",
                    "error": f"Agent 不存在: {name}",
                    "duration_ms": round((time.monotonic() - t0) * 1000, 2),
                }

            async with semaphore:
                try:
                    session_id: str | None = None
                    if isinstance(context, dict):
                        sid = context.get("session_id")
                        if isinstance(sid, str):
                            session_id = sid
                    result = await self.invoke(
                        name,
                        task_desc,
                        session_id=session_id,
                        progress_callback=task_cb,
                        tool_allow=tool_allow,
                        tool_deny=tool_deny,
                    )
                    return {
                        "name": name,
                        "task": raw_task_desc,
                        "status": result.status,
                        "output": result.output,
                        "error": result.error,
                        "duration_ms": round((time.monotonic() - t0) * 1000, 2),
                    }
                except Exception as e:
                    return {
                        "name": name,
                        "task": raw_task_desc,
                        "status": "failed",
                        "output": "",
                        "error": str(e),
                        "duration_ms": round((time.monotonic() - t0) * 1000, 2),
                    }

        results = await asyncio.gather(*[_run_one(i, t) for i, t in enumerate(tasks)])
        succeeded = sum(1 for r in results if r["status"] == "completed")
        failed = len(results) - succeeded
        return {
            "ok": True,
            "total": len(results),
            "succeeded": succeeded,
            "failed": failed,
            "results": list(results),
            "message": f"并行派发完成:{succeeded}/{len(results)} 成功",
        }

    def _make_executor(self, session_id: str) -> Any:
        """创建执行器闭包(注入 _run_agent 到 TaskScheduler)。"""
        async def _executor(agent: AgentDefinition, user_input: str, sid: str | None) -> AgentStepResult:
            return await self._run_agent(agent, user_input, sid or session_id, None)
        return _executor

    # =========================================================================
    # 私有:执行单个 agent
    # =========================================================================

    async def _run_agent(
        self,
        agent: AgentDefinition,
        user_input: str,
        session_id: str | None,
        model_override: str | None,
        progress_callback: Callable[[dict[str, Any]], None] | None = None,
        chat_mode: str | None = None,
        permission_mode: str | None = None,
        tool_allow: list[str] | None = None,
        tool_deny: list[str] | None = None,
        resume_messages: list[dict[str, Any]] | None = None,
        resume_iteration: int = 0,
        resume_output: str = "",
        user_id: str | None = None,
        user_role: int = 0,
    ) -> AgentStepResult:
        """登记当前 asyncio 任务后执行单 agent；供进程内 cancel 按 session 查找。"""
        from .agent_task_registry import register_task, session_task_key, unregister_task

        key = session_task_key(session_id) if session_id else ""
        task = asyncio.current_task()
        register_task(key, task)
        try:
            result = await self._run_agent_impl(
                agent,
                user_input,
                session_id,
                model_override,
                progress_callback,
                chat_mode=chat_mode,
                permission_mode=permission_mode,
                tool_allow=tool_allow,
                tool_deny=tool_deny,
                resume_messages=resume_messages,
                resume_iteration=resume_iteration,
                resume_output=resume_output,
                user_id=user_id,
                user_role=user_role,
            )
            if (
                result.status == "failed"
                and not result.tool_calls
                and not self._stop_requested
                and not self._pause_requested
            ):
                # 2026-12-17:零工具调用就判失败 ⇒ 还没产生任何工具副作用，自动整轮重试一次。
                # 下沉到统一执行入口后,单派发/并行/团队/辩论/评审/流水线等所有模式一致生效。
                logger.warning(
                    "子智能体零工具调用失败，自动整轮重试一次(agent=%s, error=%s)",
                    getattr(agent, "name", ""),
                    str(result.error or result.error_code or "")[:200],
                )
                result = await self._run_agent_impl(
                    agent,
                    user_input,
                    session_id,
                    model_override,
                    progress_callback,
                    chat_mode=chat_mode,
                    permission_mode=permission_mode,
                    tool_allow=tool_allow,
                    tool_deny=tool_deny,
                    resume_messages=None,
                    resume_iteration=0,
                    resume_output="",
                    user_id=user_id,
                    user_role=user_role,
                )
            return result
        finally:
            unregister_task(key, task)

    async def _run_agent_impl(
        self,
        agent: AgentDefinition,
        user_input: str,
        session_id: str | None,
        model_override: str | None,
        progress_callback: Callable[[dict[str, Any]], None] | None = None,
        chat_mode: str | None = None,
        permission_mode: str | None = None,
        tool_allow: list[str] | None = None,
        tool_deny: list[str] | None = None,
        resume_messages: list[dict[str, Any]] | None = None,
        resume_iteration: int = 0,
        resume_output: str = "",
        user_id: str | None = None,
        user_role: int = 0,
    ) -> AgentStepResult:
        """执行单个 agent(直接调 LLM + tools,不走 agent_loop 任务管理)。

        Args:
            progress_callback: 可选进度回调,在关键节点调用:
                - {"phase": "thinking", "iteration": N} — 开始 LLM 调用
                - {"phase": "tool_call", "tool": name, "iteration": N} — 开始工具调用
                - {"phase": "tool_result", "tool": name, "ok": bool, "iteration": N} — 工具返回
                    (被三轴可用性闸拦下时另带 "blocked": True,且工具未被执行)
                - {"phase": "output_ready", "output_preview": str} — 最终输出就绪
            chat_mode / permission_mode: G2 权限并轨(2026-09-27)的两轴输入。见 invoke。
        """
        # O73 权限维(2026-12-09):派发未显式给权限档时,回落智能体定义 permissions.mode。
        # 只认 default/acceptEdits/plan(plan 只读更严;不开放 bypassPermissions 全自动);
        # 缺省/非法维持 None,交 core/permission_mode 出口按 env 默认判 ⇒ 存量智能体
        # (permissions 空)行为零变化。置于所有派发路径(handoff loop_v2 + 旧环 + 各编排
        # 模式)的通用入口,单派发/并行/辩论/团队等一致生效;派发显式给档时仍以派发为准。
        if permission_mode is None:
            _def_mode = agent.permissions.get("mode")
            if isinstance(_def_mode, str) and _def_mode in ("default", "acceptEdits", "plan"):
                permission_mode = _def_mode
        if self._pause_requested:
            await self._save_pause_checkpoint(stage="boundary")
            return AgentStepResult(
                agent_name=agent.name,
                input=user_input,
                output=resume_output,
                status="paused",
                duration_ms=0.0,
                iterations=resume_iteration,
                error="用户请求暂停执行",
                error_code="AGENT_RUN_PAUSED",
            )
        if self._stop_requested:
            return AgentStepResult(
                agent_name=agent.name,
                input=user_input,
                output=resume_output,
                status="canceled",
                duration_ms=0.0,
                iterations=resume_iteration,
                error="用户请求停止执行",
                error_code="AGENT_RUN_STOPPED",
            )
        # D6①/G1 收敛开关接线点(2026-09-27 由"裸守卫"改为"消费 handoff"):
        #   默认档(ORCHESTRATION_CONVERGENCE_EXECUTOR 未设 = legacy)⇒
        #     take_loop_v2_handoff 第一行就 return None,紧接着的 guard 也是空操作,
        #     本站整条路径与改前逐字节等价(未新增任何 await/DB/LLM 动作)。
        #   loop_v2 档 ⇒ 用本站**真有**的 AgentDefinition 投影去跑收敛执行器,
        #     拿到结果**立即 return**;旧循环一行都不会再跑(双重执行 = 两次 LLM +
        #     两遍工具副作用,比占位错误更坏,所以这里必须先判 handoff)。
        #     投影入参不完整(如 system_prompt 为空)时底座显式抛错而不是跑个空循环。
        # chat_mode 刻意不往下传:收敛执行器没有 chat 轴概念,底座与下面
        # _resolve_mode_policy 用的是同一口径(缺省即 'build' 语义),权限档
        # permission_mode 已透传,收窄只住在 core/permission_mode 一处。
        handoff = await take_loop_v2_handoff(
            "agent_orchestrator._run_agent",
            agent_name=agent.name,
            system_prompt=agent.system_prompt,
            user_input=user_input,
            tool_names=self._narrow_agent_tools(list(agent.tools), tool_allow, tool_deny),
            model=model_override or agent.model,
            max_iterations=agent.max_iterations,
            session_id=session_id,
            permission_mode=permission_mode,
            enable_memory=_memory_enabled(agent.memory_policy),
            progress_callback=progress_callback,
            user_id=user_id,
            user_role=user_role,
        )
        if handoff is not None:
            # 身份由承载层沿 invoke → _run_agent → handoff 显式下传；未传仍是
            # fail-closed 的 role=0，绝不从 session/agent 记录反推 principal。
            return AgentStepResult(**handoff.step_result)
        # 只在 legacy 档可达(上一行在 v2 档要么 return 要么抛)。保留它是为了
        # "日后有人把该 surface 从登记表摘掉而不改源码"时仍然 fail-fast。
        guard_loop_v2_pilot("agent_orchestrator._run_agent", session_id=session_id)
        start = time.monotonic()

        # G2(D6 收敛审计 2026-09-27):"模式 × 权限档" 的判定**只住在**
        # core/permission_mode.py —— 它同时是 V3 #53 跨语言契约的 Python 侧
        # (TS 镜像 packages/types/src/permission-mode.ts,由
        # scripts/check-mode-permission-matrix.mjs 逐格对账)。本文件此前自带一份
        # 注册表硬编码的 `AgentDefinition.tools` 名单且不 import 该模块,于是
        # plan(严禁副作用)对这条循环结构上无效 —— 同一件事在两处各算一遍必然漂移。
        # 与 agent_loop_v2 同口径:引擎侧无 chat 轴概念时传 None(= 'build' 语义),
        # 收窄完全由 permission_mode 轴决定。
        mode_policy = _resolve_mode_policy(chat_mode, permission_mode)
        # 等价替代弃用的 datetime.utcnow()（naive UTC 语义不变，2026-09-19 技术债清理）
        sid = session_id or f"agent-{agent.name}-{int(datetime.now(UTC).replace(tzinfo=None).timestamp())}"
        # 未显式指定模型时按“会话+智能体”稳定落到默认模型池，避免全部子代理
        # 走 llm_gateway 的 auto-route 收口到单一 Agnes(4 槽)造成排队。
        # 2026-12-14 起，总管档位（fast/strong）经过 contextvar 传到这里：
        # 用户选了快档，派出去的子智能体也走快腿；auto 仍是原稳定池。
        used_model = (
            model_override
            or agent.model
            or agent_model_for_tier(current_tier(), f"{sid}:{agent.name}")
        )
        stub = False
        tool_calls: list[dict[str, Any]] = []
        iterations = max(0, resume_iteration)
        output = resume_output

        # 安全调用进度回调(回调异常不影响执行)
        def _emit(evt: dict[str, Any]) -> None:
            if progress_callback:
                with contextlib.suppress(Exception):
                    progress_callback(evt)

        active_model = used_model
        fallback_model = "auto" if str(used_model or "").strip() != "auto" else ""

        async def _complete_with_fallback(
            call_messages: list[dict[str, Any]], **call_kwargs: Any
        ) -> dict[str, Any]:
            """主模型失败、空回包(无正文无工具)或抛异常时自动切换跨厂商 auto 路由，不让单条通道抖动变成子代理失败。"""
            nonlocal active_model
            primary_error: BaseException | None = None
            result: dict[str, Any] = {}
            try:
                result = await llm_gateway.complete(
                    call_messages, model=active_model, **call_kwargs
                )
            except Exception as exc:  # noqa: BLE001 -- 通道异常与错误回执同走 auto 兜底
                if not fallback_model or active_model == fallback_model:
                    # 路由异常也返回 error 回执，交给上层按工具回执/重试收口，
                    # 不让异常冲出循环丢掉此前已经成功的工具成果。
                    return {
                        "error": True,
                        "errorMessage": f"{type(exc).__name__}: {exc}",
                    }
                primary_error = exc
            primary_empty = (
                primary_error is None
                and not result.get("error")
                and not str(result.get("content") or "").strip()
                and not (result.get("tool_calls") or [])
            )
            if (primary_error is not None or result.get("error") or primary_empty) and fallback_model and active_model != fallback_model:
                err_text = (
                    f"{type(primary_error).__name__}: {primary_error}"
                    if primary_error is not None
                    else (
                        (result.get("errorMessage") or result.get("error") or "unknown")
                        if not primary_empty
                        else "empty reply"
                    )
                )
                logger.warning(
                    "子智能体主模型失败(model=%s, agent=%s): %s，切换 auto 路由重试",
                    active_model,
                    agent.name,
                    str(err_text)[:200],
                )
                alt: dict[str, Any] = {}
                # auto 路由也立即重试一次：瞬时异常/空回包最常见，多给一次机会
                # 能把大量偶发失败直接救回，两次都失败才按错误回执交上层收口。
                for _attempt in range(2):
                    try:
                        alt = await llm_gateway.complete(
                            call_messages, model=fallback_model, **call_kwargs
                        )
                    except Exception as exc:  # noqa: BLE001 -- 兜底异常也转 error 回执
                        alt = {
                            "error": True,
                            "errorMessage": f"auto 兜底异常: {type(exc).__name__}: {exc}",
                        }
                        continue
                    if not alt.get("error") and (
                        str(alt.get("content") or "").strip()
                        or (alt.get("tool_calls") or [])
                    ):
                        break
                    if not alt.get("error"):
                        alt = {
                            **alt,
                            "error": True,
                            "errorMessage": "auto 兜底返回空回复",
                        }
                if not alt.get("error"):
                    active_model = fallback_model
                return alt
            return result

        try:
            if resume_messages:
                messages = [dict(item) for item in resume_messages]
            else:
                if _memory_enabled(agent.memory_policy):
                    await memory_store.add(sid, "user", user_input)
                    history = await memory_store.get(sid, limit=20)
                    messages = [
                        {"role": "system", "content": agent.system_prompt},
                    ]
                    for m in history[:-1]:
                        role = m.get("role")
                        content = m.get("content", "")
                        if role in ("user", "assistant") and content:
                            messages.append({"role": role, "content": content})
                    messages.append({"role": "user", "content": user_input})
                else:
                    # O73 记忆维(2026-12-09):关记忆＝无状态智能体,只带系统提示词+本轮
                    # 输入,不读不存会话历史(与 loop_v2 enable_memory=False 同果)。
                    messages = [
                        {"role": "system", "content": agent.system_prompt},
                        {"role": "user", "content": user_input},
                    ]
            self._current_messages = messages
            self._current_output = output
            self._current_iteration = iterations

            # 准备 tools:能力名单(agent.tools)∩ 注册表在 _filter_tools 里映射,
            # 而「这一档允许哪些工具」只由 core/permission_mode.allowed_tool_names
            # 一处算(G2 并轨;与 agent_loop_v2 的"schema 收窄 + 执行入口再校验"同构)。
            tool_defs = self._filter_tools(
                self._narrow_agent_tools(list(agent.tools), tool_allow, tool_deny),
                mode_policy,
            )

            # 2026-12-13 真实派活：子智能体绑了不可用模型（gpt-4o-mini 在本区 403），
            # 上游全部失败却返回 status=succeeded + output=""，总管只能报「跑了但没正文」。
            # 这里记住最后一次上游错误；最终没有正文时按失败收口，绝不假成功。
            last_model_error = ""
            for it in range(iterations, agent.max_iterations):
                iterations = it + 1
                self._current_iteration = it
                self._current_output = output
                if self._pause_requested:
                    # 暂停与 stop 分开：落权威 checkpoint 后以 paused 收口，不丢已完成轮次。
                    await self._save_pause_checkpoint(stage="boundary")
                    return AgentStepResult(
                        agent_name=agent.name,
                        input=user_input,
                        output=output,
                        status="paused",
                        duration_ms=round((time.monotonic() - start) * 1000, 2),
                        iterations=it,
                        tool_calls=tool_calls,
                        error="用户请求暂停执行",
                        error_code="AGENT_RUN_PAUSED",
                    )
                if self._stop_requested:
                    # 优雅停止：上一轮已完成的输出保留，不在工具批中途硬砍。
                    return AgentStepResult(
                        agent_name=agent.name,
                        input=user_input,
                        output=output,
                        status="canceled",
                        duration_ms=round((time.monotonic() - start) * 1000, 2),
                        iterations=it,
                        tool_calls=tool_calls,
                        error="用户请求停止执行",
                        error_code="AGENT_RUN_STOPPED",
                    )
                while self._steer_queue:
                    steer_text = self._steer_queue.pop(0)
                    messages.append({"role": "user", "content": steer_text})
                _emit({"phase": "thinking", "iteration": iterations})
                # 子代理 context 预算隔离(Codex subagent_default_context_limits 对位):
                # 每轮进 LLM 前把 messages 裁到 token 预算内(保 system + 末轮 user,
                # 从最旧中段丢)。默认预算 32000 宽松,零配置时不改变既有 20 轮行为;
                # 长任务撑大 messages 时作为安全网防父级上下文被拖爆。纯函数,不改原 list。
                messages = clip_messages_to_token_budget(messages)
                kwargs: dict[str, Any] = {}
                if tool_defs:
                    kwargs["tools"] = tool_defs
                    kwargs["tool_choice"] = "auto"
                result = await _complete_with_fallback(messages, **kwargs)
                # 不覆盖 used_model:API 返回的 model 名无 provider 前缀
                # (如 "step-router-v1" 而非 "stepfun/step-router-v1"),
                # 覆盖后后续轮次 _resolve 无法识别 provider → MODEL_NOT_CONFIGURED → output 为空
                stub = stub or bool(result.get("stub", False))
                if result.get("error"):
                    last_model_error = str(
                        result.get("errorMessage") or result.get("error") or ""
                    ).strip()
                content = str(result.get("content", "") or "")
                tc_raw = result.get("tool_calls") or []
                if not tc_raw:
                    output = content
                    if self._pause_requested:
                        self._current_output = output
                        self._current_iteration = iterations
                        await self._save_pause_checkpoint(stage="boundary")
                        return AgentStepResult(
                            agent_name=agent.name,
                            input=user_input,
                            output=output,
                            status="paused",
                            duration_ms=round((time.monotonic() - start) * 1000, 2),
                            iterations=iterations,
                            tool_calls=tool_calls,
                            error="用户请求暂停执行",
                            error_code="AGENT_RUN_PAUSED",
                        )
                    if self._stop_requested:
                        return AgentStepResult(
                            agent_name=agent.name,
                            input=user_input,
                            output=output,
                            status="canceled",
                            duration_ms=round((time.monotonic() - start) * 1000, 2),
                            iterations=iterations,
                            tool_calls=tool_calls,
                            error="用户请求停止执行",
                            error_code="AGENT_RUN_STOPPED",
                        )
                    # 工具能力不成立(2026-11-08):网已判该端点只会把工具调用写成文本。
                    # 此时禁止"不带 tools 再总结一次"的退路 —— 那只会再造一次
                    # 「零工具执行但 completed」的假成功;直接按失败上报。
                    if result.get("errorCode") == "MODEL_TOOL_CAPABILITY_UNVERIFIED":
                        raise RuntimeError(
                            str(result.get("errorMessage") or "模型工具调用能力未通过实证")
                        )
                    # 防御:complete 返回错误(content 为空 + error=True)时,
                    # 不把空 content 当正常输出;尝试不带 tools 再调一次让 LLM 基于已有上下文总结
                    if not content and result.get("error"):
                        try:
                            retry = await _complete_with_fallback(messages)
                            if retry.get("error"):
                                last_model_error = str(
                                    retry.get("errorMessage") or retry.get("error") or ""
                                ).strip()
                            output = str(retry.get("content", "") or "")
                        except Exception as retry_e:
                            last_model_error = str(retry_e)
                            logger.warning("_run_agent 重试总结失败: %s", retry_e)
                    _emit({"phase": "output_ready", "output_preview": output[:200]})
                    break
                messages.append({
                    "role": "assistant",
                    "content": content,
                    "tool_calls": tc_raw,
                })
                for tc in tc_raw:
                    if not isinstance(tc, dict):
                        continue
                    fn = tc.get("function") or {}
                    tool_name = fn.get("name", "")
                    raw_args = fn.get("arguments", "")
                    import json
                    if isinstance(raw_args, str):
                        try:
                            args = json.loads(raw_args) if raw_args.strip() else {}
                        except (json.JSONDecodeError, ValueError):
                            args = {"_raw": raw_args}
                    else:
                        args = raw_args or {}
                    _emit({"phase": "tool_call", "tool": tool_name, "iteration": iterations})
                    # G2 并轨(2026-09-27):执行前的唯一谓词。判定与文案都不在本文件
                    # 各写一份 —— 分别走 core/permission_mode.tool_allowed_by_policy
                    # 与 blocked_tool_message(与 agent_loop_v2._execute_tool_call 同源)。
                    # 被拦时:不发 call_tool、不进任何审批流程(本循环没有审批腿,
                    # 注册表侧的 exec_policy 一次性放行表也就不会被写入),只把结构化
                    # 拒绝回填给模型 —— "改了再抛"与"抛前没改"在账面上必须可分辨。
                    if not _tool_allowed_by_policy(mode_policy, tool_name):
                        blocked_msg = _blocked_tool_message(mode_policy, tool_name)
                        logger.info(
                            "agent_orchestrator 拦截工具 %s(agent=%s,当前工具档=%s,session=%s)",
                            tool_name, agent.name, mode_policy["tools"], sid,
                        )
                        tool_calls.append({
                            "tool": tool_name,
                            "arguments": args,
                            "ok": False,
                            "blocked": True,
                        })
                        _emit({
                            "phase": "tool_result",
                            "tool": tool_name,
                            "ok": False,
                            "blocked": True,
                            "iteration": iterations,
                        })
                        messages.append({
                            "role": "tool",
                            "tool_call_id": tc.get("id", ""),
                            "name": tool_name,
                            "content": blocked_msg,
                        })
                        continue
                    exec_result = await mcp_server.call_tool(
                        tool_name,
                        args,
                        user_id=self._owner_user_id,
                        session_id=sid,
                        user_role=user_role,
                    )
                    _tool_ok = bool(exec_result.get("ok"))
                    tool_calls.append({
                        "tool": tool_name,
                        "arguments": args,
                        "ok": _tool_ok,
                    })
                    _emit({"phase": "tool_result", "tool": tool_name, "ok": _tool_ok, "iteration": iterations})
                    messages.append({
                        "role": "tool",
                        "tool_call_id": tc.get("id", ""),
                        "name": tool_name,
                        # 2026-10-31 安全强化第 10 批:进模型上下文前过宿主定界单源
                        "content": scan_and_frame_tool_result(
                            str(exec_result)[:4000], tool_name=tool_name
                        ),
                    })
                if self._pause_requested:
                    # 工具批已经跑完，checkpoint 带上最近消息；下一轮由 resume 继续。
                    output = content or output
                    self._current_output = output
                    self._current_iteration = iterations
                    await self._save_pause_checkpoint(stage="boundary")
                    return AgentStepResult(
                        agent_name=agent.name,
                        input=user_input,
                        output=output,
                        status="paused",
                        duration_ms=round((time.monotonic() - start) * 1000, 2),
                        iterations=iterations,
                        tool_calls=tool_calls,
                        error="用户请求暂停执行",
                        error_code="AGENT_RUN_PAUSED",
                    )
                if self._stop_requested:
                    # 工具批已经跑完，保留本批 side effect；下一轮不再进入。
                    return AgentStepResult(
                        agent_name=agent.name,
                        input=user_input,
                        output=content or output,
                        status="canceled",
                        duration_ms=round((time.monotonic() - start) * 1000, 2),
                        iterations=iterations,
                        tool_calls=tool_calls,
                        error="用户请求停止执行",
                        error_code="AGENT_RUN_STOPPED",
                    )
                if it == agent.max_iterations - 1:
                    # 最后一轮:让 LLM 总结
                    summary = await _complete_with_fallback(messages)
                    if summary.get("error"):
                        raw_error = summary.get("errorMessage") or summary.get("error") or ""
                        # 2026-12-14:上游有时只回 error=True 而不给详情,str(True) 会把
                        # 失败原因写成「子智能体没有产出结果：True」(实测 coder 那次)。
                        if isinstance(raw_error, bool):
                            raw_error = "上游模型返回了失败标记但没给原因"
                        last_model_error = str(raw_error).strip()
                    output = str(summary.get("content", "") or "")
                    stub = stub or bool(summary.get("stub", False))
                    if self._pause_requested:
                        self._current_output = output
                        self._current_iteration = iterations
                        await self._save_pause_checkpoint(stage="boundary")
                        return AgentStepResult(
                            agent_name=agent.name,
                            input=user_input,
                            output=output,
                            status="paused",
                            duration_ms=round((time.monotonic() - start) * 1000, 2),
                            iterations=iterations,
                            tool_calls=tool_calls,
                            error="用户请求暂停执行",
                            error_code="AGENT_RUN_PAUSED",
                        )
                    if self._stop_requested:
                        return AgentStepResult(
                            agent_name=agent.name,
                            input=user_input,
                            output=output,
                            status="canceled",
                            duration_ms=round((time.monotonic() - start) * 1000, 2),
                            iterations=iterations,
                            tool_calls=tool_calls,
                            error="用户请求停止执行",
                            error_code="AGENT_RUN_STOPPED",
                        )
                    _emit({"phase": "output_ready", "output_preview": output[:200]})
                    break
            else:
                output = content
                _emit({"phase": "output_ready", "output_preview": output[:200]})

            if not output.strip() and tool_calls:
                # 工具已经成功执行过,但末轮模型总结失败/空回复:绝不能把它判成
                # 「子智能体没有产出结果」并把已完成的工作丢掉,也不能重跑(重复副作用)。
                # 用中文工具清单收口为 completed（不再直出原始回执 JSON）。
                ok_tools = [str(tc.get("tool") or "") for tc in tool_calls if tc.get("ok")]
                if ok_tools:
                    last_receipt = ""
                    for msg in reversed(messages):
                        if msg.get("role") == "tool":
                            last_receipt = str(msg.get("content") or "").strip()
                            if last_receipt:
                                break
                    output = _receipt_fallback_text(tool_calls, last_receipt)

            if not output.strip():
                reason = last_model_error or "上游模型没有返回任何内容"
                return AgentStepResult(
                    agent_name=agent.name,
                    input=user_input,
                    output="",
                    status="failed",
                    duration_ms=round((time.monotonic() - start) * 1000, 2),
                    iterations=iterations,
                    tool_calls=tool_calls,
                    error=f"子智能体没有产出结果：{reason}",
                    error_code="AGENT_EMPTY_OUTPUT",
                )

            if _memory_enabled(agent.memory_policy):
                try:
                    await memory_store.add(sid, "assistant", output)
                except Exception as e:
                    logger.warning("memory_store.add assistant 输出失败: %s", e)

            # 网关 stub:true = 没配密钥的模拟文本。没抛错也不能标成真实 completed。
            step_status = "stub" if stub else "completed"
            return AgentStepResult(
                agent_name=agent.name,
                input=user_input,
                output=output,
                status=step_status,
                duration_ms=round((time.monotonic() - start) * 1000, 2),
                iterations=iterations,
                tool_calls=tool_calls,
                error=None,
            )
        except Exception as e:
            # 工具已经实际成功执行后若后续步骤抛错，同样用成功工具回执收口，
            # 不把已完成的动作丢掉、不重跑，也不把整步判成「没跑成」。
            ok_tools = [str(tc.get("tool") or "") for tc in tool_calls if tc.get("ok")]
            if ok_tools:
                last_receipt = ""
                for msg in reversed(messages):
                    if msg.get("role") == "tool":
                        last_receipt = str(msg.get("content") or "").strip()
                        if last_receipt:
                            break
                receipt_output = _receipt_fallback_text(tool_calls, last_receipt)
                return AgentStepResult(
                    agent_name=agent.name,
                    input=user_input,
                    output=receipt_output,
                    status="completed",
                    duration_ms=round((time.monotonic() - start) * 1000, 2),
                    iterations=iterations,
                    tool_calls=tool_calls,
                    error=None,
                )
            return AgentStepResult(
                agent_name=agent.name,
                input=user_input,
                output="",
                status="failed",
                duration_ms=round((time.monotonic() - start) * 1000, 2),
                iterations=iterations,
                tool_calls=tool_calls,
                error=str(e),
            )

    @staticmethod
    def _narrow_agent_tools(
        names: list[str],
        tool_allow: list[str] | None,
        tool_deny: list[str] | None,
    ) -> list[str]:
        """缺省两参时原样返回。tool_allow 非 None 是硬边界,tool_deny 再减掉。"""
        if tool_allow is None and not tool_deny:
            return names
        narrowed = names
        if tool_allow is not None:
            allow = set(tool_allow)
            narrowed = [name for name in narrowed if name in allow]
        if tool_deny:
            denied = set(tool_deny)
            narrowed = [name for name in narrowed if name not in denied]
        return narrowed

    @staticmethod
    def _filter_tools(
        names: list[str],
        mode_policy: ModePolicy | None = None,
    ) -> list[dict[str, Any]]:
        """根据 name 列表返回 OpenAI tools 格式(先按当前档的工具出口收窄)。

        G2 并轨(2026-09-27)分工:本函数的 `names ∩ 注册表` 只是**能力映射**
        (它不判断"哪一档允许什么"),而"这一档允许哪些工具"只问
        `core/permission_mode.allowed_tool_names` —— 交集只有那一处实现,
        不在这里第二处求成员(守门 M4 判的正是第二处交集实现)。
        `mode_policy` 省略时按出口的保守兜底档('all'),即与并轨前逐字节同行为。
        """
        if not names:
            return []
        policy = mode_policy if mode_policy is not None else _resolve_mode_policy(None, None)
        allowed = _allowed_tool_names(policy, names)
        available = {t.name: t for t in mcp_server.list_tools()}
        out: list[dict[str, Any]] = []
        for n in names:
            if n in allowed and n in available:
                t = available[n]
                out.append({
                    "type": "function",
                    "function": {
                        "name": t.name,
                        "description": t.description,
                        "parameters": t.input_schema,
                    },
                })
        return out

    # =========================================================================
    # 序列化
    # =========================================================================

    @staticmethod
    def step_result_to_dict(r: AgentStepResult) -> dict[str, Any]:
        data: dict[str, Any] = {
            "agent_name": r.agent_name,
            "input": r.input,
            "output": r.output,
            "status": r.status,
            "duration_ms": r.duration_ms,
            "iterations": r.iterations,
            "tool_calls": r.tool_calls,
            "error": r.error,
        }
        if r.children:
            data["children"] = [
                AgentOrchestrator.step_result_to_dict(child) for child in r.children
            ]
        if r.run_id:
            data["run_id"] = r.run_id
        return data

    @staticmethod
    def orchestration_to_dict(r: OrchestrationResult) -> dict[str, Any]:
        return {
            "orchestration_id": r.orchestration_id,
            "steps": [AgentOrchestrator.step_result_to_dict(s) for s in r.steps],
            "final_output": r.final_output,
            "status": r.status,
            "total_duration_ms": r.total_duration_ms,
            "trace": r.trace,
        }


agent_orchestrator = AgentOrchestrator()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
