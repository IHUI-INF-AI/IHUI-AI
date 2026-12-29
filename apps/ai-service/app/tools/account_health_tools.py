# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""发布账号健康检查工具（2026-12-29 立）。

只读聚合当前用户发布账号状态与会话快照，不读凭据、不触发平台实时探测。
复用 publish_tools.list_publish_accounts 的账号投影，避免第二套查询。
"""

from __future__ import annotations

import re
from typing import Any

from .api_ops_common import api_request
from .publish_tools import list_publish_accounts

_TOOL = "check_account_health"
_TOOL_RENEW = "renew_account_session"
_VALID_SESSION = {"healthy"}

_UUID_RE = re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")


def _fail(code: str, message: str) -> dict[str, Any]:
    return {"tool": _TOOL, "ok": False, "errorCode": code, "message": message}


def _normalize_ids(raw: Any) -> tuple[list[str], str | None]:
    if raw is None:
        return [], None
    if not isinstance(raw, list):
        return [], "accountIds 必须为数组"
    if len(raw) > 500:
        return [], "accountIds 最多 500 个"
    ids: list[str] = []
    for item in raw:
        if isinstance(item, bool) or not isinstance(item, (str, int)):
            return [], "accountIds 元素必须为账号 id"
        value = str(item).strip()
        if value:
            ids.append(value)
    return ids, None


def _health_of(item: dict[str, Any]) -> tuple[bool, str]:
    account_status = str(item.get("status") or "")
    if account_status != "active":
        return False, f"账号状态为 {account_status or '未知'}"
    if item.get("publishBlocked"):
        reason = str(item.get("publishBlockReason") or "").strip()
        return False, reason or "账号已被标记禁止发布"
    session_status = str(item.get("sessionStatus") or "")
    if session_status in _VALID_SESSION:
        return True, "会话健康"
    if not session_status:
        return False, "尚无会话体检记录"
    return False, f"会话状态为 {session_status}"


async def check_account_health(arguments: dict[str, Any]) -> dict[str, Any]:
    """批量检查发布账号登录态快照，返回有效/掉线账号清单与原因。"""
    if not isinstance(arguments, dict):
        return _fail("INVALID_ARGS", "arguments 必须为 dict")
    requested, err = _normalize_ids(arguments.get("accountIds", arguments.get("account_ids")))
    if err:
        return _fail("INVALID_ACCOUNT_IDS", err)

    listed = await list_publish_accounts(
        {
            "__user_id": arguments.get("__user_id"),
            "include_disabled": True,
            "limit": 500,
        }
    )
    if not listed.get("ok"):
        return _fail(
            str(listed.get("errorCode") or "ACCOUNT_LIST_FAILED"),
            str(listed.get("message") or "账号清单读取失败"),
        )

    wanted = set(requested)
    items = [
        item
        for item in (listed.get("items") or [])
        if not wanted or str(item.get("accountId")) in wanted
    ]
    valid: list[int] = []
    invalid: list[int] = []
    details: list[dict[str, Any]] = []
    for item in items:
        account_id = item.get("accountId")
        ok, reason = _health_of(item)
        if ok:
            valid.append(int(account_id))
        else:
            invalid.append(int(account_id))
        details.append(
            {
                "accountId": account_id,
                "platform": item.get("platform"),
                "displayName": item.get("displayName"),
                "status": item.get("status"),
                "sessionStatus": item.get("sessionStatus"),
                "healthy": ok,
                "reason": reason,
                "lastVerifiedAt": item.get("lastVerifiedAt"),
                "lastVerifyMsg": item.get("lastVerifyMsg"),
            }
        )
    return {
        "tool": _TOOL,
        "ok": True,
        "checked": len(details),
        "valid": valid,
        "invalid": invalid,
        "details": details,
        "scope": "基于账号与会话状态快照，不触发平台实时探测",
        "hint": (
            "发现掉线账号时，到「账号池 / 发布账号」重新扫码或检查 Cookie;本工具不会修改账号状态"
            if invalid
            else "当前筛选范围内账号会话状态正常"
        ),
    }


async def renew_account_session(arguments: dict[str, Any]) -> dict[str, Any]:
    """触发单个发布账号的 Cookie 保活/续期，返回是否续期成功。"""
    if not isinstance(arguments, dict):
        return _fail("INVALID_ARGS", "arguments 必须为 dict")
    raw_id = arguments.get("accountId", arguments.get("account_id"))
    if isinstance(raw_id, bool) or not isinstance(raw_id, (int, str)):
        return _fail("INVALID_ACCOUNT_ID", "accountId 必须为正整数")
    try:
        account_id = int(raw_id)
    except (TypeError, ValueError):
        return _fail("INVALID_ACCOUNT_ID", "accountId 必须为正整数")
    if account_id <= 0:
        return _fail("INVALID_ACCOUNT_ID", "accountId 必须为正整数")
    user_id = str(arguments.get("__user_id") or "").strip()
    if not user_id or not _UUID_RE.fullmatch(user_id):
        return _fail("MISSING_USER", "缺少合法的当前用户身份")

    result = await api_request(
        "POST",
        f"/api/publish/accounts/{account_id}/refresh-cookie",
        tool=_TOOL_RENEW,
        user_id=user_id,
        timeout=90.0,
    )
    if not result.get("ok"):
        return {
            "tool": _TOOL_RENEW,
            "ok": False,
            "errorCode": str(result.get("errorCode") or "RENEW_FAILED"),
            "message": str(result.get("message") or "账号会话续期请求失败"),
        }
    renewed = bool(result.get("success", result.get("renewed")))
    return {
        "tool": _TOOL_RENEW,
        "ok": True,
        "accountId": account_id,
        "platform": result.get("platform"),
        "renewed": renewed,
        "message": str(result.get("message") or ("续期成功" if renewed else "续期未成功")),
        "nextAt": result.get("nextAt") or "",
    }