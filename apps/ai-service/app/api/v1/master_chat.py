# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""POST /api/v1/ai/master/chat — 总管人格对话（P3-01 / P3-02）。

与通用对话的区别只有两处，且都在服务端固定，不由客户端传：
- system prompt 读 `app/agents/master.md`（唯一真源，不在本文件复制第二份）；
- 工具面固定为 `master_profile.MASTER_TOOL_NAMES` 四件套（含 create_artifact 交付物）。

普通对话仍走 `/api/v1/ai/chat`，本端点不替换、不改变它。
"""

from __future__ import annotations

import json
import os
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from ...agents.master_profile import (
    MASTER_DISPLAY_NAME,
    MASTER_TOOL_NAMES,
    build_master_system_prompt,
    normalize_master_display_name,
)
from ...core.default_model import default_chat_model
from ...core.jwt_auth import (
    DEV_ANONYMOUS_PRINCIPAL,
    require_request_user_id,
    resolve_request_role_id,
)
from ...middleware.output_safety import annotate_ai_generated, apply_disclaimers, scan_output
from ...services.conversation import SessionOwnershipError, conversation_service
from ...services.memory import memory_store

router = APIRouter()


class MasterChatRequest(BaseModel):
    """总管对话请求。"""

    message: str = Field(..., min_length=1, max_length=8000, description="用户输入")
    session_id: str | None = Field(None, description="会话 ID（空则新建）")
    model: str | None = Field(None, description="模型名称（空用默认）")
    max_iterations: int = Field(6, ge=1, le=12, description="工具循环最大轮次")
    master_name: str | None = Field(
        None,
        max_length=24,
        description="用户给总管起的显示名（只影响自称，不改人格/工具）",
    )


def _iter_tool_result_dicts(value: Any) -> list[dict[str, Any]]:
    """把 tool_calls 里 dict / JSON 字符串两种 result 形状都摊成 dict。"""
    if isinstance(value, dict):
        return [value]
    if isinstance(value, str):
        try:
            parsed = json.loads(value)
        except Exception:  # noqa: BLE001
            return []
        return [parsed] if isinstance(parsed, dict) else []
    return []


def _tool_call_used_browser_hub_fallback(call: Any) -> bool:
    if not isinstance(call, dict):
        return False
    for payload in _iter_tool_result_dicts(call.get("result")):
        if payload.get("fallback") == "browser_hub":
            return True
        nested = payload.get("result")
        if isinstance(nested, dict) and nested.get("fallback") == "browser_hub":
            return True
    return False


def _enforce_browser_fallback_notice(data: dict[str, Any]) -> dict[str, Any]:
    """服务端兜底：工具回执明确是 BrowserHub 回退时，最终答复不能反着说扩展成功。

    模型偶尔会无视回执里的 `fallback=browser_hub`，把“扩展未连接”说成“扩展调用成功”。
    这里在出口做确定性校正：先替换反事实短语，再确保答复里出现回退说明。
    """
    calls = data.get("tool_calls") or []
    if not any(_tool_call_used_browser_hub_fallback(call) for call in calls):
        return data
    text = str(data.get("final_response") or "")
    replacements = (
        ("未触发本地回退", "已触发本地 BrowserHub 回退"),
        ("没有触发本地回退", "已触发本地 BrowserHub 回退"),
        ("无 browser_hub 回退", "已使用 browser_hub 回退"),
        ("无 fallback", "fallback=browser_hub"),
        ("扩展调用成功", "本地 BrowserHub 回退执行（扩展未连接）"),
        ("扩展成功", "本地 BrowserHub 回退"),
    )
    for old, new in replacements:
        text = text.replace(old, new)
    notice = (
        "浏览器扩展未连接，本次浏览器操作已使用本地 BrowserHub 回退"
        "（fallback=browser_hub）。"
    )
    if "BrowserHub" not in text and "browser_hub" not in text:
        text = f"{notice}\n\n{text}" if text else notice
    data["final_response"] = text
    return data


@router.post("/chat")
async def master_chat(req: MasterChatRequest, request: Request) -> dict[str, Any]:
    """总管对话：固定人格 + 编排四工具 + tool_pack，仍是同一套 tool loop。"""
    principal = await require_request_user_id(request)
    user_id = None if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    display_name = normalize_master_display_name(req.master_name)
    try:
        result = await conversation_service.chat(
            user_input=req.message,
            session_id=req.session_id,
            model=req.model or os.getenv("MASTER_CHAT_MODEL") or default_chat_model(),
            allowed_tools=list(MASTER_TOOL_NAMES),
            max_iterations=req.max_iterations,
            user_id=user_id,
            user_role=resolve_request_role_id(request),
            system_prompt=build_master_system_prompt(display_name),
        )
        data = conversation_service.result_to_dict(result)
        data = _enforce_browser_fallback_notice(data)
        response_text = str(data.get("final_response", "") or "")
        check = scan_output(response_text) if response_text else None
        if check is not None:
            data["final_response"] = apply_disclaimers(response_text, check)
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
        data["persona"] = "master"
        data["display_name"] = display_name
        data["default_display_name"] = MASTER_DISPLAY_NAME
        data["tools"] = list(MASTER_TOOL_NAMES)
        return {"code": 0, "message": "ok", "data": data}
    except SessionOwnershipError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001 - 与通用 chat 一致：结构化 500，不吐栈
        raise HTTPException(status_code=500, detail=f"总管对话失败: {type(exc).__name__}") from exc


def _history_timestamp(value: Any) -> str | None:
    """memory_store 的时间戳是 naive UTC；补 Z 后交给浏览器按本地时区显示。"""
    text = str(value or "").strip()
    if not text:
        return None
    if not text.endswith("Z") and "+" not in text:
        return f"{text}Z"
    return text


@router.get("/chat/history")
async def master_chat_history(
    request: Request,
    session_id: str = Query(..., min_length=1, max_length=200),
    limit: int = Query(60, ge=1, le=100),
) -> dict[str, Any]:
    """按会话 ID 读取总管历史，供刷新后回放气泡与工具卡。

    只返回 user/assistant 两类消息；工具调用从 assistant 消息 metadata 取，
    没有 metadata 的旧会话仍能正常回放文字。
    """
    principal = await require_request_user_id(request)
    user_id = None if principal == DEV_ANONYMOUS_PRINCIPAL else principal
    if user_id and ":" in session_id:
        head = session_id.split(":", 1)[0].strip()
        if head and head != user_id:
            raise HTTPException(status_code=403, detail="session_id 不属于当前用户")
    scoped_user_id = memory_store.scope_user_id(session_id, user_id)
    try:
        rows = await memory_store.get(session_id, limit=limit, user_id=scoped_user_id)
    except Exception as exc:  # noqa: BLE001 - 历史读取失败给结构化 500，不吐内部栈
        raise HTTPException(
            status_code=500, detail=f"总管历史读取失败: {type(exc).__name__}"
        ) from exc

    messages: list[dict[str, Any]] = []
    for row in rows:
        role = str(row.get("role") or "")
        if role not in ("user", "assistant"):
            continue
        metadata = row.get("metadata")
        raw_calls = metadata.get("tool_calls") if isinstance(metadata, dict) else None
        tool_calls = raw_calls if isinstance(raw_calls, list) else []
        messages.append(
            {
                "role": role,
                "content": str(row.get("content") or ""),
                "created_at": _history_timestamp(row.get("timestamp")),
                "tool_calls": tool_calls,
            }
        )
    return {
        "code": 0,
        "message": "ok",
        "data": {"session_id": session_id, "messages": messages},
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
