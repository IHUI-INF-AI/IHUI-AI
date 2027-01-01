"""WorkBuddy 国际域(.ai)任务只读适配单测(2027-01-01)。

背景:ok502319984@gmail.com 是 .ai 国际号,旧 workbuddy_tasks 把它的票
发到 copilot.tencent.com / www.workbuddy.cn ⇒ 全族恒 401,误报会话失效。
国际域实测:www.workbuddy.ai + Bearer + x-user-id + web 身份头可读
/activity/growth/tasks;accept 回 task not found(无 accept 语义)。
本文件钉住:① 走 global 域与头;② growth 只读不写侧;③ 其余族只读跳过;
④ autopilot 对 global 零出站。
"""
from __future__ import annotations

import base64
import json

import httpx
import pytest

from app.services import workbuddy_autopilot as wba
from app.services import workbuddy_tasks as wt
from app.services.checkin_workbuddy import workbuddy_global_headers

UID = "51872886-54fd-4463-a710-eae083418d31"


def _jwt(claims: dict) -> str:
    seg = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")
    return f"eyJhbGciOiJSUzI1NiJ9.{seg}.sig"


GLOBAL_TOKEN = _jwt(
    {
        "sub": UID,
        "iss": "https://www.workbuddy.ai/auth/realms/copilot",
        "exp": 4102444800,
    }
)
DM = {"uid": UID, "domain": "www.workbuddy.ai"}


@pytest.fixture(autouse=True)
def _neutralize_outbound_throttle(monkeypatch: pytest.MonkeyPatch):
    from app.services.checkin_outbound import checkin_outbound_gate

    monkeypatch.setenv("CHECKIN_OUTBOUND_MIN", "0")
    monkeypatch.setenv("CHECKIN_OUTBOUND_MAX", "0")
    checkin_outbound_gate.reset()
    yield
    checkin_outbound_gate.reset()


class _Recorder:
    def __init__(self) -> None:
        self.requests: list[httpx.Request] = []

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if request.method == "GET" and str(request.url) == (
            "https://www.workbuddy.ai/activity/growth/tasks"
        ):
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "msg": "OK",
                    "data": {
                        "tasks": [
                            {
                                "task_id": 1,
                                "code": "first_chat",
                                "title": "完成一次对话",
                                "description": "使用 WorkBuddy 完成至少一次对话交互",
                                "status": "available",
                            }
                        ]
                    },
                },
            )
        return httpx.Response(404, json={"code": 404, "msg": "unmapped"})

    def client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(
            transport=httpx.MockTransport(self.handler), trust_env=False
        )


def test_global_headers_carry_bearer_uid_and_origin():
    headers = workbuddy_global_headers(GLOBAL_TOKEN, DM)
    assert headers["authorization"] == f"Bearer {GLOBAL_TOKEN}"
    assert headers["x-user-id"] == UID
    assert headers["origin"] == "https://www.workbuddy.ai"
    assert headers["x-client-platform"] == "web"


async def test_list_growth_tasks_global_uses_workbuddy_ai_domain():
    rec = _Recorder()
    async with rec.client() as client:
        out = await wt.list_growth_tasks(GLOBAL_TOKEN, DM, client=client)
    assert out["ok"] is True
    assert out["tasks"][0]["task_code"] == "first_chat"
    assert len(rec.requests) == 1
    req = rec.requests[0]
    assert str(req.url) == "https://www.workbuddy.ai/activity/growth/tasks"
    assert "copilot.tencent.com" not in str(req.url)
    assert req.headers["x-user-id"] == UID
    assert req.headers["authorization"].startswith("Bearer ")


async def test_run_growth_global_is_read_only_no_accept_write():
    rec = _Recorder()
    async with rec.client() as client:
        res = await wt.run_growth(GLOBAL_TOKEN, DM, dry_run=True, client=client)
    assert res["ok"] is True
    assert res["unjudged"] is False
    assert "global" in (res["reason"] or "")
    assert [r.method for r in rec.requests] == ["GET"]
    assert all("tasks/accept" not in str(r.url) for r in rec.requests)
    assert all("tasks/" not in str(r.url) for r in rec.requests)


async def test_run_family_global_non_growth_skips_without_outbound():
    rec = _Recorder()
    async with rec.client() as client:
        res = await wt.run_family("travel", GLOBAL_TOKEN, DM, client=client)
    assert res["ok"] is True
    assert res["unjudged"] is False
    assert rec.requests == []


async def test_autopilot_global_zero_outbound_and_not_unjudged():
    rec = _Recorder()
    async with rec.client() as client:
        res = await wba.run_autopilot(
            GLOBAL_TOKEN, DM, dry_run=True, client=client
        )
    assert res["ok"] is True
    assert res.get("skipped") == "global_realm_read_only"
    assert res["unregistered"] == []
    assert res["undone"] == []
    assert rec.requests == []
