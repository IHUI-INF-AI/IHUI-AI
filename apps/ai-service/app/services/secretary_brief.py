# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管每日秘书简报（2026-12-20 立）。

每天把「大量信息」压成一条可读简报：
1. 今日 AI 资讯（news_articles 已发布文章）；
2. 待您处理（过去 24 小时站内通知未读数 + 当前待审批）；
3. 过去 24 小时值班动态（master-notify 会话里的回报与异常）；
4. 直达总管会话链接。

推给所有绑定了总管的用户：写 `master-notify` 会话 + 走现有 `master_notify` 微信推送，
沿用 `news_digest` 分类开关与免打扰设置；Redis 按天去重，失败时释放去重键可重试。
"""
from __future__ import annotations

import logging
import uuid as _uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from app.core.cn_time import CN_TZ as _CN_TZ
from app.core.db_pool import get_shared_pool

logger = logging.getLogger(__name__)

BRIEF_LINK = "https://www.aizhs.top/m/master"
BRIEF_DEDUP_PREFIX = "news:digest:sent:"
BRIEF_DEDUP_TTL_SECONDS = 7 * 86400
BRIEF_NEWS_LIMIT = 5
BRIEF_NOTIFY_WINDOW_HOURS = 24
BRIEF_DUTY_SESSION = "master-notify"
BRIEF_DUTY_MAX_MESSAGES = 500
_ERROR_HINTS = ("失败", "异常", "告警", "错误", "超时", "不可用")


def _clip(text: Any, limit: int) -> str:
    value = " ".join(str(text or "").split())
    if len(value) > limit:
        return value[: limit - 1] + "…"
    return value


def _title_of(text: Any, limit: int = 80) -> str:
    for line in str(text or "").splitlines():
        clean = line.strip()
        if clean:
            return _clip(clean, limit)
    return ""


def format_secretary_brief(
    date_label: str,
    *,
    news: list[dict[str, Any]],
    notifications: dict[str, Any],
    approvals: list[str],
    duty: dict[str, Any],
) -> str:
    """拼一条总管秘书简报（纯函数，便于单测）。

    :param news: [{"title": str, "summary": str}] 今日资讯
    :param notifications: {"total": int, "unread": int, "unread_titles": [str]}
    :param approvals: 待审批标题列表
    :param duty: {"total": int, "failures": int, "latest_titles": [str], "failure_titles": [str]}
    """
    from .news_scheduler import format_daily_news_digest  # 延迟导入避免模块成环

    lines: list[str] = [
        f"【总管秘书简报 · {date_label}】",
        "李总，早上好。这是今天的值班汇总：",
        "",
        format_daily_news_digest(date_label, news),
        "",
    ]

    total_notices = int(notifications.get("total") or 0)
    unread = int(notifications.get("unread") or 0)
    unread_titles = [t for t in notifications.get("unread_titles") or [] if str(t).strip()]
    pending_approvals = [str(item).strip() for item in approvals if str(item).strip()]
    lines.append(
        f"【二、待您处理】站内通知：过去24小时 {total_notices} 条，"
        f"当前未读 {unread} 条 · 待审批 {len(pending_approvals)} 件"
    )
    pending_lines: list[str] = []
    seen_unread: set[str] = set()
    for title in unread_titles:
        key = _clip(title, 80)
        if key in seen_unread:
            continue
        seen_unread.add(key)
        pending_lines.append(f"• 未读：{key}")
        if len(pending_lines) >= 3:
            break
    for title in pending_approvals[:3]:
        pending_lines.append(f"• 审批：{_clip(title, 80)}")
    if pending_lines:
        lines.extend(pending_lines)
    else:
        lines.append("• 暂无待处理事项")

    duty_total = int(duty.get("total") or 0)
    duty_failures = int(duty.get("failures") or 0)
    lines.append("")
    lines.append(f"【三、过去 24 小时值班】共 {duty_total} 条回报，异常 {duty_failures} 条")
    failure_titles = [t for t in duty.get("failure_titles") or [] if str(t).strip()]
    latest_titles = [t for t in duty.get("latest_titles") or [] if str(t).strip()]
    if failure_titles:
        seen_failures: set[str] = set()
        for title in failure_titles:
            key = _clip(title, 80)
            if key in seen_failures:
                continue
            seen_failures.add(key)
            lines.append(f"• 异常：{key}")
            if len(seen_failures) >= 3:
                break
    elif latest_titles:
        seen_latest: set[str] = set()
        for title in latest_titles:
            key = _clip(title, 80)
            if key in seen_latest:
                continue
            seen_latest.add(key)
            lines.append(f"• {key}")
            if len(seen_latest) >= 3:
                break
    else:
        lines.append("• 暂无值班回报")

    lines.append("")
    lines.append(f"查看总管会话：{BRIEF_LINK}")
    return "\n".join(lines)[:4000]


def _valid_uuid(value: Any) -> str | None:
    try:
        return str(_uuid.UUID(str(value)))
    except (ValueError, AttributeError, TypeError):
        return None


async def _load_news_items(now: datetime, limit: int = BRIEF_NEWS_LIMIT) -> list[dict[str, Any]]:
    """取当天（UTC+8 零点起）已发布资讯；当天为空时回落取最近已发布。"""
    try:
        pool = await get_shared_pool()
        day_start = now.astimezone(_CN_TZ).replace(hour=0, minute=0, second=0, microsecond=0)
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """
                SELECT a.title, a.summary
                FROM news_articles a
                WHERE a.status = 1 AND a.is_published = true
                  AND a.published_at >= $1
                ORDER BY a.published_at DESC
                LIMIT $2
                """,
                day_start,
                limit,
            )
            if not rows:
                rows = await conn.fetch(
                    """
                    SELECT a.title, a.summary
                    FROM news_articles a
                    WHERE a.status = 1 AND a.is_published = true
                    ORDER BY COALESCE(a.published_at, a.created_at) DESC
                    LIMIT $1
                    """,
                    limit,
                )
        return [{"title": row["title"], "summary": row["summary"]} for row in rows]
    except Exception as exc:  # noqa: BLE001 -- 资讯读取失败不阻断简报其他部分
        logger.warning("[secretary_brief] 读取今日资讯失败: %s", exc)
        return []


async def _load_notifications(user_id: str, since: datetime) -> dict[str, Any]:
    empty = {"total": 0, "unread": 0, "unread_titles": []}
    uid = _valid_uuid(user_id)
    if not uid:
        return empty
    try:
        pool = await get_shared_pool()
        async with pool.acquire() as conn:
            row = await conn.fetchrow(
                """
                SELECT COUNT(*) FILTER (WHERE created_at >= $2)::int AS total,
                       COUNT(*) FILTER (WHERE is_read = false)::int AS unread
                FROM notifications
                WHERE user_id = $1::uuid
                """,
                uid,
                since,
            )
            unread_rows = await conn.fetch(
                """
                SELECT title
                FROM notifications
                WHERE user_id = $1::uuid AND is_read = false
                ORDER BY created_at DESC
                LIMIT 5
                """,
                uid,
            )
        return {
            "total": int(row["total"]) if row else 0,
            "unread": int(row["unread"]) if row else 0,
            "unread_titles": [str(r["title"]) for r in unread_rows if r["title"]],
        }
    except Exception as exc:  # noqa: BLE001 -- 单段读库失败不影响简报发送
        logger.warning("[secretary_brief] 读取站内通知失败 user=%s: %s", user_id, exc)
        return empty


async def _load_pending_approvals(user_id: str, now: datetime) -> list[str]:
    """当前待总管拍板/人事审批的事项标题列表。"""
    uid = _valid_uuid(user_id)
    if not uid:
        return []
    titles: list[str] = []
    try:
        pool = await get_shared_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """
                SELECT definition_name, action
                FROM agent_management_approvals
                WHERE actor_user_id = $1::uuid AND status = 'pending' AND expires_at > $2
                ORDER BY requested_at DESC
                LIMIT 5
                """,
                uid,
                now,
            )
            for row in rows:
                action = str(row["action"] or "")
                titles.append(f"{row['definition_name']}（{action}）")
            try:
                hr_count = await conn.fetchval(
                    """
                    SELECT COUNT(*)::int
                    FROM hr_approval_instance
                    WHERE status IN ('pending', 'escalated')
                      AND chain_snapshot ->> current_step = $1
                    """,
                    uid,
                )
                if hr_count and int(hr_count) > 0:
                    titles.append(f"人事审批待办 {int(hr_count)} 件")
            except Exception as exc:  # noqa: BLE001 -- 人事审批表不存在/结构差异时不阻断
                logger.debug("[secretary_brief] 读取人事审批待办跳过: %s", exc)
    except Exception as exc:  # noqa: BLE001
        logger.warning("[secretary_brief] 读取待审批失败 user=%s: %s", user_id, exc)
    return titles


def _parse_ts(raw: Any) -> datetime | None:
    if not isinstance(raw, str) or not raw.strip():
        return None
    try:
        value = datetime.fromisoformat(raw.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value


async def _load_duty_activity(user_id: str, since: datetime) -> dict[str, Any]:
    """读总管 `master-notify` 值班会话里过去 24 小时的回报，识别异常。"""
    empty = {"total": 0, "failures": 0, "latest_titles": [], "failure_titles": []}
    try:
        from .memory import memory_store  # 延迟导入避免内存模块初始化顺序问题

        messages = await memory_store.get(
            BRIEF_DUTY_SESSION,
            limit=BRIEF_DUTY_MAX_MESSAGES,
            user_id=user_id,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("[secretary_brief] 读取值班会话失败 user=%s: %s", user_id, exc)
        return empty

    total = 0
    failures = 0
    latest: list[str] = []
    failure_titles: list[str] = []
    for msg in messages:
        if not isinstance(msg, dict):
            continue
        meta = msg.get("metadata") if isinstance(msg.get("metadata"), dict) else {}
        if meta.get("dailyBrief") or meta.get("personalReport") or str(meta.get("source") or "").lower() == "news_digest":
            continue
        ts = _parse_ts(msg.get("timestamp"))
        if ts is None or ts < since:
            continue
        content = str(msg.get("content") or "")
        title = _title_of(content)
        if not title:
            continue
        total += 1
        latest.append(title)
        # 只按首行标题 + 结构化 metadata 判异常；正文里常出现「失败自动恢复」等描述，
        # 按整段搜索会把恢复通报误报成故障。
        is_failure = (
            meta.get("ok") is False
            or str(meta.get("source") or "").lower() == "keepalive_alert"
            or any(hint in title for hint in _ERROR_HINTS)
        )
        if is_failure:
            failures += 1
            failure_titles.append(title)
    return {
        "total": total,
        "failures": failures,
        "latest_titles": list(reversed(latest[-3:])),
        "failure_titles": list(reversed(failure_titles[-3:])),
    }


async def _bound_user_ids() -> list[str]:
    """兼容旧调用名：绑定用户扫描唯一定义在 master_notify.list_bound_user_ids。"""
    from .master_notify import list_bound_user_ids  # noqa: PLC0415

    return await list_bound_user_ids()


async def push_daily_secretary_brief(date_label: str | None = None) -> dict[str, Any]:
    """给所有绑定总管的用户推每日秘书简报；按天去重，失败释放去重键可重试。"""
    from .master_notify import _redis_client, notify_master  # noqa: PLC0415

    now = datetime.now(_CN_TZ)
    label = date_label or now.strftime("%Y-%m-%d")
    redis = _redis_client()
    user_ids = await _bound_user_ids()
    if not user_ids:
        return {"ok": True, "skipped": "no_bound_users", "pushed": 0, "date": label}
    dedup_key = f"{BRIEF_DEDUP_PREFIX}{label}"
    if redis is not None:
        try:
            claimed = await redis.set(dedup_key, "1", nx=True, ex=BRIEF_DEDUP_TTL_SECONDS)
        except Exception as exc:  # noqa: BLE001 -- 去重键异常时照常推送
            logger.warning("[secretary_brief] 去重键读写失败(照常推送): %s", exc)
            claimed = True
        if not claimed:
            return {"ok": True, "skipped": "already_sent", "pushed": 0, "date": label}

    news = await _load_news_items(now)
    since = datetime.now(UTC) - timedelta(hours=BRIEF_NOTIFY_WINDOW_HOURS)
    pushed = 0
    queued = 0
    suppressed = 0
    failed = 0
    for user_id in user_ids:
        try:
            notifications = await _load_notifications(user_id, since)
            approvals = await _load_pending_approvals(user_id, datetime.now(UTC))
            duty = await _load_duty_activity(user_id, since)
            text = format_secretary_brief(
                label,
                news=news,
                notifications=notifications,
                approvals=approvals,
                duty=duty,
            )
            result = await notify_master(
                user_id=user_id,
                text=text,
                source="news_digest",
                metadata={"dailyBrief": True, "briefDate": label},
            )
            if result.get("imSuppressed"):
                # 用户关掉了每日资讯或正处免打扰：会话已留痕，不算失败，也不该触发重试。
                suppressed += 1
            elif int(result.get("imPushOk") or 0) > 0:
                pushed += 1
            elif int(result.get("imQueuedCount") or 0) > 0:
                # 已安全留底待补发，等同当天已处理；不能再每轮重试堆出重复简报。
                queued += 1
            else:
                failed += 1
        except Exception as exc:  # noqa: BLE001 -- 单用户失败不影响其他用户
            failed += 1
            logger.warning("[secretary_brief] 简报推给 %s 失败: %s", user_id, exc)

    if pushed == 0 and failed > 0 and redis is not None:
        try:
            await redis.delete(dedup_key)
        except Exception as exc:  # noqa: BLE001
            logger.warning("[secretary_brief] 释放简报去重键失败: %s", exc)
    logger.info(
        "[secretary_brief] 每日秘书简报: date=%s news=%d users=%d pushed=%d queued=%d suppressed=%d failed=%d",
        label,
        len(news),
        len(user_ids),
        pushed,
        queued,
        suppressed,
        failed,
    )
    return {
        "ok": failed == 0,
        "date": label,
        "news": len(news),
        "users": len(user_ids),
        "pushed": pushed,
        "queued": queued,
        "suppressed": suppressed,
        "failed": failed,
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
