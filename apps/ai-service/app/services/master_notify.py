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
import json
import logging
import weakref
from typing import Any
from urllib.parse import urlparse

from ..core.config import settings
from ..core.internal_ticket import internal_service_headers, jwt_secret_for_ticket
from .memory import memory_store
from . import master_reporting

logger = logging.getLogger(__name__)

MASTER_BINDING_PREFIX = "im:master:bind:"
DEFAULT_NOTIFY_SESSION = "master-notify"
PENDING_PUSH_PREFIX = "im:master:pending:"
PENDING_PUSH_TTL_SECONDS = 7 * 24 * 3600
PENDING_PUSH_MAX_ITEMS = 30
MAX_PUSH_IMAGE_COUNT = 3
# 目前只有微信总管（iLink）走 im-gateway 的图片消息通道；其他 IM 平台仍只发文本，
# 避免给不支持的通道发 image 消息导致整条通知失败。
IMAGE_PUSH_PLATFORMS = frozenset({"wechat_hub"})


def _normalize_image_urls(images: Any) -> list[str]:
    """过滤并去重随通知附带的图片地址，最多 3 张，只接受 http(s) 链接。"""
    raw_items = [images] if isinstance(images, str) else list(images or [])
    normalized: list[str] = []
    for raw in raw_items:
        url = str(raw or "").strip()
        if not url or len(url) > 2048:
            continue
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            continue
        if url in normalized:
            continue
        normalized.append(url)
        if len(normalized) >= MAX_PUSH_IMAGE_COUNT:
            break
    return normalized


def _pending_key(user_id: str, platform: str, chat_id: str) -> str:
    return f"{PENDING_PUSH_PREFIX}{user_id}:{platform}:{chat_id}"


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


# 每个事件循环各自持有一个 Redis 异步客户端（2026-12-23 修跨循环故障）。
# 旧实现直接借 im_bridge_service._redis：那是建在主事件循环上的连接池，
# session_keeper 守护线程用 asyncio.run 另起事件循环调 notify_master 时，
# 跨循环复用会抛 "got Future attached to a different loop"，还会搅坏主循环
# 的连接池，连带 ImBridge 消费循环一起反复报同一错误。
_LOOP_REDIS: weakref.WeakKeyDictionary[Any, Any] = weakref.WeakKeyDictionary()


def _redis_client() -> Any:
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None
    if loop is not None:
        cached = _LOOP_REDIS.get(loop)
        if cached is not None:
            return cached
        url = getattr(settings, "redis_url", "") or ""
        if url:
            import redis.asyncio as aioredis

            client = aioredis.from_url(
                url, decode_responses=True, protocol=2, socket_connect_timeout=2
            )
            _LOOP_REDIS[loop] = client
            return client
    from .im_bridge import im_bridge_service

    return im_bridge_service._redis  # noqa: SLF001 -- 无事件循环时的兼容回退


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


async def list_bound_user_ids() -> list[str]:
    """列出所有绑定过总管的用户 ID（去重排序）。

    与 `_bound_chats` 共用同一套 key 契约：`im:master:bind:<userId>:<platform>:<chatId>`。
    """
    redis = _redis_client()
    if redis is None:
        return []
    users: set[str] = set()
    try:
        cursor = 0
        while True:
            cursor, keys = await redis.scan(
                cursor=cursor, match=f"{MASTER_BINDING_PREFIX}*", count=200
            )
            for key in keys:
                raw = str(key)
                if not raw.startswith(MASTER_BINDING_PREFIX):
                    continue
                rest = raw[len(MASTER_BINDING_PREFIX):]
                user_id, sep, _ = rest.partition(":")
                if sep and user_id:
                    users.add(user_id)
            if cursor == 0:
                break
    except Exception as error:  # noqa: BLE001 -- 绑定面读不到不阻断上游
        logger.warning("[master_notify] 扫描总管绑定用户失败: %s", error)
        return []
    return sorted(users)


async def _queue_pending_push(
    user_id: str,
    platform: str,
    chat_id: str,
    text: str,
    error: str,
) -> bool:
    """IM 推送没送到时，把这条通知留在 Redis，等下次互动刷新上下文后补发。

    平台限制：iLink 一轮互动能主动发出的消息有限，超限/过期时只能等用户
    下次在微信里说句话。留底可避免「值班期间的通知直接消失」。
    """
    redis = _redis_client()
    if redis is None:
        return False
    key = _pending_key(user_id, platform, chat_id)
    pushed_text = text[:1200]
    try:
        existing_raw = await redis.lrange(key, 0, -1)
    except Exception:  # noqa: BLE001 -- 查重失败按不存在处理，不能吞掉通知
        existing_raw = []
    for raw in existing_raw or []:
        try:
            existing = json.loads(raw.decode() if isinstance(raw, bytes) else str(raw))
        except Exception:  # noqa: BLE001
            continue
        if isinstance(existing, dict) and str(existing.get("text") or "") == pushed_text:
            try:
                await redis.expire(key, PENDING_PUSH_TTL_SECONDS)
            except Exception:  # noqa: BLE001
                pass
            return True
    item = (
        '{"text":'
        + _json_dumps(pushed_text)
        + ',"error":'
        + _json_dumps(error[:200])
        + ',"at":'
        + _json_dumps(_utc_now_iso())
        + "}"
    )
    try:
        await redis.rpush(key, item)
        await redis.ltrim(key, -PENDING_PUSH_MAX_ITEMS, -1)
        await redis.expire(key, PENDING_PUSH_TTL_SECONDS)
        return True
    except Exception as error_obj:  # noqa: BLE001 -- 留底失败不掩盖主流程
        logger.warning("[master_notify] 通知留底失败 key=%s: %s", key, error_obj)
        return False


def _json_dumps(value: Any) -> str:
    import json

    return json.dumps(value, ensure_ascii=False)


def _utc_now_iso() -> str:
    from datetime import datetime, timezone

    return datetime.now(timezone.utc).isoformat()


def _push_response_ok(response: Any) -> tuple[bool, str]:
    """判断 im-gateway 的真实投递结果。

    `/api/im-gateway/send` 对业务拒发（如 iLink ret=-2）仍回 HTTP 200，
    但从 data.sent=false 体现；只看 HTTP 状态会把「没发出去」记成成功。
    """
    try:
        payload = response.json()
    except Exception:  # noqa: BLE001 -- 非 JSON 响应按 HTTP 状态判定
        return True, ""
    if not isinstance(payload, dict):
        return True, ""
    inner = payload.get("data") if isinstance(payload.get("data"), dict) else payload
    sent = inner.get("sent")
    ok = inner.get("ok")
    success = payload.get("success")
    failed = (
        sent is False
        or ok is False
        or payload.get("ok") is False
        or success is False
        or inner.get("status") in {"business-rejected", "failed", "no-receipt"}
    )
    reason = inner.get("error") or inner.get("reason") or payload.get("message") or ""
    return (not failed), str(reason)[:200]


async def _push_im(
    user_id: str,
    platform: str,
    chat_id: str,
    text: str,
    *,
    queue_on_failure: bool = True,
    message_type: str = "text",
    media_url: str | None = None,
) -> dict[str, Any]:
    send_url = f"{settings.api_service_url}/api/im-gateway/send"
    if message_type == "image":
        if not media_url:
            return {
                "platform": platform,
                "chatId": chat_id,
                "ok": False,
                "error": "media_url 不能为空",
                "messageType": "image",
            }
        payload: dict[str, Any] = {
            "platform": platform,
            "chatId": chat_id,
            "messageType": "image",
            "mediaUrl": media_url,
        }
    else:
        payload = {
            "platform": platform,
            "chatId": chat_id,
            "messageType": "text",
            "text": text,
        }
    can_queue = queue_on_failure and message_type == "text"
    has_credential = bool(settings.ai_callback_secret or jwt_secret_for_ticket())
    headers: dict[str, str] = {"Content-Type": "application/json"}
    headers.update(
        internal_service_headers(
            user_id if has_credential else "",
            "master-notify",
            legacy_token=settings.ai_callback_secret,
        )
    )
    failure_error = ""
    try:
        from .api_client import get_api_client

        response = await get_api_client().post(send_url, json=payload, headers=headers)
    except Exception as error:  # noqa: BLE001
        logger.warning("[master_notify] IM 推送失败 platform=%s chat=%s: %s", platform, chat_id, error)
        failure_error = str(error)[:300]
        queued = (
            await _queue_pending_push(user_id, platform, chat_id, text, failure_error)
            if can_queue
            else False
        )
        return {
            "platform": platform,
            "chatId": chat_id,
            "ok": False,
            "error": failure_error,
            "queued": queued,
        }
    if response.status_code >= 400:
        logger.warning(
            "[master_notify] IM 推送返回 %s platform=%s chat=%s: %s",
            response.status_code,
            platform,
            chat_id,
            response.text[:200],
        )
        failure_error = f"HTTP {response.status_code}: {response.text[:160]}"
        queued = (
            await _queue_pending_push(user_id, platform, chat_id, text, failure_error)
            if can_queue
            else False
        )
        return {
            "platform": platform,
            "chatId": chat_id,
            "ok": False,
            "httpStatus": response.status_code,
            "queued": queued,
        }
    delivered, reason = _push_response_ok(response)
    if not delivered:
        logger.warning(
            "[master_notify] IM 平台未送达 platform=%s chat=%s: %s",
            platform,
            chat_id,
            reason,
        )
        queued = (
            await _queue_pending_push(user_id, platform, chat_id, text, reason or "平台未送达")
            if can_queue
            else False
        )
        return {
            "platform": platform,
            "chatId": chat_id,
            "ok": False,
            "error": reason or "平台未送达",
            "queued": queued,
        }
    return {
        "platform": platform,
        "chatId": chat_id,
        "ok": True,
        **({"messageType": "image", "mediaUrl": media_url} if message_type == "image" else {}),
    }


async def _push_im_image(
    user_id: str,
    platform: str,
    chat_id: str,
    media_url: str,
) -> dict[str, Any]:
    """发送一张图片消息；失败只回报，不把图片塞进待补发文本队列。"""
    result = await _push_im(
        user_id,
        platform,
        chat_id,
        "",
        queue_on_failure=False,
        message_type="image",
        media_url=media_url,
    )
    result.setdefault("messageType", "image")
    result.setdefault("mediaUrl", media_url)
    return result


async def flush_all_pending_pushes() -> dict[str, Any]:
    """后台定时补发：扫描所有待补发队列，逐会话复用 flush_pending_pushes。

    不依赖用户先给总管发消息。推送仍失败时队列原样保留（flush_pending_pushes
    内部 queue_on_failure=False，不会重复入队），等下一轮重试。
    """
    redis = _redis_client()
    if redis is None:
        return {"flushed": 0, "queues": 0, "failed": 0, "ok": False}
    keys: list[str] = []
    cursor = 0
    try:
        while True:
            cursor_raw, batch = await redis.scan(
                cursor=cursor, match=f"{PENDING_PUSH_PREFIX}*", count=100
            )
            for key in batch:
                raw = str(key)
                if raw.startswith(PENDING_PUSH_PREFIX):
                    keys.append(raw)
            cursor = int(cursor_raw)
            if cursor == 0:
                break
    except Exception as error:  # noqa: BLE001 -- 扫描失败不能把待发通知当空队列
        logger.warning("[master_notify] 扫描待补发队列失败: %s", error)
        return {"flushed": 0, "queues": 0, "failed": 0, "ok": False}
    flushed = 0
    failed = 0
    queues = 0
    for key in sorted(set(keys)):
        rest = key[len(PENDING_PUSH_PREFIX) :]
        user_id, sep1, remainder = rest.partition(":")
        platform, sep2, chat_id = remainder.partition(":")
        if not (sep1 and sep2 and user_id and platform and chat_id):
            continue
        queues += 1
        result = await flush_pending_pushes(user_id, platform, chat_id)
        if result.get("ok"):
            flushed += int(result.get("flushed") or 0)
        else:
            failed += 1
    return {"flushed": flushed, "queues": queues, "failed": failed, "ok": failed == 0}


async def flush_pending_pushes(user_id: str, platform: str, chat_id: str) -> dict[str, Any]:
    """用户再次互动后，把之前没送达的通知合并成一条补发。"""
    redis = _redis_client()
    if redis is None:
        return {"flushed": 0, "ok": False}
    key = _pending_key(user_id, platform, chat_id)
    try:
        raw_items = await redis.lrange(key, 0, -1)
    except Exception as error:  # noqa: BLE001
        logger.warning("[master_notify] 读取待补发通知失败 key=%s: %s", key, error)
        return {"flushed": 0, "ok": False}
    if not raw_items:
        return {"flushed": 0, "ok": True}
    import json

    items: list[dict[str, Any]] = []
    for raw in raw_items:
        try:
            value = json.loads(raw.decode() if isinstance(raw, bytes) else str(raw))
        except Exception:  # noqa: BLE001
            continue
        if isinstance(value, dict) and str(value.get("text") or "").strip():
            items.append(value)
    if not items:
        try:
            await redis.delete(key)
        except Exception:  # noqa: BLE001
            pass
        return {"flushed": 0, "ok": True}
    # 同类提醒（例如同一个值班任务连续报错）合并成一行，只留最近一条 + 次数，
    # 避免用户回来时收到一整屏重复的失败通知。
    groups: dict[str, list[dict[str, Any]]] = {}
    group_order: list[str] = []
    for item in items:
        raw_text = str(item.get("text") or "").strip()
        first_line = raw_text.splitlines()[0].strip() if raw_text else ""
        group_key = first_line[:40] or " ".join(raw_text.split())[:24]
        if group_key not in groups:
            groups[group_key] = []
            group_order.append(group_key)
        groups[group_key].append(item)
    limit = 10
    lines: list[str] = [f"李总，您没在线的时候，我替您留了 {len(items)} 条消息："]
    for group_key in group_order[:limit]:
        group = groups[group_key]
        body = " ".join(str(group[-1].get("text") or "").split())
        repeat_note = f"（同类共 {len(group)} 条，上面是最近一条）" if len(group) > 1 else ""
        lines.append(f"• {body[:200]}{repeat_note}")
    if len(group_order) > limit:
        lines.append(f"• ……还有 {len(group_order) - limit} 类提醒，已完整存进总管会话，可随时让我翻出来。")
    digest = "\n".join(lines)
    sent = await _push_im(user_id, platform, chat_id, digest, queue_on_failure=False)
    if not sent.get("ok"):
        return {"flushed": 0, "ok": False, "error": sent.get("error")}
    try:
        await redis.delete(key)
    except Exception:  # noqa: BLE001 -- 补发已成功，清账失败下次最多重复一次
        logger.warning("[master_notify] 清理已补发通知失败 key=%s", key)
    return {"flushed": len(items), "ok": True}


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
    throttle_seconds: int = 0,
    throttle_key: str = "",
    images: list[str] | None = None,
) -> dict[str, Any]:
    """写回总管会话（+ 可选 IM 推送），返回可审计回执。

    不做 LLM 调用：完成回报是事实通知，不是再跑一轮对话。
    `images` 为可选的配图地址（最多 3 张）；目前只随微信总管先于正文发送，
    图片失败不影响文字送达，普通提醒不传该参数即保持纯文字。
    """
    body = (text or "").strip()
    if not body:
        return {"ok": False, "errorCode": "MASTER_NOTIFY_EMPTY", "message": "text 不能为空"}
    if len(body) > 4000:
        body = body[:3997] + "…"
    target_session = _notify_session_id(user_id, session_id)
    clean_title = title.strip() if isinstance(title, str) and title.strip() else ""
    payload_text = f"{clean_title}\n\n{body}" if clean_title else body
    image_urls = _normalize_image_urls(images)
    meta = {
        "source": source,
        "master_notify": True,
        **({"title": clean_title} if clean_title else {}),
        **({"images": image_urls} if image_urls else {}),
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
    image_pushes: list[dict[str, Any]] = []
    suppressed_reason: str | None = None
    if push_im:
        allowed, suppressed_reason = await master_reporting.check_push_allowed(user_id, source)
        if not allowed:
            # 用户主动关掉该类汇报或正值免打扰：只静音 IM 推送，会话留痕已写。
            push_im = False
    if push_im and throttle_seconds > 0 and throttle_key:
        redis = _redis_client()
        if redis is not None:
            try:
                allowed = await redis.set(
                    f"im:master:throttle:{user_id}:{throttle_key}",
                    "1",
                    nx=True,
                    ex=throttle_seconds,
                )
                if not allowed:
                    push_im = False
            except Exception as error:  # noqa: BLE001 -- 限流器异常按放行处理，不吞通知
                logger.warning("[master_notify] IM 提醒限流检查失败: %s", error)
    if push_im:
        targets = [(platform, chat_id)] if platform and chat_id else await _bound_chats(user_id)
        for target_platform, target_chat in targets:
            if image_urls and target_platform in IMAGE_PUSH_PLATFORMS:
                for image_url in image_urls:
                    image_pushes.append(
                        await _push_im_image(user_id, target_platform, target_chat, image_url)
                    )
            pushes.append(await _push_im(user_id, target_platform, target_chat, payload_text))

    result: dict[str, Any] = {
        "ok": written,
        "sessionId": target_session,
        "written": written,
        "imPushes": pushes,
        "imPushCount": len(pushes),
        "imPushOk": sum(1 for item in pushes if item.get("ok")),
        "imQueuedCount": sum(1 for item in pushes if item.get("queued")),
    }
    if image_urls:
        result["imImages"] = image_pushes
        result["imImageCount"] = len(image_pushes)
        result["imImageOk"] = sum(1 for item in image_pushes if item.get("ok"))
    if suppressed_reason:
        result["imSuppressed"] = suppressed_reason
    return result
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
