# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type"

"""官方 MCP 协议兼容层(streamable HTTP 风格,JSON-RPC 2.0 单入口)。

在**不动内部自研 JSON-RPC 引擎**(mcp_server.py)的前提下,把现有工具以官方
MCP 协议暴露给任意 MCP 客户端(Claude Desktop / Cursor / 自研 8 端)。

对齐规范: https://modelcontextprotocol.io/specification

O9「MCP server 协议完整化」(2026-09-21)把"能连上"推进到"协议语义正确":

1. **版本协商**:按客户端 ``protocolVersion`` 协商 —— 命中支持集合就回显同值,否则回
   服务端最新支持版本,并在 ``result._meta[NEGOTIATION_META_KEY]`` 注明请求值/协商值/原因
   (规范只要求回 protocolVersion,附加说明放 _meta 不污染标准字段)。
2. **能力如实声明**:只声明本层真的实现了的东西。核心 ``tools.listChanged`` /
   ``resources.subscribe`` / ``resources.listChanged`` 一律 **false**(长连接广播由
   ``/api/mcp/export/*`` 的 ``mcp_export`` 承担);Tasks 以 2026-07-28 扩展
   ``io.modelcontextprotocol/tasks`` 声明在 ``capabilities.extensions``,不伪装成核心能力。
3. **resources 完整化**:实现 ``resources/read``(按 ``RESOURCE_SCOPES`` 逐资源要 scope,
   走 ``enforce_scope``);``resources/list`` 视图与裁决同源(读不到的资源不列);
   未在 MCP 面登记的 URI(含引擎内部实现用的 ``sampling://handler``)一律 -32602 拒绝。
4. **batching**:接受 JSON-RPC 数组批量请求,逐元素独立派发、逐元素结果(授权/限流失败
   以该元素的 JSON-RPC error 表达,不牵连其他元素);纯通知批 → 202 空体。
   注:2025-06-18 起规范不再要求服务端支持批量,本层保留**宽松兼容**(超集行为)。
5. **progress**:带 ``params._meta.progressToken`` 的 tools/call,若客户端 Accept 里带
   ``text/event-stream``,本层把该 POST 的响应升级为 SSE 流:先发 progress=0 受理帧,
   执行期按节拍发真实"已耗时"进度帧,最后一帧是该请求的 JSON-RPC 响应(同 id)。
   不带该 Accept 时按普通 JSON 单响应处理(进度帧无通道可推,不做假实现)。
6. **工具元数据**:tools/list 对每个已登记工具输出 ``annotations``,四项 hint 全部由能力
   目录(dataClass/risk/domain/idempotencyRequired)推导,与 export 层逐字一致。
   ``outputSchema`` 只对已登记输出契约的工具声明;tools/call 同步回 ``structuredContent``,
   声明与执行校验同源(``tool_schema.TOOL_OUTPUT_SCHEMAS``)。
7. **按 key 限流**:机器凭据通道(``principal.is_machine_channel``)对 tools/call 与
   resources/read 走 ``rateProfileOf(scope)`` 的 rpm/burst/concurrent 闸;超限 HTTP 429
   + JSON-RPC error(data 带 ``errorCode=RATE_LIMITED`` 与 ``retryAfterMs``),与既有
   401/403 的双表达口径一致。跨实例配额由 apps/api 网关层结算(见 capability_gate 注释)。
8. **Tasks / MRTR / subscriptions(2026-07-28)**:长任务工具在客户端声明
   ``capabilities.extensions["io.modelcontextprotocol/tasks"]`` 时返回
   ``resultType:"task"``,任务先落 SQLite 再返回;``tasks/get`` / ``tasks/update`` /
   ``tasks/cancel`` 按扩展语义实现,未声明能力的客户端调用回 -32021。
   ``ask_user_question`` 对声明 elicitation 的客户端返回 ``resultType:"input_required"``
   与签名 ``requestState``,重试带 ``inputResponses`` 后返回答案。
   ``subscriptions/listen`` 以 SSE 长连接接收 ``taskIds`` 订阅,先回
   ``notifications/subscriptions/acknowledged``,任务变化推 ``notifications/tasks``。

方法与分发:
- initialize / server/discover / notifications/* / ping
- tools/list / tools/call
- resources/list / resources/read
- prompts/list / prompts/get(get 同时回标准 messages 与历史 prompt 定义字段)
- tasks/get / tasks/update / tasks/cancel(需客户端声明 Tasks 扩展)
- subscriptions/listen(需 Accept: text/event-stream)
- 其他 → JSON-RPC -32601 Method not found

权限:O1 起强制凭据(IHUI JWT 或内网 X-IHUI-Principal),匿名一律 401;工具/资源级授权
由 capability_gate 按能力目录(capabilities.json)裁决。
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
from collections.abc import AsyncIterator
from contextlib import suppress
from typing import Any, Final

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, StreamingResponse

from app import __version__

from ..core.sse_frames import with_frame_trace_id
from ..services.capability_gate import (
    Principal,
    PrincipalAuthError,
    RateLimitExceeded,
    ScopeDeniedError,
    annotation_hints_for_tool,
    await_with_progress_heartbeat,
    check_tool_access,
    enforce_rate_limit,
    enforce_scope,
    enforce_tool_access,
    refresh_tools_revision,
    resolve_principal_from_headers,
    scope_denied_for_channel,
    scope_of_resource,
    tools_revision,
)
from ..services.mcp_server import _PROMPTS, _RESOURCES, _TOOLS, MCPResource, mcp_server
from ..services.mcp_tasks import (
    SUBSCRIPTION_ID_KEY,
    TASK_EXTENSION,
    get_task_store,
    make_request_state,
    supports_elicitation,
    supports_extension,
    task_augmentable_tools,
    verify_request_state,
)
from ..services.tool_schema import (
    TOOL_OUTPUT_SCHEMAS,
    description_with_examples,
    validate_tool_output,
)

logger = logging.getLogger(__name__)

router = APIRouter()

# 本层真实实现的协议版本集合:2025-03-26 引入 streamable HTTP;2025-06-18
# 是旧握手上限;2026-07-28 是无状态核心(server/discover + 无会话 + structuredContent)。
# Tasks 扩展(任务增强/get/update/cancel/订阅)按 2026-07-28 规范实现,见 server_capabilities。
SUPPORTED_PROTOCOL_VERSIONS: Final[tuple[str, ...]] = (
    "2025-03-26",
    "2025-06-18",
    "2026-07-28",
)
MCP_PROTOCOL_VERSION: Final = SUPPORTED_PROTOCOL_VERSIONS[-1]
SERVER_NAME: Final = "ihui-ai-ai-service"
# 版本单一源头 = app/__init__.py 的 __version__(app/services/mcp_export.py 早已这么取);
# 本腿此前写死 1.0.0,同一个服务的两条 MCP 通道向客户端各报一套号。
SERVER_VERSION: Final = __version__
SERVER_INSTRUCTIONS: Final = (
    "IHUI AI 工具面。所有方法均需凭据(IHUI JWT 或内网 X-IHUI-Principal);"
    "工具可见集与可调用集同源,由能力目录逐工具裁决。"
)
# initialize 结果里说明"客户端要的版本 vs 实际协商结果"的 _meta 键(非标准字段放 _meta,
# 不污染 protocolVersion 语义)。
NEGOTIATION_META_KEY: Final = "ihui-ai/protocolVersionNegotiation"
# 批量请求上限(防放大:一个 HTTP 请求里塞几百个 tools/call)
MAX_BATCH_SIZE: Final = 32
# 长任务进度心跳间隔(秒)
PROGRESS_HEARTBEAT_INTERVAL_S: Final = 2.0

# JSON-RPC 错误码(MCP 规范)
ERR_PARSE = -32700
ERR_INVALID_REQUEST = -32600
ERR_METHOD_NOT_FOUND = -32601
ERR_INVALID_PARAMS = -32602
ERR_INTERNAL = -32603
# 2026-07-28:客户端未声明任务扩展却调用 tasks/* 时必须是这个码,不能退化成 -32601/-32602
ERR_MISSING_CLIENT_CAPABILITY = -32021

# 正在后台跑的任务句柄(taskId -> asyncio.Task):tasks/cancel 时协作式取消;
# 进程重启后句柄自然消失,持久状态仍由 SQLite 决定。
_RUNNING_TASKS: dict[str, asyncio.Task[None]] = {}


class MissingClientCapability(ValueError):
    """客户端未声明协议扩展能力(JSON-RPC -32021)。"""

    def __init__(self, message: str, *, extension: str) -> None:
        super().__init__(message)
        self.extension = extension

# SSE 升级判定用的 Accept 值
ACCEPT_EVENT_STREAM = "text/event-stream"

# 兼容旧引用:工具版本号已上移到 capability_gate(两端共用一个计数器),
# get_tools_version() 保留为读接口。
def get_tools_version() -> int:
    """当前工具集版本号(每次真实变更 +1;tools/list 以 toolsVersion 暴露)。"""
    return tools_revision()


def _jsonrpc_error(code: int, message: str, data: Any = None, msg_id: Any | None = None) -> dict[str, Any]:
    """构造 JSON-RPC 错误响应。"""
    err: dict[str, Any] = {"code": code, "message": message}
    if data is not None:
        err["data"] = data
    return {"jsonrpc": "2.0", "id": msg_id, "error": err}


def _jsonrpc_result(result: Any, msg_id: Any | None) -> dict[str, Any]:
    """构造 JSON-RPC 成功响应。"""
    return {"jsonrpc": "2.0", "id": msg_id, "result": result}


# ---------------------------------------------------------------------------
# 1. 版本协商 + 能力声明
# ---------------------------------------------------------------------------


def negotiate_protocol_version(requested: object) -> tuple[str, str | None]:
    """按客户端 protocolVersion 协商。

    Returns:
        (协商结果, 回退说明)。说明为 None 表示客户端要的版本被原样满足。
    """
    if not isinstance(requested, str) or not requested.strip():
        return MCP_PROTOCOL_VERSION, "客户端未声明 protocolVersion,按服务端最新支持版本回告"
    want = requested.strip()
    if want in SUPPORTED_PROTOCOL_VERSIONS:
        return want, None
    return MCP_PROTOCOL_VERSION, f"客户端请求 {want} 不在支持集合内,回服务端最新支持版本"


def server_capabilities() -> dict[str, Any]:
    """能力声明:**只报本层真做到的**。

    - ``tools/resources/prompts`` 三个核心族按实际实现声明;listChanged / subscribe 全 false。
    - ``extensions`` 声明 Tasks 扩展 ``io.modelcontextprotocol/tasks``:本层已实现
      ``tools/call`` 任务增强、``tasks/get``、``tasks/update``、``tasks/cancel`` 与
      ``subscriptions/listen`` 的 ``taskIds`` 过滤;未实现 ``tools/listChanged`` 等推送,
      所以不声明那些字段。
    """
    return {
        "tools": {"listChanged": False},
        "resources": {"subscribe": False, "listChanged": False},
        "prompts": {"listChanged": False},
        "extensions": {TASK_EXTENSION: {}},
    }


def _handle_initialize(params: dict[str, Any]) -> dict[str, Any]:
    """MCP initialize 握手:协商版本 + 如实声明能力 + serverInfo。"""
    requested = params.get("protocolVersion")
    negotiated, note = negotiate_protocol_version(requested)
    result: dict[str, Any] = {
        "protocolVersion": negotiated,
        "capabilities": server_capabilities(),
        "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
        "instructions": SERVER_INSTRUCTIONS,
    }
    if note is not None:
        result["_meta"] = {
            NEGOTIATION_META_KEY: {
                "requested": requested if isinstance(requested, str) else None,
                "negotiated": negotiated,
                "supported": list(SUPPORTED_PROTOCOL_VERSIONS),
                "reason": note,
            }
        }
    return result


def _handle_server_discover() -> dict[str, Any]:
    """MCP 2026-07-28 无状态核心:客户端无需 initialize/会话即可发现服务。

    与 initialize 共用同一份能力声明与 serverInfo，避免两条发现面各报一套。
    Tasks 扩展与订阅过滤在 ``server_capabilities`` 一处声明,发现面自动继承。
    """
    return {
        "protocolVersion": MCP_PROTOCOL_VERSION,
        "supportedProtocolVersions": list(SUPPORTED_PROTOCOL_VERSIONS),
        "capabilities": server_capabilities(),
        "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
        "instructions": SERVER_INSTRUCTIONS,
    }


# ---------------------------------------------------------------------------
# 2. 视图(工具 / 资源):与裁决同源
# ---------------------------------------------------------------------------


def tool_view_for_principal(principal: Principal | None) -> list[dict[str, Any]]:
    """内部工具集 → MCP tools 视图(按调用方 scope 收紧 + 补能力目录推导的 annotations)。"""
    view: list[dict[str, Any]] = []
    for t in _TOOLS:
        if principal is not None and not check_tool_access(principal, t.name).allowed:
            continue
        entry: dict[str, Any] = {
            "name": t.name,
            "description": description_with_examples(t.name, t.description),
            "inputSchema": t.input_schema,
        }
        hints = annotation_hints_for_tool(t.name)
        if hints is not None:
            entry["annotations"] = hints.as_wire()
        output_schema = TOOL_OUTPUT_SCHEMAS.get(t.name)
        if output_schema is not None:
            entry["outputSchema"] = output_schema
        # MCP Apps(2026-12-07):工具在协议面声明 UI 资源。与 list_tools() 同源派生
        # (ui_apps.TOOL_UI_MAP 是唯一映射表),不在这里手写 URI。
        from app.services.ui_apps import ui_resource_meta

        meta = getattr(t, "meta", None) or ui_resource_meta(t.name)
        if meta is not None:
            entry["_meta"] = meta
        view.append(entry)
    return view


def _handle_tools_list(principal: Principal | None = None) -> dict[str, Any]:
    """tools/list:全部可见工具 + toolsVersion(ETag 风格,真实变更才自增)。

    本层无状态直通(实时枚举 _TOOLS,无缓存),toolsVersion 取自 capability_gate 的共享
    计数器:客户端拿到变化后的值即知需要重拉。
    """
    return {"tools": tool_view_for_principal(principal), "toolsVersion": tools_revision()}


def visible_resources(principal: Principal | None) -> list[MCPResource]:
    """已登记且在调用方 scope 内的资源(视图与 resources/read 裁决同一张表)。"""
    out: list[MCPResource] = []
    for r in _RESOURCES:
        scope = scope_of_resource(r.uri)
        if scope is None:
            continue  # 未在 MCP 面登记 → 不列也不可读
        if principal is not None and (
            not principal.has_scope(scope) or scope_denied_for_channel(principal, scope)
        ):
            # 机器凭据通道读不到的 scope(platform 域 / thirdPartyEligible=false)不得列出来:
            # 这一张表若只判 has_scope,就会广告出一个一读就 403 的资源,而本函数头注承诺的
            # "视图与 resources/read 裁决同一张表"当场落空(2026-09-28 实测到这一格)。
            continue
        out.append(r)
    return out


def _handle_resources_list(principal: Principal | None = None) -> dict[str, Any]:
    """resources/list:内部资源定义(会话记忆 / skill 清单 / agent 配置)。"""
    return {
        "resources": [
            {"uri": r.uri, "name": r.name, "description": r.description, "mimeType": r.mime_type}
            for r in visible_resources(principal)
        ]
    }


class UnknownResourceError(ValueError):
    """未登记资源:按 JSON-RPC INVALID_PARAMS(-32602)回,与 export 侧 SDK 映射同码。"""

    def __init__(self, uri: str) -> None:
        super().__init__(f"未登记的资源 URI: {uri}")
        self.uri = str(uri)


async def _handle_resources_read(params: dict[str, Any], *, principal: Principal) -> dict[str, Any]:
    """resources/read:登记校验 → scope 闸 → 限流闸 → 引擎取值 → MCP contents 帧。"""
    uri_raw = params.get("uri")
    if not isinstance(uri_raw, str) or not uri_raw.strip():
        raise ValueError("uri 不能为空")
    uri = uri_raw.strip()
    resource = next((r for r in _RESOURCES if r.uri == uri), None)
    scope = scope_of_resource(uri)
    if resource is None or scope is None:
        # 与 export 侧同码:SDK 把"未知资源"映射成 INVALID_PARAMS,两端保持一致更省事
        raise UnknownResourceError(uri)
    enforce_scope(principal, scope, resource_label=f"资源 {uri}")
    release = enforce_rate_limit(principal, scope, resource_label=f"资源 {uri}")
    try:
        read = await mcp_server.read_resource(uri)
    finally:
        release()
    content = read.get("content") if isinstance(read, dict) else None
    if isinstance(read, dict) and read.get("ok") is False:
        raise ValueError(str(read.get("error") or f"资源 {uri} 读取失败"))
    # MCP Apps(2026-12-07):HTML 资源必须原样作为 text 返回。若走 json.dumps,HTML 会被
    # 包成带引号转义的 JSON 字符串,iframe 拿到的是 `"<!doctype html>..."` 而不是文档。
    if resource.mime_type.startswith("text/html"):
        text = content if isinstance(content, str) else str(content or "")
    else:
        text = json.dumps(content, ensure_ascii=False, default=str)
    return {
        "contents": [
            {
                "uri": uri,
                "mimeType": resource.mime_type,
                "text": text,
            }
        ]
    }


# ---------------------------------------------------------------------------
# 3. prompts
# ---------------------------------------------------------------------------


def _handle_prompts_list() -> dict[str, Any]:
    """prompts/list:返回内部提示词定义(代码审查/Bug 修复等)。"""
    return {
        "prompts": [
            {"name": p.name, "description": p.description, "arguments": p.arguments} for p in _PROMPTS
        ]
    }


def _handle_prompts_get(params: dict[str, Any]) -> dict[str, Any]:
    """prompts/get:标准 messages 帧 + 历史 prompt 定义字段(向后兼容既有客户端)。"""
    name = str(params.get("name", "")).strip()
    if not name:
        raise ValueError("name 不能为空")
    arguments_raw = params.get("arguments")
    arguments: dict[str, Any] = arguments_raw if isinstance(arguments_raw, dict) else {}
    for p in _PROMPTS:
        if p.name == name:
            definition = {"name": p.name, "description": p.description, "arguments": p.arguments}
            rendered = mcp_server.invoke_prompt(name, arguments)
            text = str(rendered.get("prompt", "")) if isinstance(rendered, dict) else ""
            return {
                "prompt": definition,
                "description": p.description,
                "messages": [{"role": "user", "content": {"type": "text", "text": text}}],
            }
    return {"prompt": None, "messages": []}


# ---------------------------------------------------------------------------
# 4. tools/call
# ---------------------------------------------------------------------------


async def _handle_tools_call(params: dict[str, Any], *, principal: Principal) -> dict[str, Any]:
    """tools/call:门禁 → 限流 → 执行,结果包装为 MCP text content。

    2026-07-28 两条增强路径在这里分叉:
    - 客户端声明了 Tasks 扩展且工具属于长任务集 → 先落库再回 ``resultType:"task"``;
    - 客户端声明了 elicitation 且工具是 ``ask_user_question`` → 回
      ``resultType:"input_required"`` + 签名 ``requestState``,重试时走 MRTR 分支。
    未声明能力的旧客户端仍拿到原来的同步 CallToolResult,不会因升级而退化。
    """
    name = str(params.get("name", "")).strip()
    if not name:
        raise ValueError("name 不能为空")
    arguments = params.get("arguments") or {}
    if not isinstance(arguments, dict):
        raise ValueError("arguments 必须是对象")

    # 不存在的工具按 MCP 语义回 isError 结果(客户端可自行纠错);
    # 存在但未登记/ scope 不足才是授权决策,由 enforce_tool_access 抛 403。
    if not any(t.name == name for t in _TOOLS):
        text = json.dumps({"ok": False, "error": f"未知工具: {name}"}, ensure_ascii=False)
        return {"content": [{"type": "text", "text": text}], "isError": True}

    # MRTR 重试:客户端带 inputResponses + 原样 requestState 回来,不再执行真实工具。
    if "inputResponses" in params or "requestState" in params:
        return _handle_mrtr_retry(params, name=name, arguments=arguments, principal=principal)

    decision = enforce_tool_access(principal, name)

    # ask_user_question 的首轮:客户端会渲染表单,服务端不应阻塞在工具里等一个
    # 永远不会来的宿主。只对声明 elicitation 的客户端启用,旧客户端保持原行为。
    if name == "ask_user_question" and supports_elicitation(params):
        return _mrtr_ask_user(arguments, principal=principal)

    # 长任务增强:先落库(SQLite)再启动后台协程;CreateTaskResult 返回时 tasks/get 已可查。
    if supports_extension(params, TASK_EXTENSION) and name in task_augmentable_tools():
        store = get_task_store()
        store.recover_expired()
        task = store.create(owner=principal.sub, tool=name, arguments=arguments)
        _RUNNING_TASKS[task["taskId"]] = asyncio.create_task(
            _run_tool_task(task["taskId"], name, arguments, principal)
        )
        return {"resultType": "task", **task}

    release = enforce_rate_limit(principal, decision.required_scope, resource_label=f"工具 {name}")
    try:
        result = await mcp_server.call_tool(
            name,
            arguments,
            user_role=principal.role,
            user_id=principal.sub,
            session_id=None,
        )
    finally:
        release()
    return _call_tool_result(_validated_tool_result(name, result))


def _validated_tool_result(name: str, result: dict[str, Any]) -> dict[str, Any]:
    """输出契约与 tools/list 的 outputSchema 同源:声明了就必须按声明给。"""
    error = validate_tool_output(name, result)
    if error is None:
        return result
    return {
        "ok": False,
        "tool": name,
        "error": "TOOL_OUTPUT_INVALID",
        "message": error,
    }


def _call_tool_result(result: dict[str, Any]) -> dict[str, Any]:
    """把工具 dict 结果包装为 CallToolResult;structuredContent 只在对象结果时出现。"""
    payload: dict[str, Any] = {
        "content": [
            {"type": "text", "text": json.dumps(result, ensure_ascii=False, default=str)}
        ],
        "isError": bool(result.get("ok") is False or result.get("error")),
    }
    if isinstance(result, dict):
        payload["structuredContent"] = result
    return payload


async def _run_tool_task(
    task_id: str,
    name: str,
    arguments: dict[str, Any],
    principal: Principal,
) -> None:
    """后台执行一个 MCP 任务;完成/失败都写持久任务,客户端用 tasks/get 取。"""
    store = get_task_store()
    try:
        # ask_user_question 在任务里不能阻塞 worker 等宿主:先进入 input_required,
        # 客户端用 tasks/update 带 inputResponses 回来,由任务层直接收口。
        if name == "ask_user_question":
            try:
                input_requests = _ask_user_input_requests(arguments)
            except ValueError as exc:
                store.fail(
                    task_id,
                    {"code": ERR_INVALID_PARAMS, "message": str(exc)[:300]},
                    message=str(exc)[:300],
                )
                return
            store.mark_input_required(
                task_id, input_requests, message="waiting for user answer"
            )
            return
        result = await mcp_server.call_tool(
            name,
            arguments,
            user_role=principal.role,
            user_id=principal.sub,
            session_id=None,
        )
        store.complete(task_id, _call_tool_result(_validated_tool_result(name, result)))
    except asyncio.CancelledError:
        # tasks/cancel 已经把库里的状态改成 cancelled;这里不再覆盖。
        raise
    except Exception as exc:  # noqa: BLE001 - 任务失败必须落库,不能只留日志
        logger.exception("[mcp_official] 任务 %s 执行失败: %s", task_id, exc)
        store.fail(
            task_id,
            {"code": ERR_INTERNAL, "message": f"工具执行失败: {exc}"[:300]},
            message=str(exc)[:300],
        )
    finally:
        _RUNNING_TASKS.pop(task_id, None)


def _ask_user_input_requests(arguments: dict[str, Any]) -> dict[str, Any]:
    """把 ask_user_question 的参数转成 elicitation/create 的 inputRequests。"""
    question = str(arguments.get("question") or "").strip()
    if not question:
        raise ValueError("ask_user_question 缺少 question")
    options = arguments.get("options")
    properties: dict[str, Any] = {
        "answer": {
            "type": "string",
            "description": "用户对问题的答复",
        }
    }
    labels: list[str] = []
    if isinstance(options, list):
        for item in options:
            if isinstance(item, str):
                labels.append(item)
            elif isinstance(item, dict):
                label = item.get("label") or item.get("value") or item.get("text")
                if isinstance(label, str) and label.strip():
                    labels.append(label.strip())
    if labels:
        properties["answer"]["enum"] = labels
    requested_schema: dict[str, Any] = {
        "type": "object",
        "properties": properties,
        "required": ["answer"],
        "additionalProperties": False,
    }
    return {
        "question": {
            "method": "elicitation/create",
            "params": {
                "mode": "form",
                "message": question,
                "requestedSchema": requested_schema,
            },
        }
    }


def _mrtr_ask_user(arguments: dict[str, Any], *, principal: Principal) -> dict[str, Any]:
    """ask_user_question → MRTR InputRequiredResult(elicitation/create)。"""
    return {
        "resultType": "input_required",
        "inputRequests": _ask_user_input_requests(arguments),
        "requestState": make_request_state(
            principal_sub=principal.sub,
            tool="ask_user_question",
            arguments=arguments,
        ),
    }


def _elicitation_decision(
    responses: dict[str, Any], *, key: str = "question"
) -> tuple[str, str | None]:
    """解析 elicitation 响应,返回 (action, answer);decline/cancel 不要求 answer。"""
    answer = responses.get(key)
    if not isinstance(answer, dict):
        raise ValueError(f"inputResponses.{key} 必须是 elicitation 响应对象")
    action = str(answer.get("action") or "").strip()
    if action and action != "accept":
        return action, None
    content = answer.get("content")
    value: Any = None
    if isinstance(content, dict):
        value = content.get("answer") or content.get("value") or content.get("text")
    elif isinstance(content, str):
        value = content
    if not isinstance(value, str) or not value.strip():
        raise ValueError("elicitation 响应缺少 answer")
    return "accept", value.strip()


def _handle_mrtr_retry(
    params: dict[str, Any],
    *,
    name: str,
    arguments: dict[str, Any],
    principal: Principal,
) -> dict[str, Any]:
    """校验 requestState 并把 inputResponses 变成 ask_user_question 的最终结果。"""
    if name != "ask_user_question":
        raise ValueError("requestState 只服务于 ask_user_question 的 MRTR 重试")
    enforce_tool_access(principal, name)
    token = params.get("requestState")
    if not isinstance(token, str) or not token:
        raise ValueError("requestState 缺失")
    if not verify_request_state(
        token,
        principal_sub=principal.sub,
        tool=name,
        arguments=arguments,
    ):
        raise ValueError("requestState 无效或已过期")
    responses = params.get("inputResponses")
    if not isinstance(responses, dict):
        raise ValueError("inputResponses 必须是对象")
    action, value = _elicitation_decision(responses, key="question")
    if action != "accept":
        result = {
            "tool": "ask_user_question",
            "ok": False,
            "error": "USER_DECLINED",
            "message": f"用户未提交答复(action={action})",
        }
        return _call_tool_result(result)
    result = {"tool": "ask_user_question", "ok": True, "answer": value}
    return _call_tool_result(result)



# ---------------------------------------------------------------------------
# 5. Tasks 扩展 + MRTR 状态 + subscriptions/listen
# ---------------------------------------------------------------------------


def _require_tasks_extension(params: dict[str, Any]) -> None:
    """tasks/* 属于扩展方法:客户端没声明就不受理(-32021),不能悄悄当核心方法跑。"""
    if not supports_extension(params, TASK_EXTENSION):
        raise MissingClientCapability(
            "客户端未声明 io.modelcontextprotocol/tasks 扩展,不能调用任务方法",
            extension=TASK_EXTENSION,
        )


def _task_or_raise(task_id: str, principal: Principal) -> dict[str, Any]:
    if not task_id:
        raise ValueError("taskId 不能为空")
    record = get_task_store().get(task_id, owner=principal.sub)
    if record is None:
        # 不区分"不存在"与"不属于你",避免任务 id 成为跨主体探测面。
        raise ValueError("Failed to retrieve task: Task not found")
    return record


def _handle_tasks_get(params: dict[str, Any], principal: Principal) -> dict[str, Any]:
    _require_tasks_extension(params)
    record = _task_or_raise(str(params.get("taskId") or "").strip(), principal)
    return {"resultType": "complete", **record}


def _handle_tasks_update(params: dict[str, Any], principal: Principal) -> dict[str, Any]:
    """tasks/update:把 inputResponses 交给等待中的任务,完成/失败都落库。"""
    _require_tasks_extension(params)
    task_id = str(params.get("taskId") or "").strip()
    record = _task_or_raise(task_id, principal)
    responses = params.get("inputResponses")
    if responses is not None and not isinstance(responses, dict):
        raise ValueError("inputResponses 必须是对象")
    status = str(record.get("status") or "")
    if status in {"failed", "cancelled"}:
        raise ValueError("任务已终止,不能再 update")
    if status == "completed":
        raise ValueError("任务已完成,不能再 update")
    if status != "input_required":
        raise ValueError("任务当前不在等待输入")
    if get_task_store().tool_of(task_id, owner=principal.sub) != "ask_user_question":
        raise ValueError("当前任务不支持 inputResponses")
    if not isinstance(responses, dict):
        raise ValueError("任务等待输入时必须提供 inputResponses")
    action, value = _elicitation_decision(responses, key="question")
    if action != "accept":
        result = {
            "tool": "ask_user_question",
            "ok": False,
            "error": "USER_DECLINED",
            "message": f"用户未提交答复(action={action})",
        }
    else:
        result = {"tool": "ask_user_question", "ok": True, "answer": value}
    if not get_task_store().complete(task_id, _call_tool_result(result)):
        raise ValueError("任务状态已变化,提交答复失败")
    return {"resultType": "complete"}


def _handle_tasks_cancel(params: dict[str, Any], principal: Principal) -> dict[str, Any]:
    _require_tasks_extension(params)
    task_id = str(params.get("taskId") or "").strip()
    record = get_task_store().cancel(task_id, owner=principal.sub)
    if record is None:
        raise ValueError("Failed to cancel task: Task not found")
    handle = _RUNNING_TASKS.pop(task_id, None)
    if handle is not None and not handle.done():
        handle.cancel()
    return {"resultType": "complete"}


def _subscription_ack(
    params: dict[str, Any], principal: Principal, *, subscription_id: Any
) -> dict[str, Any]:
    """按客户端显式请求生成 ack;只回我们支持且客户端要了的过滤器。"""
    notifications = params.get("notifications")
    if notifications is None:
        notifications = {}
    if not isinstance(notifications, dict):
        raise ValueError("notifications 必须是对象")
    task_ids_raw = notifications.get("taskIds")
    if task_ids_raw is None:
        return {}
    if not supports_extension(params, TASK_EXTENSION):
        raise MissingClientCapability(
            "客户端未声明 io.modelcontextprotocol/tasks 扩展,不能订阅任务通知",
            extension=TASK_EXTENSION,
        )
    if not isinstance(task_ids_raw, list) or not all(isinstance(x, str) for x in task_ids_raw):
        raise ValueError("notifications.taskIds 必须是字符串数组")
    store = get_task_store()
    accepted: list[str] = []
    for task_id in task_ids_raw:
        if task_id in accepted:
            continue
        if store.get(task_id, owner=principal.sub) is None:
            continue
        accepted.append(task_id)
    return {"taskIds": accepted}


async def _subscriptions_stream(
    params: dict[str, Any],
    principal: Principal,
    *,
    subscription_id: Any,
    ack: dict[str, Any],
) -> AsyncIterator[str]:
    """SSE 长连接:先 ack,再按 taskIds 推 notifications/tasks,超时或断连即收尾。

    只实现 ``taskIds`` 过滤;``toolsListChanged`` 等字段既未请求也不支持,ack 里不出现。
    任务快照按 tasks/get 的完整 DetailedTask 推,客户端不需要再轮询。
    """
    meta = {SUBSCRIPTION_ID_KEY: subscription_id}
    yield _sse_frame(
        {
            "jsonrpc": "2.0",
            "method": "notifications/subscriptions/acknowledged",
            "params": {"_meta": meta, "notifications": ack},
        }
    )
    task_ids = [str(x) for x in (ack.get("taskIds") or [])]
    store = get_task_store()
    seen: dict[str, str] = {}
    max_seconds = max(0.0, float(os.environ.get("IHUI_MCP_SUBSCRIPTION_MAX_SECONDS", "300")))
    deadline = asyncio.get_running_loop().time() + max_seconds
    while task_ids and asyncio.get_running_loop().time() < deadline:
        for task_id in task_ids:
            record = store.get(task_id, owner=principal.sub)
            if record is None:
                continue
            signature = json.dumps(record, ensure_ascii=False, sort_keys=True, default=str)
            if seen.get(task_id) == signature:
                continue
            seen[task_id] = signature
            yield _sse_frame(
                {
                    "jsonrpc": "2.0",
                    "method": "notifications/tasks",
                    "params": {"_meta": meta, **record},
                }
            )
        await asyncio.sleep(1.0)
    # 长连接优雅收尾:用同一个订阅 id 回一条 complete,客户端据此关闭流。
    yield _sse_frame(
        {
            "jsonrpc": "2.0",
            "id": subscription_id,
            "result": {"resultType": "complete", "_meta": meta},
        }
    )


# ---------------------------------------------------------------------------
# 6. 通知
# ---------------------------------------------------------------------------


async def _handle_notification(method: str) -> dict[str, Any]:
    """处理 JSON-RPC 通知(无 id,规范:通知不得产生 error,一律空 result)。

    notifications/tools/list_changed 是**客户端→服务端**方向的上报(本层无状态直通,
    服务端不持工具缓存):把共享版本号自增,并把变更广播转给 export 层的真实长连接会话
    (SSE / streamable),让"有长连接的客户端"立刻收到 notifications/tools/list_changed。
    本端点自己仍然无法回推 —— 所以 capabilities.tools.listChanged 声明为 false。
    """
    if method == "notifications/tools/list_changed":
        await refresh_tools_revision(None, reason="官方带内层收到客户端 list_changed 上报")
    else:
        logger.debug("[mcp_official] 忽略未知通知: %s", method)
    return {}


# ---------------------------------------------------------------------------
# 6. 单条消息派发(被单请求与批量两条路径共用)
# ---------------------------------------------------------------------------

_HANDLED_METHODS: Final[frozenset[str]] = frozenset(
    {
        "initialize",
        "server/discover",
        "tools/list",
        "tools/call",
        "ping",
        "resources/list",
        "resources/read",
        "prompts/list",
        "prompts/get",
        "tasks/get",
        "tasks/update",
        "tasks/cancel",
        "subscriptions/listen",
    }
)


def _dispatch_method(method: str) -> tuple[str, str]:
    """方法名分类:('handler', method) / ('notification', method) / ('unknown', method)。"""
    if method in _HANDLED_METHODS:
        return "handler", method
    if method.startswith("notifications/"):
        return "notification", method
    return "unknown", method


async def _dispatch_message(payload: dict[str, Any], principal: Principal) -> tuple[int, dict[str, Any] | None]:
    """派发单条 JSON-RPC 消息。

    Returns:
        (HTTP 状态码, 响应体)。响应体为 None 表示这是通知,按规范不得回包
        (端点侧回 202 空体;批量里则直接省略该元素)。
    """
    method = str(payload.get("method", ""))
    params_raw = payload.get("params")
    params: dict[str, Any] = params_raw if isinstance(params_raw, dict) else {}
    msg_id = payload.get("id")
    kind, _ = _dispatch_method(method)

    if kind == "notification":
        await _handle_notification(method)
        return 202, None

    if kind == "unknown":
        return 404, _jsonrpc_error(
            ERR_METHOD_NOT_FOUND, f"Method not found: {method}", msg_id=msg_id
        )

    try:
        if method == "initialize":
            result: Any = _handle_initialize(params)
        elif method == "server/discover":
            result = _handle_server_discover()
        elif method == "ping":
            result = {}
        elif method == "tools/list":
            result = _handle_tools_list(principal)
        elif method == "resources/list":
            result = _handle_resources_list(principal)
        elif method == "resources/read":
            result = await _handle_resources_read(params, principal=principal)
        elif method == "prompts/list":
            result = _handle_prompts_list()
        elif method == "prompts/get":
            result = _handle_prompts_get(params)
        elif method == "tools/call":
            result = await _handle_tools_call(params, principal=principal)
        elif method == "tasks/get":
            result = _handle_tasks_get(params, principal)
        elif method == "tasks/update":
            result = _handle_tasks_update(params, principal)
        elif method == "tasks/cancel":
            result = _handle_tasks_cancel(params, principal)
        elif method == "subscriptions/listen":
            # 非 SSE 的普通 POST 不走长连接:明确拒绝,避免客户端以为订阅已建立。
            raise ValueError("subscriptions/listen 需要 Accept: text/event-stream")
        else:  # pragma: no cover - _dispatch_method 已过滤
            raise ValueError(f"unsupported method: {method}")
    except MissingClientCapability as e:
        return 200, _jsonrpc_error(
            ERR_MISSING_CLIENT_CAPABILITY,
            str(e),
            {"requiredCapabilities": {"extensions": {e.extension: {}}}},
            msg_id=msg_id,
        )
    except ValueError as e:  # 参数非法 / 未登记资源
        return 400, _jsonrpc_error(ERR_INVALID_PARAMS, str(e), msg_id=msg_id)
    except ScopeDeniedError as e:
        # 403 必须 HTTP 状态 + JSON-RPC error 双表达:标准 MCP 客户端按 HTTP 码判定授权失败
        denial: dict[str, Any] = {"errorCode": e.error_code, "requiredScope": e.required_scope}
        return e.http_status, _jsonrpc_error(ERR_INTERNAL, e.message, denial, msg_id=msg_id)
    except RateLimitExceeded as e:
        throttled: dict[str, Any] = e.to_body()
        return e.http_status, _jsonrpc_error(
            ERR_INTERNAL,
            e.message,
            {"errorCode": e.error_code, "retryAfterMs": throttled["retryAfterMs"]},
            msg_id=msg_id,
        )
    except Exception as e:  # noqa: BLE001 - 工具执行异常统一包装为 JSON-RPC 错误
        logger.exception("[mcp_official] %s 执行异常: %s", method, e)
        return 500, _jsonrpc_error(ERR_INTERNAL, f"Internal error: {e}", msg_id=msg_id)

    return 200, _jsonrpc_result(result, msg_id)


# ---------------------------------------------------------------------------
# 7. 批量请求
# ---------------------------------------------------------------------------


def _batch_reject(message: str, msg_id: Any = None) -> JSONResponse:
    """整批拒绝(批量本身非法 → 单个 error 对象,规范如此)。"""
    return JSONResponse(
        _jsonrpc_error(ERR_INVALID_REQUEST, message, msg_id=msg_id), status_code=400
    )


async def _handle_batch(items: list[Any], principal: Principal) -> JSONResponse:
    """JSON-RPC 批量:逐元素独立派发,逐元素结果;授权/限流失败只影响自己那一格。"""
    if not items:
        return _batch_reject("Invalid Request: 批量请求不得为空数组")
    if len(items) > MAX_BATCH_SIZE:
        return _batch_reject(f"Invalid Request: 批量请求元素数超过上限 {MAX_BATCH_SIZE}")
    responses: list[dict[str, Any]] = []
    for item in items:
        if not isinstance(item, dict) or "method" not in item:
            # 嵌套批量与非对象元素都属于非法的"批内条目",按 JSON-RPC 回单个 error
            item_id = item.get("id") if isinstance(item, dict) else None
            responses.append(
                _jsonrpc_error(ERR_INVALID_REQUEST, "Invalid Request: 批内元素非法", msg_id=item_id)
            )
            continue
        _, body = await _dispatch_message(item, principal)
        if body is not None:  # 通知不回元素(规范:通知无响应)
            responses.append(body)
    if not responses:
        return JSONResponse(content={}, status_code=202)  # 全是通知:无业务响应体
    return JSONResponse(responses, status_code=200)


# ---------------------------------------------------------------------------
# 8. 进度帧(SSE 升级)
# ---------------------------------------------------------------------------


def _sse_frame(message: dict[str, Any]) -> str:
    """JSON-RPC 消息 → streamable HTTP 的 SSE 帧(帧级 traceId 经共享注入点,承 G-248 R3)。"""
    payload = with_frame_trace_id("message", message)
    return f"event: message\ndata: {json.dumps(payload, ensure_ascii=False, default=str)}\n\n"


def _progress_token_of(params: dict[str, Any]) -> str | int | None:
    """从 params._meta.progressToken 取进度令牌(非字符串/数字一律视为没要,不做猜测)。"""
    meta_raw = params.get("_meta")
    if not isinstance(meta_raw, dict):
        return None
    token = meta_raw.get("progressToken")
    if isinstance(token, bool):
        return None
    if isinstance(token, (str, int)):
        return token
    return None


def _wants_event_stream(request: Request) -> bool:
    """客户端是否接受 SSE 响应(streamable HTTP 客户端会同时 Accept 两种)。"""
    return ACCEPT_EVENT_STREAM in (request.headers.get("accept") or "").lower()


async def _progress_stream(
    payload: dict[str, Any], principal: Principal, token: str | int
) -> AsyncIterator[str]:
    """把一次 tools/call 的响应升级为 SSE 流:受理帧 → 心跳进度帧 → 结果帧。

    进度值取"累计秒数"(单调递增、无 total):内部引擎不回传分阶段计数,任何百分比
    都是编造。elapsed ms 与超时预算写在 message 里,是真实可得的事实。
    """
    frames: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue()
    name = str((payload.get("params") or {}).get("name", "")) if isinstance(payload.get("params"), dict) else ""

    async def _report(progress: float, message: str) -> None:
        await frames.put(
            {
                "jsonrpc": "2.0",
                "method": "notifications/progress",
                "params": {"progressToken": token, "progress": progress, "message": message},
            }
        )

    async def _worker() -> None:
        try:
            _, body = await await_with_progress_heartbeat(
                _dispatch_message(payload, principal),
                _report,
                interval_s=PROGRESS_HEARTBEAT_INTERVAL_S,
                label=f"工具 {name} 执行中",
            )
            await frames.put(body)
        except Exception as exc:  # noqa: BLE001 - 流内不得抛,统一转 JSON-RPC error 帧
            logger.exception("[mcp_official] 进度流执行异常: %s", exc)
            msg_id = payload.get("id")
            msg_id = msg_id if isinstance(msg_id, (str, int)) else None
            await frames.put(_jsonrpc_error(ERR_INTERNAL, f"Internal error: {exc}", msg_id=msg_id))
        finally:
            await frames.put(None)

    await _report(0, f"已受理 tools/call {name}(progressToken 已登记)")
    task = asyncio.create_task(_worker())
    try:
        while True:
            message = await frames.get()
            if message is None:
                break
            yield _sse_frame(message)
    finally:
        if not task.done():
            task.cancel()
        # 取消/异常都要收干净,避免 "Task exception was never retrieved" 噪音
        with suppress(asyncio.CancelledError, Exception):
            await task


# ---------------------------------------------------------------------------
# 9. 端点
# ---------------------------------------------------------------------------


@router.post("/mcp", response_model=None)
async def mcp_official_endpoint(request: Request) -> JSONResponse | StreamingResponse:
    """官方 MCP 协议单入口(streamable HTTP 简化版)。

    请求体:单个 JSON-RPC 2.0 消息,或消息数组(批量)。
    - 有 id → result/error 信封
    - 通知 → 202 空体
    - 批量 → 逐元素结果数组(纯通知批 → 202 空体)
    - tools/call + ``_meta.progressToken`` + Accept: text/event-stream → SSE 流
    """
    # O1 收权:匿名一律 401。凭据形态 = IHUI JWT 或内网可信头 X-IHUI-Principal(apps/api 签发)
    try:
        principal = resolve_principal_from_headers(dict(request.headers))
    except PrincipalAuthError as e:
        return JSONResponse(_jsonrpc_error(ERR_INVALID_REQUEST, e.message), status_code=e.http_status)

    raw = await request.body()
    try:
        payload: object = json.loads(raw.decode("utf-8") or "null")
    except (ValueError, UnicodeDecodeError):
        return JSONResponse(_jsonrpc_error(ERR_PARSE, "Parse error"), status_code=400)

    if isinstance(payload, list):
        return await _handle_batch(payload, principal)

    if not isinstance(payload, dict) or "method" not in payload:
        return JSONResponse(_jsonrpc_error(ERR_INVALID_REQUEST, "Invalid Request"), status_code=400)

    params_raw = payload.get("params")
    params: dict[str, Any] = params_raw if isinstance(params_raw, dict) else {}
    method = str(payload.get("method", ""))
    msg_id = payload.get("id")
    if method == "subscriptions/listen":
        if not isinstance(msg_id, (str, int)) or isinstance(msg_id, bool):
            return JSONResponse(
                _jsonrpc_error(ERR_INVALID_REQUEST, "subscriptions/listen 需要字符串或数字 id"),
                status_code=400,
            )
        if not _wants_event_stream(request):
            return JSONResponse(
                _jsonrpc_error(ERR_INVALID_REQUEST, "subscriptions/listen 需要 Accept: text/event-stream"),
                status_code=406,
            )
        try:
            ack = _subscription_ack(params, principal, subscription_id=msg_id)
        except MissingClientCapability as e:
            return JSONResponse(
                _jsonrpc_error(
                    ERR_MISSING_CLIENT_CAPABILITY,
                    str(e),
                    {"requiredCapabilities": {"extensions": {e.extension: {}}}},
                    msg_id=msg_id,
                ),
                status_code=200,
            )
        except ValueError as e:
            return JSONResponse(
                _jsonrpc_error(ERR_INVALID_PARAMS, str(e), msg_id=msg_id),
                status_code=400,
            )
        return StreamingResponse(
            _subscriptions_stream(params, principal, subscription_id=msg_id, ack=ack),
            media_type=ACCEPT_EVENT_STREAM,
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    token = _progress_token_of(params)
    if method == "tools/call" and token is not None and _wants_event_stream(request):
        return StreamingResponse(
            _progress_stream(payload, principal, token),
            media_type=ACCEPT_EVENT_STREAM,
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    status, body = await _dispatch_message(payload, principal)
    if body is None:  # 通知:不回业务体
        return JSONResponse({}, status_code=200)
    return JSONResponse(body, status_code=status)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
