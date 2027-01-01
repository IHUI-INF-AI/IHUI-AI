# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Loomy(科大讯飞 Loomy 桌面 Agent)每日积分领取引擎(2026-12-31 立,2027-01-01 实证修正)。

真机实证(2027-01-01,Loomy 2.0.x):
- 每日签到以 workspace 2.0 协议为唯一真相源:
  `GET https://loomy.xunfei.cn/api/workspace/auth/points-summary` 的
  data.dailyCheckIn.status 为 claimed 才算今日已到账;旧 loomyad
  /points/first-login 已不能刷新每日签到,不能再拿它当今日已到账。
- `POST /api/workspace/points/daily-check-in {"businessDate":"YYYY-MM-DD"}`
  首次提交会返回 HTTP 409 FREE_REWARD_VERIFICATION_REQUIRED(附 verificationId、
  captchaId),官方客户端同样必须完成极验 Geetest v4 滑块验证。
- 自动验证链路:纯 Python 求解器(wulu-geetest-bypass)生成
  lot_number/captcha_output/pass_token/gen_time → POST
  /api/workspace/points/reward-verification/verify → 带
  X-Loomy-Reward-Verification: <verificationId> 重新提交 daily-check-in,
  只有服务端明确返回 dailyCheckIn.status=claimed 才结算,验证失败如实落失败。
- 兼容保留只读 points/records 解析(余额快照/旧数据兜底):
    data.balance 永久积分;data.dailyBalance 当日每日积分剩余;data.availableBalance 合计。

结构化 dict 契约与 checkin_engine / doubao / zcode 等引擎一致。
"""

from __future__ import annotations

import asyncio
import json
from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta, timezone
from typing import Any, Final

import httpx

from app.core.logging import get_logger
from app.services.checkin_engine import DEFAULT_TIMEOUT, get_http_client
from app.services.checkin_outbound import checkin_outbound_gate

logger = get_logger(__name__)

LOOMY_API_BASE: Final = "https://loomyad.xunfei.cn/api/v1"
LOOMY_WORKSPACE_BASE: Final = "https://loomy.xunfei.cn"
PATH_RECORDS: Final = "/points/records"
PATH_FIRST_LOGIN: Final = "/points/first-login"
PATH_ONBOARDING_TASKS: Final = "/onboarding/tasks"
PATH_ONBOARDING_COMPLETE: Final = "/onboarding/tasks/complete"
# Loomy 2.0 正式每日签到协议(2027-01-01 从官方客户端/magpie-loomy 2.0.2 实证):
#   GET  https://loomy.xunfei.cn/api/workspace/auth/points-summary -> data.dailyCheckIn
#   POST https://loomy.xunfei.cn/api/workspace/points/daily-check-in {"businessDate":"YYYY-MM-DD"}
# 只要 Bearer + token 头即可;旧 loomyad /points/first-login 已不能刷新每日签到
# (它返回成功但 workspace 的 dailyCheckIn 仍是 available),不能再拿它当今日已到账。
PATH_POINTS_SUMMARY: Final = "/api/workspace/auth/points-summary"
PATH_DAILY_CHECKIN: Final = "/api/workspace/points/daily-check-in"
PATH_REWARD_VERIFY: Final = "/api/workspace/points/reward-verification/verify"
_LOOMY_CLIENT_HEADER: Final = "loomy-desktop/2.0.2"
_REWARD_VERIFY_HEADER: Final = "X-Loomy-Reward-Verification"
_REWARD_VERIFY_MAX_ATTEMPTS: Final = 3
_REWARD_VERIFY_SOLVE_TIMEOUT: Final = 45.0
_REWARD_VERIFY_COOLDOWN_SECONDS: Final = 3600
_AUTH_CODES: Final = frozenset({"020002", "100002"})
_VERIFY_CODE: Final = "FREE_REWARD_VERIFICATION_REQUIRED"
_CODE_OK: Final = "000000"
_CODE_SESSION_DEAD: Final = "100002"
_CN_TZ: Final = timezone(timedelta(hours=8))

# 新手任务登记表(2027-01-01 接回):与 Loomy 客户端任务板同键同分值,按分值从高到低领取。
ONBOARDING_TASKS: Final = (
    ("share_soul", 2000),
    ("generate_ppt", 1500),
    ("install_skill", 1500),
    ("create_soul", 1500),
    ("pick_skill", 1000),
    ("set_schedule", 1000),
    ("configure_remote", 1000),
    ("first_message", 500),
)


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


def parse_first_login(body: Any, *, today: str | None = None) -> dict[str, Any]:
    """解析 POST /api/v1/points/first-login 响应(纯函数,可离线单测)。

    first-login 是 Loomy 客户端每次登录都会调用的「当日每日积分刷新」幂等写接口:
    code=000000 即当日额度已处理(alreadyProcessed 仅区分首刷/重放)。
    返回 {code, desc, already_processed, daily_quota, daily_consumed,
          daily_balance, daily_cycle_date, permanent_balance, daily_granted,
          granted_amount, error}。
    """
    if not isinstance(body, dict):
        return {"code": None, "desc": "", "error": "响应非 JSON", "daily_granted": False, "granted_amount": 0}
    code_raw = body.get("code")
    code = str(code_raw).strip() if code_raw is not None else ""
    desc = str(body.get("desc") or body.get("message") or "")
    if code != _CODE_OK:
        return {
            "code": code or None,
            "desc": desc,
            "error": desc or f"业务码 {code}",
            "daily_granted": False,
            "granted_amount": 0,
        }
    raw_data = body.get("data")
    data: dict[str, Any] = raw_data if isinstance(raw_data, dict) else {}
    nested = data.get("data")
    if isinstance(nested, dict):
        data = nested
    daily_balance = _int_or_none(data.get("dailyBalance")) or 0
    daily_quota = _int_or_none(data.get("dailyQuota"))
    daily_consumed = _int_or_none(data.get("dailyConsumed")) or 0
    permanent = _int_or_none(data.get("permanentBalance"))
    if permanent is None:
        permanent = _int_or_none(data.get("currentBalance")) or 0
    already = data.get("alreadyProcessed") is True
    cycle_date = str(data.get("dailyCycleDate") or "").strip()
    day = today or _today_cn()
    cycle_matches = not cycle_date or cycle_date == day
    # 到账判据(实证):已处理过 ⇒ 当日额度已发过;首次处理且回包带额度/余额 ⇒ 已发。
    # 额度被用光时 dailyBalance=0,但 dailyConsumed/dailyQuota 仍在,不能判成未到账。
    has_grant_numbers = daily_balance > 0 or daily_consumed > 0 or (daily_quota or 0) > 0
    daily_granted = cycle_matches and (already or has_grant_numbers)
    if daily_balance + daily_consumed > 0:
        granted_amount = daily_balance + daily_consumed
    elif daily_quota and daily_quota > 0:
        granted_amount = int(daily_quota)
    else:
        granted_amount = 0
    return {
        "code": code,
        "desc": desc,
        "already_processed": already,
        "daily_quota": int(daily_quota) if daily_quota is not None else None,
        "daily_consumed": daily_consumed,
        "daily_balance": daily_balance,
        "daily_cycle_date": cycle_date or None,
        "permanent_balance": permanent,
        "daily_granted": daily_granted,
        "granted_amount": granted_amount,
        "cycle_matches_today": cycle_matches,
        "error": None,
    }


def _workspace_headers(
    session: str, *, json_body: bool = False, verification_id: str | None = None
) -> dict[str, str]:
    headers = {
        "accept": "application/json",
        "authorization": f"Bearer {session}",
        "token": session,
        "x-loomy-client": _LOOMY_CLIENT_HEADER,
    }
    if json_body:
        headers["content-type"] = "application/json"
    if verification_id:
        headers[_REWARD_VERIFY_HEADER] = verification_id
    return headers


def _workspace_code(body: Any) -> str | None:
    if not isinstance(body, dict):
        return None
    raw = body.get("code")
    if raw is None:
        data = body.get("data")
        if isinstance(data, dict):
            raw = data.get("code")
    if raw is None:
        return None
    text = str(raw).strip()
    return text or None


def _workspace_error(body: Any) -> str:
    if not isinstance(body, dict):
        return "响应非 JSON"
    msg = body.get("error") or body.get("message") or body.get("msg")
    if isinstance(msg, dict):
        msg = json.dumps(msg, ensure_ascii=False)
    if msg:
        return str(msg)
    code = _workspace_code(body)
    return f"业务码 {code}" if code else "success=false"


def _parse_daily_checkin_obj(raw: Any) -> dict[str, Any]:
    ci = raw if isinstance(raw, dict) else {}
    return {
        "status": str(ci.get("status") or "").strip().lower(),
        "amount": _int_or_none(ci.get("amount")) or 0,
        "business_date": str(ci.get("businessDate") or "").strip() or None,
        "resets_at": str(ci.get("resetsAt") or "").strip() or None,
    }


def parse_workspace_summary(body: Any, *, today: str | None = None) -> dict[str, Any]:
    """解析 Loomy 2.0 GET /api/workspace/auth/points-summary。"""
    base: dict[str, Any] = {
        "code": None,
        "status": "",
        "checked_in": False,
        "available": False,
        "amount": 0,
        "daily": 0,
        "permanent": 0,
        "balance": 0,
        "business_date": None,
        "resets_at": None,
        "error": None,
    }
    if not isinstance(body, dict):
        base["error"] = "响应非 JSON"
        return base
    code = _workspace_code(body)
    base["code"] = code
    if code in _AUTH_CODES:
        base["error"] = _workspace_error(body)
        return base
    if body.get("success") is not True:
        base["error"] = _workspace_error(body)
        return base
    data = body.get("data")
    data = data if isinstance(data, dict) else {}
    ci = _parse_daily_checkin_obj(data.get("dailyCheckIn"))
    daily = _int_or_none(data.get("daily")) or 0
    permanent = _int_or_none(data.get("permanent")) or 0
    day = today or _today_cn()
    date_matches = not ci["business_date"] or ci["business_date"] == day
    base.update(
        status=ci["status"],
        amount=ci["amount"],
        daily=daily,
        permanent=permanent,
        balance=daily + permanent,
        business_date=ci["business_date"],
        resets_at=ci["resets_at"],
        checked_in=ci["status"] == "claimed" and date_matches,
        available=ci["status"] == "available" and date_matches,
    )
    return base


def parse_daily_checkin(body: Any, *, today: str | None = None) -> dict[str, Any]:
    """解析 Loomy 2.0 POST /api/workspace/points/daily-check-in。"""
    base: dict[str, Any] = {
        "code": None,
        "status": "",
        "claimed": False,
        "amount": 0,
        "daily": 0,
        "permanent": 0,
        "business_date": None,
        "verification_required": False,
        "error": None,
    }
    if not isinstance(body, dict):
        base["error"] = "响应非 JSON"
        return base
    code = _workspace_code(body)
    base["code"] = code
    data = body.get("data")
    data = data if isinstance(data, dict) else {}
    verification = code == _VERIFY_CODE or bool(
        body.get("verificationId")
        or body.get("captchaId")
        or data.get("verificationId")
        or data.get("captchaId")
    )
    base["verification_required"] = verification
    if code in _AUTH_CODES or body.get("success") is not True:
        base["error"] = _workspace_error(body)
        return base
    ci = _parse_daily_checkin_obj(data.get("dailyCheckIn"))
    day = today or _today_cn()
    date_matches = not ci["business_date"] or ci["business_date"] == day
    base.update(
        status=ci["status"],
        amount=ci["amount"],
        daily=_int_or_none(data.get("daily")) or 0,
        permanent=_int_or_none(data.get("permanent")) or 0,
        business_date=ci["business_date"],
        claimed=ci["status"] == "claimed" and date_matches,
    )
    return base


async def _workspace_call(
    method: str,
    path: str,
    session: str,
    *,
    json_body: dict[str, Any] | None = None,
    verification_id: str | None = None,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[int, Any, str | None]:
    url = f"{LOOMY_WORKSPACE_BASE}{path}"
    await checkin_outbound_gate.before_request("loomy")
    try:
        http = client if client is not None else get_http_client()
        if method == "GET":
            resp = await http.get(
                url, headers=_workspace_headers(session, verification_id=verification_id), timeout=timeout
            )
        else:
            resp = await http.post(
                url,
                headers=_workspace_headers(session, json_body=True, verification_id=verification_id),
                json=json_body if json_body is not None else {},
                timeout=timeout,
            )
    except Exception as exc:  # noqa: BLE001
        logger.warning("[checkin_loomy] workspace 请求异常: %s", exc)
        return 0, None, str(exc)
    checkin_outbound_gate.note_status(resp.status_code, "loomy")
    try:
        body = resp.json()
    except Exception:  # noqa: BLE001
        body = None
    return resp.status_code, body, None


def _extract_reward_verification(body: Any) -> tuple[str | None, str | None]:
    """从 FREE_REWARD_VERIFICATION_REQUIRED 回包提取 (verificationId, captchaId)。"""
    if not isinstance(body, dict):
        return None, None
    data = body.get("data")
    data = data if isinstance(data, dict) else {}
    vid = body.get("verificationId") or data.get("verificationId")
    cid = body.get("captchaId") or data.get("captchaId")
    if _workspace_code(body) != _VERIFY_CODE and not (vid and cid):
        return None, None
    return (
        str(vid).strip() if isinstance(vid, str) and vid.strip() else None,
        str(cid).strip() if isinstance(cid, str) and cid.strip() else None,
    )


async def _solve_reward_verification(captcha_id: str) -> dict[str, str]:
    """用纯 Python 极验 v4 滑块求解器生成官方 verifyReward 所需参数。

    依赖 wulu-geetest-bypass(官方 Geetest v4 协议:load → 本地解滑块轨迹 → verify),
    不启动 Chromium/Playwright 浏览器。每次调用都会向极验官方服务端校验轨迹,
    返回 lot_number / captcha_output / pass_token / gen_time。
    """
    from wulu_geetest_bypass import Geetest

    solver = Geetest(captcha_id=captcha_id, risk_type="slide")
    raw = await asyncio.wait_for(solver.resolve(retry=2), timeout=_REWARD_VERIFY_SOLVE_TIMEOUT)
    if not isinstance(raw, dict):
        raw = {
            k: getattr(raw, k, None)
            for k in ("lot_number", "captcha_output", "pass_token", "gen_time")
        }
    result = {
        "lot_number": str(raw.get("lot_number") or ""),
        "captcha_output": str(raw.get("captcha_output") or ""),
        "pass_token": str(raw.get("pass_token") or ""),
        "gen_time": str(raw.get("gen_time") or ""),
    }
    if not all(result.values()):
        raise RuntimeError("极验返回参数不完整")
    return result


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


def _gateway_headers(token: str, *, json_body: bool = False) -> dict[str, str]:
    """Loomy 集成网关写请求头:token 与 Authorization Bearer 双写。"""
    headers = {"accept": "application/json", "token": token, "authorization": f"Bearer {token}"}
    if json_body:
        headers["content-type"] = "application/json"
    return headers


async def _first_login(
    token: str,
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[int, Any, str | None]:
    """POST /points/first-login(空对象体):刷新/领取当日每日积分,服务端按日幂等。"""
    url = f"{LOOMY_API_BASE}{PATH_FIRST_LOGIN}"
    await checkin_outbound_gate.before_request("loomy")
    try:
        http = client if client is not None else get_http_client()
        resp = await http.post(url, headers=_gateway_headers(token, json_body=True), content="{}", timeout=timeout)
    except Exception as exc:  # noqa: BLE001
        logger.warning("[checkin_loomy] first-login 请求异常: %s", exc)
        return 0, None, str(exc)
    checkin_outbound_gate.note_status(resp.status_code, "loomy")
    try:
        body = resp.json()
    except Exception:  # noqa: BLE001
        body = None
    return resp.status_code, body, None


def parse_onboarding_tasks(body: Any) -> dict[str, Any]:
    """解析 GET /onboarding/tasks:返回 {tasks_true_keys, pending:[(key,points)]}。"""
    if not isinstance(body, dict):
        return {"code": None, "error": "响应非 JSON", "pending": []}
    code = str(body.get("code") or "").strip()
    if code != _CODE_OK:
        return {"code": code or None, "error": str(body.get("desc") or f"业务码 {code}"), "pending": []}
    raw = body.get("data")
    data: dict[str, Any] = raw if isinstance(raw, dict) else {}
    nested = data.get("data")
    if isinstance(nested, dict):
        data = nested
    done = data.get("tasks")
    done_map = done if isinstance(done, dict) else {}
    pending = [(key, pts) for key, pts in ONBOARDING_TASKS if done_map.get(key) is not True]
    return {"code": code, "error": None, "pending": pending}


async def loomy_claim_onboarding_tasks(
    token: str,
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """尽力领取新手任务(服务端按任务幂等,已完成的不会再发);失败不影响每日签到结论。"""
    http = client if client is not None else get_http_client()
    earned = 0
    claimed = 0
    try:
        await checkin_outbound_gate.before_request("loomy")
        resp = await http.get(
            f"{LOOMY_API_BASE}{PATH_ONBOARDING_TASKS}", headers=_gateway_headers(token), timeout=timeout
        )
        checkin_outbound_gate.note_status(resp.status_code, "loomy")
        if resp.status_code != 200:
            return {"ok": False, "earned": 0, "claimed": 0, "error": f"HTTP {resp.status_code}"}
        parsed = parse_onboarding_tasks(resp.json())
        if parsed.get("error"):
            return {"ok": False, "earned": 0, "claimed": 0, "error": parsed["error"]}
        for key, pts in parsed.get("pending") or []:
            await checkin_outbound_gate.before_request("loomy")
            r = await http.post(
                f"{LOOMY_API_BASE}{PATH_ONBOARDING_COMPLETE}",
                headers=_gateway_headers(token, json_body=True),
                json={"key": key},
                timeout=timeout,
            )
            checkin_outbound_gate.note_status(r.status_code, "loomy")
            if r.status_code != 200:
                continue
            try:
                ans = r.json()
            except Exception:  # noqa: BLE001
                continue
            if not isinstance(ans, dict) or str(ans.get("code") or "").strip() != _CODE_OK:
                continue
            data = ans.get("data")
            data = data if isinstance(data, dict) else {}
            nested = data.get("data")
            if isinstance(nested, dict):
                data = nested
            if data.get("alreadyCompleted") is True:
                continue
            earned += pts
            claimed += 1
        return {"ok": True, "earned": earned, "claimed": claimed, "error": None}
    except Exception as exc:  # noqa: BLE001 — 任务领取是尽力而为,不拖累每日签到主结果
        logger.warning("[checkin_loomy] 新手任务领取异常: %s", exc)
        return {"ok": False, "earned": 0, "claimed": 0, "error": str(exc)}


async def loomy_checkin_account(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
    captcha_solver: Callable[[str], Awaitable[dict[str, str]]] | None = None,
) -> dict[str, Any]:
    """单号一次 Loomy 2.0 每日签到(先查状态,available 才 POST 领取,claimed 才结算)。

    2027-01-01 起官方每日签到需要极验 v4 安全验证:
    daily-check-in 返回 FREE_REWARD_VERIFICATION_REQUIRED + verificationId/captchaId 后,
    自动解滑块并调用 reward-verification/verify,再把 verificationId 放进
    X-Loomy-Reward-Verification 头重新提交签到,直到服务端明确返回 claimed 才结算。
    """
    dm = device_map or {}
    uid = loomy_device_map_uid(dm) or name
    result = _base_result(name, uid)
    session = loomy_session_token(token, dm)
    if not session:
        result["message"] = "未配置 Loomy 登录会话,请先登录 Loomy 客户端并同步号池"
        return result

    status, body, err = await _workspace_call("GET", PATH_POINTS_SUMMARY, session, timeout=timeout, client=client)
    result["http_status"] = status if status > 0 else None
    if err:
        result["message"] = f"Loomy 签到状态查询异常: {err}"
        cls = _classify(status, None)
        if cls:
            result["classified_error"] = cls
        return result
    parsed = parse_workspace_summary(body)
    result["code"] = parsed.get("code")
    if parsed.get("error"):
        cls = _classify(status, parsed.get("code"))
        if cls:
            result["classified_error"] = cls
        if parsed.get("code") in _AUTH_CODES or status in (401, 403):
            result["message"] = "Loomy 登录已失效(100002/020002),请重新登录 Loomy 客户端后再同步"
        else:
            result["message"] = f"Loomy 签到状态查询失败: {parsed.get('error')}"
        return result

    if parsed["checked_in"]:
        amount = int(parsed.get("amount") or 0)
        result.update(
            ok=True,
            status="already",
            action="skip_already",
            credits=amount or None,
            credits_delta=0,
            message=(
                f"Loomy 今日已签到({parsed.get('business_date') or _today_cn()}),"
                f"每日赠送积分 {amount} 已到账;当前每日剩余 {parsed.get('daily')},"
                f"永久余额 {parsed.get('permanent')}"
            ),
        )
        return result

    if not parsed["available"]:
        result["message"] = (
            f"Loomy 签到状态不可用(status={parsed.get('status') or '未知'}, "
            f"businessDate={parsed.get('business_date') or '无'})"
        )
        return result

    bdate = str(parsed.get("business_date") or "")
    if not (
        len(bdate) == 10
        and bdate[4] == "-"
        and bdate[7] == "-"
        and bdate.replace("-", "").isdigit()
    ):
        bdate = _today_cn()
    async def post_daily(verification_id: str | None = None) -> tuple[int, Any, str | None]:
        return await _workspace_call(
            "POST",
            PATH_DAILY_CHECKIN,
            session,
            json_body={"businessDate": bdate},
            verification_id=verification_id,
            timeout=timeout,
            client=client,
        )

    pstatus, pbody, perr = await post_daily()
    if pstatus > 0:
        result["http_status"] = pstatus
    if perr:
        result["message"] = f"Loomy 每日签到请求异常: {perr}"
        cls = _classify(pstatus, None)
        if cls:
            result["classified_error"] = cls
        return result
    claimed = parse_daily_checkin(pbody)

    verify_note = ""
    verify_attempts = 0
    if claimed.get("verification_required"):
        vid, cid = _extract_reward_verification(pbody)
        verifier = captcha_solver or _solve_reward_verification
        if not (vid and cid):
            verify_note = "未返回验证参数"
        while vid and cid and verify_attempts < _REWARD_VERIFY_MAX_ATTEMPTS:
            verify_attempts += 1
            try:
                solved = await verifier(cid)
            except Exception as exc:  # noqa: BLE001 — 求解失败如实落业务失败,绝不冒绿
                logger.warning("[checkin_loomy] 极验滑块求解失败: %s", exc)
                verify_note = f"极验滑块求解失败: {exc}"
                break
            vstatus, vresp, verr = await _workspace_call(
                "POST",
                PATH_REWARD_VERIFY,
                session,
                json_body={"verificationId": vid, **solved},
                timeout=timeout,
                client=client,
            )
            if (
                verr
                or vstatus != 200
                or not isinstance(vresp, dict)
                or vresp.get("success") is not True
            ):
                verify_note = (
                    f"安全验证校验被拒(HTTP {vstatus}: "
                    f"{verr or _workspace_error(vresp)})"
                )
                npstatus, npbody, nperr = await post_daily()
                if npstatus > 0:
                    result["http_status"] = npstatus
                if not nperr:
                    nparsed = parse_daily_checkin(npbody)
                    if nparsed.get("claimed"):
                        claimed = nparsed
                        pstatus = npstatus
                        break
                    vid, cid = _extract_reward_verification(npbody)
                else:
                    verify_note = f"{verify_note};刷新验证挑战失败: {nperr}"
                    break
                continue

            cpstatus, cpbody, cperr = await post_daily(vid)
            if cpstatus > 0:
                result["http_status"] = cpstatus
            if cperr:
                verify_note = f"安全验证通过后签到请求异常: {cperr}"
                break
            cparsed = parse_daily_checkin(cpbody)
            if cparsed.get("claimed"):
                claimed = cparsed
                pstatus = cpstatus
                verify_note = f"安全验证已自动完成(第 {verify_attempts} 次)"
                break
            if cparsed.get("verification_required"):
                nvid, ncid = _extract_reward_verification(cpbody)
                if nvid and ncid and (nvid != vid or ncid != cid):
                    vid, cid = nvid, ncid
                    verify_note = "签到返回新的安全验证挑战,继续自动完成"
                    continue
                npstatus, npbody, nperr = await post_daily()
                if npstatus > 0:
                    result["http_status"] = npstatus
                if nperr:
                    verify_note = f"刷新安全验证挑战失败: {nperr}"
                    break
                nparsed = parse_daily_checkin(npbody)
                if nparsed.get("claimed"):
                    claimed = nparsed
                    pstatus = npstatus
                    break
                vid, cid = _extract_reward_verification(npbody)
                verify_note = "安全验证通过但签到仍要求验证,已刷新挑战重试"
                continue
            claimed = cparsed
            pstatus = cpstatus
            verify_note = str(cparsed.get("error") or "签到失败")
            break

    if claimed.get("error") and not claimed.get("claimed"):
        cls = _classify(pstatus, claimed.get("code"))
        if claimed.get("code") in _AUTH_CODES or pstatus in (401, 403):
            result["classified_error"] = cls or {"type": "SessionDead", "cooldown_seconds": -1}
            result["message"] = "Loomy 登录已失效(100002/020002),请重新登录 Loomy 客户端后再同步"
        elif cls is not None:
            result["classified_error"] = cls
            result["message"] = f"Loomy 每日签到失败: {claimed.get('error') or verify_note or cls['type']}"
        elif claimed.get("verification_required") or verify_note:
            result["classified_error"] = {
                "type": "BusinessError",
                "cooldown_seconds": _REWARD_VERIFY_COOLDOWN_SECONDS,
            }
            detail = verify_note or str(claimed.get("error") or "未返回验证参数")
            result["message"] = f"Loomy 每日签到安全验证自动完成失败({detail})"
        else:
            result["message"] = f"Loomy 每日签到失败: {claimed.get('error')}"
        return result

    if not claimed["claimed"]:
        # 回包没有明确 claimed(结果不确定)时复查一次状态,只有明确 claimed 才结算,绝不冒绿
        s2, b2, e2 = await _workspace_call("GET", PATH_POINTS_SUMMARY, session, timeout=timeout, client=client)
        second = parse_workspace_summary(b2) if not e2 else {"error": e2}
        if not second.get("error") and second.get("checked_in"):
            claimed.update(
                claimed=True,
                status="claimed",
                amount=second.get("amount") or claimed.get("amount") or 0,
                business_date=second.get("business_date") or bdate,
                daily=second.get("daily") or 0,
                permanent=second.get("permanent") or 0,
            )
        else:
            result["message"] = (
                "Loomy 签到接口未确认到账"
                f"(status={claimed.get('status') or '未知'}, businessDate={claimed.get('business_date') or bdate}, HTTP {s2})"
            )
            return result

    amount = int(claimed.get("amount") or parsed.get("amount") or 0)
    task = await loomy_claim_onboarding_tasks(session, timeout=timeout, client=client)
    task_bonus = int(task.get("earned") or 0)
    task_note = f";另领新手任务 {task.get('claimed')} 项 +{task_bonus}" if task_bonus > 0 else ""
    total = amount + task_bonus
    result.update(
        ok=True,
        status="ok",
        action="claim_ok",
        credits=total,
        credits_delta=total,
        message=(
            f"Loomy 每日签到成功 +{amount} 积分({bdate});"
            f"当前每日剩余 {claimed.get('daily')},永久余额 {claimed.get('permanent')}{task_note}"
            + (f";{verify_note}" if verify_note else "")
        ),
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
    """状态探针:走 Loomy 2.0 points-summary,按 dailyCheckIn.status 判今日是否已签到。"""
    session = loomy_session_token(token, device_map)
    if not session:
        return False, None, None, "未配置 Loomy 登录会话"
    status, body, err = await _workspace_call("GET", PATH_POINTS_SUMMARY, session, timeout=timeout, client=client)
    if err:
        return False, None, None, f"Loomy 签到状态查询异常: {err}"
    parsed = parse_workspace_summary(body)
    if parsed.get("error"):
        if parsed.get("code") in _AUTH_CODES or status in (401, 403):
            return False, None, None, "Loomy 登录已失效,请重新登录 Loomy 客户端"
        return False, None, None, f"Loomy 签到状态查询失败: {parsed.get('error')}"
    if parsed["checked_in"]:
        amount = int(parsed.get("amount") or 0) or None
        return True, True, amount, f"Loomy 今日已签到({parsed.get('business_date') or _today_cn()}),每日积分 {amount} 已到账"
    if parsed["available"]:
        return True, False, None, f"Loomy 今日未签到(可领 {parsed.get('amount')},当前每日剩余 {parsed.get('daily')})"
    return True, None, None, f"Loomy 签到状态不可用(status={parsed.get('status') or '未知'})"


async def loomy_query_credits(
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """可用积分余额快照(余额 = 每日 + 永久,取自 Loomy 2.0 points-summary)。"""
    session = loomy_session_token(token, device_map)
    if not session:
        return {"error": "未配置 Loomy 登录会话", "remaining": None}
    status, body, err = await _workspace_call("GET", PATH_POINTS_SUMMARY, session, timeout=timeout, client=client)
    if err:
        return {"error": f"Loomy 积分查询异常: {err}", "remaining": None}
    parsed = parse_workspace_summary(body)
    if parsed.get("error"):
        return {
            "error": f"Loomy 积分查询失败: {parsed.get('error')}".strip(),
            "remaining": None,
        }
    return {"error": None, "remaining": int(parsed["balance"])}
