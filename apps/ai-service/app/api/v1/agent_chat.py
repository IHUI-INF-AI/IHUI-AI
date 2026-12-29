# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""POST /api/v1/ai/master/agents/{definition_id}/chat{,/stream} —— 跟单个智能体单聊。

与总管对话的区别只有三处，且都在服务端固定，不由客户端传：
- 人格来自该定义自己的 `systemPrompt`（注册表是唯一真源，这里不复制第二份）；
- 工具面固定为 `subagent_tools` 一个入口：能读写文件、跑命令、查资料、出内容，
  但改注册表、派单编排、资金人事台账、定时与跨会话消息都在包内被拒（见
  `services/master_tools/subagent_pack.py`），身份 role 不提升；
- 会话 ID 带 `agent-<定义ID>-` 前缀，历史与列表按定义可筛。

权限沿用注册表读权限：内部票据带着用户身份去 inspect，看不到的定义拿不到。
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from ...agents.master_profile import SUBAGENT_TOOL_NAMES
from ...core.default_model import default_chat_model
from ...core.internal_ticket import internal_service_headers
from ...core.jwt_auth import (
    DEV_ANONYMOUS_PRINCIPAL,
    require_request_user_id,
    resolve_request_role_id,
)
from ...middleware.output_safety import annotate_ai_generated, apply_disclaimers, scan_output
from ...services.conversation import SessionOwnershipError, conversation_service
from ...services.master_model_tier import deployment_master_model
from ...services.memory import memory_store
from ...services.prompt_supplement import append_system_prompt
from .master_chat import (
    _history_timestamp,
    _humanize_llm_failure,
    _master_model_for,
)

router = APIRouter()
logger = logging.getLogger(__name__)

AGENT_SESSION_PREFIX = "agent-"

# 单聊边界说明（唯一一份）。写成"能做 + 不做"，因为模型最容易越界的是
# 把"我有工具"当成"我该管别的智能体"。
_BOUNDARY_NOTE = (
    "现在你以「{name}」的身份与用户单独对话，不是总管。"
    "你可以直接动手干活：读写文件、跑命令、查资料、出内容与图片、看网页与桌面，"
    "做完把结果讲清楚、把产物位置说明白。"
    "这四类不归你，遇到了明确告诉用户回总管那说，不要绕："
    "改/建/停/删智能体、给别的智能体派活或编排、对外发布与投放、动钱与人事台账。"
)


class AgentChatRequest(BaseModel):
    """单智能体对话请求。"""

    message: str = Field(..., min_length=1, max_length=8000, description="用户输入")
    session_id: str | None = Field(None, description="会话 ID（空则新建）")
    model: str | None = Field(None, description="模型覆盖（空用定义里的模型或默认）")
    max_iterations: int = Field(
        4, ge=1, le=6, description="工具循环轮次；单聊也有工具，默认给 4 轮"
    )
    attachment_context: str | None = Field(
        None,
        max_length=200_000,
        description="附件正文块（与总管同一条通道，前端解析后整块上送）",
    )
    custom_instructions: str | None = Field(
        None,
        max_length=4000,
        description="桌面端自定义长期指令补充段（用户本机设置，由服务端拼进系统提示词末尾）",
    )
    model_speed: str | None = Field(
        None,
        max_length=16,
        description="桌面端模型速度档：fastest 且定义未固定模型/未显式指定 model 时走既有免费快档模型",
    )


def _compose_user_input(req: AgentChatRequest) -> str:
    message = req.message.strip()
    context = (req.attachment_context or "").strip()
    if not context:
        return message
    return f"{message}\n\n---\n\n{context}"


def agent_session_id(definition_id: str, session_id: str | None) -> str:
    """新会话带 `agent-<定义ID>-` 前缀；已传入的原样沿用（断开上下文比丢列表严重）。"""
    if session_id and session_id.strip():
        return session_id.strip()
    stamp = int(datetime.now(UTC).timestamp() * 1000)
    return f"{AGENT_SESSION_PREFIX}{definition_id}-{stamp}"


def _api_base_url() -> str:
    """注册表在 api 服务（8802），与 ai-service 自己的对外地址不是同一个。"""
    for key in ("IHUI_API_BASE_URL", "API_BASE_URL", "INTERNAL_API_BASE_URL"):
        value = str(os.getenv(key) or "").strip()
        if value:
            return value.rstrip("/")
    return "http://127.0.0.1:8802"


async def _fetch_definition(user_id: str | None, definition_id: str) -> dict[str, Any]:
    """用内部票据去注册表 inspect 一份定义；取不到就按 404/503 明确拒绝。"""
    if not user_id:
        raise HTTPException(status_code=401, detail="单聊需要登录账号")
    headers = internal_service_headers(user_id, "agent-registry")
    payload = {"action": "inspect", "id": definition_id}
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                f"{_api_base_url()}/api/internal/agent-registry/ops",
                headers=headers,
                json=payload,
            )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=503, detail="注册表暂时连不上，稍后再试") from exc

    try:
        body = response.json()
    except ValueError as exc:
        raise HTTPException(status_code=503, detail="注册表返回了非 JSON 响应") from exc

    if response.status_code in (403, 404):
        raise HTTPException(status_code=404, detail="找不到这个智能体，或它不在你的可见范围内")
    if response.status_code >= 400 or body.get("code") != 0:
        raise HTTPException(
            status_code=503,
            detail=str(body.get("message") or f"注册表请求失败 HTTP {response.status_code}"),
        )
    data = body.get("data")
    result = data.get("result") if isinstance(data, dict) else None
    if not isinstance(result, dict):
        raise HTTPException(status_code=503, detail="注册表响应缺少定义内容")
    definition = result.get("definition") if isinstance(result.get("definition"), dict) else result
    if not isinstance(definition, dict) or not definition.get("id"):
        raise HTTPException(status_code=503, detail="注册表响应里没有可用的定义")
    return definition


def _build_agent_system_prompt(
    definition: dict[str, Any], custom_instructions: object = ""
) -> str:
    """定义的人格 + 单聊边界 + 可选的桌面端自定义长期指令补充。"""
    name = str(definition.get("displayName") or definition.get("name") or "这个智能体").strip()
    prompt = str(definition.get("systemPrompt") or "").strip()
    if not prompt:
        description = str(definition.get("description") or "").strip()
        prompt = f"你是「{name}」。" + (f"{description}" if description else "")
    base = f"{prompt}\n\n——\n{_BOUNDARY_NOTE.format(name=name)}"
    return append_system_prompt(base, custom_instructions)


async def _resolve_agent_model(
    definition: dict[str, Any], req: AgentChatRequest, user_id: str | None
) -> str:
    """单聊模型：定义固定模型 > 请求显式 model > 桌面最快档 > 部署默认。

    最快档复用总管 `_master_model_for(..., "fastest")` 的免费快档口径，不另建模型表。
    """
    pinned = str(definition.get("model") or "").strip() or str(req.model or "").strip()
    if pinned:
        return pinned
    if str(req.model_speed or "").strip().lower() == "fastest":
        return await _master_model_for(user_id, None, "fastest")
    return deployment_master_model() or default_chat_model()


def _finalize_agent_data(data: dict[str, Any], definition: dict[str, Any]) -> dict[str, Any]:
    """出口后处理：与总管同一条安全链，但不冒充总管。"""
    data = _humanize_llm_failure(data)
    text = str(data.get("final_response") or "")
    check = scan_output(text) if text else None
    if check is not None:
        data["final_response"] = apply_disclaimers(text, check)
        if check.blocked:
            data["safety"] = {
                "risk": check.risk,
                "categories": sorted(check.categories),
                "note": "输出命中高风险模式,已附加合规免责提示",
            }
        elif check.risk == "low":
            data["safety"] = {
                "risk": check.risk,
                "categories": sorted(check.categories),
                "note": "输出命中疑似误导性表述,已追加仅供参考提示",
            }
    data = annotate_ai_generated(data)
    data["persona"] = "agent"
    data["agent"] = {
        "id": definition.get("id"),
        "name": definition.get("name"),
        "displayName": definition.get("displayName"),
        "role": definition.get("role"),
        "mode": "single-chat",
        "note": "这是与该智能体的单独对话：能动手干活，改注册表、派单、对外发布、动钱回总管。",
    }
    # 工具面固定为一个包入口；具体哪些能调由服务端 subagent_pack 判。
    data["tools"] = list(SUBAGENT_TOOL_NAMES)
    return data


def _sse_frame(event: str, payload: dict[str, Any]) -> str:
    body = json.dumps(payload, ensure_ascii=False, default=str)
    return f"event: {event}\ndata: {body}\n\n"


@router.post("/{definition_id}/chat")
async def agent_chat(definition_id: str, req: AgentChatRequest, request: Request) -> dict[str, Any]:
    principal = await require_request_user_id(request)
    user_id = None if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    definition = await _fetch_definition(user_id, definition_id)
    status = str(definition.get("status") or "").strip()
    if status and status != "active":
        raise HTTPException(status_code=409, detail="这个智能体当前是停用状态，先启用再聊")
    try:
        result = await conversation_service.chat(
            user_input=_compose_user_input(req),
            session_id=agent_session_id(definition_id, req.session_id),
            model=await _resolve_agent_model(definition, req, user_id),
            allowed_tools=list(SUBAGENT_TOOL_NAMES),
            max_iterations=req.max_iterations,
            user_id=user_id,
            user_role=resolve_request_role_id(request),
            system_prompt=_build_agent_system_prompt(definition, req.custom_instructions),
            skip_intent=True,
        )
        data = _finalize_agent_data(conversation_service.result_to_dict(result), definition)
        return {"code": 0, "message": "ok", "data": data}
    except SessionOwnershipError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001 - 与总管一致：结构化 500，不吐栈
        raise HTTPException(status_code=500, detail=f"单聊失败: {type(exc).__name__}") from exc


@router.post("/{definition_id}/chat/stream")
async def agent_chat_stream(
    definition_id: str, req: AgentChatRequest, request: Request
) -> StreamingResponse:
    principal = await require_request_user_id(request)
    user_id = None if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    definition = await _fetch_definition(user_id, definition_id)
    status = str(definition.get("status") or "").strip()
    if status and status != "active":
        raise HTTPException(status_code=409, detail="这个智能体当前是停用状态，先启用再聊")

    async def event_gen() -> AsyncIterator[str]:
        queue: asyncio.Queue[str | None] = asyncio.Queue()

        async def on_event(event: str, payload: dict[str, Any]) -> None:
            await queue.put(_sse_frame(event, payload))

        async def on_token(text: str) -> None:
            await queue.put(_sse_frame("token", {"text": text}))

        async def run() -> None:
            try:
                result = await conversation_service.chat(
                    user_input=_compose_user_input(req),
                    session_id=agent_session_id(definition_id, req.session_id),
                    model=await _resolve_agent_model(definition, req, user_id),
                    allowed_tools=list(SUBAGENT_TOOL_NAMES),
                    max_iterations=req.max_iterations,
                    user_id=user_id,
                    user_role=resolve_request_role_id(request),
                    system_prompt=_build_agent_system_prompt(definition, req.custom_instructions),
                    skip_intent=True,
                    on_event=on_event,
                    on_token=on_token,
                )
                data = _finalize_agent_data(conversation_service.result_to_dict(result), definition)
                await queue.put(_sse_frame("final", data))
            except SessionOwnershipError as exc:
                await queue.put(_sse_frame("error", {"message": str(exc), "status": 403}))
            except Exception as exc:  # noqa: BLE001 - SSE 通道同样不吐栈
                logger.exception("单智能体流式对话失败")
                await queue.put(
                    _sse_frame(
                        "error",
                        {"message": f"单聊失败: {type(exc).__name__}", "status": 500},
                    )
                )
            finally:
                await queue.put(None)

        task = asyncio.create_task(run())
        try:
            while True:
                item = await queue.get()
                if item is None:
                    break
                yield item
        finally:
            if not task.done():
                task.cancel()

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


def _agent_session_prefix(definition_id: str) -> str:
    """这个智能体单聊会话的归属前缀：`agent-<定义ID>-`（agent_session_id 生成时同源）。"""
    return f"{AGENT_SESSION_PREFIX}{definition_id}-"


@router.get("/{definition_id}/chat/sessions")
async def agent_chat_sessions(
    definition_id: str,
    request: Request,
    limit: int = Query(30, ge=1, le=100),
    offset: int = Query(0, ge=0),
) -> dict[str, Any]:
    """列出当前用户与这个智能体的单聊历史（2026-12-16 立）。

    与总管会话列表（master_chat_sessions）同一套推导口径：不另建索引表，
    会话 ID 按 `agent-<定义ID>-` 前缀收窄，标题/末条消息/更新时间现从正文取。
    先校验定义可见性，看不到的定义不给列会话。
    """
    principal = await require_request_user_id(request)
    user_id = None if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    await _fetch_definition(user_id, definition_id)
    prefix = _agent_session_prefix(definition_id)
    try:
        session_ids = await memory_store.list_sessions(user_id=user_id)
    except Exception as exc:  # noqa: BLE001 - 列表失败给结构化 500，不吐内部栈
        raise HTTPException(
            status_code=500, detail=f"单聊会话列表读取失败: {type(exc).__name__}"
        ) from exc

    candidates = sorted(
        sid for sid in session_ids if isinstance(sid, str) and sid.startswith(prefix)
    )
    sessions: list[dict[str, Any]] = []
    for sid in candidates:
        try:
            rows = await memory_store.get(sid, limit=100, user_id=user_id)
        except Exception as exc:  # noqa: BLE001 - 单个会话读坏不拖垮整张列表
            logger.warning("agent sessions: 读取 %s 失败: %s", sid, exc)
            continue
        title = ""
        custom_title = ""
        last_message = ""
        updated_at: str | None = None
        search_parts: list[str] = []
        for row in rows:
            role = str(row.get("role") or "")
            text = " ".join(str(row.get("content") or "").split())
            # 与总管会话同口径：session_title 行只承载自定义标题，
            # 不参与首条标题/末条消息/更新时间推导；内部水位行同样跳过。
            if role == "session_title":
                if text:
                    custom_title = text[:60]
                continue
            if role not in ("user", "assistant"):
                continue
            if role == "user" and not title and text:
                title = text[:40]
            if text:
                last_message = text[:60]
                search_parts.append(text)
            stamp = _history_timestamp(row.get("timestamp"))
            if stamp:
                updated_at = stamp
        if not title and not last_message:
            continue
        sessions.append(
            {
                "session_id": sid,
                "title": custom_title or title or "未命名对话",
                "last_message": last_message,
                "search_text": " ".join(search_parts)[:2000],
                "updated_at": updated_at,
            }
        )
    sessions.sort(key=lambda item: str(item.get("updated_at") or ""), reverse=True)
    # 单测直接调函数时不走 FastAPI 参数注入，offset 会是 Query 默认对象；这里兜底成 0。
    start = offset if isinstance(offset, int) else 0
    return {
        "code": 0,
        "message": "ok",
        "data": {"sessions": sessions[start : start + limit], "total": len(sessions)},
    }


@router.patch("/{definition_id}/chat/sessions/{session_id}")
async def agent_chat_session_rename(
    definition_id: str,
    request: Request,
    session_id: str,
) -> dict[str, Any]:
    """给一条单聊会话改名（与总管会话同一套 session_title 行与归属校验）。"""
    if not session_id.startswith(_agent_session_prefix(definition_id)):
        raise HTTPException(status_code=400, detail="只能改名这个智能体的单聊会话")
    principal = await require_request_user_id(request)
    user_id = None if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    await _fetch_definition(user_id, definition_id)
    if user_id and ":" in session_id:
        head = session_id.split(":", 1)[0].strip()
        if head and head != user_id:
            raise HTTPException(status_code=403, detail="session_id 不属于当前用户")
    try:
        body = await request.json()
    except Exception:  # noqa: BLE001 - body 不是 JSON 按空标题拒，不吐内部栈
        body = {}
    title = " ".join(str((body or {}).get("title") or "").split())
    if not title:
        raise HTTPException(status_code=400, detail="标题不能为空")
    title = title[:60]
    scoped_user_id = memory_store.scope_user_id(session_id, user_id)
    try:
        await memory_store.add(session_id, "session_title", title, user_id=scoped_user_id)
    except Exception as exc:  # noqa: BLE001 - 改名失败给结构化 500，不吐内部栈
        raise HTTPException(
            status_code=500, detail=f"单聊会话改名失败: {type(exc).__name__}"
        ) from exc
    return {"code": 0, "message": "ok", "data": {"session_id": session_id, "title": title}}


@router.delete("/{definition_id}/chat/sessions/{session_id}")
async def agent_chat_session_delete(
    definition_id: str,
    request: Request,
    session_id: str,
) -> dict[str, Any]:
    """删除一条单聊会话：只放行这个智能体自己的 `agent-<定义ID>-` 前缀，防手滑误删别的记录。"""
    if not session_id.startswith(_agent_session_prefix(definition_id)):
        raise HTTPException(status_code=400, detail="只能删除这个智能体的单聊会话")
    principal = await require_request_user_id(request)
    user_id = None if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    await _fetch_definition(user_id, definition_id)
    try:
        await memory_store.clear(session_id, user_id=user_id)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=500, detail=f"单聊会话删除失败: {type(exc).__name__}"
        ) from exc
    return {"code": 0, "message": "ok", "data": {"session_id": session_id}}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
