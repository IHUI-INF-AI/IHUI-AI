# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管秘书 · 汇报设置读取与过滤（2026-12-20 立）。

与 `apps/api/src/services/wechat-hub/master-reporting.ts` 共用同一份存储契约：
`user_preferences(group='master_reporting', key='state')` 一行 JSON，字段：
`categories`（8 类布尔开关）、`quietHoursEnabled`、`quietStart`、`quietEnd`（东八区 HH:mm）。

口径：
- 缺行 / 解析失败 / 用户不是 UUID ⇒ 默认全开、免打扰关闭（失效方向是不丢通知）；
- 分类开关关闭 ⇒ 只静音 IM 推送，`notify_master` 仍照常写值班会话；
- 免打扰时段内普通汇报静音，审批与保活告警属于紧急类仍送达；
- 写入在 API 进程，本模块读库带 3 秒进程内缓存（多实例最迟 3 秒收敛）。
"""

from __future__ import annotations

import json
import logging
import time
import uuid as _uuid
from datetime import UTC, datetime, timedelta, timezone
from typing import Any

logger = logging.getLogger(__name__)

USER_PREFERENCE_GROUP = "master_reporting"
PREF_KEY = "state"
CACHE_TTL_SECONDS = 3.0

CATEGORY_DAILY_NEWS = "dailyNews"
CATEGORY_APPROVAL = "approval"
CATEGORY_PUBLISH = "publish"
CATEGORY_KEEPALIVE = "keepalive"
CATEGORY_SCHEDULED = "scheduled"
CATEGORY_AUTOMATION = "automation"
CATEGORY_EXECUTION = "execution"
CATEGORY_SITE_NOTICE = "siteNotice"
CATEGORY_WECHAT_TRANSFER = "wechatTransfer"
CATEGORY_WECHAT_GROUP_DIGEST = "wechatGroupDigest"

CATEGORIES: tuple[str, ...] = (
    CATEGORY_DAILY_NEWS,
    CATEGORY_APPROVAL,
    CATEGORY_PUBLISH,
    CATEGORY_KEEPALIVE,
    CATEGORY_SCHEDULED,
    CATEGORY_AUTOMATION,
    CATEGORY_EXECUTION,
    CATEGORY_SITE_NOTICE,
    CATEGORY_WECHAT_TRANSFER,
    CATEGORY_WECHAT_GROUP_DIGEST,
)

URGENT_CATEGORIES = frozenset({CATEGORY_APPROVAL, CATEGORY_KEEPALIVE})

#: notify_master(source=...) → 汇报分类。未知来源归入「总管执行与后台任务」。
SOURCE_CATEGORY_MAP: dict[str, str] = {
    "approval": CATEGORY_APPROVAL,
    "news_digest": CATEGORY_DAILY_NEWS,
    "publish_complete": CATEGORY_PUBLISH,
    "keepalive_alert": CATEGORY_KEEPALIVE,
    "scheduler": CATEGORY_SCHEDULED,
    "automation": CATEGORY_AUTOMATION,
    "agent_ops_async": CATEGORY_EXECUTION,
    "master_auto_execution": CATEGORY_EXECUTION,
    "master_auto_followup": CATEGORY_EXECUTION,
    "agent_report": CATEGORY_EXECUTION,
    "site_notice": CATEGORY_SITE_NOTICE,
    "wechat_transfer": CATEGORY_WECHAT_TRANSFER,
    "wechat_group_digest": CATEGORY_WECHAT_GROUP_DIGEST,
}

_UTC8 = timezone(timedelta(hours=8))
_cache: dict[str, tuple[float, dict[str, Any]]] = {}


def default_prefs() -> dict[str, Any]:
    return {
        "categories": {category: True for category in CATEGORIES},
        "quietHoursEnabled": False,
        "quietStart": "22:00",
        "quietEnd": "08:00",
        "personalWechatTime": "21:00",
    }


def _is_hhmm(value: Any) -> bool:
    if not isinstance(value, str) or len(value) != 5 or value[2] != ":":
        return False
    hour, minute = value[:2], value[3:]
    return hour.isdigit() and minute.isdigit() and 0 <= int(hour) <= 23 and 0 <= int(minute) <= 59


def normalize_prefs(raw: Any) -> dict[str, Any]:
    base = default_prefs()
    if not isinstance(raw, dict):
        return base
    cats = raw.get("categories")
    if isinstance(cats, dict):
        for category in CATEGORIES:
            value = cats.get(category)
            if isinstance(value, bool):
                base["categories"][category] = value
    if isinstance(raw.get("quietHoursEnabled"), bool):
        base["quietHoursEnabled"] = raw["quietHoursEnabled"]
    if _is_hhmm(raw.get("quietStart")):
        base["quietStart"] = raw["quietStart"]
    if _is_hhmm(raw.get("quietEnd")):
        base["quietEnd"] = raw["quietEnd"]
    if _is_hhmm(raw.get("personalWechatTime")):
        base["personalWechatTime"] = raw["personalWechatTime"]
    return base


def _valid_uuid(value: Any) -> str | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        return str(_uuid.UUID(value))
    except (ValueError, AttributeError):
        return None


def clear_cache(user_id: str | None = None) -> None:
    if user_id is None:
        _cache.clear()
    else:
        _cache.pop(user_id, None)


async def _fetch_raw(user_id: str) -> Any:
    from .memory_service import _get_pool  # 延迟导入，避免模块级成环

    pool = await _get_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """SELECT value FROM user_preferences
               WHERE user_id = $1::uuid AND "group" = $2 AND key = $3""",
            user_id,
            USER_PREFERENCE_GROUP,
            PREF_KEY,
        )
    if not row:
        return None
    raw = row["value"]
    if isinstance(raw, str):
        try:
            return json.loads(raw)
        except ValueError:
            return None
    return raw


async def read_prefs(user_id: Any) -> dict[str, Any]:
    uid = _valid_uuid(user_id)
    if not uid:
        return default_prefs()
    now = time.monotonic()
    hit = _cache.get(uid)
    if hit and hit[0] > now:
        return hit[1]
    try:
        value = normalize_prefs(await _fetch_raw(uid))
    except Exception as exc:  # noqa: BLE001 - 读库失败按默认全开，绝不静音通知
        logger.warning("[master-reporting] 读取汇报设置失败，按默认全开处理: %s", exc)
        return default_prefs()
    _cache[uid] = (now + CACHE_TTL_SECONDS, value)
    return value


def resolve_category(source: Any) -> str:
    key = str(source or "").strip().lower()
    return SOURCE_CATEGORY_MAP.get(key, CATEGORY_EXECUTION)


def _minutes(hhmm: str) -> int:
    return int(hhmm[:2]) * 60 + int(hhmm[3:])


def is_quiet_now(prefs: dict[str, Any], now: datetime | None = None) -> bool:
    if not prefs.get("quietHoursEnabled"):
        return False
    start_raw, end_raw = prefs.get("quietStart"), prefs.get("quietEnd")
    if not _is_hhmm(start_raw) or not _is_hhmm(end_raw):
        return False
    start, end = _minutes(start_raw), _minutes(end_raw)
    if start == end:
        return False
    current_dt = now or datetime.now(UTC)
    if current_dt.tzinfo is None:
        current_dt = current_dt.replace(tzinfo=UTC)
    local = current_dt.astimezone(_UTC8)
    current = local.hour * 60 + local.minute
    if start < end:
        return start <= current < end
    return current >= start or current < end


async def check_push_allowed(
    user_id: Any, source: Any, now: datetime | None = None
) -> tuple[bool, str | None]:
    """返回 (是否允许推送, 拦截原因)；原因仅用于审计/测试。"""
    category = resolve_category(source)
    prefs = await read_prefs(user_id)
    if prefs["categories"].get(category, True) is False:
        return False, f"category_disabled:{category}"
    if is_quiet_now(prefs, now) and category not in URGENT_CATEGORIES:
        return False, f"quiet_hours:{category}"
    return True, None


async def is_push_allowed(user_id: Any, source: Any, now: datetime | None = None) -> bool:
    allowed, _ = await check_push_allowed(user_id, source, now)
    return allowed
