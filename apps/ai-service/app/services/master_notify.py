# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管完成回报。

自动化任务、定时任务、子 run 收口后，把「做完了什么/失败在哪」写回总管会话；
如果用户在 IM 里绑定过总管，再推一条 IM 消息。**写会话**是主路径，IM 是可选腿：
IM 推送失败不回滚会话消息，也不能把「没推出去」说成「没完成」。
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from ..core.config import settings
from ..core.internal_ticket import internal_service_headers, jwt_secret_for_ticket
from .memory import memory_store

logger = logging.getLogger(__name__)

MASTER_BINDING_PREFIX = "im:master:bind:"
DEFAULT_NOTIFY_SESSION = "master-notify"


def _notify_session_id(user_id: str, session_id: str | None) -> str:
    """默认落点固定为 `master-notify`。

    2026-12-17 修正：此前返回 `f"{user_id}:{DEFAULT_NOTIFY_SESSION}"`，而
    `memory_store.add` 还会再按 user_id 加一层前缀，最终键变成
    `memory:{user_id}:{user_id}:master-notify`；值班汇报收件箱读的却是
    `memory:{user_id}:master-notify`，默认会话里的回报因此读不到。
    `user_id` 只用于存储隔离，不再拼进会话名。
    """
    del user_id  # 保留参数签名，调用方无需改动
    return session_id or DEFAULT_NOTIFY_SESSION


def _redis_client() -> Any:
    from .im_bridge import im_bridge_service

    return im_bridge_service._redis  # noqa: SLF001 -- 同进程复用唯一 Redis 连接池


async def _bound_chats(user_id: str) -> list[tuple[str, str]]:
    """列出该用户绑定总管的所有 (platform, chatId)。

    key 形如 `im:master:bind:<userId>:<platform>:<chatId>`；chatId 可能含冒号，
    因此只切前 4 段，剩余全部并回 chatId。
    """
    redis = _redis_client()
    if redis is None:
        return []
    prefix = f"{MASTER_BINDING_PREFIX}{user_id}:"
    pattern = f"{prefix}*"
    found: list[tuple[str, str]] = []
    try:
        cursor = 0
        while True:
            cursor, keys = await redis.scan(cursor=cursor, match=pattern, count=100)
            for key in keys:
                raw = str(key)
                if not raw.startswith(prefix):
                    continue
                rest = raw[len(prefix):]
                platform, sep, chat_id = rest.partition(":")
                if sep and platform and chat_id:
                    found.append((platform, chat_id))
            if cursor == 0:
                break
    except Exception as error:  # noqa: BLE001 -- 绑定面读不到不是完成回报的失败
        logger.warning("[master_notify] 读取 IM 绑定失败: %s", error)
    return sorted(set(found))


async def _push_im(user_id: str, platform: str, chat_id: str, text: str) -> dict[str, Any]:
    send_url = f"{settings.api_service_url}/api/im-gateway/send"
    payload = {
        "platform": platform,
        "chatId": chat_id,
        "messageType": "text",
        "text": text,
    }
    has_credential = bool(settings.ai_callback_secret or jwt_secret_for_ticket())
    headers: dict[str, str] = {"Content-Type": "application/json"}
    headers.update(
        internal_service_headers(
            user_id if has_credential else "",
            "master-notify",
            legacy_token=settings.ai_callback_secret,
        )
    )
    try:
        from .api_client import get_api_client

        response = await get_api_client().post(send_url, json=payload, headers=headers)
    except Exception as error:  # noqa: BLE001
        logger.warning("[master_notify] IM 推送失败 platform=%s chat=%s: %s", platform, chat_id, error)
        return {"platform": platform, "chatId": chat_id, "ok": False, "error": str(error)[:300]}
    if response.status_code >= 400:
        logger.warning(
            "[master_notify] IM 推送返回 %s platform=%s chat=%s: %s",
            response.status_code,
            platform,
            chat_id,
            response.text[:200],
        )
        return {
            "platform": platform,
            "chatId": chat_id,
            "ok": False,
            "httpStatus": response.status_code,
        }
    return {"platform": platform, "chatId": chat_id, "ok": True}


async def notify_master(
    *,
    user_id: str,
    text: str,
    session_id: str | None = None,
    title: str | None = None,
    source: str = "automation",
    metadata: dict[str, Any] | None = None,
    push_im: bool = True,
    platform: str | None = None,
    chat_id: str | None = None,
) -> dict[str, Any]:
    """写回总管会话（+ 可选 IM 推送），返回可审计回执。

    不做 LLM 调用：完成回报是事实通知，不是再跑一轮对话。
    """
    body = (text or "").strip()
    if not body:
        return {"ok": False, "errorCode": "MASTER_NOTIFY_EMPTY", "message": "text 不能为空"}
    if len(body) > 4000:
        body = body[:3997] + "…"
    target_session = _notify_session_id(user_id, session_id)
    clean_title = title.strip() if isinstance(title, str) and title.strip() else ""
    payload_text = f"{clean_title}\n\n{body}" if clean_title else body
    meta = {
        "source": source,
        "master_notify": True,
        **({"title": clean_title} if clean_title else {}),
        **(metadata or {}),
    }
    written = False
    last_write_error: Exception | None = None
    for attempt in range(3):
        try:
            await memory_store.add(
                target_session,
                "assistant",
                payload_text,
                metadata=meta,
                user_id=user_id,
            )
            written = True
            break
        except Exception as error:  # noqa: BLE001 -- 会话写失败重试后仍须显式回报
            last_write_error = error
            if attempt < 2:
                await asyncio.sleep(0.15 * (attempt + 1))
    if not written:
        logger.error(
            "[master_notify] 写总管会话失败 session=%s: %s",
            target_session,
            last_write_error,
        )

    pushes: list[dict[str, Any]] = []
    if push_im:
        targets = [(platform, chat_id)] if platform and chat_id else await _bound_chats(user_id)
        for target_platform, target_chat in targets:
            pushes.append(await _push_im(user_id, target_platform, target_chat, payload_text))

    return {
        "ok": written,
        "sessionId": target_session,
        "written": written,
        "imPushes": pushes,
        "imPushCount": len(pushes),
        "imPushOk": sum(1 for item in pushes if item.get("ok")),
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
