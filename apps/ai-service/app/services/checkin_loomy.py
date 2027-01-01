# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Loomy(科大讯飞 Loomy 桌面 Agent)每日积分领取引擎(2026-12-31 立,2027-01-01 实证修正)。

真机实证(2027-01-01,Loomy 2.0.x):
- 「每日登录刷新」不是后台自动到账,而是客户端每次登录都会调的幂等写接口
  `POST https://loomyad.xunfei.cn/api/v1/points/first-login`(空对象 {} 体,
  双写 token / Authorization Bearer)。它才会把当天的每日额度刷新进账号;
  只读 points/records 永远等不到没调过 first-login 的号「自动到账」。
- first-login 响应才是当日到账的真相源:data.alreadyProcessed(今天是否已处理)、
  data.dailyQuota(当日总额度,实测 2000)、data.dailyConsumed(当日已用)、
  data.dailyBalance(当日剩余)、data.dailyCycleDate(所属自然日)。
  实测账号 3687:alreadyProcessed=true、dailyQuota=2000、dailyConsumed=2000、
  dailyBalance=0 ⇒ 当日 2000 积分早已到账并被用光;旧版只看 records 第一页
  的 consumeSource=daily 流水,抓不到已消耗记录,误报「尚未到账」(假红)。
- 兼容保留只读 points/records 解析(余额快照/探针兜底):
    data.balance 永久积分;data.dailyBalance 当日每日积分剩余;data.availableBalance 合计。
- 幂等:first-login 服务端按自然日幂等(alreadyProcessed 区分首刷/重放),
  同一天重复调用不会重复发分;调度入口仍用 has_success_today 防重复登记。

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
PATH_FIRST_LOGIN: Final = "/points/first-login"
PATH_ONBOARDING_TASKS: Final = "/onboarding/tasks"
PATH_ONBOARDING_COMPLETE: Final = "/onboarding/tasks/complete"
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
) -> dict[str, Any]:
    """单号一次每日积分到账登记(只读观察,零写请求)。"""
    dm = device_map or {}
    uid = loomy_device_map_uid(dm) or name
    result = _base_result(name, uid)
    session = loomy_session_token(token, dm)
    if not session:
        result["message"] = "未配置 Loomy 登录会话,请先登录 Loomy 客户端并同步号池"
        return result
    status, body, err = await _first_login(session, timeout=timeout, client=client)
    result["http_status"] = status if status > 0 else None
    if err:
        result["message"] = f"Loomy 每日积分领取异常: {err}"
        cls = _classify(status, None)
        if cls:
            result["classified_error"] = cls
        return result
    parsed = parse_first_login(body)
    result["code"] = parsed.get("code")
    if parsed.get("error"):
        cls = _classify(status, parsed.get("code"))
        if cls:
            result["classified_error"] = cls
        if parsed.get("code") == _CODE_SESSION_DEAD:
            result["message"] = "Loomy 登录已失效(100002),请重新登录 Loomy 客户端后再同步"
        else:
            result["message"] = f"Loomy 每日积分领取失败: code={parsed.get('code')} {parsed.get('desc') or ''}".strip()
        return result
    if parsed["daily_granted"]:
        amount = int(parsed["granted_amount"])
        task = await loomy_claim_onboarding_tasks(session, timeout=timeout, client=client)
        task_bonus = int(task.get("earned") or 0)
        task_note = (
            f";另领新手任务 {task.get('claimed')} 项 +{task_bonus}"
            if task_bonus > 0
            else ""
        )
        total = amount + task_bonus
        result.update(
            ok=True,
            status="ok",
            action="claim_ok",
            credits=total,
            credits_delta=total,
            message=(
                f"Loomy 今日每日 {amount} 积分已到账"
                f"(当日额度 {parsed['daily_quota']},剩余 {parsed['daily_balance']},"
                f"已用 {parsed['daily_consumed']},永久余额 {parsed['permanent_balance']};"
                f"first-login alreadyProcessed={parsed['already_processed']}){task_note}"
            ),
        )
        return result
    result["message"] = (
        "Loomy 调用 first-login 后当日每日积分仍未到账"
        f"(dailyCycleDate={parsed.get('daily_cycle_date')}, dailyQuota={parsed.get('daily_quota')}, "
        f"dailyBalance={parsed['daily_balance']}, dailyConsumed={parsed['daily_consumed']}),"
        "不记为已签到,等待下次重试"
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
    """状态探针:调用按日幂等的 first-login 后返回 (ok, checked_in|None, credits|None, message)。

    必须走 first-login:只读 records 看不到「已到账且当天用光」的额度,
    会把 alreadyProcessed=true / dailyQuota=2000 / dailyConsumed=2000 的号误报成未签。
    """
    session = loomy_session_token(token, device_map)
    if not session:
        return False, None, None, "未配置 Loomy 登录会话"
    status, body, err = await _first_login(session, timeout=timeout, client=client)
    if err:
        return False, None, None, f"Loomy 每日积分领取异常: {err}"
    parsed = parse_first_login(body)
    if parsed.get("error"):
        if parsed.get("code") == _CODE_SESSION_DEAD:
            return False, None, None, "Loomy 登录已失效(100002),请重新登录 Loomy 客户端"
        return False, None, None, f"Loomy 每日积分领取失败: code={parsed.get('code')} {parsed.get('desc') or ''}".strip()
    if parsed["daily_granted"]:
        amount = int(parsed["granted_amount"])
        return True, True, amount, f"Loomy 今日每日 {amount} 积分已到账,当日剩余 {parsed['daily_balance']}"
    return True, False, None, "Loomy first-login 后今日每日积分仍未到账"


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
