# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Loomy(科大讯飞 Loomy 桌面 Agent)每日积分到账登记引擎(2026-12-31 立)。

口径(2026-12-31 实弹修正):
- Loomy 当前版本(2.0.2)每日 2000 积分在有效登录态下随自然日刷新到账,
  不再要求像早期活动那样手动点「立即领取」;积分绑定账号,登录失效(100002)就取不到。
- 只读端点 `GET https://loomyad.xunfei.cn/api/v1/points/records`(裸 `token` 头,
  不是 Bearer;响应 HTTP 恒 200,成败看 body.code = "000000")同时返回:
    data.balance           永久积分余额
    data.dailyBalance      当日每日积分剩余(新的一天到账后 > 0)
    data.availableBalance  = balance + dailyBalance
    data.list              最近流水;当日每日积分消费项带 consumeSource=daily
                           + dailyCycleDate=YYYY-MM-DD
- 「今日已拿到每日积分」判据(单一真相源):
      当日 dailyBalance > 0  或  当日流水里已有 consumeSource=daily 的扣分记录
  前者说明今日额度还在(未用);后者说明今日额度已到账且被用掉了一部分/全部。
  两者都成立时,本次登记 credits = dailyBalance + 当日已用每日积分
  (= 今日到账总额),credits_delta 同值,供签到页显示「今日已领 +N」。
  若两者都不成立 ⇒ 今日额度尚未到账(dailyBalance=0 且无当日每日积分流水),
  返回失败但零冷却,交给当日后续重试/人工排查;不冒绿。
- 幂等:引擎只读观察,不调用任何写接口;调度入口在 Loomy 平台先用
  checkin_store.has_success_today 判重,同一天已成功登记过就不再写第二条
  claim_ok,避免重复累计 credits_delta。

结构化 dict 契约与 checkin_engine / doubao / zcode 等引擎一致。
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from typing import Any, Final

import httpx

from app.core.logging import get_logger
from app.services.checkin_engine import DEFAULT_TIMEOUT, get_http_client
from app.services.checkin_outbound import checkin_outbound_gate

logger = get_logger(__name__)

LOOMY_API_BASE: Final = "https://loomyad.xunfei.cn/api/v1"
PATH_RECORDS: Final = "/points/records"
_CODE_OK: Final = "000000"
_CODE_SESSION_DEAD: Final = "100002"
_CN_TZ: Final = timezone(timedelta(hours=8))


def loomy_device_map_uid(device_map: dict[str, Any] | None) -> str | None:
    dm = device_map or {}
    for key in ("pool_uid", "uid", "loomy_uid", "userid"):
        v = dm.get(key)
        if isinstance(v, (str, int)) and str(v).strip():
            return str(v).strip()
    return None


def loomy_session_token(token: str, device_map: dict[str, Any] | None = None) -> str:
    """号池 token 位可能存整份 `loomy-auth-session` JSON,也可能已是裸 session。
    网关只认 JSON 里的 `session` 字段;非 JSON 形态原样透传。"""
    for candidate in (
        token,
        (device_map or {}).get("loomy_session"),
        (device_map or {}).get("session"),
    ):
        if not isinstance(candidate, str):
            continue
        s = candidate.strip()
        if not s:
            continue
        if s.startswith("{"):
            try:
                parsed = json.loads(s)
                inner = parsed.get("session") if isinstance(parsed, dict) else None
                if isinstance(inner, str) and inner.strip():
                    return inner.strip()
            except Exception:  # noqa: BLE001 — 坏 JSON 按原票透传,由上游判
                pass
            return s
        return s
    return ""


def _int_or_none(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value)
    return None


def _today_cn() -> str:
    return datetime.now(_CN_TZ).strftime("%Y-%m-%d")


def parse_points_records(
    body: Any, *, today: str | None = None
) -> dict[str, Any]:
    """解析 points/records 响应(纯函数,可离线单测)。

    返回 {code, desc, balance, daily_balance, available_balance,
          daily_used_today, daily_granted, granted_amount}
    或 {code, desc, error}。
    """
    if not isinstance(body, dict):
        return {"code": None, "desc": "", "error": "响应非 JSON", "daily_granted": False}
    code_raw = body.get("code")
    code = str(code_raw).strip() if code_raw is not None else ""
    desc = str(body.get("desc") or body.get("message") or "")
    if code != _CODE_OK:
        return {"code": code or None, "desc": desc, "error": desc or f"业务码 {code}", "daily_granted": False}
    data_raw = body.get("data")
    data: dict[str, Any] = data_raw if isinstance(data_raw, dict) else {}
    balance = _int_or_none(data.get("balance")) or 0
    daily_balance = _int_or_none(data.get("dailyBalance")) or 0
    available = _int_or_none(data.get("availableBalance"))
    if available is None:
        available = balance + daily_balance
    day = today or _today_cn()
    used_today = 0
    has_today_usage = False
    items = data.get("list")
    for item in items if isinstance(items, list) else []:
        if not isinstance(item, dict):
            continue
        if item.get("consumeSource") != "daily":
            continue
        cycle = str(item.get("dailyCycleDate") or "").strip()
        if cycle != day:
            continue
        if str(item.get("direction") or "").lower() == "credit":
            continue
        pts = _int_or_none(item.get("pointsActual"))
        if pts is None:
            pts = _int_or_none(item.get("points"))
        if pts is None or pts <= 0:
            continue
        used_today += pts
        has_today_usage = True
    daily_granted = daily_balance > 0 or has_today_usage
    granted_amount = daily_balance + used_today if daily_granted else 0
    return {
        "code": code,
        "desc": desc,
        "balance": balance,
        "daily_balance": daily_balance,
        "available_balance": available,
        "daily_used_today": used_today,
        "daily_granted": daily_granted,
        "granted_amount": granted_amount,
        "error": None,
    }


def _classify(status: int, code: str | None) -> dict[str, Any] | None:
    if status in (401, 403) or code == _CODE_SESSION_DEAD:
        return {"type": "SessionDead", "cooldown_seconds": -1}
    if status <= 0 or status >= 500:
        return {"type": "Server", "cooldown_seconds": 300}
    return None


def _base_result(name: str, user_id: str | None) -> dict[str, Any]:
    return {
        "name": name,
        "ok": False,
        "status": "fail",
        "action": "observe",
        "user_id": user_id,
        "code": None,
        "message": "",
        "http_status": None,
        "credits": None,
        "credits_delta": None,
        "classified_error": None,
        "warning": None,
    }


async def _fetch_records(
    token: str,
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[int, Any, str | None]:
    url = f"{LOOMY_API_BASE}{PATH_RECORDS}?pageNo=1&pageSize=100"
    headers = {"accept": "application/json", "token": token}
    await checkin_outbound_gate.before_request("loomy")
    try:
        http = client if client is not None else get_http_client()
        resp = await http.get(url, headers=headers, timeout=timeout)
    except Exception as exc:  # noqa: BLE001
        logger.warning("[checkin_loomy] 请求异常: %s", exc)
        return 0, None, str(exc)
    checkin_outbound_gate.note_status(resp.status_code, "loomy")
    try:
        body = resp.json()
    except Exception:  # noqa: BLE001
        body = None
    return resp.status_code, body, None


async def loomy_checkin_account(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """单号一次每日积分到账登记(只读观察,零写请求)。"""
    dm = device_map or {}
    uid = loomy_device_map_uid(dm) or name
    result = _base_result(name, uid)
    session = loomy_session_token(token, dm)
    if not session:
        result["message"] = "未配置 Loomy 登录会话,请先登录 Loomy 客户端并同步号池"
        return result
    status, body, err = await _fetch_records(session, timeout=timeout, client=client)
    result["http_status"] = status if status > 0 else None
    if err:
        result["message"] = f"Loomy 积分查询异常: {err}"
        cls = _classify(status, None)
        if cls:
            result["classified_error"] = cls
        return result
    parsed = parse_points_records(body)
    result["code"] = parsed.get("code")
    if parsed.get("error"):
        cls = _classify(status, parsed.get("code"))
        if cls:
            result["classified_error"] = cls
        if parsed.get("code") == _CODE_SESSION_DEAD:
            result["message"] = "Loomy 登录已失效(100002),请重新登录 Loomy 客户端后再同步"
        else:
            result["message"] = f"Loomy 积分查询失败: code={parsed.get('code')} {parsed.get('desc') or ''}".strip()
        return result
    if parsed["daily_granted"]:
        amount = int(parsed["granted_amount"])
        result.update(
            ok=True,
            status="ok",
            action="claim_ok",
            credits=amount,
            credits_delta=amount,
            message=(
                f"Loomy 今日每日 {amount} 积分已到账(当前每日可用 {parsed['daily_balance']},"
                f"今日已用 {parsed['daily_used_today']},永久余额 {parsed['balance']})"
            ),
        )
        return result
    result["message"] = (
        "Loomy 今日每日积分尚未到账或已不可用(dailyBalance=0 且今日无每日积分消费流水),"
        f"永久余额 {parsed['balance']};不记为已签到,等待下次重试"
    )
    return result


async def loomy_probe_status(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[bool, bool | None, int | None, str]:
    """只读探针:返回 (ok, checked_in|None, credits|None, message)。"""
    session = loomy_session_token(token, device_map)
    if not session:
        return False, None, None, "未配置 Loomy 登录会话"
    status, body, err = await _fetch_records(session, timeout=timeout, client=client)
    if err:
        return False, None, None, f"Loomy 积分查询异常: {err}"
    parsed = parse_points_records(body)
    if parsed.get("error"):
        if parsed.get("code") == _CODE_SESSION_DEAD:
            return False, None, None, "Loomy 登录已失效(100002),请重新登录 Loomy 客户端"
        return False, None, None, f"Loomy 积分查询失败: code={parsed.get('code')} {parsed.get('desc') or ''}".strip()
    if parsed["daily_granted"]:
        amount = int(parsed["granted_amount"])
        return True, True, amount, f"Loomy 今日每日 {amount} 积分已到账,每日可用 {parsed['daily_balance']}"
    return True, False, None, "Loomy 今日每日积分尚未到账(dailyBalance=0 且今日无每日积分消费流水)"


async def loomy_query_credits(
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """可用积分余额快照(availableBalance = 永久 + 每日)。"""
    session = loomy_session_token(token, device_map)
    if not session:
        return {"error": "未配置 Loomy 登录会话", "remaining": None}
    status, body, err = await _fetch_records(session, timeout=timeout, client=client)
    if err:
        return {"error": f"Loomy 积分查询异常: {err}", "remaining": None}
    parsed = parse_points_records(body)
    if parsed.get("error"):
        return {
            "error": f"Loomy 积分查询失败: code={parsed.get('code')} {parsed.get('desc') or ''}".strip(),
            "remaining": None,
        }
    return {"error": None, "remaining": int(parsed["available_balance"])}
