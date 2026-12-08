# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Socket.IO 事件处理器(兼容历史 agent_zhs_py 客户端)。

事件契约:
- connect:        握手时从 query string / auth 字段提取 token 鉴权
- disconnect:     清理 sid → user / room 映射
- join_room:      加入 chat_id 房间(同一 chat 多端订阅)
- leave_room:     离开房间
- chat_message:   客户端发送消息,服务端流式返回 AI 响应
                  → chat_stream_chunk(逐 token)
                  → chat_stream_done(完成,带 usage/metadata)
                  → chat_error(异常)

鉴权策略(优先本地,失败 fallback httpx 调 apps/api /auth/me):
1. JWT_SECRET 配置时:本地 HS256 验签(与 apps/api 共享密钥)
2. 本地验签失败或未配置 JWT_SECRET:回退 httpx 调 apps/api /auth/me
   (apps/api 不存在 /api/auth/validate 端点,改用既有 /auth/me)
"""
from __future__ import annotations

import logging
import time
from collections.abc import Callable
from typing import Any, TypeVar, cast
from urllib.parse import parse_qs

import httpx
import jwt

from ..core.config import settings
from ..core.conn_guard import client_ip_from_container, sio_conn_gate
from ..core.llm_gateway import llm_gateway
from ..middleware.output_safety import (
    apply_disclaimers,
    build_ai_generation_annotation,
    scan_output,
)
from ..services.memory import memory_store
from . import rate_limiter, sio

logger = logging.getLogger(__name__)

# sid → user info 映射(connect 时建立,disconnect 时清理)
# 2026-07-22 P1 鲁棒性加固:加 TTL + 容量上限,防内存泄漏
_sessions: dict[str, dict[str, Any]] = {}
_MAX_SESSIONS = 500
_SESSION_TTL_SEC = 1800


# Typed wrapper for sio.event / sio.on decorators (which are themselves untyped
# in the socketio library). Wrapping with a generic identity function preserves
# the wrapped function's type signature while still registering the handler.
_T = TypeVar("_T")


def _typed_event[T](handler: T) -> T:
    """Typed wrapper around sio.event decorator to preserve handler types."""
    return cast(T, sio.event(handler))


def _typed_on(event_name: str) -> Callable[[_T], _T]:
    """Typed wrapper factory around sio.on decorator."""
    def _wrap(handler: _T) -> _T:
        return cast(_T, sio.on(event_name)(handler))
    return _wrap


def _touch_session(sid: str) -> dict[str, Any] | None:
    """刷新 session 访问时间,返回 session 或 None。"""
    s = _sessions.get(sid)
    if s is not None:
        s["last_access"] = time.time()
    return s


def _purge_expired_sessions() -> int:
    """只清 TTL 过期的会话，返回清掉的条数。

    2026-10-28 DDoS 加固：这里原来的形态是「TTL 清理 + 超容量时 FIFO pop 最旧一条」，
    而它在 connect **接受之后**才调用 —— 含义是「新连接进来就把最老实的合法用户踢下线」。
    攻击者只要持有几个可用 token 持续建连，就能把在线用户的会话逐个挤掉，
    等于用一条极便宜的握手换掉别人一条已经工作的长连接(放大型拒绝服务)。
    容量到顶现在改为**拒绝新握手**，存量连接不受影响。
    """
    now = time.time()
    expired = [
        sid for sid, s in _sessions.items() if now - s.get("last_access", 0) > _SESSION_TTL_SEC
    ]
    for sid in expired:
        _sessions.pop(sid, None)
    return len(expired)


# =============================================================================
# 鉴权辅助
# =============================================================================


def _extract_token(auth: Any, query: str) -> str | None:
    """从 Socket.IO auth 字段或 query string 提取 Bearer token。

    支持两种格式(与前端 socket.io-client 一致):
    - new client: io({auth: {token: "xxx"}}) → auth = {"token": "xxx"}
    - legacy client: io("?token=xxx") → query = "token=xxx"
    - 兼容: auth = {Authorization: "Bearer xxx"} / query = "authorization=Bearer+xxx"
    """
    if auth and isinstance(auth, dict):
        for key in ("token", "Token", "access_token", "accessToken"):
            v = auth.get(key)
            if isinstance(v, str) and v:
                return v.removeprefix("Bearer ").strip()
        authz = auth.get("Authorization") or auth.get("authorization")
        if isinstance(authz, str) and authz:
            return authz.removeprefix("Bearer ").strip()

    if query:
        parsed = parse_qs(query)
        for key in ("token", "access_token", "accessToken"):
            vals = parsed.get(key)
            if vals and vals[0]:
                return vals[0].removeprefix("Bearer ").strip()
        authz_vals = parsed.get("authorization") or parsed.get("Authorization")
        if authz_vals and authz_vals[0]:
            return authz_vals[0].removeprefix("Bearer ").strip()

    return None


async def _verify_token(token: str) -> dict[str, Any] | None:
    """验证 JWT,返回 payload 或 None。

    优先本地验签(共享 JWT_SECRET),失败或未配置时 fallback httpx 调 apps/api /auth/me。
    payload 结构(与 apps/api JWTAuthMiddleware 一致): {userId, roleId, type, ...}
    """
    if settings.jwt_secret:
        try:
            payload = jwt.decode(
                token,
                settings.jwt_secret,
                algorithms=["HS256"],
                issuer=settings.jwt_issuer,
                options={"verify_aud": False},
            )
            if payload.get("type") and payload["type"] != "access":
                return None
            return payload
        except jwt.ExpiredSignatureError:
            logger.debug("[sio] JWT expired")
            return None
        except jwt.InvalidTokenError as e:
            logger.debug("[sio] JWT invalid locally, try apps/api fallback: %s", e)
            # 落到下面 httpx fallback(可能是不同 issuer 签发,但仍想放给 apps/api 复核)

    # Fallback: 调 apps/api /auth/me(只透传 Bearer token,信任 apps/api 验签结果)
    # 注意:apps/api 未暴露 /api/auth/validate 端点,改用既有 /auth/me
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(
                f"{settings.api_service_url}/api/auth/me",
                headers={"Authorization": f"Bearer {token}"},
            )
        if resp.status_code != 200:
            return None
        body = resp.json()
        data = body.get("data") or body  # 兼容 {code,message,data} 与裸对象
        user = data.get("user") if isinstance(data, dict) else None
        if not user:
            return None
        # 映射成与本地 JWT payload 一致的形态
        return {
            "userId": str(user.get("id") or user.get("userId") or ""),
            "roleId": user.get("roleId") or 0,
            "type": "access",
        }
    except Exception as e:
        logger.warning("[sio] apps/api /auth/me fallback failed: %s", e)
        return None


# =============================================================================
# 事件处理器
# =============================================================================


@_typed_event
async def connect(sid: str, environ: dict[str, Any], auth: Any = None) -> bool:
    """握手鉴权:从 query/auth 提取 token,失败拒绝连接。"""
    # 2026-10-28 DDoS 加固:按 IP 的握手闸门排在验签**之前**。_verify_token 本地验签不过
    # 会 fallback 到 GET /api/auth/me(一次跨服务网络调用)—— 让攻击者用一条廉价握手
    # 换我一次出站请求就是放大攻击,先把频率掐住才不给它放大的机会。
    ip = client_ip_from_container(environ)
    if not sio_conn_gate.allow_handshake(ip):
        logger.info("[sio] connect refused: handshake rate limit (ip=%s sid=%s)", ip, sid)
        return False

    query = environ.get("QUERY_STRING", "") if isinstance(environ, dict) else ""
    token = _extract_token(auth, query)
    if not token:
        logger.info("[sio] connect refused: no token (sid=%s)", sid)
        return False  # 返回 False 拒绝连接

    payload = await _verify_token(token)
    if payload is None:
        logger.info("[sio] connect refused: invalid token (sid=%s)", sid)
        return False

    user_id = str(payload.get("userId") or "")
    if not user_id:
        logger.info("[sio] connect refused: payload missing userId (sid=%s)", sid)
        return False

    # 容量到顶时拒绝**新**握手，而不是踢掉最老实的那条存量连接(见 _purge_expired_sessions)。
    _purge_expired_sessions()
    if len(_sessions) >= _MAX_SESSIONS:
        logger.info("[sio] connect refused: global session cap (sid=%s)", sid)
        return False
    if not sio_conn_gate.acquire(ip):
        logger.info(
            "[sio] connect refused: per-ip connection cap (ip=%s live=%d)",
            ip,
            sio_conn_gate.live_count(ip),
        )
        return False

    _sessions[sid] = {
        "user_id": user_id,
        "role_id": payload.get("roleId") or 0,
        "rooms": set(),
        "last_access": time.time(),
        "ip": ip,
    }
    logger.info(
        "[sio] connected sid=%s user=%s role=%s",
        sid, user_id, payload.get("roleId", 0),
    )
    return True


@_typed_event
async def disconnect(sid: str) -> None:
    """清理会话资源。"""
    session = _sessions.pop(sid, None)
    if not session:
        return
    # 并发槽必须随连接一起归还；漏还会让该 IP 的额度被历史连接永久占满。
    ip = session.get("ip")
    if isinstance(ip, str):
        sio_conn_gate.release(ip)
    logger.info(
        "[sio] disconnected sid=%s user=%s",
        sid, session.get("user_id"),
    )


@_typed_on("join_room")
async def on_join_room(sid: str, data: Any) -> None:
    """加入 chat_id 房间(同一 chat 多端订阅广播用)。

    data 格式: {"chat_id": "xxx"} 或纯字符串 chat_id。
    """
    chat_id = _extract_chat_id(data)
    if not chat_id:
        await sio.emit(
            "chat_error",
            {"message": "join_room 需要 chat_id 字段", "code": "invalid_payload"},
            to=sid,
        )
        return

    session = _touch_session(sid)
    if not session:
        await sio.emit(
            "chat_error",
            {"message": "未鉴权会话,无法 join_room", "code": "unauthorized"},
            to=sid,
        )
        return

    # 房间名加 user 前缀,避免跨用户串台
    room = f"chat:{session['user_id']}:{chat_id}"
    await sio.enter_room(sid, room)
    session["rooms"].add(room)
    await sio.emit(
        "join_room_ack",
        {"chat_id": chat_id, "room": room, "ok": True},
        to=sid,
    )
    logger.debug("[sio] sid=%s joined room=%s", sid, room)


@_typed_on("leave_room")
async def on_leave_room(sid: str, data: Any) -> None:
    """离开房间。"""
    chat_id = _extract_chat_id(data)
    session = _touch_session(sid)
    if not session or not chat_id:
        return

    room = f"chat:{session['user_id']}:{chat_id}"
    await sio.leave_room(sid, room)
    session["rooms"].discard(room)
    await sio.emit(
        "leave_room_ack",
        {"chat_id": chat_id, "room": room, "ok": True},
        to=sid,
    )


@_typed_on("chat_message")
async def on_chat_message(sid: str, data: Any) -> None:
    """客户端发送消息,服务端流式返回 AI 响应。

    data 格式:
        {
            "message": "用户输入",
            "chat_id": "xxx",         # 必填,用于房间 + session 隔离
            "session_id": "xxx",      # 可选,空则用 chat_id
            "model": "stepfun/...",   # 可选
            "history": [...],         # 可选,直接传入历史(覆盖 session 记忆)
        }
    """
    session = _touch_session(sid)
    if not session:
        await sio.emit(
            "chat_error",
            {"message": "未鉴权会话,无法发送消息", "code": "unauthorized"},
            to=sid,
        )
        return

    if not isinstance(data, dict):
        await sio.emit(
            "chat_error",
            {"message": "chat_message 需 dict payload", "code": "invalid_payload"},
            to=sid,
        )
        return

    message = data.get("message")
    if not isinstance(message, str) or not message.strip():
        await sio.emit(
            "chat_error",
            {"message": "message 字段不能为空", "code": "invalid_payload"},
            to=sid,
        )
        return

    chat_id = str(data.get("chat_id") or "")
    if not chat_id:
        await sio.emit(
            "chat_error",
            {"message": "chat_id 字段不能为空", "code": "invalid_payload"},
            to=sid,
        )
        return

    session_id = str(data.get("session_id") or chat_id)
    model = data.get("model")
    owner_uuid = str(session.get("user_id") or "")

    # 房间:同一 chat 多端订阅广播 chunk
    room = f"chat:{owner_uuid}:{chat_id}"

    # 速率限制:per-user token bucket(防高频刷 AI 调用)
    try:
        rate_ok = await rate_limiter.acquire(owner_uuid)
    except Exception as e:
        logger.warning("[sio] rate_limiter.acquire 异常,降级允许: %s", e)
        rate_ok = True
    if not rate_ok:
        await sio.emit(
            "chat_error",
            {
                "chat_id": chat_id,
                "session_id": session_id,
                "message": "请求过于频繁,请稍后再试",
                "code": "rate_limited",
            },
            to=sid,
        )
        return

    # 预算检查:防预算耗尽后仍调 AI
    # P2-24 修复(2026-08-06):tenant_id 原完全来自客户端(data.get("tenant_id")),
    # 用户可自选租户影响预算隔离(绕过/消耗他人租户额度)。改为服务端解析:
    # 当前无可靠的租户归属来源(用户-租户关系未建模),一律按用户级预算(user scope)检查,
    # 忽略客户端传入的 tenant_id。租户预算场景需服务端会话绑定租户后再启用。
    tenant_id = None
    try:
        budget_ok, budget_reason = await rate_limiter.check_budget(
            owner_uuid, tenant_id=tenant_id, model=model
        )
    except Exception as e:
        logger.warning(
            "[sio] rate_limiter.check_budget 异常,降级允许: %s", e
        )
        budget_ok, budget_reason = True, None
    if not budget_ok:
        await sio.emit(
            "chat_error",
            {
                "chat_id": chat_id,
                "session_id": session_id,
                "message": budget_reason or "日 token 预算已用尽",
                "code": "budget_exceeded",
            },
            to=sid,
        )
        return

    # 构造消息:可选直接用客户端传入的 history(覆盖 session 记忆),
    # 否则从 memory_store 读历史 + 当前输入。
    history: list[dict[str, Any]] = []
    raw_history = data.get("history")
    if isinstance(raw_history, list):
        history = [
            m for m in raw_history
            if isinstance(m, dict) and m.get("role") and m.get("content") is not None
        ]
    else:
        try:
            # P1-6:memory_store key 增加 user_id 前缀,防跨用户读写会话记忆
            stored = await memory_store.get(session_id, user_id=owner_uuid)
            history = [
                {"role": m.get("role"), "content": m.get("content")}
                for m in stored
                if m.get("role") and m.get("content") is not None
            ]
        except Exception as e:
            logger.warning("[sio] read memory_store failed: %s", e)

    # 写入用户消息(失败不阻塞)
    try:
        await memory_store.add(session_id, "user", message, user_id=owner_uuid)
    except Exception as e:
        logger.warning("[sio] append user message to memory_store failed: %s", e)

    # 2026-08-29 立:重复发送去重守卫 —— 若客户端传入的 history 末尾已含完全相同的
    # 当前消息(前端重复发送/重连重放场景),跳过 append,避免依赖下游 Rule 3 合并兜底。
    last_msg = history[-1] if history else None
    if isinstance(last_msg, dict) and last_msg.get("role") == "user" and last_msg.get("content") == message:
        logger.info("[sio] duplicate trailing user message detected, skip append (chat_id=%s)", chat_id)
    else:
        history.append({"role": "user", "content": message})

    # 推流:复用 llm_gateway.astream(与 /api/llm/complete/stream 同源)
    accumulated_content = ""
    final_model = model or settings.litellm_model
    final_usage: dict[str, Any] = {}
    stub = False
    try:
        async for event in llm_gateway.astream(
            history, model=model, owner_uuid=owner_uuid
        ):
            etype = event.get("type")
            if etype == "chunk":
                chunk = event.get("content", "")
                accumulated_content += chunk
                await sio.emit(
                    "chat_stream_chunk",
                    {
                        "chat_id": chat_id,
                        "session_id": session_id,
                        "content": chunk,
                    },
                    room=room,
                )
            elif etype == "reasoning":
                # 推理链路(可选),单独事件,不并入 content
                await sio.emit(
                    "chat_stream_chunk",
                    {
                        "chat_id": chat_id,
                        "session_id": session_id,
                        "reasoning": event.get("content", ""),
                    },
                    room=room,
                )
            elif etype == "done":
                final_model = event.get("model") or final_model
                final_usage = event.get("usage") or {}
                stub = bool(event.get("stub", False))
            elif etype == "error":
                # 网关层错误:推 chat_error 并中止
                await sio.emit(
                    "chat_error",
                    {
                        "chat_id": chat_id,
                        "session_id": session_id,
                        "message": event.get("message", "LLM 调用失败"),
                        "code": "llm_error",
                    },
                    room=room,
                )
                return

        # 写入助手回复(失败不阻塞)
        if accumulated_content:
            try:
                await memory_store.add(session_id, "assistant", accumulated_content, user_id=owner_uuid)
            except Exception as e:
                logger.warning("[sio] append assistant reply to memory_store failed: %s", e)

        # 输出安全:对话收尾对整段回复做命中检测并按风险补免责;同时打 "AI 生成"标识
        check = scan_output(accumulated_content) if accumulated_content else None
        safety: dict[str, Any] = {}
        reply_content = accumulated_content
        if check is not None:
            reply_content = apply_disclaimers(accumulated_content, check)
            safety = {
                "risk": check.risk,
                "categories": sorted(check.categories),
                "note": "输出命中高风险模式,已附加合规免责提示"
                if check.blocked
                else "输出命中疑似误导性表述,已追加仅供参考提示",
            }
        await sio.emit(
            "chat_stream_done",
            {
                "chat_id": chat_id,
                "session_id": session_id,
                "content": reply_content,
                "model": final_model,
                "usage": final_usage,
                "stub": stub,
                **build_ai_generation_annotation(),  # is_ai_generated + 可见展示语
                "safety": safety or None,
            },
            room=room,
        )
    except Exception as e:
        logger.exception("[sio] chat_message stream failed: %s", e)
        await sio.emit(
            "chat_error",
            {
                "chat_id": chat_id,
                "session_id": session_id,
                "message": f"流式响应异常: {e}",
                "code": "stream_exception",
            },
            room=room,
        )


# =============================================================================
# 辅助
# =============================================================================


def _extract_chat_id(data: Any) -> str | None:
    """从 join_room / leave_room payload 提取 chat_id。

    支持: {"chat_id": "xxx"} / {"room": "xxx"} / 纯字符串 "xxx"
    """
    if isinstance(data, str):
        return data.strip() or None
    if isinstance(data, dict):
        v = data.get("chat_id") or data.get("room")
        if isinstance(v, str) and v.strip():
            return v.strip()
    return None


def register_handlers(_sio: Any = None) -> None:
    """显式注册入口(供 app/main.py 启动时调用)。

    当前模块使用 @sio.event / @sio.on 装饰器,import 时即注册,
    本函数主要作为「显式触发点」暴露给 main.py 调用,方便后续扩展(如条件注册)。
    """
    # 装饰器在模块 import 时已注册事件,这里仅做一次完整性日志确认。
    logger.debug("[sio] handlers registered (decorator-based, no-op wrapper)")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
