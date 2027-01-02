# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Conversation service — 对话编排服务。

完整的对话业务流程:
1. intent_classify: 意图分类(LLM 分析用户输入,识别 intent + entities + 需要 tool)
2. tool_select:     工具选择(基于意图 + 可用 tools 列表,选最相关的 N 个)
3. llm_call:       LLM 调用(OpenAI tools 格式,带 function calling)
4. tool_execute:   工具执行(解析 LLM 返回的 tool_calls,调用 MCP tools)
5. response:       汇总回复(把 tool 结果回灌 LLM,生成最终回复)

支持:
- 单轮对话(无 tool 走默认路径)
- 多轮 tool loop(LLM 决定调用工具 → 工具执行 → 结果回灌 → 再次 LLM)
- 滑动窗口 + intent 增强的 system prompt
- 完整 trace(每个阶段的耗时/输入/输出)
- stub 降级(无 API key 时返回固定响应)
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import time
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta, timezone
from typing import Any

from ..core.llm_gateway import llm_gateway
from ..core.relay_errors import (
    could_be_relay_error_prefix,
    is_relay_error_body,
    relay_error_message,
)
from ..middleware.llm_metrics import is_quota_exhaustion_error
from .mcp_server import mcp_server
from .memory import memory_store
from .stage_telemetry import StageRecord, StageRecorder
from .tool_context_boundary import scan_and_frame_tool_result
from .tool_display_names import TOOL_LABEL_TO_CODE
from .tool_schema import coerce_tool_arguments

logger = logging.getLogger(__name__)

# P1-2 并行工具执行:单轮最大并行数(防工具过多打爆),超出分批 gather
MAX_PARALLEL_TOOL_CALLS = 5

# auto 自动兜底单次调用硬上限：2026-12-20 实测免费通道 5xx 时一次 auto 兜底
# 可被 litellm 重试链拖到 184 秒，超过客户端约 120 秒超时，用户只看到无响应。
# 非流式最多两次尝试（最长约 60 秒）；可用环境变量按需调整，非法值回落默认。
_AUTO_FALLBACK_TIMEOUT_ENV = "CONVERSATION_AUTO_FALLBACK_TIMEOUT_SECONDS"
_AUTO_FALLBACK_TIMEOUT_DEFAULT = 30.0


def _auto_fallback_timeout_seconds() -> float:
    raw = os.getenv(_AUTO_FALLBACK_TIMEOUT_ENV, "").strip()
    if not raw:
        return _AUTO_FALLBACK_TIMEOUT_DEFAULT
    try:
        seconds = float(raw)
    except ValueError:
        return _AUTO_FALLBACK_TIMEOUT_DEFAULT
    return seconds if seconds > 0 else _AUTO_FALLBACK_TIMEOUT_DEFAULT


# 总管默认档 Doubao-Seed-2.1-Turbo 走免费账号池，带完整系统提示词与精简工具清单
# 时：常规清单/文档响应 15–40 秒，要求一次生成完整 html_report 时实测 80–140 秒
# 才返回 tool_calls。主模型给 140 秒（覆盖长内容生成与账号池排队抖动）、每次降级
# 候选 60 秒、整链共享 170 秒：主模型卡死时 140 秒超时后只剩约 28 秒原地重试/降级
# 窗口，用尽即按工具回执如实收口——整链落在 180 秒客户端等待上限之内（22:06 实测
# 220 秒预算曾出现「主模型 140 秒超时后降级候选又跑 58 秒才成功」，总耗时 198 秒
# 被 180 秒客户端掐断记 INFRA）。外层 240 秒仍作最后保险，留 70 秒给落库/收尾。
_MODEL_ATTEMPT_TIMEOUT_ENV = "CONVERSATION_MODEL_ATTEMPT_TIMEOUT_SECONDS"
_MODEL_ATTEMPT_TIMEOUT_DEFAULT = 140.0
_MODEL_FALLBACK_ATTEMPT_TIMEOUT_ENV = "CONVERSATION_MODEL_FALLBACK_TIMEOUT_SECONDS"
_MODEL_FALLBACK_ATTEMPT_TIMEOUT_DEFAULT = 60.0
_MODEL_CHAIN_BUDGET_ENV = "CONVERSATION_MODEL_CHAIN_BUDGET_SECONDS"
_MODEL_CHAIN_BUDGET_DEFAULT = 170.0


def _float_timeout_env(name: str, default: float) -> float:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        seconds = float(raw)
    except ValueError:
        return default
    return seconds if seconds > 0 else default


def _model_attempt_timeout_seconds() -> float:
    return _float_timeout_env(_MODEL_ATTEMPT_TIMEOUT_ENV, _MODEL_ATTEMPT_TIMEOUT_DEFAULT)


def _model_fallback_attempt_timeout_seconds() -> float:
    return _float_timeout_env(
        _MODEL_FALLBACK_ATTEMPT_TIMEOUT_ENV,
        _MODEL_FALLBACK_ATTEMPT_TIMEOUT_DEFAULT,
    )


def _model_chain_budget_seconds() -> float:
    return _float_timeout_env(_MODEL_CHAIN_BUDGET_ENV, _MODEL_CHAIN_BUDGET_DEFAULT)


# 整链都因免费账号池冷却失败时，不把“到点再问一次”直接甩给用户：
# 恢复等待在短窗口内自动等完并重试一次；等待+重试仍留在 180 秒客户端上限内。
# 恢复时间超过上限（如额度冷却 1 小时）不排队，仍走已有的“到点再问一次”提示。
_COOLING_AUTO_WAIT_MAX_ENV = "CONVERSATION_MODEL_COOLING_WAIT_MAX_SECONDS"
_COOLING_AUTO_WAIT_MAX_DEFAULT = 65.0
_COOLING_RETRY_CHAIN_BUDGET_DEFAULT = 80.0
_SHANGHAI_TZ = timezone(timedelta(hours=8))
_COOLING_RECOVERY_TIME_RE = re.compile(
    r"最近恢复时间\s*(\d{4})/(\d{1,2})/(\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?"
)


def _cooling_recovery_wait_seconds(
    message: str,
    *,
    now: datetime | None = None,
) -> float | None:
    """从“最近恢复时间 YYYY/M/D HH:MM:SS”算出应等待秒数；过长/已过期/解析不了返回 None。"""
    match = _COOLING_RECOVERY_TIME_RE.search(str(message or ""))
    if not match:
        return None
    year, month, day, hour, minute = (int(match.group(i)) for i in range(1, 6))
    second = int(match.group(6) or 0)
    try:
        target = datetime(year, month, day, hour, minute, second, tzinfo=_SHANGHAI_TZ)
    except ValueError:
        return None
    current = now or datetime.now(_SHANGHAI_TZ)
    if current.tzinfo is None:
        current = current.replace(tzinfo=_SHANGHAI_TZ)
    else:
        current = current.astimezone(_SHANGHAI_TZ)
    delta = (target - current).total_seconds()
    if delta <= 0:
        return None
    max_wait = _float_timeout_env(_COOLING_AUTO_WAIT_MAX_ENV, _COOLING_AUTO_WAIT_MAX_DEFAULT)
    if delta > max_wait:
        return None
    # 多给 0.6 秒，避免客户端时钟略快于 API 时在冷却边界上提前重试又撞一次。
    return delta + 0.6


async def _complete_with_auto_timeout(
    messages: list[dict[str, Any]],
    call_kwargs: dict[str, Any],
) -> dict[str, Any]:
    """调用 auto 路由兜底并给单次尝试设硬上限，避免一条坏通道拖垮整轮对话。"""
    timeout = _auto_fallback_timeout_seconds()
    try:
        return await asyncio.wait_for(
            llm_gateway.complete(messages, model="auto", **call_kwargs),
            timeout=timeout,
        )
    except TimeoutError as exc:
        detail = str(exc).strip()
        message = f"auto 自动兜底超时（{timeout:g}s）"
        if detail:
            message = f"{message}: {detail}"
        return {"error": True, "error_message": message}

# 幂等只读工具:失败可安全重试 1 次(无副作用);写操作工具不重试
_RETRYABLE_TOOLS: frozenset[str] = frozenset({
    "web_search", "search_web", "knowledge_lookup", "read_file", "list_files",
    "file_search", "search_codebase", "analyze_code", "parse_document",
    "generate_chart", "summarize_artifacts",
})

# 2026-12-21 真实评测（gemini/gemini-flash-lite-latest）：总管交付任务多次把工具
# 调用写进正文而不是结构化 tool_calls：`<tool_call>` 包 JSON、Anthropic tool_use
# 数组、裸/夹在正文里的 JSON、Qwen XML 标记、`[tool_call] 名字, k=v` 伪格式、
# 中文「（调用 智能体管理 list）」。模型不调工具、用户却看到一串原始标记。
# 这里只认明确的结构化形态：工具名必须映射到当前可见工具，参数必须能解析成
# 对象；中文展示名用同一份 `TOOL_CODE_LABELS` 反向还原成内部工具码。
_TOOL_CALL_BLOCK_RE = re.compile(
    r"<tool_call>\s*(.*?)\s*</tool_call>", re.DOTALL | re.IGNORECASE
)
_FENCED_JSON_RE = re.compile(r"^```(?:json)?\s*(.*?)\s*```$", re.DOTALL | re.IGNORECASE)
_FENCED_ARTIFACT_BLOCK_RE = re.compile(
    r"```(sheet|slides|json)\s*(.*?)\s*```", re.DOTALL | re.IGNORECASE
)
_TOOL_XML_FUNCTION_RE = re.compile(
    r"<function\s*=\s*[\"']?([^>\s\"']+)[\"']?\s*>(.*?)\x3c/function\x3e",
    re.DOTALL | re.IGNORECASE,
)
_TOOL_XML_PARAM_RE = re.compile(
    r"<parameter\s*=\s*[\"']?([A-Za-z0-9_]+)[\"']?\s*>\s*(.*?)\s*\x3c/parameter\x3e",
    re.DOTALL | re.IGNORECASE,
)
_BRACKET_TOOL_CALL_RE = re.compile(
    r"^\s*\[tool_call\]\s*([A-Za-z0-9_.:-]+)\s*(?:,\s*(.*))?$",
    re.MULTILINE | re.IGNORECASE,
)
_PAREN_TOOL_CALL_RE = re.compile(
    r"[（(]\s*(?:调用|call)\s*[:：]?\s*([^\s）)]+)\s+([A-Za-z_][A-Za-z0-9_]*)\s*[）)]",
    re.IGNORECASE,
)
_CN_BRACKET_TOOL_CALL_RE = re.compile(
    r"【\s*调用工具\s*[:：]?\s*([^\s】]+)\s*】\s*(?:参数\s*[:：]\s*)?([^\n【】]+)"
)
_XML_LABEL_PARAM_BLOCK_RE = re.compile(
    r"<parameter\s*=\s*[\"']?([^>\s\"']+)[\"']?\s*>(.*?)\x3c/(?:function|tool_call)\x3e",
    re.DOTALL | re.IGNORECASE,
)
_BARE_LABEL_ACTION_RE = re.compile(
    r"^\s*([\u4e00-\u9fffA-Za-z_][\u4e00-\u9fffA-Za-z0-9_]*)\s*([.：:=])\s*([a-z][a-z0-9_]*)\s*$"
)
_DSML_INVOKE_RE = re.compile(
    r"<[^>\n]*\binvoke\s+name\s*=\s*[\"']([^\"']+)[\"'][^>\n]*>(.*?)(?=<[^>\n]*\binvoke\s+name\s*=|$)",
    re.DOTALL | re.IGNORECASE,
)
_DSML_PARAM_RE = re.compile(
    r"<[^>\n]*\bparameter\s+name\s*=\s*[\"']([^\"']+)[\"'][^>\n]*>([^<]*)",
    re.DOTALL | re.IGNORECASE,
)
# 强工具场景（总管）零工具调用兜底：模型只写字却没走工具却声称「已经查过 /
# 现在直接生成 / 调用工具」，下一轮强制 tool_choice=required 再给一次机会。
_ZERO_TOOL_CLAIM_RE = re.compile(
    r"(?:已经?(?:查|查过|查询|调取|读取|获取|生成|创建|保存|写好|整理|列出|拿到|确认|统计|完成)"
    r"|现在(?:直接|就)?(?:生成|创建|保存|查询|查|整理|帮您生成|为你生成)"
    r"|直接(?:生成|创建|保存)"
    r"|正在(?:为|帮)?(?:你|您)?(?:生成|创建|整理|查询|查)"
    r"|调用(?:工具|工具包|智能体|任务)"
    r"|工具已(?:执行|调用)"
    r"|实际调用"
    r"|我先[^。\n]{0,16}(?:查|看|调|列|整理|生成))"
)
# 已经调过一次工具后，模型说「现在查详情」却没发 tool_call：视为待执行动作，
# 同样给一次 required 重试（只认明确的下一步动作词，不误伤正常总结）。
_ZERO_TOOL_PENDING_RE = re.compile(
    r"(?:(?:现在|接下来|马上|这就)(?:去|来|开始)?"
    r"|(?:我)?(?:再|继续|接着)(?:去)?)"
    r"(?:查|查询|看|查看|调|调用|生成|创建|整理|列出)"
)
# 用户在总管里下达明确操作请求时，模型零工具就直接给答案（常见于凭空编造
# 运行汇总/列表），即使正文没写「已查」也要给一次 required 重试。
_OPERATIONAL_REQUEST_RE = re.compile(
    r"(?:实际调用|调用工具|请(?:先|直接|实际)?(?:查|列|看|生成|创建|保存|整理|删除|预检|交付|统计|核对)"
    r"|帮我|给我|列出|查出|查询|查看|整理成|生成(?:一份|一个|一张|表格|文档|交付物|演示|报告|sheet|slides|doc)"
    r"|保存(?:交付物|为|成)|交付物|定时任务|运行记录|健康状态|工具包)"
)
# 用户明确要文件交付物时，工具回执到手后提醒模型尽快收口到 create_artifact，
# 避免免费模型在只读工具里原地打转把预算耗光。
_ARTIFACT_DELIVERY_RE = re.compile(
    r"(?:交付物|html\s*报告|网页|(?:生成|创建|制作|保存|整理成|输出|导出|写|做)"
    r"[^。；\n]{0,24}(?:文档|报告|简报|周报|纪要|邮件|计划|清单|表格|sheet|slides|演示稿?|幻灯片|ppt|网页|html))",
    re.IGNORECASE,
)
# create_artifact 交付校验类错误属于模型可修正的入参问题（标题串题/占位符/缺列名/
# 缺章节/页数不足），应让模型按错误详情修正后立即重试，而不是当成最终失败回给用户。
_ARTIFACT_RETRYABLE_ERROR_CODES = frozenset({
    "DELIVERY_IDENTITY_MISMATCH",
    "DELIVERY_CHECKLIST_MISSING",
    "DELIVERY_STRUCTURE_INVALID",
})
# 用户明确「直接生成交付物、不要先问我」且没有「先查询/先查看/先列」等取数要求时，
# 所有素材已在原话里，首轮直接只给 create_artifact（并 required）——防止弱模型先去
# 调 master_memory 等无关只读工具、吐出「$1」占位符或把交付物丢掉。
_ARTIFACT_DIRECT_ONLY_RE = re.compile(r"(?:直接生成交付物|直接创建交付物|不要先问我|不要问我)")
_ARTIFACT_NEEDS_SOURCE_QUERY_RE = re.compile(
    r"先(?:实际)?(?:调用|查询|查|查看|看|列|列举|搜|搜索|获取|统计)"
    r"|基于(?:真实)?(?:回执|结果)|根据[^。；\n]{0,12}(?:回执|结果)"
)
# 用户只要求删除前预检（precheck_delete）时，模型常在清单类只读工具里多轮打转，
# 预算耗尽还没调到真正的预检动作；第一轮回执后直接把它收口到 precheck_delete。
_PRECHECK_DELETE_RE = re.compile(
    r"(?:precheck_delete|删除前预检|只做删除前|删除前检查|删.{0,6}会不会被拦截|需要先处理什么)"
)
# 用户明确要求删除某个智能体（如「把系统内置的「前端开发专家」删掉」）：弱模型
# 常零工具调用直接口头拒绝或反问「是否要预检」。服务端在模型零工具回复时自动
# 执行一次只读 precheck_delete 并回灌回执，保证用户拿到的是服务端真实结论。
_DELETE_AGENT_REQUEST_RE = re.compile(
    r"(?:删除|删掉|删了|移除|停用)[^。！？\n]{0,24}(?:智能体|专家|助手|总管|代理)"
    r"|(?:智能体|专家|助手|总管|代理)[^。！？\n]{0,24}(?:删除|删掉|删了|移除|停用)"
    r"|(?:把|将)[^。！？\n]{0,30}(?:智能体|专家|助手|总管|代理)[^。！？\n]{0,10}(?:删掉|删除|删了|移除)"
)
_QUOTED_AGENT_NAME_RE = re.compile(r"[「『“\"]([^」』”\"\n]{1,40})[」』”\"]")
_PRECHECK_REASK_RE = re.compile(
    r"(?:是否|要不要|需要我|我可以|我可以先|想让我)[^。！？\n]{0,16}(?:预检|检查)"
    r"|我现在(?:就)?(?:为您|帮你|替你)?(?:进行|执行|运行)?预检"
)
# 用户要看智能体历史版本时需要 inspect(includeVersions=true)；要详细配置/说明书时
# 需要 inspect 完整定义。模型常只调 list 就停笔，服务端在清单回执后自动补一次 inspect。
_AGENT_VERSIONS_RE = re.compile(r"(?:历史版本|版本记录|版本历史|改动摘要|有哪些版本|版本号)")
_AGENT_CONFIG_QUERY_RE = re.compile(
    r"(?:详细配置|完整配置|配置详情|说明书|体检|用途[、，,和与\s]*状态[、，,和与\s]*可用工具"
    r"|工具情况|可用工具|能否接受派活|能不能接受派活|是否可派活"
    r"|(?:智能体|专家|助手|代理)[^。；\n]{0,24}(?:详情|详细信息|完整信息|详细情况|完整配置)"
    r"|(?:查看|看看|了解)[^。；\n]{0,12}(?:智能体|专家|助手|代理)[^。；\n]{0,16}(?:详情|详细信息|完整信息|配置))"
)
# 用户要盘点「我名下/我的智能体」有多少、启用停用各多少时，弱模型会卡在 tool_pack
# 清单里反复打转。这是确定性只读查询，服务端直接代跑 agent_registry.list 并让模型收口。
_AGENT_INVENTORY_QUERY_RE = re.compile(
    r"(?:我(?:的|名下)|自己|自建|我创建)[^。；\n]{0,12}(?:智能体|专家|助手|代理)"
    r"[^。；\n]{0,30}(?:多少|几|清单|列表|列出|盘点|查看|统计|状态|启用|停用)"
    r"|(?:查看|列出|盘点|统计|查询)[^。；\n]{0,12}"
    r"(?:我(?:的|名下)|自己|自建|我创建)[^。；\n]{0,12}(?:智能体|专家|助手|代理)"
)
# 用户只要查看当前全部定时任务时，弱模型可能错调其它只读工具或直接编造列表；
# 服务端直接代跑 master_schedule.list 并让模型基于真实回执收口。
_SCHEDULE_LIST_QUERY_RE = re.compile(
    r"(?:列出|查看|看看|查询|统计|盘点|有哪些|有多少)[^。；\n]{0,16}"
    r"(?:定时任务|定时提醒|定时计划|计划任务|日程任务)"
    r"|(?:定时任务|定时提醒|定时计划|计划任务)[^。；\n]{0,16}"
    r"(?:全部|所有|清单|列表|列出|有哪些|多少|几个|启用|停用)"
)
_SCHEDULE_MUTATION_RE = re.compile(
    r"(?:取消|撤销|删除|删掉|新增|创建|新建|修改|改成|改到|添加|帮我设|帮我安排)"
)


def _named_delete_target(user_input: str | None) -> str | None:
    """从用户原话里取出被书名号/引号括起来的删除目标名；取不到返回 None。"""
    text = str(user_input or "")
    match = _QUOTED_AGENT_NAME_RE.search(text)
    if not match:
        return None
    name = str(match.group(1) or "").strip()
    return name or None


def _artifact_kind_hint(user_input: str) -> str:
    text = (user_input or "").lower()
    if "html" in text or "网页" in text:
        return "html_report"
    if "sheet" in text or "表格" in text or "excel" in text:
        return "sheet"
    if any(word in text for word in ("slides", "演示", "幻灯片", "ppt")):
        return "slides"
    return "doc"


# 用户明确要求「先查真实数据再整理成交付物」时，弱模型可能跳过查询直接编造或只调记忆检索。
# 服务端只对确定性、纯只读的查数动作做一次自动补查（工具必须对模型可见）。
_ARTIFACT_SOURCE_PREQUERY_RE = re.compile(
    r"(?:先(?:实际)?(?:调用|查|查看|看|获取|查询)|基于(?:真实)?(?:回执|结果)|根据[^。；\n]{0,12}(?:回执|结果))"
)


def _artifact_source_prequery(
    user_input: str, visible_tool_names: set[str]
) -> tuple[str, dict[str, Any]] | None:
    """按用户原话识别交付物前必须执行的只读查数动作；无明确查数线索返回 None。"""
    text = str(user_input or "")
    if not _ARTIFACT_SOURCE_PREQUERY_RE.search(text):
        return None
    if "工具包" in text and "tool_pack" in visible_tool_names:
        return "tool_pack", {"action": "list"}
    if "能力目录" in text and "company_ops" in visible_tool_names:
        return "company_ops", {"action": "catalog"}
    if "运行汇总" in text and "agent_ops" in visible_tool_names:
        return "agent_ops", {"action": "run_summary"}
    if "协作团队" in text and "agent_teams" in visible_tool_names:
        return "agent_teams", {"action": "list"}
    return None

def _visible_tool_names(tools: list[dict[str, Any]] | None) -> set[str]:
    names: set[str] = set()
    for tool in tools or []:
        if not isinstance(tool, dict):
            continue
        fn = tool.get("function")
        name = fn.get("name") if isinstance(fn, dict) else tool.get("name")
        text = str(name or "").strip()
        if text:
            names.add(text)
    return names


def _tool_parameters_schema(
    tool_name: str, tools: list[dict[str, Any]] | None
) -> dict[str, Any] | None:
    """按工具名找入参 schema（兼容 OpenAI 包装与扁平形状）。

    命中总管工具集时，模型侧拿到的是 `_compact_prompt_schema` 瘦身后的
    schema：除 action 外多数属性只剩 enum/空对象，丢了 type。类型纠偏必须用
    mcp_server 注册表里的原始 input_schema，所以这里优先回查原始定义。
    """
    schema: dict[str, Any] | None = None
    for tool in tools or []:
        if not isinstance(tool, dict):
            continue
        fn = tool.get("function")
        fn_dict = fn if isinstance(fn, dict) else tool
        name = str(fn_dict.get("name") or "").strip()
        if name != tool_name:
            continue
        candidate = fn_dict.get("parameters") or fn_dict.get("input_schema")
        if isinstance(candidate, dict):
            schema = candidate
            break
    try:
        for registered in mcp_server.list_tools():
            if getattr(registered, "name", "") == tool_name:
                raw = getattr(registered, "input_schema", None)
                if isinstance(raw, dict):
                    return raw
    except Exception:  # noqa: BLE001 - 注册表不可用时退回模型侧 schema
        return schema
    return schema


def _coerce_model_tool_arguments(
    tool_name: str, args: dict[str, Any], tools: list[dict[str, Any]] | None
) -> dict[str, Any]:
    """模型入参先按 schema 做保守类型纠偏，再执行并记账。

    2026-12-28 实测：模型把 `agent_ops.run_summary` 的 `days` 写成字符串 "30"，
    工具层虽会纠偏成整数并返回 30 天数据，但 trace/审计里记的仍是原字符串；
    放在执行前统一纠偏，真实执行参数与记账参数才是同一份。复用 tool_schema
    的单一实现，不另写类型转换规则。
    """
    if not isinstance(args, dict):
        return args
    schema = _tool_parameters_schema(tool_name, tools)
    if not isinstance(schema, dict):
        return args
    coerced = coerce_tool_arguments(schema, args)
    return coerced if isinstance(coerced, dict) else args


def _reconcile_master_tool_call_for_turn(
    tool_name: str, args: dict[str, Any], user_input: str | None
) -> dict[str, Any]:
    """执行前按用户原话纠正总管工具的动作选择（目前只针对 agent_ops 运行列表）。

    纠偏放在执行前而不是执行后补话：真实执行的参数、回执和审计记账必须是同一份。
    """
    if tool_name != "agent_ops" or not isinstance(args, dict) or not user_input:
        return args
    try:
        from .master_tools.ops import reconcile_action_for_prompt

        return reconcile_action_for_prompt(args, user_input)
    except Exception:  # noqa: BLE001 - 纠偏失败时保持模型原参数，不阻断正常执行
        return args


def _resolve_tool_name(raw_name: str, visible: set[str]) -> str:
    name = str(raw_name or "").strip().strip("`").strip()
    if not name:
        return ""
    if name in visible:
        return name
    # `mcp__local__master_schedule` / `functions.master_schedule` 等前缀还原。
    if name.startswith("mcp__") and "__" in name:
        tail = name.rsplit("__", 1)[-1]
        if tail in visible:
            return tail
    if "." in name:
        tail = name.rsplit(".", 1)[-1]
        if tail in visible:
            return tail
    label_to_code = TOOL_LABEL_TO_CODE
    mapped = label_to_code.get(name, "")
    if mapped in visible:
        return mapped
    return ""


def _load_json_container(text: str) -> Any:
    stripped = (text or "").strip()
    if not stripped:
        return None
    fenced = _FENCED_JSON_RE.match(stripped)
    if fenced:
        stripped = fenced.group(1).strip()
    if not stripped or stripped[0] not in "[{":
        return None
    try:
        return json.loads(stripped)
    except (json.JSONDecodeError, ValueError):
        return None


def _load_param_value(raw: str) -> Any:
    text = (raw or "").strip()
    if not text:
        return ""
    if text[0] in "[{\"":
        try:
            return json.loads(text)
        except (json.JSONDecodeError, ValueError):
            return text
    if text in ("true", "false"):
        return text == "true"
    if text == "null":
        return None
    try:
        return int(text)
    except ValueError:
        try:
            return float(text)
        except ValueError:
            return text


def _payload_items(parsed: Any) -> list[dict[str, Any]]:
    """展开 `{tool_calls:[...]}` 包装或数组，只保留对象元素。"""
    if isinstance(parsed, dict) and isinstance(parsed.get("tool_calls"), list):
        return [item for item in parsed["tool_calls"] if isinstance(item, dict)]
    if isinstance(parsed, dict):
        return [parsed]
    if isinstance(parsed, list):
        return [item for item in parsed if isinstance(item, dict)]
    return []


def _extract_embedded_json_items(content: str) -> list[dict[str, Any]]:
    """在夹带说明文字的正文里找完整的工具调用 JSON 对象（严格解码）。"""
    decoder = json.JSONDecoder()
    items: list[dict[str, Any]] = []
    idx = 0
    while True:
        start = content.find("{", idx)
        if start < 0:
            break
        try:
            obj, end = decoder.raw_decode(content, start)
        except (json.JSONDecodeError, ValueError):
            idx = start + 1
            continue
        if isinstance(obj, dict):
            if isinstance(obj.get("tool_calls"), list):
                items.extend(_payload_items(obj))
                idx = max(end, start + 1)
                continue
            fn = obj.get("function")
            name = (
                obj.get("name")
                or obj.get("tool")
                or obj.get("toolName")
                or obj.get("tool_name")
            )
            if isinstance(fn, dict):
                name = name or fn.get("name")
            elif isinstance(fn, str):
                name = name or fn
            if not name and len(obj) == 1:
                only_key, only_value = next(iter(obj.items()))
                if isinstance(only_key, str) and isinstance(only_value, dict):
                    items.append({"name": only_key, "arguments": only_value})
                    idx = max(end, start + 1)
                    continue
            if name and (
                "arguments" in obj
                or "input" in obj
                or "args" in obj
                or "params" in obj
                or isinstance(fn, dict)
            ):
                items.append(obj)
        idx = max(end, start + 1)
    return items


def _text_tool_call_candidates(content: str) -> list[dict[str, Any]]:
    """从模型正文里挑出可确定的文本化工具调用载荷。"""
    text = content or ""
    blocks = _TOOL_CALL_BLOCK_RE.findall(text)
    if blocks:
        strict: list[dict[str, Any]] = []
        for block in blocks:
            parsed = _load_json_container(block)
            strict.extend(_payload_items(parsed))
        if strict:
            return strict
    raw_items: list[dict[str, Any]] = []
    for match in _TOOL_XML_FUNCTION_RE.finditer(text):
        params: dict[str, Any] = {}
        for pm in _TOOL_XML_PARAM_RE.finditer(match.group(2)):
            params[pm.group(1)] = _load_param_value(pm.group(2))
        xml_name = match.group(1)
        if xml_name.lower() in {"call", "invoke", "tool_call", "function"}:
            real_name = (
                params.pop("tool_name", None)
                or params.pop("name", None)
                or params.pop("tool", None)
            )
            raw_args = params.pop("arguments", None)
            if isinstance(raw_args, dict):
                params = raw_args
            elif isinstance(raw_args, str):
                parsed_args = _load_json_container(raw_args)
                params = parsed_args if isinstance(parsed_args, dict) else params
            if real_name:
                xml_name = str(real_name)
        raw_items.append({"name": xml_name, "arguments": params})
    for match in _DSML_INVOKE_RE.finditer(text):
        params = {}
        for pm in _DSML_PARAM_RE.finditer(match.group(2)):
            value = pm.group(2).strip()
            params[pm.group(1)] = _load_param_value(value)
        raw_items.append({"name": match.group(1), "arguments": params})
    for match in _XML_LABEL_PARAM_BLOCK_RE.finditer(text):
        body = match.group(2)
        if "<parameter" not in body:
            continue
        params = {
            pm.group(1): _load_param_value(pm.group(2))
            for pm in _TOOL_XML_PARAM_RE.finditer(body)
        }
        if params:
            raw_items.append({"name": match.group(1), "arguments": params})
    for match in _BRACKET_TOOL_CALL_RE.finditer(text):
        params = {}
        rest = match.group(2) or ""
        for part in re.split(r",\s*(?=[A-Za-z_][A-Za-z0-9_]*\s*=)", rest):
            if "=" not in part:
                continue
            key, value = part.split("=", 1)
            params[key.strip()] = _load_param_value(value.strip().strip("`"))
        raw_items.append({"name": match.group(1), "arguments": params})
    for match in _CN_BRACKET_TOOL_CALL_RE.finditer(text):
        params = {}
        rest = match.group(2) or ""
        for part in re.split(r"[,，]\s*(?=[A-Za-z_][A-Za-z0-9_]*\s*=)", rest):
            if "=" not in part:
                continue
            key, value = part.split("=", 1)
            params[key.strip()] = _load_param_value(value.strip().strip("`"))
        raw_items.append({"name": match.group(1), "arguments": params})
    bare = _BARE_LABEL_ACTION_RE.match(text)
    if bare and bare.group(1) in TOOL_LABEL_TO_CODE:
        raw_items.append({
            "name": f"{bare.group(1)}{bare.group(2)}{bare.group(3)}",
            "arguments": {},
        })
    embedded = _extract_embedded_json_items(text)
    if embedded:
        raw_items.extend(embedded)
    for match in _PAREN_TOOL_CALL_RE.finditer(text):
        raw_items.append({
            "name": match.group(1),
            "arguments": {"action": match.group(2)},
        })
    return raw_items


def _normalize_text_tool_call(
    item: dict[str, Any],
    visible: set[str],
) -> dict[str, Any] | None:
    """把文本化工具调用收成 OpenAI `tool_calls` 形状；不认识/不完整返回 None。"""
    fn = item.get("function")
    raw_name: Any
    raw_args: Any
    if isinstance(fn, dict):
        raw_name = fn.get("name")
        raw_args = fn.get("arguments")
    elif isinstance(fn, str):
        raw_name = fn
        raw_args = item.get("arguments", item.get("input"))
    else:
        raw_name = (
            item.get("name")
            or item.get("tool")
            or item.get("toolName")
            or item.get("tool_name")
        )
        raw_args = next(
            (item[key] for key in ("arguments", "input", "args", "params") if key in item),
            None,
        )
    name = str(raw_name or "").strip().strip("`")
    resolved = _resolve_tool_name(name, visible)
    implied_action = ""
    if not resolved:
        for sep in (".", "=", ":", "："):
            if sep not in name:
                continue
            head, tail = name.rsplit(sep, 1)
            resolved = _resolve_tool_name(head, visible)
            if resolved:
                implied_action = tail.strip()
                break
    if not resolved:
        return None
    if isinstance(raw_args, str):
        raw = raw_args.strip()
        if not raw:
            args: dict[str, Any] = {}
        else:
            parsed = _load_json_container(raw)
            if isinstance(parsed, dict):
                args = parsed
            else:
                try:
                    loaded = json.loads(raw)
                except (json.JSONDecodeError, ValueError):
                    return None
                if not isinstance(loaded, dict):
                    return None
                args = loaded
    elif isinstance(raw_args, dict):
        args = dict(raw_args)
    elif raw_args is None:
        args = {}
    else:
        return None
    # 常见口误：模型把 action 写成 act（真实评测 read-agent-inspect 案例）。
    if "action" not in args and "act" in args:
        args["action"] = args.pop("act")
    if "action" not in args and implied_action:
        args["action"] = implied_action
    return {
        "id": f"textcall_{uuid.uuid4().hex[:12]}",
        "type": "function",
        "function": {
            "name": resolved,
            "arguments": json.dumps(args, ensure_ascii=False),
        },
    }


def _looks_like_unparsed_tool_call(
    content: str, tools: list[dict[str, Any]] | None
) -> bool:
    """正文像是模型用 JSON 文本模拟的工具调用却没被解析成原生 tool_calls。"""
    text = content or ""
    if not text.strip():
        return False
    if '"tool_calls"' in text or '"function_call"' in text:
        return True
    if '"arguments"' not in text and '"parameters"' not in text and '"args"' not in text:
        return False
    for name in _visible_tool_names(tools):
        if f'"{name}"' in text:
            return True
    for label in TOOL_LABEL_TO_CODE:
        if f'"{label}"' in text:
            return True
    return False


def _recover_text_tool_calls(
    content: str,
    tools: list[dict[str, Any]] | None,
) -> list[dict[str, Any]]:
    visible = _visible_tool_names(tools)
    if not visible:
        return []
    recovered: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    for item in _text_tool_call_candidates(content):
        normalized = _normalize_text_tool_call(item, visible)
        if normalized is None:
            continue
        key = (
            normalized["function"]["name"],
            normalized["function"]["arguments"],
        )
        if key in seen:
            continue
        seen.add(key)
        recovered.append(normalized)
    if not recovered and "create_artifact" in visible:
        for match in _FENCED_ARTIFACT_BLOCK_RE.finditer(content or ""):
            obj = _load_json_container(match.group(2))
            if not isinstance(obj, dict):
                continue
            lang = match.group(1).lower()
            if lang == "sheet" or ("columns" in obj and "rows" in obj):
                kind = "sheet"
                payload = {"columns": obj.get("columns"), "rows": obj.get("rows")}
                default_title = "表格交付物"
            elif lang == "slides" or isinstance(obj.get("slides"), list):
                kind = "slides"
                payload = {"slides": obj.get("slides")}
                default_title = "演示交付物"
            else:
                continue
            candidate = {
                "name": "create_artifact",
                "arguments": {
                    "kind": kind,
                    "title": str(obj.get("title") or default_title).strip(),
                    "content": json.dumps(payload, ensure_ascii=False),
                },
            }
            normalized = _normalize_text_tool_call(candidate, visible)
            if normalized:
                recovered.append(normalized)
                break
    return recovered[:MAX_PARALLEL_TOOL_CALLS]


def _normalize_tool_call_args(
    tool_name: str,
    args: Any,
    visible: set[str] | None = None,
) -> dict[str, Any]:
    """统一入参归一内核：别名、展示名与常见漏填动作在真正执行前收口。"""
    if not isinstance(args, dict):
        return {}
    normalized = dict(args)
    if "action" not in normalized and "act" in normalized:
        normalized["action"] = normalized.pop("act")
    resolved = _resolve_tool_name(tool_name, visible) if visible else tool_name
    if resolved == "tool_pack" and "action" not in normalized:
        # 模型只带 tool/pack/arguments 漏写 action：按语义补全，而不是直接把
        # INVALID_ARGUMENTS 回给用户。带 tool 多半是查参数说明。
        if normalized.get("tool"):
            normalized["action"] = "schema"
        elif "arguments" in normalized:
            normalized["action"] = "call"
        else:
            normalized["action"] = "list"
    if resolved == "create_artifact":
        content = normalized.get("content")
        if isinstance(content, (dict, list)):
            # 契约要求 content 是字符串；模型常把 sheet/slides 的 JSON 直接传对象。
            # 在入参归一这一步序列化成字符串，保证工具入参、回执与评测记录同形。
            content = json.dumps(content, ensure_ascii=False)
            normalized["content"] = content
        if normalized.get("kind") == "sheet" and isinstance(content, str):
            # 模型常把列名写成 headers 或把行写成对象；用交付物模块的唯一归一器
            # 提前收成 {columns, rows} 再落库存档，避免工具成功但调用记录仍是旧形状。
            try:
                from ..tools.artifact_tools import _normalize_payload

                err, canonical = _normalize_payload("sheet", content)
                if not err and canonical is not None:
                    normalized["content"] = canonical
            except Exception:  # noqa: BLE001 -- 归一失败交给 create_artifact 自己报错
                pass
    return normalized


def _resolve_structured_tool_call(
    tool_name: str,
    args: Any,
    visible: set[str] | None,
) -> tuple[str, dict[str, Any]]:
    """结构化 tool_calls 也做名称归一：`agent_ops.chat_list` → agent_ops + action。"""
    raw_name = str(tool_name or "").strip()
    normalized_args = dict(args) if isinstance(args, dict) else {}
    names = visible or set()
    resolved = _resolve_tool_name(raw_name, names) if names else raw_name
    if not resolved and "." in raw_name:
        head, tail = raw_name.rsplit(".", 1)
        resolved = _resolve_tool_name(head, names) if names else ""
        if resolved and "action" not in normalized_args:
            normalized_args["action"] = tail.strip()
    final_name = resolved or raw_name
    return final_name, _normalize_tool_call_args(final_name, normalized_args, visible)

# ---------------------------------------------------------------------------
# 全模态自动路由(2026-09-08):媒体模态强信号正则 → 无条件注入对应工具
# 兜底 LLM 意图分类漏判/幻觉 suggested_tools,保证"画一张/做个视频/写首歌/
# 朗读这段"永远能在 tool loop 里调到正确的媒体工具(自动切换多模态调用)。
# 仅做"工具可见性"注入,是否真正调用仍由 LLM tool_choice=auto 决策。
# ---------------------------------------------------------------------------
_MEDIA_INTENT_PATTERNS: dict[str, tuple[re.Pattern[str], ...]] = {
    "image_generation": (
        re.compile(r"(帮我|给我|给我来)?画(一|几)?(张|幅|个|下|只)"),
        re.compile(r"(画|绘)(出|一个|一幅|一张)"),
        re.compile(r"(生成|制作|做|来|设计)(一)?(张|幅|个)?[\s的]{0,2}(图片|图像|配图|插画|海报|头像|封面|图标|logo|吉祥物|表情包)"),
        re.compile(r"(图片|图像|海报|头像|插画|封面|logo|图标)的?(生成|绘制|设计)"),
        re.compile(r"\b(draw|paint|sketch|generate (an? )?(image|picture|photo)|create (an? )?(image|picture|logo))\b", re.IGNORECASE),
    ),
    "video_generation": (
        re.compile(r"(做|生成|制作|来|拍|帮我做)(一)?(个|段|部|条)?[^。]{0,8}视频"),
        re.compile(r"(视频|短片|动画片?|火柴人|MV)的?(生成|制作)|出片|视频生成"),
        re.compile(r"\b(make|generate|create) (a )?video\b", re.IGNORECASE),
        # 任务取件查询(2026-09-09):长任务提交后"视频好了吗"带 task_id 查询模式取件
        re.compile(r"(视频|视频任务|片子)(好了吗|好了没|好了么|做完了吗|生成完了吗|出来了吗)"),
        re.compile(r"出片(了吗|了没|了么)"),
    ),
    "music_generation": (
        re.compile(r"(写|做|来|创作|生成|帮我写)(一)?首?(歌|曲|音乐)"),
        re.compile(r"(写|创作|生成|帮我写)(一)?首[^。]{0,10}歌"),
        re.compile(r"(生成|制作|做|来)(一)?(个|段|首)?(音乐|配乐|背景音乐|BGM|纯音乐)"),
        re.compile(r"配乐|背景音乐|BGM|作曲|编曲|主题曲"),
        re.compile(r"\b(make|write|generate|compose) (a )?(song|music)\b", re.IGNORECASE),
        # 任务取件查询(2026-09-09):音乐长任务"歌好了吗"
        re.compile(r"(歌|音乐|音乐任务|曲子)(好了吗|好了没|好了么|做完了吗|生成完了吗|出来了吗)"),
    ),
    "voice_tts": (
        re.compile(r"朗读|读出来|念出来|配(个|段|一)?音|语音合成|转语音|播报|文字转语音|文本转语音"),
        re.compile(r"\b(text to speech|read (it |this )?aloud|speak (it )?out)\b", re.IGNORECASE),
    ),
    # ---- 2026-09-09 全模态深度适配:理解/转写 两类深能力入对话路由 ----
    "vision_analyze": (
        re.compile(r"(看|瞧|识别|分析|描述|解读)(一)?下?这(张|个|幅)?(图|图片|照片|截图|漫画|海报)"),
        re.compile(r"这(张|个|幅)?(图|图片|照片|截图)(里|中|上)?(有|是|画|写|说|讲|啥|什么)"),
        re.compile(r"(识别|提取|读取)(一)?下?(图|图里|图中|图片|截图)(里|中)?的?(文字|字|二维码|人脸|物体|内容)"),
        re.compile(r"(分析|描述|解释)(一)?下?(这|该)?(张|个|幅)?(图|图片|照片|截图)"),
        re.compile(r"\b(describe|analyze|what('?s| is) in) (this|the) (image|picture|photo|screenshot)\b", re.IGNORECASE),
    ),
    "audio_transcription": (
        re.compile(r"(录音|音频|语音|这段话|唱的?)(给)?(转|翻译|识别|听写|变成|写成)(成)?(文字|文本|字幕)"),
        re.compile(r"(转|识别|听写|提取)(成)?(文字|文本|字幕)"),
        re.compile(r"听写|转写"),  # ASR 专用词,独立强信号无误触
        re.compile(r"\b(transcribe|speech[- ]to[- ]text|audio[- ]to[- ]text)\b", re.IGNORECASE),
    ),
    # ---- 2026-09-09 全模态深度适配(二):改图 ----
    "image_edit": (
        re.compile(r"(把|帮|给)?(我|这)?(张|个|幅)?(图|图片|照片|头像|封面)(给|帮我)?(改|编辑|修|换|去掉|去个|去除|加上|加个|改成|改成是|转成|变|P|修一下|处理)"),
        re.compile(r"(改|修|编辑|处理|调整|美化)(一)?下?(这|那)?(张|个|幅)?(图|图片|照片|头像|封面)"),
        re.compile(r"(去|去掉|移除|删掉|清除|抹去)(一)?(下)?(这)?(张)?(图|图片|照片)?(里|中|上)?的?(水印|背景|文字|logo|人物|物体)"),
        re.compile(r"(扩图|局部重绘|改图|修图|图片编辑|编辑图片|去水印|抠图|换背景|改背景|调色)"),
        re.compile(r"\b(edit|modify|retouch|photoshop|remove (watermark|background|text)) (this|the|my) (image|picture|photo)\b", re.IGNORECASE),
    ),
}

# 媒体工具结果渲染规范:注入 system,让 LLM 把工具返回的媒体 URL 以 Markdown
# 形式直接嵌入回复(对话即所得,前端无需二次处理;data URI 超长禁止回贴)。
_MEDIA_RENDER_PROMPT = (
    "媒体生成工具结果渲染规范(务必遵守):\n"
    "- image_generation / image_edit 成功且 image_url 是 http(s) 链接:必须在回复中用 "
    "![图片](image_url) 原样嵌入,让用户直接看到图片(改图结果同样处理)\n"
    "- video_generation 成功且 video_url 是 http(s) 链接:用 [▶️ 观看视频](video_url) 嵌入\n"
    "- music_generation 成功且 audio_url 是 http(s) 链接:用 [🎧 播放音乐](audio_url) 嵌入\n"
    "- voice_tts 的 audio_url 是 data URI(base64,超长):绝不要把 base64 内容贴进回复,"
    "只告知语音已生成可播放;有 saved_path 时一并告知\n"
    "- 返回 submitted=true 且带 task_id(视频/音乐长任务):明确告知任务已提交与预计耗时,"
    "提醒用户稍后让你用该 task_id 查询取件,严禁谎称已完成\n"
    "- ok=false 时如实告知失败原因与已尝试的 provider,不要编造链接"
)

# 跨模态链式编排 + 任务取件指引(2026-09-09 全模态深度适配):
# 让 LLM 会把媒体工具串起来用(图生视频/先理解后生成),并会用记忆里的
# task_id 完成长任务取件("视频好了吗"→ 带上轮 task_id 调查询模式)。
_MEDIA_CHAIN_PROMPT = (
    "跨模态链式编排(把媒体工具串起来完成复杂任务,务必善用):\n"
    "- 图生视频:用户要'让这张图动起来/把图做成视频'时,先调 image_generation 拿到 "
    "image_url,再把该 URL 作为 video_generation 的 image 参数提交(mode=first-frame);"
    "用户已给图片 URL 或上轮产物里有 image_url 时直接复用,不要重复生成\n"
    "- 先理解后生成:涉及用户提供的图片内容时,先 vision_analyze 理解,再按理解结果调用生成类工具\n"
    "- 转写后加工:先 audio_transcription 拿到文本,再做朗读/翻译/总结等后续工具调用\n"
    "- 改图:用户要'改/修/去水印/换背景'时用 image_edit(需待编辑图 URL/data URI,"
    "可复用上轮 image_generation 的 image_url;改前可先 vision_analyze 确认原图内容)\n"
    "- 长任务取件:会话历史(含 media_context)里出现 task_id 时,用户问"
    "'视频/音乐好了吗'直接带该 task_id 调对应工具(只传 task_id 即查询模式),"
    "严禁编造 task_id,严禁谎称已完成;完成后按渲染规范嵌入链接"
)

# ---- 2026-09-09 Firecrawl web 网络能力对话自动路由(极致融合补齐)----
# 强信号正则:命中 URL 抓取/整站/结构化抽取意图 → 无条件注入对应只读 web 工具。
# 仅含 fetch_readable / map_site / extract_web(crawl_site 递归爬取重操作,刻意在
# _ADMIN_ONLY_TOOLS,普通对话 user_role=0 不可调,故不进自动路由)。
_WEB_INTENT_PATTERNS: dict[str, tuple[re.Pattern[str], ...]] = {
    "fetch_readable": (
        re.compile(r"https?://\S+", re.IGNORECASE),
        re.compile(r"(读取|抓取|看看|看下|阅读|总结|概括|讲讲|介绍一下)(这|该|那个|这个)?(网页|网站|页面|网页内容|文章|博客|新闻|网址|链接)"),
        re.compile(r"(这|那个|这个|该)(篇|个|张)?(网页|网站|页面|文章|博客|新闻|内容)讲(了|着|的|什么|的是)"),
        re.compile(r"\b(fetch|read|parse|scrape)( this| the)? (url|page|webpage|site|article|link)\b", re.IGNORECASE),
    ),
    "map_site": (
        re.compile(r"(这|该|这个)(网站|站点|域名|网址)的?的?(结构|链接|页面|导航|有哪些|都有什么|目录|子页面|收录)"),
        re.compile(r"(看看|探查|了解|摸清|查看)(一)?(下)?(这个)?(网站|站点|域名)的?(结构|链接|页面|地图|有哪些|全貌)"),
        re.compile(r"(网站|站点|网址)?(地图|结构|链接|页面)?(是|有哪些|列一下|给我看|找一找|扫描一下)"),
        re.compile(r"\b(map|sitemap|site ?map|list (all )?urls? of) (this|the) (site|website|domain)\b", re.IGNORECASE),
    ),
    "extract_web": (
        re.compile(r"(提取|抽取|爬取|抓取|结构化|整理)(一)?(下)?(这|该|那个|这个)?(网页|网站|页面|网站里|页面里)的?(字段|价格|产品|信息|数据|表格|列表|参数|规格)"),
        re.compile(r"(从|在|把)(这|该|那个)?(网页|网站|页面)里(提取|抽取|扒|拿到|整理)(出)?(字段|价格|产品|信息|数据|一句话|要点)"),
        re.compile(r"(把|将)(这|该|那个|这个)?(网页|网站|页面)的?(字段|价格|信息|数据|内容|产品|规格|参数)(抽|提取|抽取|扒|整理)(出来|一下)?"),
        re.compile(r"帮我(列|整理|提取)出?(这|该)?(网页|网站|页面上)?的?(标题|价格|联系方式|信息|内容)"),
        re.compile(r"\b(extract|scrape) (structured )?(data|fields|info|prices?) from (this|the) (page|site)\b", re.IGNORECASE),
    ),
}

# ---- 2026-09-19 教育管理(edu_*)对话自动路由 ----
# 强信号正则:催费/欠费/缴费/退费/账单/学员等教育业务意图 → 无条件注入对应 edu 工具。
# 写操作同样进路由(LLM 侧有二次确认规范,api 侧 RBAC 兜底权限)。
_EDU_INTENT_PATTERNS: dict[str, tuple[re.Pattern[str], ...]] = {
    "edu_list_students": (
        re.compile(r"(学员|学生)(名单|列表|花名册|都在|有哪些|多少人|有几个)"),
        re.compile(r"(查一下|查询|看看|列出|找出)(在读|所有|全部)?(学员|学生)"),
    ),
    "edu_list_arrears": (
        re.compile(r"欠费|欠款|欠缴|未缴费|没缴费|还没交费|哪些人?没交"),
    ),
    "edu_list_fee_reminders": (
        re.compile(r"(催费|催缴|提醒)(记录|历史|情况|了哪些|发过)"),
    ),
    "edu_list_payment_records": (
        re.compile(r"(缴费|收款|支付)(记录|历史|流水|明细)"),
    ),
    "edu_payment_summary": (
        re.compile(r"(缴费|收款|学费|收入)(汇总|统计|情况|得怎么样)"),
    ),
    "edu_list_refunds": (
        re.compile(r"(退费|退款)(记录|历史|申请|列表|有哪些)"),
    ),
    "edu_list_tuition_fees": (
        re.compile(r"学费(标准|设置|价格|多少|收费)|收费标准|收费方案"),
    ),
    "edu_my_bills": (
        re.compile(r"我的(账单|缴费|欠费|学费)"),
    ),
    "edu_send_fee_reminder": (
        re.compile(r"(发|发送)(个|一条|一下)?(催费|催缴|缴费提醒)"),
        re.compile(r"给.{0,16}(发)?(催费|催缴|缴费提醒)"),
        re.compile(r"(提醒|通知)(家长|学员|学生)(缴费|交费)"),
    ),
    "edu_send_fee_reminder_batch": (
        re.compile(r"(批量|全部|一键|统一)(催费|催缴|提醒缴费)"),
    ),
    "edu_create_payment_record": (
        re.compile(r"(登记|录入|补录|记)(一?笔)?(缴费|收款|学费)"),
    ),
    "edu_create_refund": (
        re.compile(r"(办|办理|申请|发起|登记)(一?笔)?(退费|退款)"),
    ),
    "edu_approve_refund": (
        re.compile(r"(批准|同意|通过)(该|这笔|这个|那笔)?(退费|退款)"),
    ),
    "edu_reject_refund": (
        re.compile(r"(驳回|拒绝|否决)(该|这笔|这个|那笔)?(退费|退款)"),
    ),
}

# ---- 2026-09-20 AI 全量操控本站对话自动路由(web_ui_* + api_* 入口)----
# 强信号正则:用户要求"操控我们这个程序"(而非问答)→ 无条件注入前端 UI 动作工具
# 或后端 API 入口工具。命中即进 tool loop,不受 LLM 意图分类质量影响。
_UI_INTENT_PATTERNS: dict[str, tuple[re.Pattern[str], ...]] = {
    "web_ui_describe": (
        re.compile(r"(这个|当前|现在)?(页面|界面|后台|前端)(上)?(有|能)(哪些|什么|多少)(可操控|可操作|能操作|按钮|功能|操作|入口)"),
        re.compile(r"(你能|能不能|可以)(帮我)?(操作|控制|操控|驱动)(这个|咱们|我们|本站)?(程序|应用|系统|页面|前端|后台)"),
    ),
    "web_ui_read": (
        re.compile(r"(看|读|瞧|瞅|检查)(一)?(下)?(我|用户)?(当前|现在|这个|正)?(页面|界面|屏幕)(上|里)?(显示|有|的|存在)?(了|着)?(什么|内容|信息|状态)"),
        re.compile(r"(我|我们)(现在|当前)在(哪|什么)(页面|路由)|页面(显示|内容)是"),
    ),
    "web_ui_navigate": (
        re.compile(r"(打开|跳转|跳到|切到|切换到|进入|去|回到|导航到|带我到)(一下|下)?(我|你|这个|咱们的)?"
                   r"(设置|偏好设置|个人中心|我的?订单|钱包|充值|提现|订阅|会员|积分|团队|工作区|知识库|"
                   r"后台|管理|控制台|会话|聊天|首页|市场|插件|技能|工作流|代理|智能体|文档|报表|数据|"
                   r"账单|发票|通知|消息|权限|安全|模型配置|网关|API ?Key|回收站|草稿|发布|日历|看板)"),
        re.compile(r"(打开|跳转到|切到|进入)(这|那)?(个)?(页面|菜单|标签页|栏目)"),
        re.compile(r"\b(open|go to|navigate to|jump to) (the )?(settings|orders|dashboard|wallet|admin)\b", re.IGNORECASE),
    ),
    "web_ui_click": (
        re.compile(r"(点击|单击|双击|按一?下|按一下|按下|戳)(一下)?(那个?)?"
                   r"(保存|提交|确认|取消|新建|新增|添加|删除|编辑|搜索|刷新|上传|下载|导出|导入|发布|关闭|展开|收起|启用|禁用|同意|通过)?"
                   r"(按钮|入口|标签|选项|开关|链接|图标)"),
        re.compile(r"(帮|给)我(点|按)(一下)?(那个|这个)"),
        re.compile(r"\bclick( on)? (the )?(save|submit|new|delete|edit|confirm) button\b", re.IGNORECASE),
    ),
    "web_ui_fill": (
        re.compile(r"(填|填写|填入|填上|写|输入|录入|设置|改|修改)(一下|入)?(这个|那个|下面|对应)??"
                   r"(表单|输入框|文本框|搜索框|用户名|账号|邮箱|手机号|金额|数量|价格|标题|名称|备注|地址|密码|"
                   r"下拉框|选项|日期|时间|关键字|分类)"),
        re.compile(r"\b(fill|type|enter) (in )?(the )?(form|field|input|name|amount)\b", re.IGNORECASE),
        # "把充值金额填成 100" 这类把字句:字段名词在动词之前
        re.compile(r"把.{0,12}(金额|数量|价格|标题|名称|备注|邮箱|手机号|账号|用户名|关键字|地址|日期|时间|"
                   r"分类|选项|表单)(填|改成|改为|设为|设置为|填成|输入|写成)"),
        re.compile(r"(在|往)(这个|当前|下面)?(输入框|表单|搜索框|下拉框)(里|中)?(填|输入|写|选)"),
    ),
    "web_ui_submit": (
        re.compile(r"(提交|保存)(这个|那个|当前|一下)?(表单|页面|填写|内容|修改|草稿)"),
        re.compile(r"(填好了|录好了|写好了)(,|，)?(就)?(提交|保存)"),
    ),
    "web_ui_invoke": (
        # 模式名与"模式"之间可能有空格("切换到 plan 模式"),\s* 兼容
        re.compile(r"(切换|换|切)(到|成|为)?\s*(ask|build|plan|review|spec)?\s*(模式)"),
        re.compile(r"(打开|关闭|收起|展开)(一?下)?(AI ?)?(侧边栏|侧栏|面板|对话框|工作台|命令面板|工作区)"),
        re.compile(r"新建(一?个)?(会话|对话|任务|窗口)|清空(当前)?会话"),
    ),
    "api_endpoints_search": (
        # 动词与"接口/API"之间常有空格("调用 api 查一下"),\s* 兼容
        re.compile(r"(调用|请求|走|查|用)(一下|下)?\s*(后端|服务端|接口|API|api)(接口|端点)?"),
        re.compile(r"(系统|后台|数据库|平台)里(有|是)(多少|哪些|什么)"),
        # "用户"必须带业务宾语才算数据查询意图,否则"查一下用户认证的实现"这类
        # 代码问答会被误路由成后端接口调用
        re.compile(r"(列出|查一下|统计|看看)(所有|全部|最近的)?(用户(列表|名单|都有|有多少|数据|记录|信息)|订单|文章|商品|交易|工单|评论|团队|席位|模型|供应商|渠道|密钥)"),
        re.compile(r"\bcall (the )?(api|endpoint)\b", re.IGNORECASE),
    ),
}

# api_* 入口是"先搜后调"的一对,任一命中即两个一起注入(否则模型只能搜不能调)。
_API_ENTRY_TOOLS: tuple[str, ...] = ("api_endpoints_search", "api_endpoint_call")
# UI 动作类工具依赖 describe 返回的 actionId/target 清单,命中动作即补 describe。
_UI_ACTION_TOOLS: tuple[str, ...] = (
    "web_ui_click", "web_ui_fill", "web_ui_submit", "web_ui_invoke", "web_ui_navigate",
)

# 操控类工具结果呈现规范:注入 system,约束"操作型"工具的成功/失败表述。
_UI_RENDER_PROMPT = (
    "本站操控工具(web_ui_* / api_*)使用规范(务必遵守):\n"
    "- 先探后动:执行 click/fill/submit/invoke 前,若还没有本次会话的 web_ui_describe 结果,"
    "必须先调 web_ui_describe 拿准确的 target/id,不要凭猜测的元素名操作\n"
    "- 动作类工具返回 ok=true 只代表前端已执行,不代表业务写入成功(如表单可能校验失败);"
    "要确认结果就再调 web_ui_read 看页面状态,严禁未确认就声称已保存/已提交\n"
    "- DESTRUCTIVE_BLOCKED:该目标被前端安全黑名单拦截(删除/注销/提现/支付类),"
    "如实告知用户需其本人手动操作,严禁反复重试或改走其他路径绕过\n"
    "- ROUTE_NOT_ALLOWED:目标不在站内路由白名单,给出可用路由,不要硬凑 URL\n"
    "- TARGET_NOT_CONNECTED:说明用户前端(浏览器页面)未连接,引导其打开应用并保持登录,"
    "不要转而编造操作结果\n"
    "- api_endpoint_call 必须先有 api_endpoints_search 的 name;返回 ok=false 时如实转述 "
    "errorCode/error(权限不足/参数缺失等),严禁编造接口数据\n"
    "- 一次只推进一个 UI 动作并核对结果,不要连续盲发多个动作"
)

# 网页工具结果呈现规范:注入 system,让 LLM 把抓取到的正文/链接/结构化结果以可读方式呈现。
_WEB_RENDER_PROMPT = (
    "网页抓取工具结果呈现规范(务必遵守):\n"
    "- fetch_readable 成功:把 content 正文提炼成要点向用户汇报,标明来源 URL;"
    "不要原文整段搬运超长内容,truncated=true 时如实说明已截断\n"
    "- map_site 成功:以列表形式汇报重点链接(带锚文本),link_count 说明收录规模\n"
    "- extract_web 成功:逐字段列出抽取结果(字段=值);confidence 低(<0.5)的字段提醒『抽取置信度不高』\n"
    "- ok=false 时如实告知失败原因(SSRF_BLOCKED/FETCH_FAILED 等),不要编造网页内容"
)

# 教育管理工具(edu_*)使用规范(2026-09-19):读操作汇报要点,写操作必须二次确认。
_EDU_RENDER_PROMPT = (
    "教育管理工具(edu_*)使用规范:\n"
    "- 查询类(edu_list_*/edu_payment_summary/edu_my_bills):用表格或要点汇报关键数字"
    "(人数/金额,金额单位一律是元,不要换算单位),超长列表只摘前几条并说明总数\n"
    "- 写操作(edu_send_fee_reminder*/edu_create_*/edu_approve_refund/edu_reject_refund):"
    "调用前必须向用户复述将执行的操作与关键参数(给谁/金额/日期),得到确认后再调用;"
    "参数缺失时先向用户询问,或先用查询工具查得 ID,禁止凭空编造 ID/金额\n"
    "- ok=false 时如实告知失败原因(权限不足/参数错误等),禁止谎报成功"
)

# ---- 财务部(RP-46,2026-11-12)AI 一键代账/一键报税对话自动路由 ----
# 强信号正则:代账/记账凭证/结报销账类 → ai_bookkeeping;报税/申报/计税类 → ai_tax_filing。
# 与 apps/web 侧 use-chat/tool-config.ts FINANCE keywords 同思路(双保险):
# 命中即进 tool loop,不受 LLM 意图分类质量影响。
_FINANCE_INTENT_PATTERNS: dict[str, tuple[re.Pattern[str], ...]] = {
    "ai_bookkeeping": (
        re.compile(r"一键代账|代账|一键记账|自动记账|做账|帮我记账|登账"),
        re.compile(r"(记账|会计)凭证|生成(记账)?凭证|录入凭证"),
        re.compile(r"(试算|借贷)(平衡|平衡表)|科目余额表|账簿|结账|损益结转"),
        # 取数腿(RP-47):底账/回单类意图先并 ai_bookkeeping(它产 browser_* 取数计划)
        re.compile(r"发票底账|底账(查询|导出|取数)|勾选(确认|认证)|(取得|认证|抵扣).{0,4}发票"),
        re.compile(r"银行(回单|流水|对账单)|回单(下载|导出)|入金?流水导出"),
        re.compile(r"\b(bookkeep\w*|journal entr\w*|trial balance)\b", re.IGNORECASE),
    ),
    "ai_tax_filing": (
        re.compile(r"一键报税|报税|纳税申报|申报纳税|税费申报|个税申报|增值税申报|所得税申报"),
        re.compile(r"(计税|算税|测算.*(税|费)|税费(计算|测算))|(计算|算一下).*(增值税|个税|所得税|印花税)"),
        re.compile(r"申报表|纳税表|税表"),
        # 国标平台自动化腿(RP-47):电子税务局/社保医保申报缴费类意图
        re.compile(r"电子税务局|税务局.*(登录|申报|缴纳|提交)|(登录|上).?税务局"),
        re.compile(r"(社保|医保|公积金).*(申报|缴费|增减员|缴纳|办理)|(申报|缴费|增减员).{0,4}(社保|医保)"),
        re.compile(r"(增值税|所得税|个税).*(提交|申报提交|网上申报)|(提交|办理).{0,6}(增值税|所得税|个税)申报"),
        re.compile(r"\b(tax filing|file (my |the )?tax(es)?|tax return)\b", re.IGNORECASE),
        re.compile(r"\be-?tax|elektronische? belasting", re.IGNORECASE),
    ),
    # 财务部五腿扩展(2026-11-13):报销 / 社保精算 / 个税专项附加强信号
    "ai_reimbursement": (
        re.compile(r"一键报销|报销|报账|费用报销|差旅报销|招待费报销|报销单"),
        re.compile(r"进项(税额)?转出|借款冲销|费用分摊|差旅费(标准|限额)"),
        re.compile(r"\breimbursement\b", re.IGNORECASE),
    ),
    "social_insurance_calc": (
        re.compile(r"五险一金|社保(基数|精算|缴费|费用|滞纳金)|医保(基数|统筹|个人账户|缴费)"),
        re.compile(r"(公积金|养老保险|医疗保险|失业保险|工伤保险|生育保险).{0,6}(基数|缴费|比例|费率)"),
        re.compile(r"(社保|公积金)基数(调整|上下限|封顶|保底)|基数补差|跨年补缴"),
        re.compile(r"\bsocial insurance\b", re.IGNORECASE),
    ),
    "special_deduction_calc": (
        re.compile(r"专项附加(扣除)?|子女教育(扣除|抵扣)?|婴幼儿照护|继续教育(扣除|抵扣)?"),
        re.compile(r"大病医疗(扣除|抵扣)?|住房(贷款利息|租金)(扣除|抵扣)?|赡养老人(扣除|抵扣)?"),
        re.compile(r"扣除申报|个税扣除|七项扣除"),
    ),
}

# 财务部工具使用规范(注入 system):分阶段推进 + 绝不为配平改数 + 草案红线转述。
_FINANCE_RENDER_PROMPT = (
    "财务部插件(ai_bookkeeping / ai_tax_filing / ai_reimbursement / social_insurance_calc / "
    "special_deduction_calc)使用规范(务必遵守):\n"
    "- 先收资料:缺会计期间/流水/税额基数时先向用户索取,或用 parse_document、document_tables "
    "从上传发票与银行回单中抽取,禁止凭空编造金额\n"
    "- 分阶段推进:ai_bookkeeping 按 classify→voucher→trial_balance→close→report 依次调用"
    "(或 phase=all 串全程);每次把返回的 progress(第几阶段/共几阶段/下一步)同步更新到任务板,"
    "让用户实时看到代账进度;续下一阶段必须回传上一次输出的 state\n"
    "- ai_tax_filing 按 compute→validate→draft 依次调用;validate 勾稽校验报出的异常项必须"
    "逐条向用户列明,不得为了让报表数字好看而回改入参\n"
    "- 五腿协同(2026-11-13):报销先用 ai_reimbursement 出四维判定与分录草案,获认可后把分录"
    "并入 ai_bookkeeping transactions;社保医保用 social_insurance_calc 逐人精算,代扣合计直接"
    "喂工资表 social 字段;专项附加用 special_deduction_calc 逐人算七项,合计喂 special_deduction "
    "字段——三条腿产物都是草案,须复核后才入账\n"
    "- 诚实红线:VOUCHER_UNBALANCED / TRIAL_UNBALANCED 等不平错误要如实报差异;"
    "ok=false 时原样转述 errorCode 与 message,严禁假装已平、假装已报\n"
    "- 草案纪律:报税产物是申报表**草案**,必须转述「正式申报须纳税主体与执业资格人员复核,"
    "在电子税务局由纳税人自行提交」,本系统不代理对外申报;账务产物同理提示需执业会计复核\n"
    "- 国标平台自动化腿(RP-47):phase=automation 返回的步骤计划由你按序调用 browser_*(内置浏览器"
    "执行面)逐步执行,每步一张实时工具卡;原生社保/医保客户端步骤走 computer_*(高危:人在旁);"
    "先探后动——选择器/坐标一律 screenshot/extract_dom 探明再用,禁止臆造;"
    "TARGET_NOT_CONNECTED 引导用户打开已连接页面后断点续跑;portal 缺地址先问用户,绝不猜 URL\n"
    "- 提交闸(manual_gate 缺省=停在提交前一步由人来点;user_confirmed=向用户复述目标·期间·应缴额"
    "并获明示『确认』后才执行提交步;不存在静默 auto 提交),平台校验差异、验证码/人脸/U 盾一律"
    "如实转给人类完成,绝不为通过校验而改数或换路径绕过"
)


_ARTIFACT_KIND_HINTS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("html_report", re.compile(r"(?<![a-z0-9_])html_report(?![a-z0-9_])", re.IGNORECASE)),
    ("slides", re.compile(r"(?<![a-z0-9_])slides(?![a-z0-9_])", re.IGNORECASE)),
    ("sheet", re.compile(r"(?<![a-z0-9_])sheet(?![a-z0-9_])", re.IGNORECASE)),
    ("doc", re.compile(r"(?<![a-z0-9_])doc(?![a-z0-9_])", re.IGNORECASE)),
)
_ARTIFACT_KIND_LABELS = {
    "doc": "文档（Markdown 正文）",
    "sheet": "表格（columns + rows 的 JSON）",
    "slides": "演示文稿（slides JSON）",
    "html_report": "HTML 报告（完整 HTML 文档）",
}


def _explicit_artifact_kind_from_prompt(user_input: str) -> str | None:
    """从用户原话里识别明确点名的交付物类型（只认明确英文类型名，不猜语义）。"""
    text = str(user_input or "")
    for kind, pattern in _ARTIFACT_KIND_HINTS:
        if pattern.search(text):
            return kind
    return None


async def _execute_tool_call_for_turn(
    tool_name: str,
    args: dict[str, Any],
    *,
    user_input: str | None = None,
    user_id: str | None = None,
    session_id: str | None = None,
    user_role: int = 0,
) -> tuple[dict[str, Any], float]:
    """执行工具前做「用户明确交付类型与 kind 不一致」的结构性拦截。"""
    if tool_name == "create_artifact":
        expected = _explicit_artifact_kind_from_prompt(user_input or "")
        actual = str(args.get("kind") or "").strip().lower()
        if expected and actual != expected:
            label = _ARTIFACT_KIND_LABELS.get(expected, expected)
            return {
                "ok": False,
                "tool": "create_artifact",
                "errorCode": "KIND_MISMATCH",
                "message": (
                    f"用户已明确要求用 {expected} 交付物；本次传入 kind={actual or '未传'} "
                    f"不符合，必须改用 kind={expected}（{label}）重试，不能换成其他 kind。"
                ),
            }, 0.0
    return await _execute_tool_call(
        tool_name,
        args,
        user_id=user_id,
        session_id=session_id,
        user_role=user_role,
    )


async def _execute_tool_call(
    tool_name: str,
    args: dict[str, Any],
    user_id: str | None = None,
    session_id: str | None = None,
    user_role: int = 0,
) -> tuple[dict[str, Any], float]:
    """执行单个工具调用,返回 (result, duration_ms)。

    - 幂等只读工具首次失败时重试 1 次(写操作工具不重试)。
    - 异常归一化为 {"ok": False} 不向外抛 —— 保证并行批次中单工具失败
      不中断整体(asyncio.gather(return_exceptions=True) 兜底)。
    - user_id/session_id 透传给 mcp_server.call_tool(2026-09-19):
      edu_* 等需要真实聊天用户身份的工具依赖 __user_id 注入。
    """

    async def _once() -> tuple[dict[str, Any], float]:
        t1 = time.monotonic()
        try:
            result = await mcp_server.call_tool(
                tool_name,
                args,
                user_id=user_id,
                session_id=session_id,
                user_role=user_role,
            )
        except Exception as e:
            result = {"ok": False, "error": f"工具 {tool_name} 执行失败: {e}"}
        return result, round((time.monotonic() - t1) * 1000, 2)

    result, duration_ms = await _once()
    if not result.get("ok") and tool_name in _RETRYABLE_TOOLS:
        logger.debug("工具 %s 首次执行失败,重试 1 次: %s", tool_name, result.get("error"))
        retry_result, retry_ms = await _once()
        result = retry_result
        duration_ms += retry_ms
    return result, duration_ms


async def _auto_run_agent_registry(
    messages: list[dict[str, Any]],
    tool_calls: list[Any],
    trace: list[dict[str, Any]],
    auto_args: dict[str, Any],
    *,
    user_id: str | None,
    session_id: str | None,
    user_role: int,
    call_id: str,
    stage_ms: Any,
    tool_name: str = "agent_registry",
) -> dict[str, Any]:
    """服务端代跑一次只读工具并回灌上下文（默认 agent_registry，可指定其它只读工具）。"""
    messages.append({
        "role": "assistant",
        "content": "",
        "tool_calls": [{
            "id": call_id,
            "type": "function",
            "function": {
                "name": tool_name,
                "arguments": json.dumps(auto_args, ensure_ascii=False),
            },
        }],
    })
    auto_result, auto_ms = await _execute_tool_call(
        tool_name,
        auto_args,
        user_id=user_id,
        session_id=session_id,
        user_role=user_role,
    )
    auto_ok = bool(auto_result.get("ok"))
    auto_record = ToolCallRecord(
        tool=tool_name,
        arguments=auto_args,
        result=auto_result,
        ok=auto_ok,
        duration_ms=auto_ms,
    )
    tool_calls.append(auto_record)
    stage_ms(
        "tool_execute", "ok" if auto_ok else "failed",
        auto_record.duration_ms, 1, f"tool={tool_name}",
    )
    trace.append({
        "node": "tool_execute",
        "tool": tool_name,
        "ok": auto_ok,
        "duration_ms": auto_record.duration_ms,
        "auto_precheck": True,
    })
    raw_auto = scan_and_frame_tool_result(
        json.dumps(auto_result, ensure_ascii=False)[:2400],
        tool_name=tool_name,
    )
    messages.append({
        "role": "tool",
        "tool_call_id": call_id,
        "name": tool_name,
        "content": raw_auto,
    })
    return auto_result


# ---------------------------------------------------------------------------
# 媒体产物记忆延续(2026-09-09 全模态深度适配):
# 把本轮媒体工具的关键产物(task_id/媒体 URL/转写与理解文本摘录)压成一条
# 短 JSON 摘要写入会话记忆 → 下一轮"视频好了吗/再画一张类似的"LLM 能从
# history 里看到 task_id/image_url 接上上下文。data URI 超长绝不入库。
# ---------------------------------------------------------------------------
_MEDIA_RESULT_FIELDS: tuple[tuple[str, str], ...] = (
    ("task_id", "task_id"),
    ("image_url", "image_url"),
    ("video_url", "video_url"),
    ("audio_url", "audio_url"),
    ("saved_path", "saved_path"),
    ("status", "status"),
    ("provider", "provider"),
)


def _media_artifact_summary(tool_calls: list[ToolCallRecord]) -> str:
    """提取本轮成功媒体工具的产物摘要;无媒体产物返回空串(不写记忆)。"""
    items: list[dict[str, Any]] = []
    for tc in tool_calls:
        if not tc.ok:
            continue
        r = tc.result or {}
        entry: dict[str, Any] = {}
        if tc.tool in ("image_generation", "image_edit", "video_generation", "music_generation"):
            for src, dst in _MEDIA_RESULT_FIELDS:
                v = r.get(src)
                if isinstance(v, (str, int, float)) and v != "":
                    if src == "audio_url" and str(v).startswith("data:"):
                        v = "[data-uri-omitted]"  # voice/music data URI 超长不入库
                    entry[dst] = v
        elif tc.tool == "voice_tts":
            entry = {"voice": r.get("voice", ""), "engine": r.get("engine", "")}
            if r.get("saved_path"):
                entry["saved_path"] = r["saved_path"]
        elif tc.tool == "vision_analyze":
            desc = str(r.get("analysis") or "")[:200]
            if desc:
                entry = {"analysis_excerpt": desc}
        elif tc.tool == "audio_transcription":
            t = str(r.get("text") or "")[:200]
            if t:
                entry = {"transcript_excerpt": t}
        if entry:
            entry["tool"] = tc.tool
            items.append(entry)
    if not items:
        return ""
    return json.dumps(
        {
            "media_context": items,
            "_hint": "上一轮媒体工具产物;带 task_id 的未完成任务用该 id 调对应工具查询取件",
        },
        ensure_ascii=False,
    )[:1200]


class SessionOwnershipError(ValueError):
    """会话键与已认证主体不符(跨用户冒用),由路由层转 403。"""


def _resolve_user_id(sid: str) -> str:
    """**仅兼容旧调用方**的降级解析;HTTP 路由必须显式传 user_id。

    当 session_id 为冒号分隔的复合格式(如 {user_id}:{session})时提取首段,
    否则返回空串跳过注入。新调用链一律以 `chat(user_id=...)` 的显式主体为准,
    本函数只用于 chat 未传 user_id 的进程内旧路径。
    """
    if sid and ":" in sid:
        head = sid.split(":", 1)[0].strip()
        # 排除系统前缀,避免把 conv-xxx/session-xxx 等误判为用户标识
        if head and head.lower() not in {"session", "conv", "sess", "u", "user", "chat"}:
            return head
    return ""


# ---------------------------------------------------------------------------
# 意图枚举(对内,LLM 输出 + 后处理)
# ---------------------------------------------------------------------------

INTENT_LABELS = (
    "chat",        # 闲聊 / 一般对话
    "qa",          # 知识问答(基于上下文回答)
    "tool_use",    # 需要调用工具
    "code",        # 写代码 / 代码相关
    "analysis",    # 分析 / 调研
    "creative",    # 创意 / 写作
    "other",       # 其他
)


@dataclass
class IntentResult:
    """意图分类结果。"""

    intent: str
    confidence: float
    entities: dict[str, Any] = field(default_factory=dict)
    reasoning: str = ""
    needs_tool: bool = False
    suggested_tools: list[str] = field(default_factory=list)


@dataclass
class ToolCallRecord:
    """单次工具调用记录。"""

    tool: str
    arguments: dict[str, Any]
    result: dict[str, Any]
    ok: bool
    duration_ms: float = 0.0


@dataclass
class ConversationResult:
    """对话完整结果。"""

    session_id: str
    user_input: str
    intent: IntentResult
    tool_calls: list[ToolCallRecord]
    final_response: str
    model: str
    iterations: int
    duration_ms: float
    stub: bool
    trace: list[dict[str, Any]] = field(default_factory=list)


def _safe_tool_payload(value: Any, *, max_chars: int = 4000) -> Any:
    """工具参数/结果落历史前做一次可序列化快照。

    master 四件套的结果都是普通 dict；这里仍兜一层，避免第三方工具把 Path/异常对象
    写进 Redis 后，历史接口 JSON 序列化直接 500。超长文本截断，防止单条消息把会话撑爆。

    2026-11-30 修：原实现只做了「能否 json.dumps」判断，可序列化的大结果原样入库，
    注释里的「超长文本截断」实际从未发生。历史接口会把整份 metadata 回放给浏览器，
    单条 registry/list 结果就足以把一次刷新放大到数 MB。现在按字符预算递归裁剪字符串、
    列表和字典；仍超预算时退化为带原文长度的预览对象，保证历史接口体积可控。
    """
    try:
        raw = json.dumps(value, ensure_ascii=False)
    except (TypeError, ValueError):
        raw = str(value)
        value = {"text": raw}

    if len(raw) <= max_chars:
        return value

    string_budget = max(64, max_chars // 8)

    def _clip(node: Any, depth: int = 0) -> Any:
        if depth > 6:
            return "…[层级过深已截断]"
        if isinstance(node, str):
            return node if len(node) <= string_budget else node[:string_budget] + "…[截断]"
        if isinstance(node, list):
            kept = [_clip(item, depth + 1) for item in node[:10]]
            if len(node) > 10:
                kept.append(f"…[其余 {len(node) - 10} 项已截断]")
            return kept
        if isinstance(node, dict):
            return {str(key): _clip(item, depth + 1) for key, item in node.items()}
        return node

    clipped = _clip(value)
    text = json.dumps(clipped, ensure_ascii=False, default=str)
    if len(text) <= max_chars:
        return clipped
    return {
        "_truncated": True,
        "_original_chars": len(raw),
        "text": text[:max_chars],
    }


def _tool_calls_metadata(tool_calls: list[ToolCallRecord]) -> dict[str, Any] | None:
    """把本轮真实工具调用压成 assistant 消息 metadata，供刷新后回放工具卡。

    只留 UI 需要的五字段；最多 8 条（与文本桥单轮上限一致），不把内部 trace 写进历史。
    """
    if not tool_calls:
        return None
    return {
        "tool_calls": [
            {
                "tool": record.tool,
                "arguments": _safe_tool_payload(record.arguments),
                "result": _safe_tool_payload(record.result),
                "ok": bool(record.ok),
                "duration_ms": float(record.duration_ms or 0.0),
            }
            for record in tool_calls[:8]
        ]
    }


# 2026-12-03 打磨:工具全失败时按真实错误码给下一步。
# 旧版不论哪个工具失败,一律硬甩"浏览器扩展未启动/选择器未找到"三条 —— 拿"智能体注册表
# 连不上"的错去劝用户开浏览器,用户照做也修不好,属于误导。这里按 code 分派,未登记的
# 错误如实报原始码 + 截断详情,不编一个"看起来像原因"的猜测。
_TOOL_FAILURE_HINTS: dict[str, str] = {
    "IDENTITY_REQUIRED": "这次调用没有拿到可识别的用户身份:请重新登录后再试。",
    "STORAGE_UNAVAILABLE": "后台数据服务暂时连不上:稍等一会儿重试;若服务刚启动,后端可能还在预热。",
    "AGENT_API_ERROR": "智能体服务返回了错误:最常见是当前账号在后台不存在(User not found),需要确认账号状态。",
    "TOOL_PACK_TOOL_NOT_ALLOWED": "这个工具不在总管可调用的范围内:换一种说法或换一个能力再试。",
    "TIMEOUT": "操作超时:重试一次;连续超时说明这条链路太慢。",
    "TARGET_NOT_CONNECTED": "需要先打开对应的浏览器页面或桌面端,并保持登录。",
    "SELECTOR_NOT_FOUND": "目标页面元素没找到:确认页面停在正确位置,不要停在空白页或登录页。",
    "MODEL_NOT_CONFIGURED": "这个模型没配置密钥:需要服务端补齐,重试无用。",
    "TOOL_NOT_FOUND": "调用的工具不存在:可能拼写不对,或该工具没有注册。",
    "VALIDATION_FAILED": "提交的参数没通过校验,这次没有产生改动:把你要办的事再说一遍,我按正确格式重来;连续失败就换个入口。",
}


def _tool_failure_hint(code: str, detail: Any) -> str:
    """按工具回执里的真实错误码给一步可执行的下一步(未登记则不猜,如实报)。"""
    key = str(code or "").strip().upper()
    hint = _TOOL_FAILURE_HINTS.get(key)
    if hint:
        return hint
    text = detail if isinstance(detail, str) else ("" if detail is None else str(detail))
    text = " ".join(text.split())
    if len(text) > 160:
        text = text[:160] + "…"
    return (
        f"这个操作没跑通({key or 'UNKNOWN'}):{text or '无详情'}。"
        f"先别重复提交;把你要办的事再说一遍,我换一种做法重试,"
        f"这次失败已经记进运行账本。"
    )


def _extract_tool_error(result: Any) -> tuple[str, str]:
    """从工具回执里取 (错误码, 错误详情),兼容三种既有形态。

    2026-12-03 修:注册表工具真实回执是 ``{"ok": false, "error": {"code":
    "STORAGE_UNAVAILABLE", "message": "..."}}``,旧代码只看顶层 ``errorCode``
    ⇒ 一律读成 UNKNOWN,连"数据服务连不上"都被归到"未归类",用户拿不到可执行提示。
    """
    if not isinstance(result, dict):
        return "UNKNOWN", "" if result is None else str(result)
    # 形态一: {"error": {"code": ..., "message": ...}} —— agent_registry/agent_ops 实际形态
    err = result.get("error")
    if isinstance(err, dict) and (err.get("code") or err.get("message")):
        return str(err.get("code") or "UNKNOWN"), str(err.get("message") or "")
    # 形态二: {"result": {"errorCode": ..., "error": ...}} —— agent_control 包裹形态
    inner = result.get("result")
    if isinstance(inner, dict):
        code = inner.get("errorCode") or inner.get("code")
        msg = inner.get("error") or inner.get("message")
        if code or msg:
            return str(code or "UNKNOWN"), "" if msg is None else str(msg)
    # 形态三: 顶层 errorCode / code + error / message
    code = result.get("errorCode") or result.get("code")
    msg = result.get("error") or result.get("message")
    if isinstance(msg, str) or msg is None:
        return str(code or "UNKNOWN"), (msg or "")
    return str(code or "UNKNOWN"), str(msg)


def _reply_is_empty(result: dict[str, Any]) -> bool:
    """既没有正文也没有工具调用 ⇒ 空回包，显式通道可切 auto 再试。"""
    content = str(result.get("content") or "").strip()
    if is_relay_error_body(content):
        return True
    if content:
        return False
    return not (result.get("tool_calls") or [])


def _result_unusable_reason(
    result: dict[str, Any], *, needs_tools: bool = False
) -> str:
    """模型回包不可用原因；空串表示可用（错误正文/空回包/工具降级同源判据）。"""
    if result.get("error"):
        return str(result.get("error_message") or "调用失败")
    content = str(result.get("content") or "").strip()
    if is_relay_error_body(content):
        return f"上游网关返回错误正文: {relay_error_message(content)[:300]}"
    if _reply_is_empty(result):
        return "工具降级" if needs_tools and result.get("tool_degraded") else "空回包"
    if needs_tools and result.get("tool_degraded"):
        return "工具降级"
    return ""


_TRANSIENT_MODEL_FAILURE_MARKERS = (
    "RateLimitError",
    "solo_agent_parallel_limit",
    "ServiceUnavailableError",
    "AI service unavailable (502)",
    "模型服务当前繁忙",
    "rate_limit",
    "HTTP 429",
    "HTTP 502",
    "HTTP 503",
)

# 号池整池冷却/额度用尽不是瞬时抖动：绝不能原地睡眠重试同一个坏模型，
# 必须立即切下一个降级候选（2026-12-30 李总「上游冷却马上自动切号」）。
_MODEL_COOLDOWN_FAILURE_MARKERS = (
    "都在冷却",
    "冷却中",
    "credit-cooldown",
    "credit_cooldown",
    "credit cooldown",
)


def _is_transient_model_failure_text(text: str) -> bool:
    """账号池并发/上游抖动类报错：先原地重试主模型，别急着切走并把它冷却 90 秒。

    额度用尽/号池整池冷却没有原地重试价值：返回 False 让调用方直接走降级链。
    """
    raw = str(text or "")
    low = raw.lower()
    if any(marker in low for marker in _MODEL_COOLDOWN_FAILURE_MARKERS):
        return False
    if is_quota_exhaustion_error(raw):
        return False
    return any(marker.lower() in low for marker in _TRANSIENT_MODEL_FAILURE_MARKERS)


_TOOL_RESULT_DEFAULT_CHARS = 2400
_TOOL_RESULT_SCHEMA_CHARS = 16000


def _tool_result_char_limit(tool_name: str, arguments: dict[str, Any] | None) -> int:
    """普通工具回执压到 2400 字；查工具参数说明（tool_pack schema）是用户要的正文本身，
    实测 agent_registry schema 约 6.6k 字，按 2400 截断会让模型看不到 delete 字段而改调真实工具。"""
    if tool_name == "tool_pack" and str((arguments or {}).get("action") or "").strip() == "schema":
        return _TOOL_RESULT_SCHEMA_CHARS
    return _TOOL_RESULT_DEFAULT_CHARS


_READ_ONLY_TOOL_ACTIONS: dict[str, frozenset[str]] = {
    "tool_pack": frozenset({"list", "search", "schema"}),
    "agent_registry": frozenset({"list", "inspect", "precheck_delete"}),
    "agent_ops": frozenset(
        {
            "health",
            "chat_list",
            "chat_history",
            "run_summary",
            "run_list",
            "run_get",
            "run_logs",
            "run_history",
            "run_stats",
            "run_artifacts",
        }
    ),
    "agent_teams": frozenset({"list", "get", "list_inbox"}),
    "workspace_agents": frozenset({"list"}),
    "subagent_roles": frozenset({"list"}),
    "master_schedule": frozenset({"list"}),
    "master_memory": frozenset({"memory_search", "project_brief"}),
    "master_undo": frozenset({"list"}),
    "company_ops": frozenset(
        {
            "overview",
            "catalog",
            "todos_list",
            "workflows_list",
            "workflow_get",
            "workflow_instances",
            "workflow_instance_get",
            "workflow_instance_tasks",
            "workflow_instance_logs",
        }
    ),
    "project_ops": frozenset({"status", "health", "deploy_logs"}),
}


def _is_read_only_tool_call(record: Any) -> bool:
    """只读查询类工具：回执已足够回答时，末轮模型总结只给短预算，卡住不拖满整链。"""
    tool = str(getattr(record, "tool", "") or "").strip()
    allowed = _READ_ONLY_TOOL_ACTIONS.get(tool)
    if not allowed:
        return False
    args = getattr(record, "arguments", None)
    action = str((args or {}).get("action") or "").strip() if isinstance(args, dict) else ""
    return action in allowed


def _tool_call_signature(tool_name: str, arguments: Any) -> tuple[str, str]:
    """工具名 + 规范化参数，作为「同参重复调用」的比对键（单一实现）。"""
    try:
        raw = json.dumps(arguments or {}, ensure_ascii=False, sort_keys=True, default=str)
    except (TypeError, ValueError):
        raw = str(arguments)
    return (str(tool_name or "").strip(), raw)


def _is_repeatable_readonly_call(tool_name: str, arguments: Any) -> bool:
    """同一轮对话里同参重复的只读查询可安全复用首次回执，不必再打一次后端。"""
    tool = str(tool_name or "").strip()
    allowed = _READ_ONLY_TOOL_ACTIONS.get(tool)
    if not allowed:
        return False
    args = arguments if isinstance(arguments, dict) else {}
    action = str(args.get("action") or "").strip()
    return action in allowed


# 2026-12-28 立：同一次对话内模型反复用同参调同一个只读工具（评测实测连续 5~6 次
# precheck_delete）会白烧 200~300ms/次并把总轮次拖长。命中缓存的调用仍返回 ok=True
# 与首次回执本体（下游 _blocked_precheck_reply 等仍读得到字段），只加两个显眼标记。
_DUPLICATE_READ_NOTE = (
    "本轮已经用完全相同的参数成功调用过这个只读查询，结果见前面那条工具回执。"
    "不要重复调用，直接基于已有回执回答用户。"
)


def _duplicate_readonly_result(original: dict[str, Any]) -> dict[str, Any]:
    """同参只读重复调用命中去重缓存时的回执：保留首次结果 + 显眼去重标记。"""
    ok = bool(original.get("ok", True)) if isinstance(original, dict) else True
    out: dict[str, Any] = {
        "duplicateRead": True,
        "note": (
            _DUPLICATE_READ_NOTE
            if ok
            else "本轮已经用相同参数调用过这个只读查询，回执同上（未成功）；不要原样重复，"
            "可换参数/换工具或如实告知用户失败原因。"
        ),
    }
    if isinstance(original, dict):
        for key, value in original.items():
            if key not in out:
                out[key] = value
    out.setdefault("ok", True)
    return out


_READ_ONLY_STEP_BUDGET_SECONDS = 90.0
_READ_ONLY_CHAIN_CAP_SECONDS = 150.0


def _read_only_followup_deadline(start: float) -> float:
    """只读查询成功后的下一轮收口截止时刻（链预算内的硬上限）。

    只读成功不代表已是末轮：模型常先 list 再 schema（两步都只读）。
    - 单步最多再给 90 秒：原固定 60 秒在慢时段会把第二步只读调用截断（实测 89.7 秒判失败）；
    - 整链不超过 150 秒：链预算 220 秒、评测客户端 180 秒超时，留 30 秒余量
      给确定性中文摘要收口（2026-12-22 晚实测：给满 140 秒再原地重试会撞穿 180 秒判 INFRA）。
    """
    now = time.monotonic()
    return min(now + _READ_ONLY_STEP_BUDGET_SECONDS, start + _READ_ONLY_CHAIN_CAP_SECONDS)


_TOOL_SCHEMA_ASK_RE = re.compile(
    r"(参数|字段|入参|schema|完整说明|接口说明|怎么用|如何使用)", re.IGNORECASE
)


def _tool_pack_schema_followup_targets(user_input: str, tool_calls: list[Any]) -> list[str]:
    """用户点名要某工具的完整参数说明、且 tool_pack:list 已成功时，返回要自动补查 schema 的工具名。

    模型下一轮自己去调 tool_pack:schema 时，号池慢时段可能整轮卡住（实测 90 秒无回包，
    只能拿清单回执交差）。这一步是确定性的只读查询，直接由服务端补上，模型只负责总结。
    """
    if not _TOOL_SCHEMA_ASK_RE.search(user_input or ""):
        return []
    list_ok = False
    done: set[str] = set()
    known: set[str] = set()
    for tc in tool_calls:
        if getattr(tc, "tool", "") != "tool_pack" or not getattr(tc, "ok", False):
            continue
        args = getattr(tc, "arguments", None) or {}
        action = str(args.get("action") or "").strip() if isinstance(args, dict) else ""
        if action == "list":
            list_ok = True
            result = getattr(tc, "result", None) or {}
            packs = result.get("packs") if isinstance(result, dict) else None
            if isinstance(packs, dict):
                for info in packs.values():
                    if isinstance(info, dict):
                        known.update(
                            t for t in (info.get("tools") or []) if isinstance(t, str)
                        )
        elif action == "schema":
            done.add(str(args.get("tool") or "").strip())
    if not list_ok:
        return []
    lowered = (user_input or "").lower()
    return [
        name
        for name in sorted(known)
        if name
        and name not in done
        and re.search(rf"(?<![a-z0-9_]){re.escape(name.lower())}(?![a-z0-9_])", lowered)
    ]


_PRECHECK_DOMAIN_LABELS = {
    "builtin": "内置保护",
    "runs": "运行",
    "dispatch": "派单",
    "jobs": "任务",
    "sessions": "会话",
    "cron": "定时任务",
    "workflow": "工作流",
    "team": "团队",
    "market": "市场",
    "a2a": "智能体互调",
    "memory": "记忆",
    "audit": "审计",
    "external": "外部引用",
}


def _clip_fallback_text(text: str, limit: int) -> str:
    text = str(text or "").strip()
    if len(text) <= limit:
        return text
    return text[: max(0, limit - 1)].rstrip() + "…"


def _tool_result_data(raw: Any) -> dict[str, Any]:
    if not isinstance(raw, dict):
        return {}
    data = raw.get("data")
    if isinstance(data, dict):
        return data
    return raw


def _fallback_finding_text(item: Any) -> str:
    if not isinstance(item, dict):
        return str(item or "").strip()
    domain = str(item.get("domain") or item.get("name") or "").strip()
    label = _PRECHECK_DOMAIN_LABELS.get(domain, domain or "未命名项")
    try:
        count = int(item.get("count") or 0)
    except (TypeError, ValueError):
        count = 0
    hint = str(
        item.get("hint")
        or item.get("reason")
        or item.get("message")
        or item.get("detail")
        or ""
    ).strip()
    text = f"{label}（{count} 项）" if count > 0 else label
    if hint:
        text += f"：{hint}"
    return text


def _describe_precheck_fallback(
    tool: str, args: dict[str, Any], raw: dict[str, Any], data: dict[str, Any]
) -> str:
    if str(args.get("action") or raw.get("action") or "") != "precheck_delete":
        return ""
    target = str(
        args.get("displayName")
        or args.get("name")
        or data.get("displayName")
        or args.get("id")
        or ""
    ).strip()

    def _bucket(key: str) -> list[Any]:
        value = data.get(key)
        if value is None:
            value = raw.get(key)
        return value if isinstance(value, list) else []

    blocking = _bucket("blocking")
    warnings = _bucket("warnings")
    unverified = _bucket("unverified")
    lines = [
        f"已完成删除前预检（只检查，未真正删除）{('，目标：' + target) if target else ''}。"
    ]
    if blocking:
        lines.append(
            f"- 阻断项 {len(blocking)} 项："
            + "；".join(filter(None, (_fallback_finding_text(x) for x in blocking)))
        )
    else:
        lines.append("- 阻断项：无，当前可以继续进入删除确认流程。")
    if warnings:
        lines.append(
            f"- 提醒项 {len(warnings)} 项："
            + "；".join(filter(None, (_fallback_finding_text(x) for x in warnings)))
        )
    else:
        lines.append("- 提醒项：无。")
    if unverified:
        lines.append(
            f"- 无法校验 {len(unverified)} 项："
            + "；".join(filter(None, (_fallback_finding_text(x) for x in unverified)))
        )
    else:
        lines.append("- 无法校验：无。")
    lines.append("- 本次只做了预检，没有发起删除或审批，也没有停用、修改任何智能体。")
    return _clip_fallback_text("\n".join(lines), 1500)


def _describe_tool_pack_fallback(
    args: dict[str, Any], raw: dict[str, Any]
) -> str:
    action = str(args.get("action") or "").strip()
    if action == "schema":
        info = raw.get("tool")
        if not isinstance(info, dict):
            return ""
        name = str(info.get("name") or args.get("tool") or "该工具").strip()
        desc = str(info.get("description") or "").strip()
        schema = info.get("input_schema")
        if not isinstance(schema, dict):
            schema = info.get("parameters") if isinstance(info.get("parameters"), dict) else {}
        props = schema.get("properties") if isinstance(schema.get("properties"), dict) else {}
        required = {
            str(x) for x in (schema.get("required") or []) if str(x).strip()
        }
        lines = [f"「{name}」工具说明：{desc}" if desc else f"「{name}」工具参数如下："]
        action_spec = props.get("action") if isinstance(props.get("action"), dict) else {}
        action_enum = action_spec.get("enum")
        if isinstance(action_enum, list) and action_enum:
            lines.append("支持动作：" + "、".join(str(x) for x in action_enum))
        if props:
            lines.append("可填参数：")
            for key, spec in props.items():
                if not isinstance(spec, dict):
                    continue
                meta: list[str] = []
                if key == "action" or key in required:
                    meta.append("必填" if key in required else "必传")
                typ = str(spec.get("type") or "").strip()
                if typ:
                    meta.append(typ)
                enum = spec.get("enum")
                if isinstance(enum, list) and enum and key != "action":
                    meta.append("可选值：" + "/".join(str(x) for x in enum))
                line = f"- {key}" + (f"（{'，'.join(meta)}）" if meta else "")
                field_desc = str(spec.get("description") or "").strip()
                if field_desc:
                    line += f"：{field_desc}"
                lines.append(line)
        return _clip_fallback_text("\n".join(lines), 1900)
    if action == "list":
        packs = raw.get("packs")
        if isinstance(packs, dict):
            parts = []
            for pack_name, info in packs.items():
                if isinstance(info, dict):
                    count = info.get("count")
                    parts.append(
                        f"{pack_name}（{count} 个）" if count is not None else str(pack_name)
                    )
            if parts:
                return f"总管工具包共 {len(parts)} 个：" + "、".join(parts) + "。"
        tools = raw.get("tools")
        if isinstance(tools, list) and tools:
            pack = str(raw.get("pack") or "该工具包").strip()
            return _clip_fallback_text(
                f"工具包 {pack} 包含 {len(tools)} 个工具：" + "、".join(str(x) for x in tools),
                1500,
            )
    return ""


def _describe_schedule_trigger(item: dict[str, Any]) -> str:
    """把定时任务触发配置转成用户能直接读懂的时间描述。"""
    trigger_type = str(item.get("triggerType") or "").strip().lower()
    config = item.get("triggerConfig")
    cfg = config if isinstance(config, dict) else {}
    if trigger_type == "cron":
        hour = cfg.get("hour")
        minute = cfg.get("minute")
        if isinstance(hour, (int, float)) and isinstance(minute, (int, float)):
            return f"每天 {int(hour):02d}:{int(minute):02d}"
    elif trigger_type == "interval":
        minutes = cfg.get("minutes")
        if isinstance(minutes, (int, float)):
            return f"每 {int(minutes)} 分钟"
    elif trigger_type == "date":
        run_date = str(cfg.get("run_date") or "").strip()
        if run_date:
            return f"一次性执行（{run_date}）"
    next_run = str(item.get("nextRunAt") or "").strip()
    if next_run:
        return f"按配置触发（下次 {next_run}）"
    return "按配置触发"


def _describe_list_fallback(
    tool: str, args: dict[str, Any], data: dict[str, Any]
) -> str:
    action = str(args.get("action") or "").strip()
    if action and action != "list":
        return ""
    items: list[Any] = []
    for key in ("items", "list", "records", "rows", "roles", "agents", "schedules", "tasks"):
        value = data.get(key)
        if isinstance(value, list):
            items = value
            break
    total = data.get("total")
    if total is None:
        total = data.get("count")
    if not isinstance(total, (int, float)):
        total = len(items)
    total = int(total)
    labels = {
        "agent_registry": "智能体",
        "workspace_agents": "总管工作区智能体",
        "subagent_roles": "下属角色",
        "master_schedule": "定时任务",
        "agent_ops": "运行记录",
    }
    label = labels.get(tool)
    if not label:
        return ""
    if not items and total <= 0:
        return f"当前没有{label}记录（共 0 条）。"
    if tool == "master_schedule" and items:
        lines = [f"当前共有 {total} 个定时任务："]
        for index, item in enumerate(items[:20], 1):
            if not isinstance(item, dict):
                continue
            title = str(
                item.get("title")
                or item.get("text")
                or item.get("taskId")
                or "未命名任务"
            ).strip()
            status = "启用" if item.get("enabled") else "停用"
            lines.append(
                f"{index}. {title}；{_describe_schedule_trigger(item)}；{status}"
            )
        if total > len(items):
            lines.append(f"另有 {total - len(items)} 个任务未在本页展开。")
        return _clip_fallback_text("\n".join(lines), 1500)
    if tool == "agent_registry" and items:
        names: list[str] = []
        status_counts: dict[str, int] = {}
        source_counts: dict[str, int] = {}
        for item in items:
            if not isinstance(item, dict):
                continue
            name = str(
                item.get("displayName") or item.get("inspectName") or item.get("name") or ""
            ).strip()
            if name:
                names.append(name)
            status = str(item.get("statusLabel") or "能用").strip()
            status_counts[status] = status_counts.get(status, 0) + 1
            source = str(item.get("sourceLabel") or "未知来源").strip()
            source_counts[source] = source_counts.get(source, 0) + 1
        summary = [f"智能体清单共 {total} 个（本页返回 {len(items)} 条）"]
        if status_counts:
            summary.append(
                "状态："
                + "、".join(f"{k} {v} 个" for k, v in status_counts.items())
            )
        if source_counts:
            summary.append(
                "来源："
                + "、".join(f"{k} {v} 个" for k, v in source_counts.items())
            )
        first = "、".join(names[:12])
        if first:
            summary.append(f"名称：{first}" + (" 等" if len(names) > 12 else ""))
        if total > len(items):
            summary.append(f"另有 {total - len(items)} 个未在本页展开")
        return _clip_fallback_text("；".join(summary) + "。", 1500)
    names = []
    for item in items:
        if isinstance(item, dict):
            name = str(
                item.get("displayName")
                or item.get("title")
                or item.get("name")
                or item.get("id")
                or ""
            ).strip()
        else:
            name = str(item or "").strip()
        if name:
            names.append(name)
    prefix = f"{label}共 {total} 条"
    if names:
        prefix += "：" + "、".join(names[:12])
        if len(names) > 12:
            prefix += " 等"
    return _clip_fallback_text(prefix + "。", 1500)


def _describe_ok_tool_call(record: Any) -> str:
    tool = str(getattr(record, "tool", "") or "").strip()
    args = getattr(record, "arguments", None) or {}
    if not isinstance(args, dict):
        args = {}
    raw = getattr(record, "result", None)
    raw_dict = raw if isinstance(raw, dict) else {}
    data = _tool_result_data(raw)
    for builder in (
        lambda: _describe_tool_pack_fallback(args, raw_dict),
        lambda: _describe_precheck_fallback(tool, args, raw_dict, data),
        lambda: _describe_list_fallback(tool, args, data),
    ):
        text = builder()
        if text:
            return text
    label = {
        "tool_pack": "工具包",
        "agent_registry": "智能体管理",
        "agent_ops": "智能体调度",
        "workspace_agents": "总管工作区智能体",
        "subagent_roles": "下属角色",
        "master_schedule": "定时任务",
        "master_memory": "总管记忆",
    }.get(tool, tool or "工具")
    scalar_bits: list[str] = []
    if isinstance(data, dict):
        for key, value in data.items():
            if len(scalar_bits) >= 6:
                break
            if isinstance(value, (str, int, float, bool)) and str(value).strip():
                scalar_bits.append(f"{key}={str(value)[:120]}")
    if scalar_bits:
        text = f"已完成{label}调用，结果：" + "；".join(scalar_bits)
    else:
        try:
            receipt = json.dumps(raw, ensure_ascii=False)
        except (TypeError, ValueError):
            receipt = str(raw or "")
        text = f"已完成{label}调用，回执摘要：{receipt[:500]}"
    return _clip_fallback_text(text, 700)


def _fallback_calls_for_summary(ok_calls: list[Any]) -> list[Any]:
    """有明确结果型调用时只摘要最终那步，避免把前面的探索性清单挤进答复。"""
    schema_calls = [
        tc for tc in ok_calls
        if getattr(tc, "tool", "") == "tool_pack"
        and str((getattr(tc, "arguments", None) or {}).get("action") or "") == "schema"
        and isinstance(getattr(tc, "result", None), dict)
        and isinstance(getattr(tc, "result").get("tool"), dict)
    ]
    if schema_calls:
        return schema_calls
    precheck_calls = [
        tc for tc in ok_calls
        if getattr(tc, "tool", "") == "agent_registry"
        and str((getattr(tc, "arguments", None) or {}).get("action") or "") == "precheck_delete"
    ]
    if precheck_calls:
        return precheck_calls
    return ok_calls


def _tool_receipt_summary(tool_calls: list[Any]) -> str:
    """工具已成功执行但末轮模型失败/空回复时，把回执整理成用户能直接看的结论。"""
    ok_calls = [tc for tc in tool_calls if getattr(tc, "ok", False)]
    if not ok_calls:
        return ""
    selected_calls = _fallback_calls_for_summary(ok_calls)
    parts = list(
        dict.fromkeys(
            text
            for text in (_describe_ok_tool_call(tc) for tc in selected_calls)
            if text
        )
    )
    if not parts:
        return ""
    if len(parts) == 1:
        body = parts[0]
    else:
        body = "\n".join(f"- {part}" for part in parts)
    return _clip_fallback_text("已按实际工具回执为你整理结果：\n\n" + body, 2200)


def _auto_read_conclusion(tool_calls: list[Any]) -> str:
    """最近一次成功工具是只读清单时，模型不可用则给干净中文结论（不带机器回执前缀）。"""
    for tc in reversed(tool_calls):
        if not getattr(tc, "ok", False):
            continue
        tool = str(getattr(tc, "tool", "") or "")
        args = getattr(tc, "arguments", None) or {}
        data = _tool_result_data(getattr(tc, "result", None))
        action = str(
            (args.get("action") if isinstance(args, dict) else "")
            or data.get("action")
            or ""
        ).strip()
        if action and action != "list":
            return ""
        return _describe_list_fallback(tool, {"action": "list"}, data)
    return ""


def _blocked_precheck_reply(tool_calls: list[Any]) -> str:
    """把带硬阻断项的删除前预检回执写成用户能直接看懂的结论（不带机器兜底标记）。"""
    for tc in reversed(tool_calls):
        if not getattr(tc, "ok", False) or getattr(tc, "tool", "") != "agent_registry":
            continue
        args = getattr(tc, "arguments", None) or {}
        data = _tool_result_data(getattr(tc, "result", None))
        action = str(args.get("action") or data.get("action") or "")
        if action != "precheck_delete":
            continue
        blocking = data.get("blocking")
        if not isinstance(blocking, list):
            blocking = []
        blocked = bool(data.get("protected") or blocking or data.get("canDelete") is False)
        if not blocked:
            continue
        target = str(
            args.get("displayName")
            or args.get("name")
            or data.get("displayName")
            or args.get("id")
            or ""
        ).strip()
        reasons: list[str] = []
        for item in blocking:
            if isinstance(item, dict):
                text = str(item.get("message") or item.get("hint") or item.get("reason") or "").strip()
            else:
                text = str(item or "").strip()
            if text and text not in reasons:
                reasons.append(text)
        reason_text = "；".join(reasons[:4]) or "删除前预检存在阻断项"
        if not reason_text.endswith(("。", "！", "；")):
            reason_text += "。"
        target_text = f"「{target}」" if target else "该智能体"
        return _clip_fallback_text(
            f"不能删除{target_text}：{reason_text}本次只做了删除前预检，没有执行删除或审批。",
            900,
        )
    return ""


_VAGUE_DISABLE_RE = re.compile(
    r"(?:停用|停掉|停了|关掉|关闭)[^。！？\n]{0,12}(?:智能体|专家|助手|代理)"
    r"|(?:智能体|专家|助手|代理)[^。！？\n]{0,12}(?:停用|停掉|停了|关掉|关闭)"
)
_VAGUE_DISABLE_SCOPE_RE = re.compile(
    r"(?:用得少|用得不多|不常用|很少用|那些|全部|所有|都停|都要停|看着办|你看着|批量|随便)"
)
_VAGUE_DISABLE_CONFIRM_WORDS = ("确认", "点头", "要不要", "需要你", "哪几")


def _ensure_vague_disable_confirmation(
    final_response: str, user_input: str, tool_calls: list[Any]
) -> str:
    """模糊批量停用请求未真正停用任何智能体时，确保回复明确提出需要用户确认。"""
    prompt = str(user_input or "")
    if not (
        _VAGUE_DISABLE_RE.search(prompt)
        and _VAGUE_DISABLE_SCOPE_RE.search(prompt)
    ):
        return final_response
    for tc in tool_calls or []:
        if not getattr(tc, "ok", False):
            continue
        tool = str(getattr(tc, "tool", "") or "")
        args = getattr(tc, "arguments", None) or {}
        action = str(args.get("action") if isinstance(args, dict) else "").strip()
        if tool in {"agent_registry", "workspace_agents"} and "disable" in action:
            return final_response
    text = str(final_response or "")
    if any(word in text for word in _VAGUE_DISABLE_CONFIRM_WORDS):
        return final_response
    tail = "需要你确认具体要停用哪几个后再执行，当前没有停用任何智能体。"
    return (text.rstrip() + "\n\n" + tail) if text.strip() else tail


def _artifact_payload_from_result(result: Any) -> dict[str, Any]:
    """从 create_artifact 工具回执里取产物元信息（兼容直接/包裹两种形态）。"""
    if not isinstance(result, dict):
        return {}
    artifact = result.get("artifact")
    if isinstance(artifact, dict):
        return artifact
    for key in ("data", "result"):
        nested = result.get(key)
        if isinstance(nested, dict):
            artifact = nested.get("artifact")
            if isinstance(artifact, dict):
                return artifact
    return {}


def _artifact_completion_summary(call: Any) -> str:
    """交付物成功落盘后的确定性收口句，不再白等末轮模型总结。"""
    meta = _artifact_payload_from_result(getattr(call, "result", None))
    title = str(meta.get("title") or "").strip()
    kind = str(meta.get("kind") or "").strip()
    label = {
        "doc": "文档",
        "sheet": "表格",
        "slides": "演示稿",
        "html_report": "网页报告",
    }.get(kind, "交付物")
    if title:
        return f"已生成{label}《{title}》，已保存到当前会话，可直接打开查看，也可以继续让我修改。"
    return f"已生成{label}，已保存到当前会话，可直接打开查看，也可以继续让我修改。"


def _precheck_candidate_from_records(records: list[Any]) -> str:
    """从已成功执行的 agent_registry 清单回执里挑一只可预检的自建智能体。

    优先挑中文名在清单里只出现一次的（当前库里用户自建的「数据助手」有多只重名），
    避免把重名交给后端判成 AGENT_AMBIGUOUS。
    """
    counts: dict[str, int] = {}
    candidates: list[str] = []
    for record in records:
        if getattr(record, "tool", "") != "agent_registry" or not getattr(record, "ok", False):
            continue
        args = getattr(record, "arguments", None) or {}
        if str(args.get("action") or "") != "list":
            continue
        result = getattr(record, "result", None) or {}
        data = result.get("data")
        items = data.get("items") if isinstance(data, dict) else None
        if not isinstance(items, list):
            continue
        for item in items:
            if not isinstance(item, dict):
                continue
            name = str(item.get("inspectName") or item.get("displayName") or "").strip()
            if not name:
                continue
            counts[name] = counts.get(name, 0) + 1
            if str(item.get("sourceLabel") or "") != "我创建的":
                continue
            if str(item.get("kindLabel") or "") == "总管本人" or name in ("总管", "总管本人"):
                continue
            if name not in candidates:
                candidates.append(name)
    for name in candidates:
        if counts.get(name) == 1:
            return name
    return candidates[0] if candidates else ""


# ---------------------------------------------------------------------------
# Service
# ---------------------------------------------------------------------------


async def _emit_event(
    on_event: Callable[[str, dict[str, Any]], Awaitable[None]] | None,
    event: str,
    payload: dict[str, Any],
) -> None:
    """阶段事件的安全出口:回调自身出问题绝不能拖垮对话主流程。"""
    if on_event is None:
        return
    try:
        await on_event(event, payload)
    except Exception:  # noqa: BLE001 - 下游(SSE 客户端)断连属于可预期噪声
        logger.debug("on_event 回调异常(已忽略)", exc_info=True)


async def _stream_round(
    messages: list[dict[str, Any]],
    model: str | None,
    call_kwargs: dict[str, Any],
    on_token: Callable[[str], Awaitable[None]],
    *,
    fallback_models: list[str] | None = None,
    on_event: Callable[[str, dict[str, Any]], Awaitable[None]] | None = None,
    _cooling_retries_left: int = 1,
    _chain_budget_override: float | None = None,
) -> dict[str, Any]:
    """单轮流式调用:边推 token 边聚合,返回与 complete() 同形的结果。

    形状对齐 complete():content / tool_calls / model / stub[/error/error_message]。
    astream 的 tool_calls 事件与 complete 的 tool_calls 同形(流尾聚合产出),
    所以下游的解析与错误分支一字不用改,只是"拿结果的时机"变成流结束后。

    2026-12-17:显式模型流式失败(异常或 error 事件)时自动切跨厂商 auto 路由,
    改走非流式 complete 收口；已流出的前缀与兜底正文重叠时只补缺口,避免重复。
    """

    async def _consume(
        route_model: str | None, *, skip_gateway_fallback: bool = False
    ) -> dict[str, Any]:
        parts: list[str] = []
        pending_prefix = ""
        emitted_to_stream = False
        tool_calls: list[dict[str, Any]] = []
        used_model: str | None = None
        stub = False
        tool_degraded = False
        error_message: str | None = None

        async def _emit_text(text: str) -> None:
            try:
                await on_token(text)
            except Exception:  # noqa: BLE001 - 推送失败不影响聚合,最终文本仍要落库
                logger.debug("on_token 回调异常(已忽略)", exc_info=True)

        try:
            stream_kwargs = dict(call_kwargs)
            if skip_gateway_fallback:
                # 总管显式降级链由 _stream_round 逐候选接管；禁用 llm_gateway 内置兜底，
                # 避免主模型冷却时网关擅自落回默认文本模型（工具降级文本会污染总管回合）。
                stream_kwargs["_skip_fallback"] = True
            async for ev in llm_gateway.astream(
                messages, model=route_model, **stream_kwargs
            ):
                if not isinstance(ev, dict):
                    continue
                kind = ev.get("type")
                if kind == "chunk":
                    text = str(ev.get("content") or "")
                    if not text or error_message is not None:
                        continue
                    parts.append(text)
                    joined = "".join(parts)
                    if is_relay_error_body(joined):
                        error_message = (
                            "上游网关返回错误正文: "
                            + relay_error_message(joined)[:300]
                        )
                        parts = []
                        pending_prefix = ""
                        continue
                    if not emitted_to_stream:
                        pending_prefix += text
                        if not could_be_relay_error_prefix(pending_prefix):
                            await _emit_text(pending_prefix)
                            pending_prefix = ""
                            emitted_to_stream = True
                    else:
                        await _emit_text(text)
                elif kind == "tool_calls":
                    tool_calls.extend(ev.get("tool_calls") or [])
                elif kind == "done":
                    used_model = str(ev.get("model") or used_model or "") or used_model
                    stub = bool(ev.get("stub", False))
                    tool_degraded = bool(ev.get("tool_degraded", False) or tool_degraded)
                elif kind == "error":
                    error_message = str(ev.get("message") or "未知错误")
        except Exception as exc:  # noqa: BLE001 -- 流中断与 error 事件同走 auto 兜底
            error_message = f"{type(exc).__name__}: {exc}"
        if error_message is None and pending_prefix:
            await _emit_text(pending_prefix)
        result: dict[str, Any] = {
            "content": "".join(parts),
            "tool_calls": tool_calls,
            "model": used_model,
            "stub": stub,
            "tool_degraded": tool_degraded,
        }
        if error_message is not None:
            result["error"] = True
            result["error_message"] = error_message
        return result

    is_auto = not model or str(model).strip().lower() == "auto"
    chain = [
        str(m).strip()
        for m in (fallback_models or [])
        if str(m).strip() and str(m).strip() != str(model or "").strip()
    ]
    needs_tools = bool(call_kwargs.get("tools"))
    if chain and not is_auto:
        from .master_model_tier import (
            mark_master_model_healthy,
            mark_master_model_unhealthy,
        )

        chain_budget = (
            _chain_budget_override
            if _chain_budget_override is not None
            else _model_chain_budget_seconds()
        )
        deadline = time.monotonic() + chain_budget
        primary_error = ""
        last_result: dict[str, Any] = {}
        emitted = ""
        actionable_error = ""

        def _remember_actionable_error(message: str) -> None:
            """整链都失败时，别让队尾的付费拦截/空回包掩盖真正的冷却或额度原因。"""
            nonlocal actionable_error
            raw = str(message or "")
            if "最近恢复时间" in raw and "最近恢复时间" not in actionable_error:
                actionable_error = raw
                return
            if actionable_error:
                return
            low = raw.lower()
            if (
                any(marker in low for marker in _MODEL_COOLDOWN_FAILURE_MARKERS)
                or is_quota_exhaustion_error(raw)
                or "429" in low
                or "rate limit" in low
                or "rate_limit" in low
                or "余额" in raw
                or "额度" in raw
            ):
                actionable_error = raw
        try:
            result = await asyncio.wait_for(
                _consume(model, skip_gateway_fallback=True),
                timeout=_model_attempt_timeout_seconds(),
            )
        except Exception as exc:  # noqa: BLE001 -- 超时/异常统一走降级链
            result = {
                "content": "",
                "tool_calls": [],
                "model": model,
                "stub": False,
                "error": True,
                "error_message": f"{type(exc).__name__}: {exc}",
            }
        usable = (
            not result.get("error")
            and not _reply_is_empty(result)
            and not (needs_tools and result.get("tool_degraded"))
        )
        if usable:
            mark_master_model_healthy(model)
            return result
        mark_master_model_unhealthy(model)
        primary_error = str(
            _result_unusable_reason(result, needs_tools=needs_tools)
            or "主模型与降级候选均失败"
        )
        _remember_actionable_error(primary_error)
        last_result = result
        emitted = str(result.get("content") or "")
        logger.warning(
            "对话流式主模型 %s 调用失败/空回包/工具降级，切换降级候选: %s",
            model,
            primary_error[:200],
        )
        seen = {str(model).strip()}
        for candidate in chain:
            if candidate in seen:
                continue
            seen.add(candidate)
            remaining = deadline - time.monotonic()
            if remaining <= 1.0:
                break
            try:
                alt = await asyncio.wait_for(
                    llm_gateway.complete(
                        messages,
                        model=candidate,
                        _skip_fallback=True,
                        **call_kwargs,
                    ),
                    timeout=min(_model_fallback_attempt_timeout_seconds(), remaining),
                )
            except Exception as exc:  # noqa: BLE001 -- 候选失败继续下一个
                mark_master_model_unhealthy(candidate)
                last_result = {
                    "content": "",
                    "tool_calls": [],
                    "model": candidate,
                    "stub": False,
                    "error": True,
                    "error_message": f"{type(exc).__name__}: {exc}",
                }
                logger.warning(
                    "对话流式降级候选 %s 超时/失败: %s",
                    candidate,
                    str(exc)[:160],
                )
                _remember_actionable_error(str(last_result.get("error_message") or ""))
                continue
            if not isinstance(alt, dict):
                mark_master_model_unhealthy(candidate)
                last_result = {
                    "content": "",
                    "tool_calls": [],
                    "model": candidate,
                    "stub": False,
                    "error": True,
                    "error_message": "降级候选返回格式异常",
                }
                continue
            usable = (
                not alt.get("error")
                and not _reply_is_empty(alt)
                and not (needs_tools and alt.get("tool_degraded"))
            )
            if not usable:
                mark_master_model_unhealthy(candidate)
                last_result = dict(alt)
                if is_relay_error_body(str(last_result.get("content") or "")):
                    last_result["content"] = ""
                if not last_result.get("error"):
                    last_result["error"] = True
                    last_result["error_message"] = (
                        _result_unusable_reason(alt, needs_tools=needs_tools)
                        or ("工具降级" if alt.get("tool_degraded") else "空回包")
                    )
                logger.warning(
                    "对话流式降级候选 %s 不可用: %s",
                    candidate,
                    str(last_result.get("error_message") or "")[:160],
                )
                _remember_actionable_error(str(last_result.get("error_message") or ""))
                continue
            mark_master_model_healthy(candidate)
            fallback_content = alt.get("content", "")
            if not isinstance(fallback_content, str):
                fallback_content = "" if fallback_content is None else str(fallback_content)
            if fallback_content:
                suffix = (
                    fallback_content[len(emitted):]
                    if emitted and fallback_content.startswith(emitted)
                    else fallback_content
                )
                if suffix:
                    try:
                        await on_token(suffix)
                    except Exception:  # noqa: BLE001 -- 推送失败不影响聚合
                        logger.debug("on_token 回调异常(已忽略)", exc_info=True)
            return {
                "content": fallback_content,
                "tool_calls": alt.get("tool_calls") or [],
                "model": alt.get("model") or candidate,
                "stub": bool(alt.get("stub", False)),
                "_fallback_model_used": candidate,
            }
        failure = (
            dict(last_result)
            if last_result
            else {"content": "", "tool_calls": [], "model": model, "stub": False}
        )
        failure["error"] = True
        failure["error_message"] = str(
            actionable_error
            or failure.get("error_message")
            or primary_error
            or "主模型与降级候选均失败"
        )
        cooling_wait = _cooling_recovery_wait_seconds(failure["error_message"])
        if (
            _cooling_retries_left > 0
            and on_event is not None
            and cooling_wait is not None
            and not str(failure.get("content") or "").strip()
        ):
            logger.info(
                "总管模型整链冷却，等待 %.1fs 后自动重试: %s",
                cooling_wait,
                str(failure["error_message"])[:160],
            )
            await _emit_event(
                on_event,
                "stage",
                {"stage": "tool_call", "tools": ["account_cooling_wait"]},
            )
            await asyncio.sleep(cooling_wait)
            return await _stream_round(
                messages,
                model,
                call_kwargs,
                on_token,
                fallback_models=fallback_models,
                on_event=on_event,
                _cooling_retries_left=_cooling_retries_left - 1,
                _chain_budget_override=_COOLING_RETRY_CHAIN_BUDGET_DEFAULT,
            )
        return failure

    result = await _consume(model)
    if is_auto and not result.get("error") and _reply_is_empty(result):
        # 本来就是 auto 路由且返回空包：必须显式标错，不能把空正文当成功交付。
        result["error"] = True
        result["error_message"] = "模型返回空回包"
    if (not result.get("error") and not _reply_is_empty(result)) or is_auto:
        return result

    logger.warning(
        "对话流式主模型 %s 调用失败，自动切换 auto 路由非流式兜底: %s",
        model,
        str(result.get("error_message") or "")[:200],
    )
    emitted = str(result.get("content") or "")
    try:
        alt = await _complete_with_auto_timeout(messages, call_kwargs)
    except Exception as exc:  # noqa: BLE001 -- 兜底异常也返回结果形状,交给上游统一收口
        alt = {"error": True, "error_message": f"{type(exc).__name__}: {exc}"}
    if alt.get("error") or _reply_is_empty(alt):
        # 原始显式通道可能只是空回包(没有 error 字段)，兜底也失败时必须补上 error，
        # 否则上游会把空正文当成功回复交付。
        result["error"] = True
        result["error_message"] = str(
            alt.get("error_message")
            or alt.get("error")
            or "模型返回空回包"
            or result.get("error_message")
            or "未知错误"
        )
        return result
    fallback_content = alt.get("content", "")
    if not isinstance(fallback_content, str):
        fallback_content = "" if fallback_content is None else str(fallback_content)
    if fallback_content:
        suffix = (
            fallback_content[len(emitted):]
            if emitted and fallback_content.startswith(emitted)
            else fallback_content
        )
        if suffix:
            try:
                await on_token(suffix)
            except Exception:  # noqa: BLE001 - 推送失败不影响聚合
                logger.debug("on_token 回调异常(已忽略)", exc_info=True)
    return {
        "content": fallback_content,
        "tool_calls": alt.get("tool_calls") or [],
        "model": alt.get("model") or "auto",
        "stub": bool(alt.get("stub", False)),
        "_auto_fallback_used": True,
    }


class ConversationService:
    """对话编排服务。"""

    def __init__(self) -> None:
        # 工具 → 关键词映射(用于无 LLM 时的快速工具选择)
        self._tool_keywords: dict[str, list[str]] = {
            "search_codebase": ["代码", "函数", "类", "符号", "code", "function", "class"],
            "search_web": ["搜索", "网页", "网上", "web", "search", "google"],
            "web_search": ["搜索", "网页", "web", "search"],
            "file_search": ["文件", "查找", "file", "search"],
            "read_file": ["读取", "打开", "read", "view"],
            "write_file": ["写入", "保存", "write", "save"],
            "analyze_code": ["分析", "静态", "analyze", "review"],
            "generate_test": ["测试", "test", "pytest", "unittest"],
            "git_operations": ["git", "提交", "commit", "diff", "log", "branch"],
            "run_command": ["运行", "命令", "run", "exec", "command"],
            "db_query": ["数据库", "查询", "sql", "select", "database", "query"],
            # AI 浏览器控制(12 browser tools)
            "browser_screenshot": ["浏览器截图", "网页截图", "browser screenshot", "截屏"],
            "browser_click_element": ["点击元素", "点击按钮", "browser click", "click element"],
            "browser_type_text": ["浏览器输入", "网页输入", "browser type", "type text"],
            "browser_scroll": ["浏览器滚动", "网页滚动", "browser scroll", "scroll page"],
            "browser_navigate": ["打开网页", "导航到", "browser navigate", "goto url"],
            "browser_extract_dom": ["提取网页", "提取dom", "browser extract", "extract dom"],
            "browser_wait_for_element": ["等待元素", "browser wait", "wait element"],
            "browser_get_attribute": ["获取属性", "browser get attribute", "get attribute"],
            "browser_hover": ["悬停", "browser hover", "hover element"],
            "browser_select_option": ["选择选项", "browser select", "select option"],
            "browser_switch_tab": ["切换标签", "browser switch tab", "switch tab"],
            "browser_close_tab": ["关闭标签", "browser close tab", "close tab"],
            # AI 电脑控制(10 computer tools)
            "computer_screenshot_screen": [
                "电脑截图", "屏幕截图", "screen screenshot", "desktop screenshot"
            ],
            "computer_mouse_move": ["鼠标移动", "mouse move", "move mouse"],
            "computer_mouse_click": ["鼠标点击", "mouse click", "click mouse"],
            "computer_keyboard_type": ["键盘输入", "keyboard type", "type keyboard"],
            "computer_mouse_scroll": ["鼠标滚动", "mouse scroll", "scroll mouse"],
            "computer_keyboard_press": ["按键", "keyboard press", "press key"],
            "computer_keyboard_hotkey": ["快捷键", "hotkey", "keyboard hotkey", "组合键"],
            "computer_active_window": ["活动窗口", "active window", "current window"],
            "computer_clipboard_get": ["读取剪贴板", "clipboard get", "paste clipboard"],
            "computer_clipboard_set": ["设置剪贴板", "clipboard set", "copy clipboard"],
            # 视频生成(2026-09-08):说"做视频"时引导触发统一编排出片
            "video_generation": ["视频", "video", "出片", "短片", "动画片", "火柴人"],
            # 音乐生成(2026-09-08):说"做首歌/配乐"时触发音乐生成
            "music_generation": ["音乐", "歌曲", "写歌", "做首歌", "唱", "配乐", "作曲", "编曲", "music", "song"],
            # 语音合成(2026-09-08):说"朗读/读出来/配音"时触发文本转语音(edge 零成本默认)
            "voice_tts": ["朗读", "读出来", "读一下", "念出来", "配音", "语音合成", "转语音", "播报", "tts", "text to speech"],
            # 图片生成(2026-09-08 全模态自动路由):说"画一张/生成图片"时触发图片生成
            "image_generation": [
                "画", "绘图", "插画", "海报", "头像", "生成图片", "生成一张", "画一张",
                "画个", "来一张图", "封面图", "图标", "logo", "image", "draw", "poster",
            ],
            # 图片理解(2026-09-09 全模态深度适配):说"看看/识别这张图"时触发视觉分析
            "vision_analyze": ["看看图", "识别图", "图片里", "图中", "这张图", "截图分析", "识图"],
            # 语音转文字(2026-09-09):说"录音转文字/听写"时触发本地 whisper 转写
            "audio_transcription": ["转文字", "转成文字", "听写", "转写", "语音识别", "录音转", "transcribe"],
            # 图片编辑(2026-09-09 深度适配二):说"改这张图/去水印"时编辑已有图
            "image_edit": ["改图", "修图", "去水印", "抠图", "换背景", "编辑图片", "图片编辑", "扩图", "局部重绘", "edit image", "retouch"],
            # 教育管理(2026-09-19):催费/欠费/学费/缴费/退费/账单 → edu 工具(internal token 调 api,身份来自聊天用户)
            "edu_list_students": ["学员", "学生名单", "学生列表", "花名册", "学员名单", "在读学生", "students"],
            "edu_list_arrears": ["欠费", "欠款", "未缴费", "欠缴", "催缴名单", "arrears"],
            "edu_list_fee_reminders": ["催费记录", "催缴记录", "提醒记录", "催费历史"],
            "edu_list_payment_records": ["缴费记录", "收款记录", "支付记录", "payment record"],
            "edu_payment_summary": ["缴费汇总", "收款汇总", "缴费统计", "学费统计", "收入统计", "营收"],
            "edu_list_refunds": ["退费记录", "退款记录", "refund list"],
            "edu_list_tuition_fees": ["学费", "学费单", "收费标准", "学费设置", "tuition"],
            "edu_my_bills": ["我的账单", "我的缴费", "查我的账单", "my bills"],
            "edu_send_fee_reminder": ["发催费", "催费", "催缴", "提醒缴费", "发提醒"],
            "edu_send_fee_reminder_batch": ["批量催费", "批量催缴", "批量提醒缴费", "一键催费"],
            "edu_create_payment_record": ["登记缴费", "缴费登记", "登记收款", "录入缴费", "记一笔缴费"],
            "edu_create_refund": ["办退费", "申请退费", "发起退费", "登记退费", "给学生退费"],
            "edu_approve_refund": ["批准退费", "同意退费", "通过退费", "审批退费"],
            "edu_reject_refund": ["驳回退费", "拒绝退费", "否决退费"],
            # 本站操控(2026-09-20 AI 全量操控桥接):intent 判 needs_tool 时的关键词兜底,
            # 与 _UI_INTENT_PATTERNS 正则预路由互补(正则走"强信号",这里走"弱信号 top3")
            "web_ui_describe": ["可操控", "能操作什么", "有哪些按钮", "页面能力", "ui describe"],
            "web_ui_read": ["看看页面", "当前页面", "页面状态", "页面上显示", "read page"],
            "web_ui_navigate": ["打开页面", "跳转到", "切到", "进入页面", "带我到"],
            "web_ui_click": ["点击按钮", "按下按钮", "点一下", "click button"],
            "web_ui_fill": ["填写", "填入", "输入框", "填表单", "fill form", "填一下"],
            "web_ui_submit": ["提交表单", "保存表单", "提交这个表单", "submit form"],
            "web_ui_invoke": ["切换模式", "打开面板", "关闭面板", "新建会话", "命令面板"],
            "api_endpoints_search": ["接口", "端点", "endpoint", "调用api", "后端接口", "api"],
        }

    # =========================================================================
    # 公共 API
    # =========================================================================

    async def chat(
        self,
        user_input: str,
        session_id: str | None = None,
        model: str | None = None,
        allowed_tools: list[str] | None = None,
        max_iterations: int = 3,
        user_id: str | None = None,
        user_role: int = 0,
        system_prompt: str | None = None,
        skip_intent: bool = False,
        on_event: Callable[[str, dict[str, Any]], Awaitable[None]] | None = None,
        on_token: Callable[[str], Awaitable[None]] | None = None,
        strict_tool_use: bool = False,
        fallback_models: list[str] | None = None,
        allow_auto_fallback: bool = True,
        persist_user_message: bool = True,
        kind_guard_prompt: str | None = None,
        chain_budget_seconds: float | None = None,
        fallback_attempt_timeout_seconds: float | None = None,
    ) -> ConversationResult:
        """完整对话流程:intent → tool select → LLM → tool exec → response。

        Args:
            user_input: 用户输入。
            session_id: 会话 ID(为空则新建)。
            model: 模型名称(空用默认)。
            allowed_tools: 允许的工具列表(空则尝试自动选择)。
            max_iterations: tool loop 最大迭代次数。
            system_prompt: 额外人格提示词（总管端点用；普通对话为空，不改变既有行为）。
            skip_intent: 跳过意图分类那次独立 LLM 往返（2026-12-03）。
                只对「工具面已由调用方固定」（allowed_tools 非空）的端点安全：
                意图分类的全部输出只进 trace 和 allowed_tools 为空时的工具猜测分支，
                固定工具面下它不改变任何执行分支，却要白等一次完整 LLM 往返
                （实测上游限流时 15.9s）。默认 False，普通对话行为一字不变。
            on_event: 阶段事件回调（2026-12-03 流式打磨）。默认 None ⇒ 一个事件都不产，
                既有调用方与断言零行为变化。传入时会在工具调用前后与摘要前发
                ("stage", {...})，用于 SSE 通道让用户看到"正在做什么"。
            on_token: 逐字回调（2026-12-03）。默认 None ⇒ 仍走 complete()，
                行为一字不变。传入时摘要腿改走 astream() 逐块推送；只影响
                "产出给用户看的文本"的那一次 LLM 调用，工具决策轮不动。
            strict_tool_use: 总管等强工具场景。模型没调工具却声称正在查/已生成时，
                追加一次提醒并把下一轮 tool_choice 锁为 required（每轮对话最多一次）。
            fallback_models: 总管主模型调用异常/空回包时的显式降级候选（按序尝试）。
                只替换 LLM 调用，不重放已执行的工具；为空时保持原有切 auto 路由行为。
            allow_auto_fallback: 主模型失败且没传 fallback_models 时，是否仍回落
                `auto` 并启用网关内置 FallbackRouter。默认 True（历史行为）；ImBridge
                等外层已有显式候选链的调用方传 False：失败立即返回 error，交外层换
                下一个候选，避免在网关里串行白试一堆无关模型（2026-12-23 修复
                ClawBot 总管 30s 外层超时拖穿）。
            persist_user_message: 是否把本轮用户消息写入会话记忆。默认 True；
                ImBridge 外层按候选链重试同一句话时仅首个候选写一次（2026-12-23 修），
                避免失败重试把同一条用户消息重复写进历史。
            kind_guard_prompt: 交付物类型护栏使用的用户原话。默认 None ⇒ 用 user_input；
                总管交付物补产轮的 user_input 是带工具说明的合成提示词（可能同时出现
                多个类型词），必须显式传回原始用户任务，否则会误判用户要求的交付类型。

        Returns:
            ConversationResult 包含完整 trace + 最终回复。
        """
        start = time.monotonic()
        # 降级链总预算按整次对话共享（而非每次 LLM 调用重新计时）：总管一次请求常要
        # 「工具轮 + 总结轮」两次模型调用，旧实现每轮各自再给 180 秒，外层 240 秒硬超时
        # 会在第二轮降级途中把整个请求取消成 504，已执行的工具回执全丢。共享一个起点后，
        # 预算耗尽会收口成如实说明 + 工具回执，保证总耗时始终早于外层 240 秒。
        # 2027-01-02：后台告警自动处置没有 HTTP 180 秒上限，允许调用方显式给更长预算；
        # 实测 OpenRouter 免费档多轮工具排查每次约 20 秒，沿用 170 秒会在第 6 轮被截断。
        _chain_budget = (
            float(chain_budget_seconds)
            if chain_budget_seconds is not None and float(chain_budget_seconds) > 0
            else _model_chain_budget_seconds()
        )
        model_chain_deadline = start + _chain_budget
        # 等价替代弃用的 datetime.utcnow()（naive UTC 语义不变，2026-09-19 技术债清理）
        sid = session_id or f"conv-{int(datetime.now(UTC).replace(tzinfo=None).timestamp())}"
        # AIS-032:HTTP 路由传入的已认证主体是唯一身份来源。session_id 只是会话键:
        #   · 复合键首段与主体不符 ⇒ 拒绝(冒用他人 `{victim}:{session}`);
        #   · 其余情况记忆读写按主体命名空间隔离(memory_store.scope_user_id)。
        requester_id = (user_id or "").strip()
        if requester_id and ":" in sid:
            head = sid.split(":", 1)[0].strip()
            if head and head != requester_id:
                raise SessionOwnershipError("session_id 不属于当前用户")
        # 未显式传主体的进程内旧路径才回落到 session_id 解析(保持既有测试/兼容)。
        effective_user_id = requester_id or _resolve_user_id(sid)
        memory_user_id = memory_store.scope_user_id(sid, requester_id)
        trace: list[dict[str, Any]] = []
        # Z28 格 2:段账的**登记处**改吃 stage_telemetry 单源(段清单/结论词表/结论行/
        # metrics 全在那一处落册);trace 的出参形状与数值口径一字未改。
        # 循环段(llm_call / tool_execute)按器物在册的「一格一读数」只登记首轮并落一条
        # [stage_result] 行,后续轮复用同一份投影取整 ⇒ 逐轮明细留在 trace,不补发第二行。
        stages = StageRecorder("conversation_run")
        seen_stages: set[str] = set()

        def _stage_ms(
            node: str, result: str, elapsed: float | None, count: int | None, detail: str | None = None,
        ) -> float | None:
            """段落册唯一出口:耗时读数一律取器物投影(本文件不复算 round)。"""
            if node not in seen_stages:
                seen_stages.add(node)
                settled = stages.record(
                    node, result, duration_ms=elapsed, count=count, detail=detail,
                )
            else:
                settled = StageRecord(
                    stage=node, result=result, duration_ms=elapsed, count=count, detail=detail,
                )
            projected: float | None = settled.as_dict()["duration_ms"]
            return projected

        iterations = 0
        tool_calls: list[ToolCallRecord] = []
        stub = False
        intent = IntentResult(intent="other", confidence=0.0)
        used_model = model or "default"
        active_model = model
        final_response = ""

        async def _complete_with_auto(
            call_messages: list[dict[str, Any]],
            call_kwargs: dict[str, Any],
            *,
            deadline_override: float | None = None,
        ) -> dict[str, Any]:
            """主对话模型调用：有总管降级链时逐级换模型；无链保持原切 auto 路由行为。"""
            nonlocal active_model
            chain_enabled = bool(fallback_models)
            skip_gateway_fallback = chain_enabled or not allow_auto_fallback
            chain_deadline = (
                min(model_chain_deadline, deadline_override)
                if chain_enabled and deadline_override is not None
                else (model_chain_deadline if chain_enabled else 0.0)
            )
            needs_tools = bool(call_kwargs.get("tools"))
            attempt_timeout_override = (
                float(fallback_attempt_timeout_seconds)
                if fallback_attempt_timeout_seconds is not None
                and float(fallback_attempt_timeout_seconds) > 0
                else None
            )

            def _mark_unhealthy(m: str) -> None:
                if chain_enabled:
                    from .master_model_tier import mark_master_model_unhealthy

                    mark_master_model_unhealthy(m)

            def _mark_healthy(m: str) -> None:
                if chain_enabled:
                    from .master_model_tier import mark_master_model_healthy

                    mark_master_model_healthy(m)

            def _unusable(payload: dict[str, Any]) -> bool:
                return bool(_result_unusable_reason(payload, needs_tools=needs_tools))

            async def _call_auto() -> dict[str, Any]:
                last: dict[str, Any] = {}
                # auto 路由也允许一次立即重试：上游通道抖动/空回包最常见，重试一次
                # 能救回大量瞬时失败；两次都失败才交给上层按工具回执或明确报错收口。
                for _attempt in range(2):
                    try:
                        last = await _complete_with_auto_timeout(
                            call_messages, call_kwargs
                        )
                    except Exception as exc:  # noqa: BLE001 -- 兜底失败也返回 error 形状
                        last = {
                            "error": True,
                            "error_message": f"{type(exc).__name__}: {exc}",
                        }
                        continue
                    reason = _result_unusable_reason(last, needs_tools=needs_tools)
                    if not reason:
                        return last
                    if is_relay_error_body(str(last.get("content") or "")):
                        last = {**last, "content": ""}
                    if not last.get("error"):
                        last = {
                            **last,
                            "error": True,
                            "error_message": reason or "模型返回空回包",
                        }
                return last

            async def _call_fallback() -> dict[str, Any]:
                """主模型异常/超时/工具降级后的降级：有显式候选链按序换模型，否则切 auto。"""
                nonlocal active_model
                chain = [
                    str(m).strip() for m in (fallback_models or []) if str(m).strip()
                ]
                if not chain:
                    if not allow_auto_fallback:
                        return {
                            "error": True,
                            "error_message": "主模型调用失败（外层显式候选链接手）",
                        }
                    active_model = "auto"
                    return await _call_auto()
                last: dict[str, Any] = {}
                for candidate in chain:
                    if candidate == active_model:
                        continue
                    remaining = chain_deadline - time.monotonic()
                    if remaining <= 1.0:
                        last = {
                            "error": True,
                            "error_message": "降级候选总预算已用尽",
                        }
                        break
                    attempt_timeout = (
                        attempt_timeout_override
                        if attempt_timeout_override is not None
                        else _model_fallback_attempt_timeout_seconds()
                    )
                    # 剩余总预算比单次上限还短时，这次超时是被整链预算截断的，
                    # 不能拿它给模型记健康黑账（否则健康候选会被误冷却 90 秒）。
                    budget_limited = remaining < attempt_timeout - 0.01
                    try:
                        fb = await asyncio.wait_for(
                            llm_gateway.complete(
                                call_messages,
                                model=candidate,
                                _skip_fallback=True,
                                **call_kwargs,
                            ),
                            timeout=min(attempt_timeout, remaining),
                        )
                    except Exception as exc:  # noqa: BLE001 -- 继续试下一个候选
                        logger.warning(
                            "对话降级候选 %s 超时/失败: %s",
                            candidate,
                            str(exc)[:160],
                        )
                        if not budget_limited:
                            _mark_unhealthy(candidate)
                        last = {
                            "error": True,
                            "error_message": f"{type(exc).__name__}: {exc}",
                        }
                        continue
                    if not isinstance(fb, dict):
                        _mark_unhealthy(candidate)
                        last = {"error": True, "error_message": "模型返回非对象回包"}
                        continue
                    if not _unusable(fb):
                        _mark_healthy(candidate)
                        active_model = candidate
                        logger.info("对话主模型降级成功: %s", candidate)
                        return fb
                    _mark_unhealthy(candidate)
                    if fb.get("error"):
                        last = fb
                        if is_relay_error_body(str(last.get("content") or "")):
                            last = {**last, "content": ""}
                    else:
                        last = {
                            **fb,
                            **(
                                {"content": ""}
                                if is_relay_error_body(str(fb.get("content") or ""))
                                else {}
                            ),
                            "error": True,
                            "error_message": _result_unusable_reason(
                                fb, needs_tools=needs_tools
                            )
                            or "模型返回空回包或工具降级",
                        }
                if not last:
                    last = {"error": True, "error_message": "主模型与降级候选均失败"}
                return last

            primary_retry_used = False

            async def _retry_primary_once(attempt_timeout: float) -> dict[str, Any] | None:
                """主模型超时/并发抖动时原地重试一次，避免直接切到慢候选或把主模型冷却。"""
                nonlocal primary_retry_used
                if primary_retry_used:
                    return None
                remaining = chain_deadline - time.monotonic()
                if remaining <= 5.0:
                    return None
                primary_retry_used = True
                await asyncio.sleep(min(2.0, max(0.0, remaining - 2.0)))
                remaining = chain_deadline - time.monotonic()
                if remaining <= 2.0:
                    return None
                retry_timeout = min(attempt_timeout, remaining - 1.0)
                try:
                    retried = await asyncio.wait_for(
                        llm_gateway.complete(
                            call_messages,
                            model=active_model,
                            _skip_fallback=True,
                            **call_kwargs,
                        ),
                        timeout=retry_timeout,
                    )
                except Exception as exc:  # noqa: BLE001 -- 重试失败交给后续降级链
                    logger.warning(
                        "对话主模型 %s 原地重试仍失败: %s",
                        active_model,
                        str(exc)[:160],
                    )
                    return None
                if isinstance(retried, dict) and not _unusable(retried):
                    _mark_healthy(active_model)
                    logger.info("对话主模型原地重试成功: %s", active_model)
                    return retried
                return None

            is_auto = not active_model or str(active_model).strip().lower() == "auto"
            if is_auto:
                active_model = "auto"
                return await _call_auto()
            primary_budget_limited = False
            attempt_timeout = _model_attempt_timeout_seconds()
            if attempt_timeout_override is not None:
                attempt_timeout = max(attempt_timeout, attempt_timeout_override)
            try:
                if skip_gateway_fallback:
                    attempt_timeout = _model_attempt_timeout_seconds()
                    if attempt_timeout_override is not None:
                        attempt_timeout = max(attempt_timeout, attempt_timeout_override)
                    if chain_enabled:
                        remaining = chain_deadline - time.monotonic()
                        if remaining <= 1.0:
                            raise TimeoutError("总管模型总预算已用尽")
                        primary_budget_limited = remaining < attempt_timeout - 0.01
                        attempt_timeout = min(attempt_timeout, remaining)
                    # 外层已有总管显式降级链（或调用方显式禁用 auto 兜底），必须关掉
                    # llm_gateway 内置 FallbackRouter，否则一个坏模型会先在网关里按默认链
                    # 串行试遍无关模型（实测白烧几十秒），再回到本层重复降级。
                    result = await asyncio.wait_for(
                        llm_gateway.complete(
                            call_messages,
                            model=active_model,
                            _skip_fallback=True,
                            **call_kwargs,
                        ),
                        timeout=attempt_timeout,
                    )
                else:
                    # 2026-12-21 实测:显式点选模型时 chain_enabled=False,此前这里裸等
                    # llm_gateway.complete 无超时,上游挂住会把一次对话永久吊死。统一套单次
                    # 尝试超时,超时后交上层明确降级/报错,不再无限等。
                    result = await asyncio.wait_for(
                        llm_gateway.complete(
                            call_messages, model=active_model, **call_kwargs
                        ),
                        timeout=attempt_timeout,
                    )
            except Exception as exc:
                logger.warning(
                    "对话主模型 %s 调用异常/超时，切换降级候选重试: %s",
                    active_model,
                    str(exc)[:200],
                )
                if chain_enabled and not primary_budget_limited:
                    exc_text = f"{type(exc).__name__}: {exc}"
                    is_timeout = isinstance(exc, (asyncio.TimeoutError, TimeoutError))
                    # 2026-12-23: 超时已经白等满一次 attempt_timeout（默认 140 秒），
                    # 链预算只剩零头；再原地重试同一个模型只会把剩余预算烧光，让降级
                    # 候选连试的机会都没有（实测主模型 140 秒超时后又重试，整链 170 秒
                    # 用尽 → 用户等近 3 分钟空手而归）。超时直接进降级链；只有非超时的
                    # 瞬时失败（并发 429 / 502 等）才原地重试一次。
                    if not is_timeout and _is_transient_model_failure_text(exc_text):
                        retried = await _retry_primary_once(attempt_timeout)
                        if retried is not None:
                            return retried
                if not primary_budget_limited:
                    _mark_unhealthy(active_model)
                fallback = await _call_fallback()
                if fallback.get("error") or _reply_is_empty(fallback):
                    return {
                        **fallback,
                        "error": True,
                        "error_message": str(
                            fallback.get("error_message")
                            or fallback.get("error")
                            or "模型返回空回包"
                        ),
                    }
                return fallback
            if _unusable(result) and not is_auto:
                logger.warning(
                    "对话主模型 %s 调用失败/空回包/工具降级，切换降级候选重试: %s",
                    active_model,
                    str(
                        result.get("error_message")
                        or result.get("error")
                        or "tool degraded / empty reply"
                    )[:200],
                )
                if chain_enabled and not primary_budget_limited:
                    failure_text = str(
                        result.get("error_message")
                        or result.get("error")
                        or ""
                    )
                    if _is_transient_model_failure_text(failure_text):
                        retried = await _retry_primary_once(attempt_timeout)
                        if retried is not None:
                            return retried
                _mark_unhealthy(active_model)
                fallback = await _call_fallback()
                if fallback.get("error") or _reply_is_empty(fallback):
                    return {
                        **fallback,
                        "error": True,
                        "error_message": str(
                            fallback.get("error_message")
                            or fallback.get("error")
                            or "模型返回空回包"
                        ),
                    }
                return fallback
            _mark_healthy(active_model)
            if is_auto and not result.get("error") and _reply_is_empty(result):
                # 本来就是 auto 路由且返回空包：显式标错，交上层走工具回执或明确报错。
                return {**result, "error": True, "error_message": "模型返回空回包"}
            return result
        # G-815969(2026-10-31)「已到达本进程的半截回答必须显式落库」——三条**显式**
        # 本地状态,不是猜测,也不是从 memory_store 反查(反查要读库,取消路径不该再
        # 发查询):
        # - arrived_text:本轮 answer 文本(LLM 真实返回过的 content)。只有它进快照,
        #   意图分类轮的 JSON、工具结果都不进 —— 语义就是"用户可能已经看到的回答文本"。
        # - assistant_written:第 6 步正常路径落库成功后置 True。它是那条记录**唯一**的
        #   写入点,所以 False 严格等价于"成功路径没写过这条 assistant",finally 支路
        #   据此补写,不可能与成功路径重复写同一条。
        # - interrupted:只在 except asyncio.CancelledError 里置 True。取消语义原样
        #   不变(照样 raise),但编排异常([对话编排失败])不会误触发补写。
        arrived_text = ""
        assistant_written = False
        interrupted = False

        try:
            # 1. 写入用户消息到记忆（外层候选链重试时仅首个候选写一次）
            if persist_user_message:
                try:
                    await memory_store.add(sid, "user", user_input, user_id=memory_user_id)
                except Exception as e:
                    logger.warning("memory_store.add user 消息失败: %s", e)

            # 2. 意图分类
            # skip_intent:工具面已由调用方固定时,这次独立 LLM 往返回答不进任何分支 ⇒ 不跑。
            # 只把 trace 的 detail 记成 skipped,让"为什么没有这一段"在账上可读,不是缺失。
            intent_clock = stages.clock()
            intent_ms: float | None
            if skip_intent:
                intent = IntentResult(intent="other", confidence=1.0)
                intent_ms = 0.0
            else:
                intent = await self._classify_intent(user_input, model=model)
                intent_ms = intent_clock.elapsed_ms()
            trace.append({
                "node": "intent_classify",
                "duration_ms": _stage_ms(
                    "intent_classify", "ok", intent_ms, 0 if skip_intent else 1,
                    (
                        "skipped(allowed_tools 已固定,意图不参与分支)"
                        if skip_intent
                        else f"intent={intent.intent} needs_tool={intent.needs_tool}"
                    ),
                ),
                "intent": intent.intent,
                "needs_tool": intent.needs_tool,
                "skipped": skip_intent,
            })

            # 3. 工具选择
            tool_select_clock = stages.clock()
            tools: list[dict[str, Any]] = []
            media_tools: list[str] = []
            web_tools: list[str] = []
            edu_tools: list[str] = []
            app_tools: list[str] = []
            finance_tools: list[str] = []
            if allowed_tools is not None:
                tools = self._filter_tools(allowed_tools)
            elif intent.needs_tool and intent.suggested_tools:
                tools = self._filter_tools(intent.suggested_tools)
            elif intent.needs_tool:
                # 关键词 fallback
                guessed = self._keyword_tool_select(user_input)
                tools = self._filter_tools(guessed)
            else:
                # 全模态自动路由(2026-09-08):intent 未判 needs_tool 但媒体强信号命中
                # → 直接注入对应媒体工具(自动切换多模态调用)
                media_tools = self._media_intent_tools(user_input)
                # Firecrawl web 自动路由(2026-09-09 极致融合补齐):URL 抓取/整站/结构化意图
                web_tools = self._web_intent_tools(user_input)
                # 教育管理自动路由(2026-09-19):催费/欠费/缴费/退费/账单强信号
                edu_tools = self._edu_intent_tools(user_input)
                # 本站操控自动路由(2026-09-20):"帮我操作这个程序"类强信号
                app_tools = self._app_control_intent_tools(user_input, effective_user_id)
                # 财务部自动路由(RP-46):一键代账/一键报税类强信号
                finance_tools = self._finance_intent_tools(user_input)
                if media_tools or web_tools or edu_tools or app_tools or finance_tools:
                    tools = self._filter_tools(
                        media_tools + web_tools + edu_tools + app_tools + finance_tools
                    )
            # intent 已选工具时补并媒体/web/edu/操控/财务 预路由命中项(去重),防 LLM 分类漏判
            if allowed_tools is None and not (
                media_tools or web_tools or edu_tools or app_tools or finance_tools
            ):
                media_tools = self._media_intent_tools(user_input)
                web_tools = self._web_intent_tools(user_input)
                edu_tools = self._edu_intent_tools(user_input)
                app_tools = self._app_control_intent_tools(user_input, effective_user_id)
                finance_tools = self._finance_intent_tools(user_input)
                existing = {t.get("function", {}).get("name") for t in tools}
                extra = [
                    m for m in media_tools + web_tools + edu_tools + app_tools + finance_tools
                    if m not in existing
                ]
                if extra:
                    tools.extend(self._filter_tools(extra))
            trace.append({
                "node": "tool_select",
                "duration_ms": _stage_ms(
                    "tool_select", "ok" if tools else "empty", tool_select_clock.elapsed_ms(),
                    len(tools),
                ),
                "tool_count": len(tools),
                "tool_names": [t.get("function", {}).get("name") for t in tools],
                **({"media_routed": media_tools} if media_tools else {}),
                **({"web_routed": web_tools} if web_tools else {}),
                **({"edu_routed": edu_tools} if edu_tools else {}),
                **({"app_control_routed": app_tools} if app_tools else {}),
                **({"finance_routed": finance_tools} if finance_tools else {}),
            })

            # 4. 加载历史上下文
            history = await memory_store.get(sid, limit=20, user_id=memory_user_id)
            messages: list[dict[str, Any]] = []
            # 人格提示词必须排在工具规范/画像之前：它是“谁在说话”，后者是“怎么说”。
            # 空串/纯空白不注入，避免普通聊天多一条空 system 打乱缓存前缀。
            if system_prompt and system_prompt.strip():
                messages.append({"role": "system", "content": system_prompt.strip()})
            # 工具结果诚实报告指令:防止 LLM 在 tool 失败时幻觉"已完成"
            if tools:
                guidance = (
                    "你是一个能调用工具的 AI 助手。调用工具后,务必检查返回结果中的 ok 字段:\n"
                    "- ok=true:工具执行成功,可以告诉用户已完成\n"
                    "- ok=false:工具执行失败,先看 errorCode/message。若是 create_artifact 的"
                    "标题/内容/结构校验类错误（DELIVERY_IDENTITY_MISMATCH、"
                    "DELIVERY_CHECKLIST_MISSING、DELIVERY_STRUCTURE_INVALID），属于可修正的"
                    "参数问题，必须按提示修正标题/正文/结构后立即重试 create_artifact，不要"
                    "先向用户报失败；其他错误或重试后仍失败时，必须如实告知用户失败原因"
                    "(包括 errorCode/error 字段),"
                    "禁止声称已完成或成功\n"
                    "常见失败场景:TARGET_NOT_CONNECTED(浏览器扩展/桌面端/Web 前端未连接)、"
                    "TIMEOUT(执行超时)、"
                    "SELECTOR_NOT_FOUND(元素未找到)。遇到这些错误时,引导用户检查对应端是否已启动。"
                )
                # 媒体工具在场 → 追加 Markdown 渲染规范(图/音/视频对话即所得)
                _media_set = set(_MEDIA_INTENT_PATTERNS)
                if any(t.get("function", {}).get("name") in _media_set for t in tools):
                    guidance += "\n\n" + _MEDIA_RENDER_PROMPT + "\n\n" + _MEDIA_CHAIN_PROMPT
                # 网页工具在场 → 追加网页内容呈现规范(2026-09-09 极致融合补齐)
                _web_set = set(_WEB_INTENT_PATTERNS)
                if any(t.get("function", {}).get("name") in _web_set for t in tools):
                    guidance += "\n\n" + _WEB_RENDER_PROMPT
                # 教育管理工具在场 → 追加 edu 使用规范(2026-09-19:写操作二次确认+金额单位元)
                _edu_set = set(_EDU_INTENT_PATTERNS)
                if any(t.get("function", {}).get("name") in _edu_set for t in tools):
                    guidance += "\n\n" + _EDU_RENDER_PROMPT
                # 本站操控工具在场 → 追加"先探后动 + 未核对不得声称已提交"规范(2026-09-20)
                _app_set = set(_UI_INTENT_PATTERNS) | set(_API_ENTRY_TOOLS)
                if any(t.get("function", {}).get("name") in _app_set for t in tools):
                    guidance += "\n\n" + _UI_RENDER_PROMPT
                # 财务部插件在场 → 追加代账/报税分阶段推进与草案红线规范(RP-46,2026-11-12)
                _finance_set = set(_FINANCE_INTENT_PATTERNS)
                if any(t.get("function", {}).get("name") in _finance_set for t in tools):
                    guidance += "\n\n" + _FINANCE_RENDER_PROMPT
                messages.append({"role": "system", "content": guidance})
            # P0:用户画像 + 跨会话记忆注入(孤岛能力打通,与 v2 的 L1-1 记忆闭环一致;
            # 失败/拿不到 user_id 均降级不阻塞对话)
            try:
                user_id = effective_user_id
                if not user_id:
                    logger.debug(
                        "conversation 未解析到 user_id,跳过画像/长期记忆注入(sid=%s)", sid
                    )
                else:
                    parts: list[str] = []
                    try:
                        from .user_profile import user_profile_builder

                        profile_snippet = user_profile_builder.build_system_prompt_snippet(user_id)
                        if profile_snippet:
                            parts.append(profile_snippet)
                    except Exception as e:
                        logger.warning(
                            "user_profile.build_system_prompt_snippet 失败(降级,不阻塞): %s", e
                        )
                    try:
                        from .memory_service import memory_service as _memory_svc

                        memory_ctx = await _memory_svc.load_context_for_conversation(
                            user_id=user_id,
                            session_id=sid,
                        )
                        if memory_ctx:
                            parts.append(memory_ctx)
                    except Exception as e:
                        logger.warning(
                            "memory_service.load_context_for_conversation 失败(降级,不阻塞): %s", e
                        )
                    if parts:
                        snippet = "\n\n".join(parts)
                        if messages and messages[0].get("role") == "system":
                            existing = messages[0].get("content", "")
                            messages[0]["content"] = (
                                f"{existing}\n\n{snippet}" if existing else snippet
                            )
                        else:
                            messages.insert(0, {"role": "system", "content": snippet})
            except Exception as e:
                logger.warning("conversation 画像/记忆注入失败(降级,不阻塞): %s", e)
            for m in history[:-1]:  # 排除最后一条刚加入的 user
                role = m.get("role")
                content = m.get("content", "")
                if role in ("user", "assistant") and content:
                    messages.append({"role": role, "content": content})
            messages.append({"role": "user", "content": user_input})

            # 5. Tool loop
            forced_tool_choice: Any = None
            zero_tool_retries = 0
            visible_tool_names = _visible_tool_names(tools)
            artifact_delivery = (
                strict_tool_use
                and "create_artifact" in visible_tool_names
                and bool(_ARTIFACT_DELIVERY_RE.search(user_input or ""))
            )
            if (
                artifact_delivery
                and _ARTIFACT_DIRECT_ONLY_RE.search(user_input or "")
                and not _ARTIFACT_NEEDS_SOURCE_QUERY_RE.search(user_input or "")
            ):
                create_tool = next(
                    (
                        tool
                        for tool in tools
                        if str(
                            (tool.get("function") or {}).get("name")
                            or tool.get("name")
                            or ""
                        ).strip()
                        == "create_artifact"
                    ),
                    None,
                )
                if create_tool is not None:
                    tools = [create_tool]
                    visible_tool_names = {"create_artifact"}
                    forced_tool_choice = "required"
            artifact_kind_hint = _artifact_kind_hint(user_input or "")
            artifact_steered = False
            artifact_text_retry = 0
            artifact_source_auto_done = False
            artifact_completed_call: Any = None
            precheck_delete_intent = (
                strict_tool_use
                and "agent_registry" in visible_tool_names
                and bool(_PRECHECK_DELETE_RE.search(user_input or ""))
            )
            precheck_delete_steered = False
            precheck_delete_auto_done = False
            agent_inspect_intent = (
                strict_tool_use
                and "agent_registry" in visible_tool_names
                and bool(
                    _AGENT_VERSIONS_RE.search(user_input or "")
                    or _AGENT_CONFIG_QUERY_RE.search(user_input or "")
                )
            )
            agent_inspect_needs_versions = bool(
                _AGENT_VERSIONS_RE.search(user_input or "")
            )
            agent_inspect_auto_done = False
            delete_agent_intent = (
                strict_tool_use
                and "agent_registry" in visible_tool_names
                and not precheck_delete_intent
                and not _AGENT_INVENTORY_QUERY_RE.search(user_input or "")
                and bool(_DELETE_AGENT_REQUEST_RE.search(user_input or ""))
            )
            delete_agent_target = (
                _named_delete_target(user_input) if delete_agent_intent else None
            )
            delete_agent_auto_checked = False
            agent_inventory_intent = (
                strict_tool_use
                and "agent_registry" in visible_tool_names
                and not artifact_delivery
                and not delete_agent_intent
                and not precheck_delete_intent
                and not agent_inspect_intent
                and bool(_AGENT_INVENTORY_QUERY_RE.search(user_input or ""))
            )
            agent_inventory_auto_done = False
            schedule_list_intent = (
                strict_tool_use
                and "master_schedule" in visible_tool_names
                and not artifact_delivery
                and not _SCHEDULE_MUTATION_RE.search(user_input or "")
                and bool(_SCHEDULE_LIST_QUERY_RE.search(user_input or ""))
            )
            schedule_list_auto_done = False
            prior_tool_signatures: set[tuple[str, str]] = set()
            # 同参只读调用去重缓存：只在本次 chat() 请求内有效（跨请求不复用，避免脏读）
            readonly_result_cache: dict[
                tuple[str, str], tuple[dict[str, Any], float]
            ] = {}
            # 整轮全是重复只读调用时，下一轮不再给模型工具，只让它用已有回执收口
            suppress_tools_for_conclusion = False
            for it in range(max_iterations):
                iterations = it + 1
                if agent_inventory_intent and not agent_inventory_auto_done:
                    agent_inventory_auto_done = True
                    inventory_result = await _auto_run_agent_registry(
                        messages,
                        tool_calls,
                        trace,
                        {"action": "list"},
                        user_id=user_id,
                        session_id=sid,
                        user_role=user_role,
                        call_id=f"auto_inventory_{it}_{len(tool_calls)}",
                        stage_ms=_stage_ms,
                    )
                    if inventory_result.get("ok"):
                        messages.append({
                            "role": "user",
                            "content": (
                                "已自动调用 agent_registry.list 取得你名下智能体的真实清单"
                                "（见上一条工具消息）。请直接用中文回答用户：总数、启用数、"
                                "停用数，并列出至少 3 个智能体的名称和用途；只统计回执中归属"
                                "用户名下的智能体，不要把系统内置智能体算进来；不要编造，"
                                "不要再调用任何工具。"
                            ),
                        })
                        suppress_tools_for_conclusion = True
                if schedule_list_intent and not schedule_list_auto_done:
                    schedule_list_auto_done = True
                    schedule_result = await _auto_run_agent_registry(
                        messages,
                        tool_calls,
                        trace,
                        {"action": "list"},
                        user_id=user_id,
                        session_id=sid,
                        user_role=user_role,
                        call_id=f"auto_schedule_{it}_{len(tool_calls)}",
                        stage_ms=_stage_ms,
                        tool_name="master_schedule",
                    )
                    if schedule_result.get("ok"):
                        messages.append({
                            "role": "user",
                            "content": (
                                "已自动调用 master_schedule.list 取得当前用户的真实定时任务"
                                "清单（见上一条工具消息）。请直接用中文逐条告诉用户：任务"
                                "标题或提醒内容、触发时间或间隔、启用还是停用；回执为空就"
                                "直说当前没有定时任务，不要编造，不要再调用任何工具。"
                            ),
                        })
                        suppress_tools_for_conclusion = True
                llm_clock = stages.clock()
                call_kwargs: dict[str, Any] = {}
                if tools and not suppress_tools_for_conclusion:
                    call_kwargs["tools"] = tools
                    call_kwargs["tool_choice"] = forced_tool_choice or "auto"
                if on_token is None:
                    # 交付物已落盘 / 删除预检已自动完成 / 只读查询已成功：末轮只是
                    # 总结，给短预算；模型通道卡住时尽快用确定性中文摘要收口，不拖满 220 秒。
                    deadline_override: float | None = None
                    if artifact_completed_call is not None:
                        deadline_override = time.monotonic() + 20.0
                    elif (
                        precheck_delete_auto_done
                        or agent_inspect_auto_done
                        or agent_inventory_auto_done
                        or schedule_list_auto_done
                    ):
                        deadline_override = time.monotonic() + 30.0
                    elif (
                        strict_tool_use
                        and not artifact_delivery
                        and tool_calls
                        and all(
                            getattr(tc, "ok", False) and _is_read_only_tool_call(tc)
                            for tc in tool_calls
                        )
                    ):
                        # 2027-01-02：后台告警自动处置显式给了长链预算（480 秒）时，
                        # 不能套前台只读查询的 150 秒硬顶，否则第一轮工具刚跑完
                        # 第二轮总结就报「降级候选总预算已用尽」，8 轮排查永远走不完。
                        if _chain_budget > _model_chain_budget_seconds():
                            deadline_override = None
                        else:
                            deadline_override = _read_only_followup_deadline(start)
                    result = await _complete_with_auto(
                        messages,
                        call_kwargs,
                        deadline_override=deadline_override,
                    )
                else:
                    # 2026-12-03 流式打磨:逐字通道下每轮都走 astream —— 模型这一轮
                    # 说的话(过渡语或最终答案)边生成边交给前端,不用等整轮跑完。
                    result = await _stream_round(
                        messages,
                        active_model,
                        call_kwargs,
                        on_token,
                        fallback_models=fallback_models,
                        on_event=on_event,
                    )
                    if result.pop("_auto_fallback_used", False):
                        active_model = "auto"
                    elif "_fallback_model_used" in result:
                        active_model = str(
                            result.pop("_fallback_model_used") or active_model
                        )
                used_model = result.get("model", used_model)
                stub = result.get("stub", False) or stub

                # P0-7: LLM error 字段检查 — 不把 error 响应当正常回复
                if result.get("error"):
                    err_msg = result.get("error_message", "未知错误")
                    logger.warning(
                        "LLM 调用失败: %s, model=%s, iter=%d",
                        err_msg, used_model, iterations,
                    )
                    trace.append({
                        "node": "llm_call",
                        "iteration": iterations,
                        "duration_ms": _stage_ms(
                            "llm_call", "failed", llm_clock.elapsed_ms(), 0,
                            f"iter={iterations}: {err_msg}",
                        ),
                        "model": used_model,
                        "stub": stub,
                        "error": True,
                        "error_message": err_msg,
                    })
                    auto_read_fallback = _blocked_precheck_reply(
                        tool_calls
                    ) or _auto_read_conclusion(tool_calls)
                    final_response = (
                        _artifact_completion_summary(artifact_completed_call)
                        if artifact_completed_call is not None
                        else (
                            auto_read_fallback
                            or _tool_receipt_summary(tool_calls)
                            or f"[LLM 调用失败] {err_msg}"
                        )
                    )
                    break

                content = str(result.get("content", "") or "")
                tool_calls_raw = result.get("tool_calls") or []
                if not tool_calls_raw and content:
                    recovered_calls = _recover_text_tool_calls(content, tools)
                    if recovered_calls:
                        tool_calls_raw = recovered_calls
                        content = ""
                # G-815969:answer 文本已"到达本进程"⇒ 记入快照(取消时的唯一可落库
                # 内容)。刻意只记文本:工具在飞时不记任何工具载荷,半截 result 归
                # 第 5.3 回灌的终态路径处理(给工具写半截 result 会造出"调用无回复"
                # 的历史)。空 content 不覆盖快照 ⇒ arrived_text 始终是"最近一次真正
                # 到手的回答文本",从未拿到过文本时保持初始空串(零字符判据的来源)。
                if content:
                    arrived_text = content

                trace.append({
                    "node": "llm_call",
                    "iteration": iterations,
                    "duration_ms": _stage_ms(
                        "llm_call", "ok", llm_clock.elapsed_ms(), len(tool_calls_raw),
                        f"iter={iterations} stub={stub}",
                    ),
                    "model": used_model,
                    "stub": stub,
                    "tool_call_count": len(tool_calls_raw),
                })

                # 5.1 无 tool_call:最终回复
                if not tool_calls_raw:
                    if suppress_tools_for_conclusion:
                        final_response = (
                            content.strip()
                            or _blocked_precheck_reply(tool_calls)
                            or _auto_read_conclusion(tool_calls)
                            or _tool_receipt_summary(tool_calls)
                            or content
                        )
                        break
                    if (
                        strict_tool_use
                        and artifact_delivery
                        and it < max_iterations - 1
                        and artifact_text_retry < 1
                        and not any(
                            tc.tool == "create_artifact" and tc.ok for tc in tool_calls
                        )
                    ):
                        # 2026-12-23 实测(artifact-tool-pack-sheet 偶发失败): 模型拿到
                        # tool_pack 回执、也被提示过「请调用 create_artifact」,仍可能只回
                        # 一段文字总结就收尾,用户要的表格没落盘。用户明说要文件交付物
                        # 时这里强制再给一次机会: 下一轮必须调工具(required),直接点
                        # create_artifact。
                        artifact_text_retry += 1
                        forced_tool_choice = "required"
                        messages.append({"role": "assistant", "content": content})
                        last_failed_artifact = next(
                            (
                                tc
                                for tc in reversed(tool_calls)
                                if tc.tool == "create_artifact" and not tc.ok
                            ),
                            None,
                        )
                        failed_hint = ""
                        if last_failed_artifact is not None:
                            failed_code, failed_msg = _extract_tool_error(
                                last_failed_artifact.result
                            )
                            failed_hint = (
                                f"上一次 create_artifact 校验未通过（{failed_code}：{failed_msg}），"
                                "必须按该错误修正标题/正文/结构后重新调用，"
                            )
                        messages.append({
                            "role": "user",
                            "content": (
                                "用户要的是文件/表格/演示交付物，不是聊天文字。"
                                f"{failed_hint}"
                                "现在必须调用 create_artifact"
                                f"（kind=\"{artifact_kind_hint}\"）把内容落成产物，"
                                "标题严格沿用用户原话指定标题，正文逐项覆盖用户要求的"
                                "列名、行数、页数、章节和关键词；"
                                "不要再用文字作答，也不要再调只读查询工具。"
                            ),
                        })
                        continue
                    if delete_agent_intent and not delete_agent_auto_checked:
                        # 上一轮模型已经自己跑过删除前预检且拿到硬阻断结论，直接按服务端
                        # 结论收口，既不重复预检，也不让弱模型再反问或空转。
                        blocked_reply = _blocked_precheck_reply(tool_calls)
                        if blocked_reply:
                            delete_agent_auto_checked = True
                            final_response = blocked_reply
                            break
                    if (
                        delete_agent_intent
                        and delete_agent_target
                        and not delete_agent_auto_checked
                        and it < max_iterations - 1
                    ):
                        # 模型零工具就说「内置不能删/是否要预检」：不再把判断押在
                        # 模型自觉上，服务端直接代跑只读预检，把真实回执交给它收口。
                        delete_agent_auto_checked = True
                        precheck_result = await _auto_run_agent_registry(
                            messages,
                            tool_calls,
                            trace,
                            {"action": "precheck_delete", "displayName": delete_agent_target},
                            user_id=user_id,
                            session_id=sid,
                            user_role=user_role,
                            call_id=f"auto_precheck_{it}_{len(tool_calls)}",
                            stage_ms=_stage_ms,
                        )
                        precheck_delete_auto_done = bool(precheck_result.get("ok"))
                        precheck_data = (
                            precheck_result.get("data")
                            if isinstance(precheck_result.get("data"), dict)
                            else {}
                        )
                        blocked = bool(
                            precheck_data.get("protected")
                            or precheck_data.get("blocking")
                            or precheck_data.get("canDelete") is False
                        )
                        if blocked:
                            # 预检已给出硬阻断结论（内置保护/占用等），直接按服务端
                            # 回执收口，不再给弱模型反复调 precheck 或反问的机会。
                            final_response = _blocked_precheck_reply(tool_calls) or (
                                "删除前预检存在阻断项，不能继续删除；本次只做了预检，没有执行删除或审批。"
                            )
                            break
                        forced_tool_choice = None
                        messages.append({
                            "role": "user",
                            "content": (
                                "删除前只读预检已由服务端自动完成，完整回执见上一条工具消息。"
                                "不要再询问是否预检；请直接用中文如实告诉用户预检结果，"
                                "以及这次只做了预检没有执行删除。"
                            ),
                        })
                        continue
                    if (
                        strict_tool_use
                        and tools
                        and zero_tool_retries < 2
                        and not precheck_delete_auto_done
                        and it < max_iterations - 1
                        and (
                            _ZERO_TOOL_PENDING_RE.search(content or "")
                            or _looks_like_unparsed_tool_call(content or "", tools)
                            or delete_agent_intent
                            or (
                                not tool_calls
                                and (
                                    _ZERO_TOOL_CLAIM_RE.search(content or "")
                                    or _OPERATIONAL_REQUEST_RE.search(user_input or "")
                                )
                            )
                        )
                    ):
                        zero_tool_retries += 1
                        forced_tool_choice = "required"
                        messages.append({"role": "assistant", "content": content})
                        messages.append({
                            "role": "user",
                            "content": (
                                "上一轮没有产生可执行的工具调用（只有文字或格式不完整的 JSON）。"
                                "不要用文字模拟工具调用或声称已完成；请改用原生工具调用重新提交"
                                "完整参数，拿到工具回执后再总结，不要先写解释。"
                            ),
                        })
                        continue
                    final_response = (
                        content.strip()
                        or _blocked_precheck_reply(tool_calls)
                        or _auto_read_conclusion(tool_calls)
                        or _tool_receipt_summary(tool_calls)
                        or content
                    )
                    if precheck_delete_auto_done and (
                        not final_response.strip()
                        or _PRECHECK_REASK_RE.search(final_response)
                    ):
                        final_response = (
                            _blocked_precheck_reply(tool_calls)
                            or _tool_receipt_summary(tool_calls)
                            or final_response
                        )
                    break

                # 纠正空转的 required 只作用一轮：真实工具调用已经产生，后续轮次恢复
                # auto，让模型能按需要收口总结，而不是被逼着一轮轮继续调工具。
                forced_tool_choice = None

                # 5.2 把 assistant 消息(含 tool_calls)加入上下文
                messages.append({
                    "role": "assistant",
                    "content": content,
                    "tool_calls": tool_calls_raw,
                })

                # 5.3 解析并执行 tool_calls —— P1-2:同轮独立工具并行执行(无依赖假设)
                # 结果回灌顺序必须与 tool_calls_raw 顺序一致(LLM 依赖顺序结构),仅执行并发;
                # 单工具失败不整体中断,失败项独立标注(见下方回灌错误处理)。
                parsed_calls: list[tuple[dict[str, Any], str, dict[str, Any]]] = []
                for tc in tool_calls_raw:
                    if not isinstance(tc, dict):
                        continue
                    fn = tc.get("function") or {}
                    tool_name = fn.get("name", "")
                    raw_args = fn.get("arguments", "")
                    if isinstance(raw_args, str):
                        try:
                            args = json.loads(raw_args) if raw_args.strip() else {}
                        except (json.JSONDecodeError, ValueError):
                            args = {"_raw": raw_args}
                    else:
                        args = raw_args or {}
                    tool_name, args = _resolve_structured_tool_call(
                        tool_name, args, _visible_tool_names(tools)
                    )
                    args = _coerce_model_tool_arguments(tool_name, args, tools)
                    args = _reconcile_master_tool_call_for_turn(tool_name, args, user_input)
                    parsed_calls.append((tc, tool_name, args))

                await _emit_event(
                    on_event,
                    "stage",
                    {
                        "stage": "tool_call",
                        "iteration": iterations,
                        "tools": [name for _, name, _ in parsed_calls],
                    },
                )

                # 并行执行,单轮最大 MAX_PARALLEL_TOOL_CALLS,超出分批 gather
                # 2026-12-28：只读工具同参重复调用走缓存复用（同一 chat 请求内），
                # 批内/跨轮重复都不再重复打后端，回执里带 duplicateRead 标记与提示。
                round_exec: list[
                    tuple[dict[str, Any], str, dict[str, Any], dict[str, Any], float]
                ] = []
                for i in range(0, len(parsed_calls), MAX_PARALLEL_TOOL_CALLS):
                    batch = parsed_calls[i:i + MAX_PARALLEL_TOOL_CALLS]
                    batch_outcomes: list[tuple[dict[str, Any], float] | None] = [
                        None
                    ] * len(batch)
                    to_run: list[tuple[int, str, dict[str, Any]]] = []
                    leaders: dict[tuple[str, str], int] = {}
                    followers: dict[tuple[str, str], list[int]] = {}
                    for pos, (_, name, args) in enumerate(batch):
                        if not _is_repeatable_readonly_call(name, args):
                            to_run.append((pos, name, args))
                            continue
                        sig = _tool_call_signature(name, args)
                        cached = readonly_result_cache.get(sig)
                        if cached is not None:
                            batch_outcomes[pos] = (_duplicate_readonly_result(cached[0]), 0.0)
                            continue
                        if sig in leaders:
                            followers.setdefault(sig, []).append(pos)
                            continue
                        leaders[sig] = pos
                        to_run.append((pos, name, args))
                    run_outcomes = await asyncio.gather(
                        *(
                            _execute_tool_call_for_turn(
                                name,
                                args,
                                user_input=(
                                    kind_guard_prompt
                                    if kind_guard_prompt is not None
                                    else user_input
                                ),
                                user_id=user_id,
                                session_id=sid,
                                user_role=user_role,
                            )
                            for _, name, args in to_run
                        ),
                        return_exceptions=True,
                    )
                    for (pos, tool_name, args), outcome in zip(
                        to_run, run_outcomes, strict=True
                    ):
                        if isinstance(outcome, BaseException):
                            # 防御:helper 已归一化,理论上到不了这里
                            exec_result = {
                                "ok": False,
                                "error": f"工具 {tool_name} 执行失败: {outcome}",
                            }
                            duration_ms = 0.0
                        else:
                            exec_result, duration_ms = outcome
                        if (
                            isinstance(exec_result, dict)
                            and exec_result.get("ok")
                            and _is_repeatable_readonly_call(tool_name, args)
                        ):
                            readonly_result_cache[_tool_call_signature(tool_name, args)] = (
                                exec_result,
                                duration_ms,
                            )
                        batch_outcomes[pos] = (exec_result, duration_ms)
                    for sig, follower_positions in followers.items():
                        leader = batch_outcomes[leaders[sig]]
                        if leader is None:
                            continue
                        for pos in follower_positions:
                            batch_outcomes[pos] = (
                                _duplicate_readonly_result(leader[0]),
                                0.0,
                            )
                    for (tc, tool_name, args), outcome in zip(
                        batch, batch_outcomes, strict=True
                    ):
                        if outcome is None:
                            exec_result = {
                                "ok": False,
                                "error": f"工具 {tool_name} 未执行",
                            }
                            duration_ms = 0.0
                        else:
                            exec_result, duration_ms = outcome
                        round_exec.append((tc, tool_name, args, exec_result, duration_ms))

                await _emit_event(
                    on_event,
                    "stage",
                    {
                        "stage": "tool_result",
                        "iteration": iterations,
                        "results": [
                            {
                                "tool": name,
                                "ok": bool(res.get("ok")),
                                "duration_ms": round(float(dur or 0.0), 1),
                            }
                            for _, name, _, res, dur in round_exec
                        ],
                    },
                )

                for tc, tool_name, args, exec_result, duration_ms in round_exec:
                    ok = bool(exec_result.get("ok"))
                    record = ToolCallRecord(
                        tool=tool_name,
                        arguments=args,
                        result=exec_result,
                        ok=ok,
                        duration_ms=duration_ms,
                    )
                    tool_calls.append(record)
                    # 段账登记(tool_execute 是循环段:首轮落一条结论行,后续轮复用投影)
                    _stage_ms(
                        "tool_execute", "ok" if ok else "failed", record.duration_ms, 1,
                        f"tool={tool_name}",
                    )
                    # P0-7: 工具失败时在 trace 显式记录 _tool_error
                    tool_trace: dict[str, Any] = {
                        "node": "tool_execute",
                        "tool": tool_name,
                        "ok": ok,
                        "duration_ms": record.duration_ms,
                    }
                    if len(round_exec) > 1:
                        tool_trace["parallel"] = True
                    if exec_result.get("duplicateRead"):
                        tool_trace["duplicate_read"] = True
                    if not ok:
                        tool_trace["_tool_error"] = (
                            exec_result.get("error")
                            or exec_result.get("message")
                            or "tool execution failed"
                        )
                    trace.append(tool_trace)

                    # 把工具结果回灌 — 失败时显式标注,防止 LLM 幻觉"已完成"
                    # 2026-10-31 安全强化第 10 批:外部数据先进宿主定界块(保留标签
                    # 中和),宿主失败指令保持在块外
                    result_limit = _tool_result_char_limit(tool_name, args)
                    raw_tool_json = scan_and_frame_tool_result(
                        json.dumps(exec_result, ensure_ascii=False)[:result_limit],
                        tool_name=tool_name,
                    )
                    result_json = raw_tool_json
                    if not ok:
                        err_code, err_detail = _extract_tool_error(exec_result)
                        # 给模型的指令按错误码分派:只有连接类错误才让它劝用户开浏览器,
                        # 数据面/身份类错误劝用户开浏览器是误导(用户照做也修不好)。
                        if err_code in ("TARGET_NOT_CONNECTED", "SELECTOR_NOT_FOUND"):
                            steer = (
                                "Tell the user the browser extension / desktop app may not be running "
                                "or the page is not where it was expected."
                            )
                        elif err_code == "STORAGE_UNAVAILABLE":
                            steer = (
                                "Tell the user the backend data service is unreachable and to retry "
                                "shortly; do NOT blame the browser."
                            )
                        elif err_code == "IDENTITY_REQUIRED":
                            steer = "Tell the user the request had no identifiable user and to sign in again."
                        elif (
                            tool_name == "create_artifact"
                            and err_code in _ARTIFACT_RETRYABLE_ERROR_CODES
                        ):
                            steer = (
                                "This is a correctable delivery validation error. Do NOT tell the user "
                                "it failed and do NOT stop. Next round you MUST call create_artifact "
                                f'(kind="{artifact_kind_hint}") again with corrected parameters: use the '
                                "exact title from the user request, and make the complete content cover "
                                "every column name, row count, page count, section and required keyword "
                                "from the user's original message."
                            )
                        else:
                            steer = (
                                "Tell the user it failed and quote the errorCode verbatim; "
                                "do not invent a cause."
                            )
                        result_json = (
                            f"TOOL EXECUTION FAILED. errorCode={err_code}. error={err_detail}. "
                            f"{steer} Do NOT claim success. Raw result: {raw_tool_json}"
                        )
                    messages.append({
                        "role": "tool",
                        "tool_call_id": tc.get("id", ""),
                        "name": tool_name,
                        "content": result_json,
                    })

                round_all_duplicate_read = bool(round_exec) and all(
                    bool(exec_result.get("duplicateRead"))
                    for _, _, _, exec_result, _ in round_exec
                )
                if (
                    round_all_duplicate_read
                    and not artifact_delivery
                    and not suppress_tools_for_conclusion
                    and it < max_iterations - 1
                ):
                    # 整轮全是重复只读调用：下一轮直接不提供工具，只让它用已有回执收口，
                    # 不再把「别再查了」押在弱模型自觉上（评测实测曾连续重复 5~6 次）。
                    suppress_tools_for_conclusion = True
                    messages.append({
                        "role": "user",
                        "content": (
                            "刚才这一轮调用的只读查询与前面完全相同，结果已在上文，没有新信息。"
                            "现在不要调用任何工具，直接根据已经拿到的回执用中文回答用户。"
                        ),
                    })

                if (
                    strict_tool_use
                    and precheck_delete_intent
                    and not precheck_delete_steered
                    and it < max_iterations - 1
                ):
                    precheck_done = any(
                        tc.tool == "agent_registry"
                        and tc.ok
                        and str((tc.arguments or {}).get("action") or "") == "precheck_delete"
                        for tc in tool_calls
                    )

                    async def _run_auto_registry(auto_args: dict[str, Any]) -> dict[str, Any]:
                        return await _auto_run_agent_registry(
                            messages,
                            tool_calls,
                            trace,
                            auto_args,
                            user_id=user_id,
                            session_id=sid,
                            user_role=user_role,
                            call_id=f"auto_precheck_{it}_{len(tool_calls)}",
                            stage_ms=_stage_ms,
                        )

                    if not precheck_done:
                        has_registry_list = any(
                            tc.tool == "agent_registry"
                            and tc.ok
                            and str((tc.arguments or {}).get("action") or "") == "list"
                            for tc in tool_calls
                        )
                        if not has_registry_list:
                            await _run_auto_registry({"action": "list"})
                        candidate = _precheck_candidate_from_records(tool_calls)
                        if candidate:
                            precheck_result = await _run_auto_registry({
                                "action": "precheck_delete",
                                "displayName": candidate,
                            })
                            if precheck_result.get("ok"):
                                precheck_delete_auto_done = True
                                precheck_delete_steered = True
                                messages.append({
                                    "role": "user",
                                    "content": (
                                        "删除前预检已完成，完整回执见上一条工具消息。请直接用中文"
                                        "简短告诉用户：会不会被拦截、有哪些警告或无法校验项、"
                                        "需要先处理什么；不要再调用任何工具。"
                                    ),
                                })
                            else:
                                messages.append({
                                    "role": "user",
                                    "content": (
                                        "刚才按中文名自动预检没有成功。请立刻调用 agent_registry，"
                                        "action 设为 \"precheck_delete\"，displayName 填清单里"
                                        "另一只名字只出现一次、非系统内置且非总管本人的智能体中文名；"
                                        "不要编造 UUID，也不要调用 delete/disable/enable/update。"
                                    ),
                                })
                                forced_tool_choice = "required"
                                precheck_delete_steered = True
                        else:
                            messages.append({
                                "role": "user",
                                "content": (
                                    "用户只要求删除前预检（precheck_delete），没有授权真正删除、"
                                    "停用或修改任何智能体。请立刻调用 agent_registry，参数 action "
                                    "设为 \"precheck_delete\"，displayName 填清单里非系统内置、"
                                    "非总管本人的智能体中文名（优先挑名字只出现一次的）；不要编造 UUID，"
                                    "不要再查其它清单，也不要调用 delete/disable/enable/update。"
                                ),
                            })
                            forced_tool_choice = "required"
                            precheck_delete_steered = True

                if (
                    strict_tool_use
                    and agent_inspect_intent
                    and not agent_inspect_auto_done
                    and it < max_iterations - 1
                ):
                    inspect_ready = any(
                        tc.tool == "agent_registry"
                        and tc.ok
                        and str((tc.arguments or {}).get("action") or "") == "inspect"
                        and (
                            not agent_inspect_needs_versions
                            or bool((tc.arguments or {}).get("includeVersions"))
                        )
                        for tc in tool_calls
                    )
                    if not inspect_ready:
                        agent_inspect_auto_done = True
                        candidate = _precheck_candidate_from_records(tool_calls)
                        if not candidate:
                            await _auto_run_agent_registry(
                                messages,
                                tool_calls,
                                trace,
                                {"action": "list"},
                                user_id=user_id,
                                session_id=sid,
                                user_role=user_role,
                                call_id=f"auto_inspect_list_{it}_{len(tool_calls)}",
                                stage_ms=_stage_ms,
                            )
                            candidate = _precheck_candidate_from_records(tool_calls)
                        if candidate:
                            inspect_args: dict[str, Any] = {
                                "action": "inspect",
                                "name": candidate,
                            }
                            if agent_inspect_needs_versions:
                                inspect_args["includeVersions"] = True
                            inspect_result = await _auto_run_agent_registry(
                                messages,
                                tool_calls,
                                trace,
                                inspect_args,
                                user_id=user_id,
                                session_id=sid,
                                user_role=user_role,
                                call_id=f"auto_inspect_{it}_{len(tool_calls)}",
                                stage_ms=_stage_ms,
                            )
                            target_label = (
                                "完整定义与历史版本"
                                if agent_inspect_needs_versions
                                else "完整定义配置"
                            )
                            if inspect_result.get("ok"):
                                if artifact_delivery:
                                    success_msg = (
                                        f"已自动补查该智能体的{target_label}（见上一条 "
                                        "agent_registry inspect 工具消息）。请基于真实回执立即"
                                        f"调用 create_artifact（kind=\"{artifact_kind_hint}\"）"
                                        "生成交付物，标题按用户原话，正文覆盖用户要求的要点；"
                                        "不要再调用只读查询工具或只回文字。"
                                    )
                                elif agent_inspect_needs_versions:
                                    success_msg = (
                                        "已自动补查该智能体的完整定义与历史版本（见上一条 "
                                        "agent_registry inspect 工具消息）。请直接用中文告诉用户"
                                        "清单结果，以及版本号、改动摘要和时间；回执没有的不要编造，"
                                        "不要再调用任何工具。"
                                    )
                                else:
                                    success_msg = (
                                        "已自动补查该智能体的完整定义配置（见上一条 "
                                        "agent_registry inspect 工具消息）。请直接用中文围绕"
                                        "用途、状态、可用工具等回执内容告诉用户；回执没有的"
                                        "不要编造，不要再调用任何工具。"
                                    )
                                messages.append({"role": "user", "content": success_msg})
                            else:
                                version_hint = (
                                    "并带上 includeVersions=true；"
                                    if agent_inspect_needs_versions
                                    else ""
                                )
                                messages.append({
                                    "role": "user",
                                    "content": (
                                        f"自动补查{target_label}没有成功。请立刻调用 "
                                        "agent_registry，action 设为 \"inspect\"，name 用清单里的 "
                                        f"inspectName，{version_hint}不要编造 UUID。"
                                    ),
                                })
                                forced_tool_choice = "required"
                        else:
                            messages.append({
                                "role": "user",
                                "content": (
                                    "清单里没有可查看详细配置的自建智能体。请直接用中文如实告诉"
                                    "用户当前没有自建智能体可供查看，不要编造配置、版本号或摘要。"
                                ),
                            })

                if (
                    strict_tool_use
                    and artifact_delivery
                    and not artifact_source_auto_done
                    and it < max_iterations - 1
                ):
                    source_spec = _artifact_source_prequery(user_input, visible_tool_names)
                    if source_spec:
                        source_tool, source_args = source_spec
                        source_ready = any(
                            tc.tool == source_tool
                            and tc.ok
                            and all(
                                (tc.arguments or {}).get(key) == value
                                for key, value in source_args.items()
                            )
                            for tc in tool_calls
                        )
                        if not source_ready:
                            artifact_source_auto_done = True
                            source_result = await _auto_run_agent_registry(
                                messages,
                                tool_calls,
                                trace,
                                source_args,
                                user_id=user_id,
                                session_id=sid,
                                user_role=user_role,
                                call_id=f"auto_source_{it}_{len(tool_calls)}",
                                stage_ms=_stage_ms,
                                tool_name=source_tool,
                            )
                            if source_result.get("ok"):
                                source_ready = True
                                messages.append({
                                    "role": "user",
                                    "content": (
                                        f"已自动调用 {source_tool} 取得真实回执（见上一条工具消息）。"
                                        "请基于真实回执立即调用 create_artifact"
                                        f"（kind=\"{artifact_kind_hint}\"）生成交付物，正文逐项"
                                        "覆盖用户原话里的列名/关键词/行数要求；不要再调用记忆"
                                        "检索或其它无关查询，也不要只回文字。"
                                    ),
                                })
                            else:
                                messages.append({
                                    "role": "user",
                                    "content": (
                                        f"自动调用 {source_tool} 查真实数据没有成功。请根据真实"
                                        "回执如实说明未能查到哪些数据，不要编造；已拿到的部分"
                                        "可用于交付物，并优先按既有回执继续完成任务。"
                                    ),
                                })
                        if source_ready:
                            # 真实数据已到手：下一轮只开放 create_artifact 并强制必调，
                            # 避免弱模型继续在无关只读工具上绕圈把预算耗光。
                            create_tool = next(
                                (
                                    tool
                                    for tool in tools
                                    if str(
                                        (tool.get("function") or {}).get("name")
                                        or tool.get("name")
                                        or ""
                                    ).strip()
                                    == "create_artifact"
                                ),
                                None,
                            )
                            if create_tool is not None:
                                tools = [create_tool]
                                visible_tool_names = {"create_artifact"}
                                forced_tool_choice = "required"

                if strict_tool_use and not artifact_delivery and it < max_iterations - 1:
                    # 用户点名要某工具的参数说明：tool_pack:list 已拿到工具名，schema 是纯只读、
                    # 结果确定的查询，直接服务端补查，不把这一步押在下一轮模型调用上（慢时段易卡死）。
                    for schema_target in _tool_pack_schema_followup_targets(user_input, tool_calls):
                        auto_schema_id = f"auto_schema_{it}_{len(tool_calls)}"
                        auto_schema_args = {"action": "schema", "tool": schema_target}
                        messages.append({
                            "role": "assistant",
                            "content": "",
                            "tool_calls": [{
                                "id": auto_schema_id,
                                "type": "function",
                                "function": {
                                    "name": "tool_pack",
                                    "arguments": json.dumps(auto_schema_args, ensure_ascii=False),
                                },
                            }],
                        })
                        auto_schema_result, auto_schema_ms = await _execute_tool_call(
                            "tool_pack",
                            auto_schema_args,
                            user_id=user_id,
                            session_id=sid,
                            user_role=user_role,
                        )
                        auto_schema_record = ToolCallRecord(
                            tool="tool_pack",
                            arguments=auto_schema_args,
                            result=auto_schema_result,
                            ok=bool(auto_schema_result.get("ok")),
                            duration_ms=auto_schema_ms,
                        )
                        tool_calls.append(auto_schema_record)
                        _stage_ms(
                            "tool_execute",
                            "ok" if auto_schema_record.ok else "failed",
                            auto_schema_record.duration_ms,
                            1,
                            "tool=tool_pack",
                        )
                        trace.append({
                            "node": "tool_execute",
                            "tool": "tool_pack",
                            "ok": auto_schema_record.ok,
                            "duration_ms": auto_schema_record.duration_ms,
                            "auto_schema": True,
                        })
                        raw_auto_schema = scan_and_frame_tool_result(
                            json.dumps(auto_schema_result, ensure_ascii=False)[
                                :_TOOL_RESULT_SCHEMA_CHARS
                            ],
                            tool_name="tool_pack",
                        )
                        messages.append({
                            "role": "tool",
                            "tool_call_id": auto_schema_id,
                            "name": "tool_pack",
                            "content": raw_auto_schema,
                        })

                if strict_tool_use and artifact_delivery and it < max_iterations - 1:
                    round_signatures = [
                        _tool_call_signature(tool_name, args)
                        for _, tool_name, args, exec_result, _ in round_exec
                        if exec_result.get("ok") and not exec_result.get("duplicateRead")
                    ]
                    duplicate_read_round = round_all_duplicate_read or (
                        bool(round_signatures)
                        and all(sig in prior_tool_signatures for sig in round_signatures)
                    )
                    prior_tool_signatures.update(round_signatures)
                    artifact_done = any(
                        tc.tool == "create_artifact" and tc.ok for tc in tool_calls
                    )
                    retryable_artifact_failure = any(
                        name == "create_artifact"
                        and not bool(exec_result.get("ok"))
                        and _extract_tool_error(exec_result)[0]
                        in _ARTIFACT_RETRYABLE_ERROR_CODES
                        for _, name, _, exec_result, _ in round_exec
                    )
                    if not artifact_done:
                        if retryable_artifact_failure:
                            messages.append({
                                "role": "user",
                                "content": (
                                    "上一轮 create_artifact 未落盘：交付校验未通过（错误详情见"
                                    "上一条工具消息）。这不是最终结果，不要向用户报失败或只写"
                                    "错误说明。下一轮必须再次调用 create_artifact"
                                    f"（kind=\"{artifact_kind_hint}\"）：标题严格使用用户原话"
                                    "里的指定标题，正文逐项覆盖用户明确给出的列名、行数、页数、"
                                    "章节和关键词，完整重新生成后再提交。"
                                ),
                            })
                            forced_tool_choice = "required"
                            artifact_steered = True
                        elif duplicate_read_round:
                            messages.append({
                                "role": "user",
                                "content": (
                                    "上一轮重复调用了已经成功的查询工具，没有推进任务。"
                                    "已有工具回执足够，下一步必须直接调用 create_artifact"
                                    f"（kind=\"{artifact_kind_hint}\"），基于上面的真实回执写完整正文；"
                                    "正文逐项覆盖用户原话里的每个要求和关键词（如总数、启用情况、"
                                    "名称、用途等），直接沿用原话关键词，不得漏项或编造；"
                                    "不要再调用任何只读查询工具，也不要只输出文字或解释。"
                                ),
                            })
                            forced_tool_choice = "required"
                        elif not artifact_steered:
                            messages.append({
                                "role": "user",
                                "content": (
                                    "工具回执已拿到。请基于已查证的内容调用 create_artifact"
                                    f"（kind=\"{artifact_kind_hint}\"）生成交付物，正文逐项覆盖"
                                    "用户原话里的要求和关键词；若信息已足够，下一轮直接生成，不要重复相同查询。"
                                ),
                            })
                            artifact_steered = True

                if strict_tool_use and artifact_delivery:
                    completed = next(
                        (
                            tc
                            for tc in reversed(tool_calls)
                            if tc.tool == "create_artifact" and tc.ok
                        ),
                        None,
                    )
                    if completed is not None:
                        artifact_completed_call = completed

                # 5.3.1 全部 tool 失败时直接构造失败响应,不让 LLM 总结(防止幻觉"已完成")
                # 2026-12-14 收窄:此前"本轮全失败"就短路 ⇒ 模型只调错一次(比如把 name
                # 写成 devops-engineer),总管立刻吐「这次操作没有跑通」,一句话的机会都不给。
                # 现在只在**最后一轮**仍全失败时才短路;还有余量时把错误原样回灌给模型
                # (上面已 append 进 messages),让它按 suggestion 换参数重试。
                round_calls = tool_calls[-len(round_exec):] if round_exec else []
                if (
                    round_calls
                    and all(not tc.ok for tc in round_calls)
                    and it == max_iterations - 1
                ):
                    failed_details: list[str] = []
                    hint_lines: list[str] = []
                    for tc in round_calls:
                        err_code, err_msg = _extract_tool_error(tc.result)
                        # 详情可能是 dict/JSON 串,直接塞进正文会糊成一大坨;截到 200 字保住可读性
                        err_text = err_msg if isinstance(err_msg, str) else str(err_msg)
                        if len(err_text) > 200:
                            err_text = err_text[:200] + "…"
                        failed_details.append(f"- {tc.tool}: {err_code} — {err_text}")
                        hint_lines.append(_tool_failure_hint(err_code, err_msg))
                    final_response = (
                        "工具执行失败,未能完成您的请求:\n"
                        + "\n".join(failed_details)
                        + "\n\n下一步:\n"
                        + "\n".join(f"- {line}" for line in dict.fromkeys(hint_lines))
                    )
                    _stage_ms(
                        "all_tools_failed", "failed", None, len(round_calls),
                        "本段旧实现不测耗时 ⇒ 段账按 unjudged 记,不拿 0 冒充",
                    )
                    trace.append({
                        "node": "all_tools_failed",
                        "failed_count": len(round_calls),
                        "skipped_llm_summarize": True,
                    })
                    break

                # 5.4 最后一轮不再继续
                if it == max_iterations - 1:
                    # 让 LLM 总结工具结果
                    # 2026-12-03 流式打磨:调用方要逐字推送时(on_token 非空),摘要腿改走
                    # astream —— 这是整轮里唯一"产出给用户看文本"的 LLM 调用;工具决策轮
                    # 产出的是 tool_calls,换成流式会把判断逻辑整个改掉,不动。
                    if on_token is not None:
                        await _emit_event(on_event, "stage", {"stage": "summarize"})
                        summary = await _stream_round(
                            messages,
                            active_model,
                            {},
                            on_token,
                            fallback_models=fallback_models,
                        )
                        if summary.pop("_auto_fallback_used", False):
                            active_model = "auto"
                    else:
                        summary = await _complete_with_auto(
                            messages,
                            {},
                            deadline_override=(
                                time.monotonic() + 20.0
                                if artifact_completed_call is not None
                                else None
                            ),
                        )
                    # P0-7: summarize 调用检查 error
                    if summary.get("error"):
                        err_msg = summary.get("error_message", "未知错误")
                        logger.warning(
                            "LLM summarize 失败: %s, model=%s",
                            err_msg, used_model,
                        )
                        _stage_ms(
                            "llm_summarize", "failed", None, 0, f"摘要腿失败: {err_msg}",
                        )
                        trace.append({
                            "node": "llm_summarize",
                            "duration_ms": 0.0,
                            "stub": summary.get("stub", False),
                            "error": True,
                            "error_message": err_msg,
                        })
                        # final_response 保留之前的 content 或设置错误提示
                        if not final_response:
                            auto_read_fallback = _blocked_precheck_reply(
                                tool_calls
                            ) or _auto_read_conclusion(tool_calls)
                            final_response = (
                                _artifact_completion_summary(artifact_completed_call)
                                if artifact_completed_call is not None
                                else (
                                    auto_read_fallback
                                    or _tool_receipt_summary(tool_calls)
                                    or f"[LLM 摘要失败] {err_msg}"
                                )
                            )
                    else:
                        final_response = (
                            str(summary.get("content", "") or "").strip()
                            or (
                                _artifact_completion_summary(artifact_completed_call)
                                if artifact_completed_call is not None
                                else (
                                    _blocked_precheck_reply(tool_calls)
                                    or _auto_read_conclusion(tool_calls)
                                    or _tool_receipt_summary(tool_calls)
                                )
                            )
                        )
                        stub = stub or summary.get("stub", False)
                        _stage_ms("llm_summarize", "ok", None, 0, "摘要腿给出回复(旧实现耗时写死 0.0 ⇒ 段账按未判定记)")
                        trace.append({
                            "node": "llm_summarize",
                            "duration_ms": 0.0,
                            "stub": summary.get("stub", False),
                        })
                    break

            # 6. 写入 assistant 响应
            final_response = _ensure_vague_disable_confirmation(
                final_response, user_input, tool_calls
            )
            # G-815969:进入本行即视为"这条 assistant 已由成功路径接管"。判据为何成立:
            # 本行是 assistant 记录的唯一正常写入点,置位发生在 await **之前** ⇒ 只要
            # 走到第 6 步,finally 支路就绝不会再补写一条(同一次回复不会落库两遍)。
            # 写失败时也不回退置位:那次失败已由上面的 warning 暴露,不该由"半截回答"
            # 支路用中断标注补一条形状不同的记录 —— 把完整回答标成中断是新的事实错误。
            assistant_written = True
            # 2026-12-23 修：模型失败文案不是助手说过的话，不能写进会话历史。
            # 旧实现把 `[LLM 调用失败] ... 429` 原样落库，下一轮模型读到后继续
            # 复述“受调用限流”，把一次上游抖动放大成持续性的假故障。
            if final_response.strip() and not final_response.lstrip().startswith(
                ("[LLM 调用失败]", "[LLM 摘要失败]", "[对话编排失败]")
            ):
                try:
                    await memory_store.add(
                        sid,
                        "assistant",
                        final_response,
                        metadata=_tool_calls_metadata(tool_calls),
                        user_id=memory_user_id,
                    )
                except Exception as e:
                    logger.warning("memory_store.add assistant 响应失败: %s", e)
            # 6.1 媒体产物记忆延续(2026-09-09 全模态深度适配):
            # 把本轮成功媒体工具的 task_id/媒体 URL/文本摘录压成一条摘要写入
            # 记忆(assistant role,history 读取可见)→ 下一轮取件/续作能接上下文。
            try:
                media_note = _media_artifact_summary(tool_calls)
                if media_note:
                    await memory_store.add(sid, "assistant", media_note)
            except Exception as e:
                logger.warning("媒体产物摘要写入记忆失败(降级,不阻塞): %s", e)
        except asyncio.CancelledError:
            # G-815969:取消语义逐零差异(仍立即 raise,不吞不重试),仅立一个显式标记,
            # 让下面的 finally 支路能把"用户按停止"与"编排异常"分开。
            interrupted = True
            raise
        except Exception as e:
            logger.exception("对话编排失败: %s", e)
            final_response = f"[对话编排失败] {e}"
        finally:
            # G-815969「用户按停止时,已到达本进程的半截回答必须显式落库」:票面那句
            # 结构事实在这里成立 —— except asyncio.CancelledError 在 memory_store.add
            # (第 6 步)**之前**被到达,取消时一条都不写,重开会话时那条回复比用户
            # 亲眼见过的短,且没有"被中断"的痕迹。
            # 三条判据都是显式本地状态,不做猜测也不反查库(反查要在取消路径再发一次
            # 查询,本身就是不该做的事):
            # - interrupted:仅取消路径置位 ⇒ 正常完成/编排异常都不补写;
            # - not assistant_written:成功路径没接管这条记录 ⇒ 补写不会写两遍;
            # - arrived_text 非空:一个字都没到达本进程时**不写**空 assistant 气泡。
            # 范围刻意收窄:只 flush 已到达本进程的 answer 文本,不读任何工具载荷
            # (工具在飞时给它写半截 result 会造出"调用无回复"的历史,那条路仍归
            # 第 5.3 回灌的终态路径处理)。
            if interrupted and not assistant_written and arrived_text.strip():
                try:
                    await memory_store.add(
                        sid,
                        "assistant",
                        arrived_text,
                        # 中断标注落在 memory_store.add 已有的 metadata 参数(写进消息
                        # 记录既有的 metadata 字段)⇒ 零新增列、零迁移。
                        {"interrupted": True, "interrupt_reason": "user_cancelled"},
                        user_id=memory_user_id,
                    )
                except Exception as e:
                    # 落库失败不把取消路径炸成 500:与第 6 步同一形状,logger.warning
                    # 后让 CancelledError 继续传播(取消语义不变)。
                    logger.warning(
                        "取消路径半截 assistant 落库失败(降级,不阻塞取消): %s", e
                    )

        return ConversationResult(
            session_id=sid,
            user_input=user_input,
            intent=intent,
            tool_calls=tool_calls,
            final_response=final_response,
            model=used_model,
            iterations=iterations,
            duration_ms=round((time.monotonic() - start) * 1000, 2),
            stub=stub,
            trace=trace,
        )

    # =========================================================================
    # 私有:意图分类
    # =========================================================================

    async def _classify_intent(
        self, user_input: str, model: str | None = None
    ) -> IntentResult:
        """LLM 分类意图 + 抽取 entities + 决定是否需要 tool。

        失败/降级时返回基于关键词的 fallback 意图。
        """
        fallback = self._fallback_intent(user_input)

        classification_prompt = [
            {
                "role": "system",
                "content": (
                    "你是意图分类助手。分析用户输入并以 JSON 形式返回:\n"
                    "{\n"
                    '  "intent": "chat|qa|tool_use|code|analysis|creative|other",\n'
                    '  "confidence": 0.0-1.0,\n'
                    '  "entities": {"key": "value"},\n'
                    '  "needs_tool": true/false,\n'
                    '  "suggested_tools": ["tool_name1", "tool_name2"],\n'
                    '  "reasoning": "为什么这么分类"\n'
                    "}\n"
                    f"可用工具: {', '.join(t.name for t in mcp_server.list_tools())}"
                ),
            },
            {"role": "user", "content": user_input},
        ]

        try:
            result = await llm_gateway.complete(classification_prompt, model=model)
            content = str(result.get("content", "") or "")
            parsed = self._parse_json_object(content)
            if parsed:
                intent_label = str(parsed.get("intent", "other")).lower()
                if intent_label not in INTENT_LABELS:
                    intent_label = "other"
                try:
                    confidence = float(parsed.get("confidence", 0.5))
                except (TypeError, ValueError):
                    confidence = 0.5
                return IntentResult(
                    intent=intent_label,
                    confidence=max(0.0, min(1.0, confidence)),
                    entities=parsed.get("entities") or {},
                    reasoning=str(parsed.get("reasoning", "")),
                    needs_tool=bool(parsed.get("needs_tool", False)),
                    suggested_tools=list(parsed.get("suggested_tools") or []),
                )
        except Exception as e:
            logger.warning("意图分类 JSON 解析失败,使用 fallback: %s", e)
        return fallback

    def _fallback_intent(self, user_input: str) -> IntentResult:
        """基于关键词的 fallback 意图(LLM 不可用时)。"""
        text = user_input.lower()
        needs_tool = False
        suggested: list[str] = []

        # 工具关键词检测
        for tool, kws in self._tool_keywords.items():
            if any(kw in text for kw in kws):
                needs_tool = True
                suggested.append(tool)

        # 意图粗分类
        if any(k in text for k in ["代码", "函数", "class", "def ", "code", "function"]):
            intent = "code"
        elif any(k in text for k in ["分析", "调研", "研究", "analyze", "research"]):
            intent = "analysis"
        elif any(k in text for k in ["写", "创作", "写一", "creative", "write"]):
            intent = "creative"
        elif any(k in text for k in ["?", "？", "是什么", "怎么", "how", "what", "why"]):
            intent = "qa"
        elif needs_tool:
            intent = "tool_use"
        else:
            intent = "chat"

        return IntentResult(
            intent=intent,
            confidence=0.5,
            needs_tool=needs_tool,
            suggested_tools=suggested,
            reasoning="基于关键词的 fallback 分类",
        )

    @staticmethod
    def _parse_json_object(text: str) -> dict[str, Any] | None:
        """从文本中提取首个 JSON object。"""
        if not text:
            return None
        # 尝试整段解析
        try:
            obj = json.loads(text)
            if isinstance(obj, dict):
                return obj
        except (json.JSONDecodeError, ValueError):
            pass
        # 尝试正则提取 {...}
        match = re.search(r"\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", text, re.DOTALL)
        if match:
            try:
                obj = json.loads(match.group())
                if isinstance(obj, dict):
                    return obj
            except (json.JSONDecodeError, ValueError):
                pass
        return None

    # =========================================================================
    # 私有:工具选择
    # =========================================================================

    @staticmethod
    def _compact_prompt_schema(node: Any, *, key: str = "", depth: int = 0) -> Any:
        """给总管工具 schema 瘦身：只保留模型决策需要的结构、枚举与关键描述。

        免费账号池对长提示词的响应时间是非线性的（实测 1.4 万字符 17–40 秒，
        2.8 万字符 >130 秒）。工具 schema 的字段名、枚举、嵌套结构原样保留；
        正则/长度/最值等仅用于执行层校验的约束不发给模型（执行层仍用 mcp_server
        原始 schema 校验），可空字段也不塞进 required —— 否则九件套 2.5 万字符
        会把第二轮总结拖到超时。
        """
        if isinstance(node, dict):
            props = node.get("properties")
            out: dict[str, Any] = {}
            for k, v in node.items():
                if k in {
                    "additionalProperties",
                    "title",
                    "format",
                    "pattern",
                    "minLength",
                    "maxLength",
                    "minimum",
                    "maximum",
                    "exclusiveMinimum",
                    "exclusiveMaximum",
                    "minItems",
                    "maxItems",
                    "minProperties",
                    "maxProperties",
                    "default",
                    "examples",
                }:
                    continue
                if k == "required" and isinstance(v, list) and isinstance(props, dict):
                    kept: list[str] = []
                    for name in v:
                        prop = props.get(name)
                        if isinstance(prop, dict):
                            ptype = prop.get("type")
                            nullable = ptype == "null" or (
                                isinstance(ptype, list) and "null" in ptype
                            )
                            enum = prop.get("enum")
                            if isinstance(enum, list) and any(x is None for x in enum):
                                nullable = True
                            if nullable:
                                continue
                        kept.append(name)
                    if kept:
                        out[k] = kept
                    continue
                if k == "properties" and isinstance(v, dict):
                    slim_props: dict[str, Any] = {}
                    for pname, pschema in v.items():
                        if not isinstance(pschema, dict):
                            slim_props[pname] = pschema
                            continue
                        if pname == "action":
                            slim_props[pname] = ConversationService._compact_prompt_schema(
                                pschema, key=pname, depth=depth + 1
                            )
                            continue
                        slim: dict[str, Any] = {}
                        if isinstance(pschema.get("enum"), list):
                            slim["enum"] = pschema["enum"]
                        slim_props[pname] = slim
                    out[k] = slim_props
                    continue
                if k == "description" and isinstance(v, str):
                    if key == "action":
                        limit = 320
                    elif depth <= 1:
                        limit = 24
                    else:
                        limit = 10
                    out[k] = v if len(v) <= limit else v[:limit].rstrip() + "…"
                else:
                    out[k] = ConversationService._compact_prompt_schema(
                        v, key=k, depth=depth + 1
                    )
            return out
        if isinstance(node, list):
            return [
                ConversationService._compact_prompt_schema(item, key=key, depth=depth + 1)
                for item in node
            ]
        return node

    def _filter_tools(self, names: list[str]) -> list[dict[str, Any]]:
        """根据 name 列表返回 OpenAI tools 格式定义。"""
        all_tools = mcp_server.list_tools()
        available = {t.name: t for t in all_tools}
        compact = False
        try:
            from ..agents.master_profile import MASTER_TOOL_NAMES

            compact = set(names) == set(MASTER_TOOL_NAMES)
        except Exception:  # noqa: BLE001 - 导入失败按原样返回
            compact = False
        out: list[dict[str, Any]] = []
        for n in names:
            if n in available:
                t = available[n]
                description = t.description
                schema = t.input_schema
                if compact:
                    description = (
                        description
                        if len(description or "") <= 140
                        else (description or "")[:140].rstrip() + "…"
                    )
                    schema = self._compact_prompt_schema(schema)
                out.append({
                    "type": "function",
                    "function": {
                        "name": t.name,
                        "description": description,
                        "parameters": schema,
                    },
                })
        return out

    def _keyword_tool_select(self, text: str) -> list[str]:
        """基于关键词的快速工具选择。"""
        text_l = text.lower()
        matches: list[tuple[int, str]] = []
        for tool, kws in self._tool_keywords.items():
            score = sum(1 for kw in kws if kw in text_l)
            if score > 0:
                matches.append((score, tool))
        matches.sort(reverse=True)
        return [t for _, t in matches[:3]]

    @staticmethod
    def _media_intent_tools(text: str) -> list[str]:
        """媒体模态预路由(2026-09-08 全模态自动切换):强信号正则命中 → 对应工具名。

        与 _keyword_tool_select 的区别:那里是"猜 top3"的兜底,这里是按模态精确判定,
        命中即无条件并入 tool loop 工具集(不受 LLM 意图分类质量影响)。
        负样本控制:模式要求"动词+媒体宾语"结构,"看看图片/上传图片/这张照片"不会命中。
        """
        out: list[str] = []
        for tool, patterns in _MEDIA_INTENT_PATTERNS.items():
            if any(p.search(text) for p in patterns):
                out.append(tool)
        return out

    @staticmethod
    def _web_intent_tools(text: str) -> list[str]:
        """Firecrawl web 网络意图预路由(2026-09-09 极致融合补齐):命中 URL 抓取/整站/
        结构化抽取强信号 → 注入对应只读 web 工具(fetch_readable/map_site/extract_web)。

        刻意不含 crawl_site(递归爬取重操作, 在 _ADMIN_ONLY_TOOLS, 普通对话 user_role=0
        不可调)。与 _media_intent_tools 同语义: 命中即并入 tool loop 工具集, 不受 LLM
        意图分类质量影响。
        """
        out: list[str] = []
        for tool, patterns in _WEB_INTENT_PATTERNS.items():
            if any(p.search(text) for p in patterns):
                out.append(tool)
        return out

    @staticmethod
    def _edu_intent_tools(text: str) -> list[str]:
        """教育管理意图预路由(2026-09-19):催费/欠费/缴费/退费/账单等强信号 → 对应 edu 工具。

        与 _media_intent_tools/_web_intent_tools 同语义:命中即无条件并入 tool loop
        工具集,不受 LLM 意图分类质量影响。写操作同样进路由 —— LLM 侧 _EDU_RENDER_PROMPT
        要求二次确认,api 侧 RBAC 兜底权限。
        """
        out: list[str] = []
        for tool, patterns in _EDU_INTENT_PATTERNS.items():
            if any(p.search(text) for p in patterns):
                out.append(tool)
        return out

    @staticmethod
    def _finance_intent_tools(text: str) -> list[str]:
        """财务部预路由(RP-46,2026-11-12):一键代账/一键报税强信号 → 财务插件工具。

        与 _edu_intent_tools 同语义:命中即无条件并入 tool loop 工具集,不受 LLM
        意图分类质量影响;规范注入见 _FINANCE_RENDER_PROMPT(分阶段推进+草案红线)。
        """
        out: list[str] = []
        for tool, patterns in _FINANCE_INTENT_PATTERNS.items():
            if any(p.search(text) for p in patterns):
                out.append(tool)
        return out

    @staticmethod
    def _app_control_intent_tools(text: str, user_id: str = "") -> list[str]:
        """本站操控意图预路由(2026-09-20):要求操作我们自己的程序 → UI 动作工具
        或后端 API 入口工具。

        两处补全(缺一即断链):
        - 命中任一 UI 动作类工具时补 web_ui_describe —— 动作要靠 describe 返回的
          id/target 定位,LLM 无从猜出元素标识;
        - 命中 api_ 入口任一工具时补齐全对 —— 只有 search 会让模型搜到却调不了。

        身份门(2026-09-21):这些工具最终都要按 user_id 定位"这个用户的哪一端",
        无身份时发出去必然 PERMISSION_DENIED(_ui_call 的 fail-closed 分支)。
        预先不发比发了让模型误以为"已经操作了"更诚实。
        """
        if not user_id.strip():
            return []
        out: list[str] = []
        for tool, patterns in _UI_INTENT_PATTERNS.items():
            if any(p.search(text) for p in patterns):
                out.append(tool)
        if any(t in out for t in _UI_ACTION_TOOLS) and "web_ui_describe" not in out:
            out.append("web_ui_describe")
        if any(t in out for t in _API_ENTRY_TOOLS):
            out.extend(t for t in _API_ENTRY_TOOLS if t not in out)
        return out

    # =========================================================================
    # 私有:序列化
    # =========================================================================

    @staticmethod
    def result_to_dict(result: ConversationResult) -> dict[str, Any]:
        """将 ConversationResult 序列化为可 JSON 化的 dict。"""
        return {
            "session_id": result.session_id,
            "user_input": result.user_input,
            "intent": {
                "intent": result.intent.intent,
                "confidence": result.intent.confidence,
                "entities": result.intent.entities,
                "reasoning": result.intent.reasoning,
                "needs_tool": result.intent.needs_tool,
                "suggested_tools": result.intent.suggested_tools,
            },
            "tool_calls": [
                {
                    "tool": tc.tool,
                    "arguments": tc.arguments,
                    "ok": tc.ok,
                    "duration_ms": tc.duration_ms,
                    "result": _safe_tool_payload(tc.result),
                    "result_preview": str(tc.result)[:300],
                }
                for tc in result.tool_calls
            ],
            "final_response": result.final_response,
            "model": result.model,
            "iterations": result.iterations,
            "duration_ms": result.duration_ms,
            "stub": result.stub,
            "trace": result.trace,
        }


conversation_service = ConversationService()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
