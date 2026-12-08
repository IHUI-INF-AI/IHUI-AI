# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""抖音本人账号只读工具（落地副本，放入 apps/ai-service/app/tools/）。

一枚工具 + action 路由，覆盖四个只读动作：
  status      登录状态与到期时间（用于引导扫码，不查业务数据）
  videos      本人已发布作品（标题/时间/互动数/封面）
  transcript  单条作品的官方高精度文本（选题与复盘的关键原料）
  favorites   本人收藏列表（灵感库）

设计取舍：
- 不接发布：抖音 CLI 当前没有 publish 命令，发布仍走既有 OAuth/网页适配器；
- 不接账号池：CLI 每个账号每 6 小时要扫一次码，只适合"本人号"；
- 归属只认宿主注入：一律使用 __user_id 定位该用户自己的 CLI 凭据目录，LLM 不可指定他人。
"""

from __future__ import annotations

from typing import Any

from app.services.douyin_cli import (
    DouyinCliError,
    clamp_count,
    get_auth_status,
    get_video_text,
    list_my_favorites,
    list_my_videos,
)

from .api_ops_common import fail

_TOOL = "read_douyin_account"
_ACTIONS = ("status", "videos", "transcript", "favorites")
_MAX_TRANSCRIPT_CHARS = 2000


def _video_dict(video: Any) -> dict[str, Any]:
    return {
        "itemId": video.item_id,
        "title": video.title,
        "desc": video.desc,
        "createTimeMs": video.create_time_ms,
        "coverUrl": video.cover_url,
        "digg": video.digg,
        "comment": video.comment,
        "share": video.share,
        "collect": video.collect,
        "author": video.author_nickname,
        "shareUrl": video.share_url,
    }


async def read_douyin_account(arguments: dict[str, Any]) -> dict[str, Any]:
    """读取当前 IHUI 用户已绑定抖音账号的作品、官方文本与收藏。

    action:
      - status(默认):是否已登录、票据到期时间、缺哪些权限
      - videos:本人作品列表，可传 count(1-30) 与 maxTime(cursor,毫秒)
      - transcript:单条作品官方文本，需 itemId
      - favorites:本人收藏列表，可传 count(1-30) 与 maxTime(cursor,微秒)
    """
    if not isinstance(arguments, dict):
        return fail(_TOOL, "INVALID_ARGS", "arguments 必须为 dict")

    action = str(arguments.get("action") or "status").strip()
    if action not in _ACTIONS:
        return fail(_TOOL, "UNKNOWN_ACTION", f"action 只支持 {', '.join(_ACTIONS)}")
    user_id = str(arguments.get("__user_id") or "").strip()
    if not user_id:
        return fail(_TOOL, "MISSING_USER", "缺少用户身份(__user_id 未注入)，无法确定抖音账号归属")

    try:
        if action == "status":
            status = await get_auth_status(user_id=user_id)
            return {
                "ok": True,
                "loggedIn": status.logged_in,
                "credentialStatus": status.credential_status,
                "expiresAt": status.expires_at,
                "openId": status.open_id,
                "missingScopes": list(status.missing_scopes),
                "hint": "未登录或已过期时，请让用户在「发布平台 → 作品库」点「扫码登录」绑定自己的抖音号；每个 IHUI 账号独立，有效期以 expiresAt 为准。",
            }

        if action == "videos":
            items, cursor, has_more = await list_my_videos(
                count=clamp_count(arguments.get("count")),
                max_time_ms=_opt_int(arguments.get("maxTime")),
                user_id=user_id,
            )
            return {
                "ok": True,
                "count": len(items),
                "items": [_video_dict(item) for item in items],
                "nextMaxTime": cursor,
                "hasMore": has_more,
            }

        if action == "transcript":
            item_id = str(arguments.get("itemId") or "").strip()
            if not item_id:
                return fail(_TOOL, "INVALID_ARGS", "transcript 需要 itemId")
            full_text = await get_video_text(item_id, user_id=user_id)
            truncated = len(full_text) > _MAX_TRANSCRIPT_CHARS
            hint = "text 为空表示该作品没有可提取文本，不要换 ID 反复重试。"
            if truncated:
                hint += f"文本超过 {_MAX_TRANSCRIPT_CHARS} 字，已截断；textLength 是完整长度。"
            return {
                "ok": True,
                "itemId": item_id,
                "text": full_text[:_MAX_TRANSCRIPT_CHARS],
                "textLength": len(full_text),
                "truncated": truncated,
                "empty": not full_text,
                "hint": hint,
            }

        items, cursor, has_more = await list_my_favorites(
            count=clamp_count(arguments.get("count")),
            max_time_us=_opt_int(arguments.get("maxTime")),
            user_id=user_id,
        )
        return {
            "ok": True,
            "count": len(items),
            "items": [_video_dict(item) for item in items],
            "nextMaxTime": cursor,
            "hasMore": has_more,
            "hint": "本页为空不代表没有更多，结束条件只看 hasMore。",
        }
    except DouyinCliError as exc:
        return fail(_TOOL, exc.code, exc.message)
    except Exception as exc:  # noqa: BLE001
        return fail(_TOOL, "UNEXPECTED_ERROR", f"读取抖音数据失败: {exc}")


def _opt_int(value: Any) -> int | None:
    if value is None or value == "":
        return None
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    # 游标是时间戳；0 / 负数不可能是有效游标，交回服务层用当前时间。
    return parsed if parsed > 0 else None


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
