# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""checkin_loomy 单测(2026-12-31 立,Loomy 每日积分到账登记引擎)。

纯函数面:parse_points_records / loomy_session_token。
行为面(httpx.MockTransport 假上游,零真实网络):
- 当日 dailyBalance>0 ⇒ ok+claim_ok,credits=credits_delta=2000;
- 当日额度已用掉一部分/全部 ⇒ 由 dailyBalance + 当日 daily 扣分流水算出到账总额;
- dailyBalance=0 且当日无每日积分流水 ⇒ 失败且零冷却(不冒绿);
- 100002 登录失效 ⇒ SessionDead 永久冷却;
- 全程只发 GET points/records,零写请求;
- probe/query_credits 如实返回。
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

from app.services.checkin_loomy import (
    ONBOARDING_TASKS,
    PATH_DAILY_CHECKIN,
    PATH_FIRST_LOGIN,
    PATH_ONBOARDING_COMPLETE,
    PATH_ONBOARDING_TASKS,
    PATH_POINTS_SUMMARY,
    PATH_RECORDS,
    PATH_REWARD_VERIFY,
    loomy_checkin_account,
    loomy_probe_status,
    loomy_query_credits,
    loomy_session_token,
    parse_daily_checkin,
    parse_first_login,
    parse_points_records,
    parse_workspace_summary,
)


def _body(
    *,
    balance: int = 0,
    daily: int = 2000,
    available: int | None = None,
    items: list[dict[str, Any]] | None = None,
    code: str = "000000",
    desc: str = "成功",
) -> dict[str, Any]:
    return {
        "code": code,
        "desc": desc,
        "data": {
            "balance": balance,
            "dailyBalance": daily,
            "availableBalance": balance + daily if available is None else available,
            "list": items or [],
        },
    }


def test_parse_daily_balance_positive_means_granted() -> None:
    p = parse_points_records(_body(daily=2000), today="2026-12-31")
    assert p["daily_granted"] is True and p["granted_amount"] == 2000
    assert p["balance"] == 0 and p["daily_balance"] == 2000 and p["available_balance"] == 2000
    assert p["daily_used_today"] == 0


def test_parse_used_daily_counts_cycle_total() -> None:
    items = [
        {"direction": "debit", "pointsActual": 8, "consumeSource": "daily", "dailyCycleDate": "2026-12-31"},
        {"direction": "debit", "pointsActual": 2, "consumeSource": "daily", "dailyCycleDate": "2026-12-31"},
        {"direction": "debit", "pointsActual": 99, "consumeSource": "daily", "dailyCycleDate": "2026-12-30"},
        {"direction": "debit", "pointsActual": 50, "consumeSource": "permanent", "dailyCycleDate": ""},
    ]
    p = parse_points_records(_body(balance=100, daily=0, items=items), today="2026-12-31")
    assert p["daily_granted"] is True
    assert p["daily_used_today"] == 10
    assert p["granted_amount"] == 10


def test_parse_fully_consumed_daily_still_granted() -> None:
    items = [
        {"direction": "debit", "pointsActual": 2000, "consumeSource": "daily", "dailyCycleDate": "2026-12-31"},
    ]
    p = parse_points_records(_body(daily=0, items=items), today="2026-12-31")
    assert p["daily_granted"] is True and p["granted_amount"] == 2000


def test_parse_zero_daily_without_usage_not_granted() -> None:
    items = [{"direction": "debit", "pointsActual": 9, "consumeSource": "daily", "dailyCycleDate": "2026-12-30"}]
    p = parse_points_records(_body(daily=0, items=items), today="2026-12-31")
    assert p["daily_granted"] is False and p["granted_amount"] == 0


def test_parse_non_ok_code_and_non_json() -> None:
    p = parse_points_records(_body(code="100002", desc="登录已失效"), today="2026-12-31")
    assert p["error"] == "登录已失效" and p["daily_granted"] is False
    assert parse_points_records("oops")["error"] == "响应非 JSON"


def test_session_token_accepts_json_and_raw() -> None:
    assert loomy_session_token('{"phone":"1","session":"abc123"}') == "abc123"
    assert loomy_session_token("raw-session") == "raw-session"
    assert loomy_session_token('{"session":"  "}') == '{"session":"  "}'
    assert loomy_session_token("  ", {"session": "dm-session"}) == "dm-session"
    assert loomy_session_token("") == ""


def _transport(
    sink: list[httpx.Request],
    *,
    first_login_body: dict[str, Any] | None = None,
    records_body: dict[str, Any] | None = None,
    tasks_body: dict[str, Any] | None = None,
    first_status: int = 200,
) -> httpx.AsyncClient:
    async def handler(request: httpx.Request) -> httpx.Response:
        sink.append(request)
        path = request.url.path
        if request.method == "POST" and path.endswith(PATH_FIRST_LOGIN):
            return httpx.Response(first_status, json=first_login_body or _first_login_body())
        if path.endswith(PATH_RECORDS):
            assert request.method == "GET"
            return httpx.Response(200, json=records_body or _body())
        if request.method == "GET" and path.endswith(PATH_ONBOARDING_TASKS):
            return httpx.Response(200, json=tasks_body or _tasks_body())
        if request.method == "POST" and path.endswith(PATH_ONBOARDING_COMPLETE):
            return httpx.Response(200, json={"code": "000000", "data": {}})
        raise AssertionError(f"unexpected {request.method} {path}")

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def _first_login_body(
    *,
    already: bool = True,
    quota: int | None = 2000,
    consumed: int = 2000,
    daily: int = 0,
    permanent: int = 0,
    cycle: str | None = None,
    code: str = "000000",
    desc: str = "成功",
) -> dict[str, Any]:
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    return {
        "code": code,
        "desc": desc,
        "data": {
            "alreadyProcessed": already,
            "dailyQuota": quota,
            "dailyConsumed": consumed,
            "dailyBalance": daily,
            "dailyCycleDate": today if cycle is None else cycle,
            "currentBalance": permanent,
            "permanentBalance": permanent,
        },
    }


def _tasks_body(done: dict[str, bool] | None = None) -> dict[str, Any]:
    tasks = {key: True for key, _ in ONBOARDING_TASKS}
    if done is not None:
        tasks.update(done)
    return {"code": "000000", "data": {"tasks": tasks}}


def test_parse_first_login_consumed_all_still_granted() -> None:
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    p = parse_first_login(_first_login_body(already=True, quota=2000, consumed=2000, daily=0, cycle=today), today=today)
    assert p["daily_granted"] is True and p["granted_amount"] == 2000
    assert p["daily_quota"] == 2000 and p["daily_consumed"] == 2000 and p["daily_balance"] == 0


def test_parse_first_login_first_time_grant() -> None:
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    p = parse_first_login(
        _first_login_body(already=False, quota=2000, consumed=0, daily=2000, cycle=today), today=today
    )
    assert p["daily_granted"] is True and p["granted_amount"] == 2000 and p["already_processed"] is False


def test_parse_first_login_wrong_cycle_not_granted_today() -> None:
    p = parse_first_login(_first_login_body(already=True, quota=2000, consumed=2000, cycle="2026-12-31"), today="2027-01-01")
    assert p["daily_granted"] is False


def _ws_summary(
    *,
    status: str = "available",
    amount: int = 2000,
    daily: int = 0,
    permanent: int = 0,
    business_date: str | None = None,
    success: bool = True,
    code: str | None = None,
    error: str | None = None,
) -> dict[str, Any]:
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    body: dict[str, Any] = {
        "success": success,
        "data": {
            "permanent": permanent,
            "daily": daily,
            "dailyCheckIn": {
                "status": status,
                "amount": amount,
                "businessDate": today if business_date is None else business_date,
                "resetsAt": "2027-01-01T16:00:00.000Z",
            },
        },
    }
    if code is not None:
        body["code"] = code
    if error is not None:
        body["error"] = error
    return body


def _ws_claim(
    *,
    status: str = "claimed",
    amount: int = 2000,
    daily: int = 2000,
    permanent: int = 0,
    business_date: str | None = None,
    success: bool = True,
    code: str | None = None,
    error: str | None = None,
) -> dict[str, Any]:
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    body: dict[str, Any] = {
        "success": success,
        "data": {
            "permanent": permanent,
            "daily": daily,
            "dailyCheckIn": {
                "status": status,
                "amount": amount,
                "businessDate": today if business_date is None else business_date,
                "resetsAt": "2027-01-01T16:00:00.000Z",
            },
        },
    }
    if code is not None:
        body["code"] = code
    if error is not None:
        body["error"] = error
    return body


def _ws_transport(
    sink: list[httpx.Request],
    *,
    summary_body: dict[str, Any] | None = None,
    summary_seq: list[dict[str, Any]] | None = None,
    claim_body: dict[str, Any] | None = None,
    claim_status: int = 200,
    claim_seq: list[dict[str, Any]] | None = None,
    claim_status_seq: list[int] | None = None,
    verify_seq: list[tuple[int, dict[str, Any]]] | None = None,
    tasks_body: dict[str, Any] | None = None,
) -> httpx.AsyncClient:
    summaries = list(summary_seq or [])
    claims = list(claim_seq or [])
    claim_statuses = list(claim_status_seq or [])
    verifies = list(verify_seq or [])

    async def handler(request: httpx.Request) -> httpx.Response:
        sink.append(request)
        path = request.url.path
        if request.method == "GET" and path.endswith(PATH_POINTS_SUMMARY):
            body = summaries.pop(0) if summaries else (summary_body or _ws_summary())
            return httpx.Response(200, json=body)
        if request.method == "POST" and path.endswith(PATH_DAILY_CHECKIN):
            body = claims.pop(0) if claims else (claim_body or _ws_claim())
            status = claim_statuses.pop(0) if claim_statuses else claim_status
            return httpx.Response(status, json=body)
        if request.method == "POST" and path.endswith(PATH_REWARD_VERIFY):
            status, body = (
                verifies.pop(0)
                if verifies
                else (200, {"success": True, "data": {"verified": True}})
            )
            return httpx.Response(status, json=body)
        if request.method == "GET" and path.endswith(PATH_ONBOARDING_TASKS):
            return httpx.Response(200, json=tasks_body or _tasks_body())
        if request.method == "POST" and path.endswith(PATH_ONBOARDING_COMPLETE):
            return httpx.Response(200, json={"code": "000000", "data": {}})
        raise AssertionError(f"unexpected {request.method} {path}")

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def test_parse_workspace_summary_states_and_date() -> None:
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    available = parse_workspace_summary(_ws_summary(status="available", business_date=today), today=today)
    assert available["available"] is True and available["checked_in"] is False
    claimed = parse_workspace_summary(_ws_summary(status="claimed", daily=100, permanent=20, business_date=today), today=today)
    assert claimed["checked_in"] is True and claimed["balance"] == 120
    stale = parse_workspace_summary(_ws_summary(status="claimed", business_date="2026-12-31"), today="2027-01-01")
    assert stale["checked_in"] is False
    bad = parse_workspace_summary({"success": False, "code": "100002", "error": "登录失效"})
    assert bad["error"] == "登录失效" and bad["code"] == "100002"


def test_parse_daily_checkin_claimed_and_verification() -> None:
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    ok = parse_daily_checkin(_ws_claim(business_date=today), today=today)
    assert ok["claimed"] is True and ok["amount"] == 2000 and ok["error"] is None
    captcha = parse_daily_checkin(
        {"success": False, "code": "FREE_REWARD_VERIFICATION_REQUIRED", "error": "请完成验证"}, today=today
    )
    assert captcha["verification_required"] is True and captcha["claimed"] is False


async def test_checkin_available_claims_via_loomy2_and_settles() -> None:
    sink: list[httpx.Request] = []
    async with _ws_transport(sink, tasks_body=_tasks_body()) as client:
        r = await loomy_checkin_account("n1", '{"session":"sess-1"}', {"pool_uid": "u1"}, client=client)
    assert r["ok"] is True and r["action"] == "claim_ok" and r["status"] == "ok"
    assert r["credits"] == 2000 and r["credits_delta"] == 2000
    assert sink[0].method == "GET" and sink[0].url.path.endswith(PATH_POINTS_SUMMARY)
    assert sink[0].url.host == "loomy.xunfei.cn"
    assert sink[0].headers["token"] == "sess-1"
    assert sink[0].headers["authorization"] == "Bearer sess-1"
    assert sink[0].headers["x-loomy-client"] == "loomy-desktop/2.0.2"
    assert sink[1].method == "POST" and sink[1].url.path.endswith(PATH_DAILY_CHECKIN)
    assert sink[1].headers["content-type"].startswith("application/json")
    assert "businessDate" in sink[1].content.decode()


async def test_checkin_claimed_skips_claim_and_does_not_recount() -> None:
    sink: list[httpx.Request] = []
    async with _ws_transport(sink, summary_body=_ws_summary(status="claimed", amount=2000, daily=2000)) as client:
        r = await loomy_checkin_account("n1", "sess-1", {}, client=client, timeout=1)
    assert r["ok"] is True and r["action"] == "skip_already" and r["status"] == "already"
    assert r["credits"] == 2000 and r["credits_delta"] == 0
    assert len(sink) == 1 and sink[0].method == "GET"


async def test_checkin_first_time_grant_with_task_bonus() -> None:
    sink: list[httpx.Request] = []
    async with _ws_transport(
        sink,
        tasks_body=_tasks_body({"first_message": False}),
    ) as client:
        r = await loomy_checkin_account("n1", "sess-1", {}, client=client, timeout=1)
    assert r["ok"] is True and r["credits"] == 2500 and r["credits_delta"] == 2500
    paths = [(q.method, q.url.path) for q in sink]
    assert paths == [
        ("GET", PATH_POINTS_SUMMARY),
        ("POST", PATH_DAILY_CHECKIN),
        ("GET", "/api/v1" + PATH_ONBOARDING_TASKS),
        ("POST", "/api/v1" + PATH_ONBOARDING_COMPLETE),
    ]


async def test_checkin_claim_unconfirmed_fails_no_false_positive() -> None:
    sink: list[httpx.Request] = []
    async with _ws_transport(
        sink,
        summary_body=_ws_summary(status="available"),
        claim_body=_ws_claim(status="available"),
    ) as client:
        r = await loomy_checkin_account("n1", "sess-1", {}, client=client, timeout=1)
    assert r["ok"] is False and r["status"] == "fail" and r["credits"] is None
    assert "未确认到账" in r["message"]
    assert [q.method for q in sink] == ["GET", "POST", "GET"]


async def test_checkin_unconfirmed_post_rechecked_claimed_is_settled() -> None:
    sink: list[httpx.Request] = []
    async with _ws_transport(
        sink,
        summary_seq=[_ws_summary(status="available"), _ws_summary(status="claimed", daily=2000)],
        claim_body=_ws_claim(status="pending"),
        tasks_body=_tasks_body(),
    ) as client:
        r = await loomy_checkin_account("n1", "sess-1", {}, client=client, timeout=1)
    assert r["ok"] is True and r["action"] == "claim_ok" and r["credits"] == 2000
    assert [q.method for q in sink][:3] == ["GET", "POST", "GET"]


def _ws_verify_required(vid: str = "vid-1", cid: str = "cap-1") -> dict[str, Any]:
    return {
        "success": False,
        "code": "FREE_REWARD_VERIFICATION_REQUIRED",
        "error": "请完成验证",
        "verificationId": vid,
        "captchaId": cid,
        "expiresAt": 1798796971158,
    }


async def test_checkin_verification_auto_solves_and_settles() -> None:
    sink: list[httpx.Request] = []
    solved_cids: list[str] = []

    async def fake_solver(captcha_id: str) -> dict[str, str]:
        solved_cids.append(captcha_id)
        return {
            "lot_number": "lot-1",
            "captcha_output": "captcha-out-1",
            "pass_token": "pass-1",
            "gen_time": "1798796700",
        }

    async with _ws_transport(
        sink,
        claim_seq=[_ws_verify_required("vid-1", "cap-1"), _ws_claim()],
        claim_status_seq=[409, 200],
        tasks_body=_tasks_body(),
    ) as client:
        r = await loomy_checkin_account(
            "n1", "sess-1", {}, client=client, timeout=1, captcha_solver=fake_solver
        )
    assert r["ok"] is True and r["action"] == "claim_ok" and r["credits"] == 2000
    assert "安全验证已自动完成" in r["message"]
    assert solved_cids == ["cap-1"]
    paths = [(q.method, q.url.path) for q in sink]
    assert paths[:4] == [
        ("GET", PATH_POINTS_SUMMARY),
        ("POST", PATH_DAILY_CHECKIN),
        ("POST", PATH_REWARD_VERIFY),
        ("POST", PATH_DAILY_CHECKIN),
    ]
    verify_req = sink[2]
    assert b"vid-1" in verify_req.content and b"captcha-out-1" in verify_req.content
    claim_req = sink[3]
    assert claim_req.headers.get("x-loomy-reward-verification") == "vid-1"


async def test_checkin_verification_retries_with_new_challenge() -> None:
    sink: list[httpx.Request] = []
    solved_cids: list[str] = []

    async def fake_solver(captcha_id: str) -> dict[str, str]:
        solved_cids.append(captcha_id)
        return {
            "lot_number": f"lot-{captcha_id}",
            "captcha_output": f"out-{captcha_id}",
            "pass_token": f"pass-{captcha_id}",
            "gen_time": "1798796700",
        }

    async with _ws_transport(
        sink,
        claim_seq=[
            _ws_verify_required("vid-1", "cap-1"),
            _ws_verify_required("vid-2", "cap-2"),
            _ws_claim(),
        ],
        claim_status_seq=[409, 409, 200],
        verify_seq=[
            (400, {"success": False, "code": "FREE_REWARD_VERIFICATION_INVALID", "error": "验证未通过"}),
            (200, {"success": True, "data": {"verified": True}}),
        ],
        tasks_body=_tasks_body(),
    ) as client:
        r = await loomy_checkin_account(
            "n1", "sess-1", {}, client=client, timeout=1, captcha_solver=fake_solver
        )
    assert r["ok"] is True and r["credits"] == 2000
    assert solved_cids == ["cap-1", "cap-2"]
    claim_reqs = [q for q in sink if q.method == "POST" and q.url.path.endswith(PATH_DAILY_CHECKIN)]
    assert claim_reqs[-1].headers.get("x-loomy-reward-verification") == "vid-2"


async def test_checkin_verification_solver_failure_blocks_with_business_error() -> None:
    sink: list[httpx.Request] = []

    async def failing_solver(captcha_id: str) -> dict[str, str]:
        raise RuntimeError("solver unavailable")

    async with _ws_transport(
        sink,
        claim_seq=[_ws_verify_required()],
        claim_status_seq=[409],
    ) as client:
        r = await loomy_checkin_account(
            "n1", "sess-1", {}, client=client, timeout=1, captcha_solver=failing_solver
        )
    assert r["ok"] is False and r["status"] == "fail" and r["credits"] is None
    assert "安全验证" in r["message"] and "solver unavailable" in r["message"]
    assert r["classified_error"] == {"type": "BusinessError", "cooldown_seconds": 3600}
    assert [q.url.path for q in sink if "onboarding" in q.url.path] == []


async def test_checkin_verification_missing_params_blocks_without_crashing() -> None:
    sink: list[httpx.Request] = []
    async with _ws_transport(
        sink,
        claim_seq=[{"success": False, "code": "FREE_REWARD_VERIFICATION_REQUIRED", "error": "请完成验证"}],
        claim_status_seq=[409],
    ) as client:
        r = await loomy_checkin_account("n1", "sess-1", {}, client=client, timeout=1)
    assert r["ok"] is False and r["credits"] is None
    assert r["classified_error"] == {"type": "BusinessError", "cooldown_seconds": 3600}
    assert "未返回验证参数" in r["message"]


async def test_checkin_100002_session_dead() -> None:
    sink: list[httpx.Request] = []
    async with _ws_transport(
        sink, summary_body={"success": False, "code": "100002", "error": "登录已失效"}
    ) as client:
        r = await loomy_checkin_account("n1", "sess-1", {}, client=client, timeout=1)
    assert r["ok"] is False
    assert r["classified_error"] == {"type": "SessionDead", "cooldown_seconds": -1}
    assert "登录已失效" in r["message"]


async def test_probe_and_query_credits_use_workspace_summary() -> None:
    sink: list[httpx.Request] = []
    async with _ws_transport(
        sink, summary_body=_ws_summary(status="claimed", amount=2000, daily=100, permanent=2000)
    ) as client:
        ok, checked, credits, _msg = await loomy_probe_status("n1", "sess-1", {}, client=client, timeout=1)
        q = await loomy_query_credits("sess-1", {}, client=client, timeout=1)
    assert ok is True and checked is True and credits == 2000
    assert q == {"error": None, "remaining": 2100}

    async with _ws_transport(sink := [], summary_body=_ws_summary(status="available")) as client:
        ok, checked, credits, _msg = await loomy_probe_status("n1", "sess-1", {}, client=client, timeout=1)
    assert ok is True and checked is False and credits is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
