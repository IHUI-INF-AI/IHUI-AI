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
    PATH_RECORDS,
    loomy_checkin_account,
    loomy_probe_status,
    loomy_query_credits,
    loomy_session_token,
    parse_points_records,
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


def _transport(sink: list[httpx.Request], body: dict[str, Any], status: int = 200) -> httpx.AsyncClient:
    async def handler(request: httpx.Request) -> httpx.Response:
        sink.append(request)
        assert request.method == "GET"
        assert request.url.path.endswith(PATH_RECORDS)
        return httpx.Response(status, json=body)

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


async def test_checkin_records_granted_daily_and_no_write() -> None:
    sink: list[httpx.Request] = []
    async with _transport(sink, _body(daily=2000)) as client:
        r = await loomy_checkin_account("n1", '{"session":"sess-1"}', {"pool_uid": "u1"}, client=client)
    assert r["ok"] is True and r["action"] == "claim_ok" and r["status"] == "ok"
    assert r["credits"] == 2000 and r["credits_delta"] == 2000
    assert sink[0].headers["token"] == "sess-1"
    assert all(q.method == "GET" for q in sink)


async def test_checkin_partial_consumed_counts_full_grant() -> None:
    today = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
    items = [
        {"direction": "debit", "pointsActual": 500, "consumeSource": "daily", "dailyCycleDate": today},
    ]
    sink: list[httpx.Request] = []
    async with _transport(sink, _body(daily=1500, items=items)) as client:
        r = await loomy_checkin_account("n1", "sess-1", {}, client=client, timeout=1)
    assert r["ok"] is True and r["credits"] == 2000 and r["credits_delta"] == 2000


async def test_checkin_not_granted_is_fail_no_cooldown() -> None:
    sink: list[httpx.Request] = []
    async with _transport(sink, _body(daily=0)) as client:
        r = await loomy_checkin_account("n1", "sess-1", {}, client=client, timeout=1)
    assert r["ok"] is False and r["status"] == "fail" and r["credits"] is None
    assert r["classified_error"] is None
    assert "尚未到账" in r["message"]


async def test_checkin_100002_session_dead() -> None:
    sink: list[httpx.Request] = []
    async with _transport(sink, {"code": "100002", "desc": "登录已失效", "data": {}}) as client:
        r = await loomy_checkin_account("n1", "sess-1", {}, client=client, timeout=1)
    assert r["ok"] is False
    assert r["classified_error"] == {"type": "SessionDead", "cooldown_seconds": -1}
    assert "登录已失效" in r["message"]


async def test_probe_and_query_credits() -> None:
    sink: list[httpx.Request] = []
    async with _transport(sink, _body(balance=100, daily=2000)) as client:
        ok, checked, credits, _msg = await loomy_probe_status("n1", "sess-1", {}, client=client, timeout=1)
        q = await loomy_query_credits("sess-1", {}, client=client, timeout=1)
    assert ok is True and checked is True and credits == 2000
    assert q == {"error": None, "remaining": 2100}

    async with _transport([], _body(balance=50, daily=0)) as client:
        ok, checked, credits, _msg = await loomy_probe_status("n1", "sess-1", {}, client=client, timeout=1)
    assert ok is True and checked is False and credits is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
