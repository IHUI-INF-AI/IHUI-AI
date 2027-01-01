# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""workbuddy_tasks(O68 任务赚积分四族)单元测试 — httpx.MockTransport,零真实网络。

覆盖:列表面合同形 / 信封与行形读不懂 ⇒ unjudged / token 与 web 双模式分流 /
401 回退 Cookie / growth dry-run 零写侧断言 / accept 批量 / claim 路径未配置拒绝执行 /
claim 路径配置后执行 / travel 状态解析+claim 差量+depart 配置闸+dry-run 零写 /
activity 未配置拒绝、坏 hosts、配置后上报 / blackcat 窗口边界(跨零点)、
窗口外跳过零调用、无补全面未判定、注入假补全后计数 / run_family 合同键集 /
redeem+lottery 真机实证 body 形态(含 403 业务拒绝不得误判会话失效的回归)。
补签卡边界(2026-10-31 立,口径同 docs/WORKBUDDY_TASKS.md §5):六族 + kind='all' 聚合入口
在 dry-run/实跑两档下都不得向 makeup-cards/use 出网 —— 行为级防回潮锁 + 读 workbuddy_tasks
源码的静态形状锁(判据单源在生产层,测试只 import,§22c)。
证据级别:读写双侧均 2026-10-31 真机报文级验证(见 workbuddy_tasks 模块 docstring)。
"""

from __future__ import annotations

import base64
import inspect
import json
import time
import uuid
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import httpx
import pytest

from app.core.config import settings
from app.routers import checkin as checkin_router
from app.services import checkin_scheduler as checkin_scheduler_mod
from app.services import workbuddy_behaviors as wbb
from app.services import workbuddy_tasks as wt
from app.services.workbuddy_tasks import (
    PATH_CREDIT_SUMMARY,
    PATH_GROWTH_LOTTERY_DRAW,
    PATH_GROWTH_LOTTERY_SUMMARY,
    PATH_GROWTH_REDEEM,
    PATH_GROWTH_STREAK,
    PATH_GROWTH_TASKS,
    PATH_GROWTH_TASKS_ACCEPT,
    PATH_TRAVEL_CLAIM,
    PATH_TRAVEL_CONFIG,
    PATH_TRAVEL_DEPART,
    PATH_TRAVEL_STATUS,
)

UID = "14f939c3-889b-4ea2-88b7-ca4582f3b435"
CN = ZoneInfo("Asia/Shanghai")


def _b64(obj: Any) -> str:
    return base64.urlsafe_b64encode(json.dumps(obj).encode("utf-8")).decode().rstrip("=")


def make_wb_jwt() -> str:
    payload = {"sub": UID, "exp": int(time.time() + 86400 * 30)}
    return f"{_b64({'alg': 'RS256'})}.{_b64(payload)}.sig"


TOKEN = make_wb_jwt()


@pytest.fixture(autouse=True)
def _neutralize_outbound_throttle(monkeypatch: pytest.MonkeyPatch):
    """出站闸门的随机间隔与残留暂停都不该把单测拖慢/拖红(全 MockTransport,零真实网络)。"""
    from app.services.checkin_outbound import checkin_outbound_gate

    monkeypatch.setenv("CHECKIN_OUTBOUND_MIN", "0")
    monkeypatch.setenv("CHECKIN_OUTBOUND_MAX", "0")
    checkin_outbound_gate.reset()
    yield
    checkin_outbound_gate.reset()


class Recorder:
    """MockTransport 记录器:登记 (method, url, body),按路由表回包。"""

    def __init__(self, routes: dict[str, Any]) -> None:
        self.routes = routes
        self.calls: list[tuple[str, str, Any]] = []

    def handler(self, request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content) if request.content else {}
        self.calls.append((request.method, str(request.url), body))
        for frag, resp in self.routes.items():
            if frag in str(request.url):
                if callable(resp):
                    return resp(request)
                if isinstance(resp, httpx.Response):
                    return resp
                return httpx.Response(200, json=resp)
        return httpx.Response(404, json={"code": 404, "msg": "unmapped"})

    def client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(transport=httpx.MockTransport(self.handler), trust_env=False)

    def paths(self) -> list[str]:
        return [url.split("?")[0] for _m, url, _b in self.calls]

    def methods(self) -> list[str]:
        """读侧必须 GET、写侧必须 POST —— 真机实测 404/200 的分界就在这一个词上。"""
        return [m for m, _u, _b in self.calls]


def task_row(**over: Any) -> dict[str, Any]:
    """2026-10-28 真机 GET /activity/growth/tasks 的实测行形态。

    二进制取证那份字段表(`task_code/task_desc/progress/limit_num/accept_status/
    reward_credit/reward_energy/valid_to`)在真响应里**一个都不存在** —— 夹具照真形态写,
    否则测试会跟着错误的取证面自证(本仓 §0.9:判据必须在真跑它的那一刻才成立)。
    """
    row: dict[str, Any] = {
        "task_id": 1,
        "code": "first_chat",
        "title": "完成一次对话",
        "description": "使用 WorkBuddy 完成至少一次对话交互",
        "icon_url": "",
        "level_name": "养虾尝试",
        "status": "available",
        "url": "",
    }
    row.update(over)
    return row


def ok_envelope(data: Any) -> dict[str, Any]:
    return {"code": 0, "msg": "ok", "data": data}


# ---------------------------------------------------------------------------
# 列表面
# ---------------------------------------------------------------------------


class TestListContract:
    async def test_happy_shape_matches_contract(self):
        rec = Recorder({PATH_GROWTH_TASKS: ok_envelope({"tasks": [task_row()]})})
        async with rec.client() as client:
            out = await wt.list_growth_tasks(TOKEN, {}, client=client)
        assert out["ok"] is True
        assert out["kind"] == "list"
        assert out["unjudged"] is False
        # 读侧方法 = GET。真机实测同路径 POST ⇒ 404,GET ⇒ 200 + code:0。
        assert rec.methods() == ["GET"]
        row = out["tasks"][0]
        assert set(row) == {
            "task_code", "title", "progress", "target", "status",
            "accept_status", "reward_credit", "reward_energy", "valid_to",
        }
        assert row["task_code"] == "first_chat" and row["title"] == "完成一次对话"
        assert row["status"] == "available"
        # 真形态没给的五族字段 ⇒ None;拿 0 冒充"没量到"是 §0.3 禁的假账。
        assert row["progress"] is None and row["target"] is None
        assert row["reward_credit"] is None and row["reward_energy"] is None
        assert row["valid_to"] is None and row["accept_status"] is None

    async def test_unparseable_envelope_is_unjudged_not_green(self):
        rec = Recorder({PATH_GROWTH_TASKS: {"result": "weird-no-code"}})
        async with rec.client() as client:
            out = await wt.list_growth_tasks(TOKEN, {}, client=client)
        assert out["ok"] is False and out["unjudged"] is True
        assert out["tasks"] == [] and out["reason"]

    async def test_non_json_is_unjudged(self):
        rec = Recorder({PATH_GROWTH_TASKS: httpx.Response(200, text="<html>WAF</html>")})
        async with rec.client() as client:
            out = await wt.list_growth_tasks(TOKEN, {}, client=client)
        assert out["unjudged"] is True and out["ok"] is False

    async def test_bad_row_dropped_and_flagged(self):
        no_status = task_row()
        del no_status["status"]  # 真形态必读三件(code/title/status)之一缺位 ⇒ 该行读不懂
        rec = Recorder({PATH_GROWTH_TASKS: ok_envelope([task_row(), no_status])})
        async with rec.client() as client:
            out = await wt.list_growth_tasks(TOKEN, {}, client=client)
        assert len(out["tasks"]) == 1
        assert out["unjudged"] is True and out["ok"] is True

    async def test_title_falls_back_to_description_and_missing_both_is_unjudged(self):
        only_desc = task_row()
        del only_desc["title"]
        no_name = task_row()
        del no_name["title"]
        del no_name["description"]
        rec = Recorder({PATH_GROWTH_TASKS: ok_envelope([only_desc, no_name])})
        async with rec.client() as client:
            out = await wt.list_growth_tasks(TOKEN, {}, client=client)
        assert out["tasks"][0]["title"] == "使用 WorkBuddy 完成至少一次对话交互"
        assert len(out["tasks"]) == 1 and out["unjudged"] is True

    async def test_absent_reward_fields_are_null_not_zero(self):
        """真形态不带 reward 字段 ⇒ null。旧口径"缺字段按 0"会把"上游没给"说成"奖励为 0"。"""
        rec = Recorder({PATH_GROWTH_TASKS: ok_envelope([task_row()])})
        async with rec.client() as client:
            out = await wt.list_growth_tasks(TOKEN, {}, client=client)
        assert out["tasks"][0]["reward_credit"] is None
        assert out["tasks"][0]["reward_energy"] is None
        assert out["unjudged"] is False  # code/title/status 齐 ⇒ 这行是"读懂了",只是没奖励字段

    async def test_web_mode_uses_v2_web_base_with_cookie(self):
        rec = Recorder({"/v2/activity/growth/tasks": ok_envelope([])})
        dm = {"login_type": "web", "web_cookie": "session=abc"}
        async with rec.client() as client:
            out = await wt.list_growth_tasks("irrelevant", dm, client=client)
        assert out["ok"] is True
        assert rec.paths()[0].startswith("https://www.workbuddy.cn/v2/activity/growth/tasks")

    async def test_token_401_falls_back_to_web_cookie(self):
        def first_401(request: httpx.Request) -> httpx.Response:
            if "copilot.tencent.com" in str(request.url):
                return httpx.Response(401, json={"code": 401})
            return httpx.Response(200, json=ok_envelope([]))

        rec = Recorder(
            {
                "copilot.tencent.com": first_401,
                "www.workbuddy.cn": first_401,
            }
        )
        dm = {"web_cookie": "session=abc"}  # 非 web 模式但有 Cookie 备料
        async with rec.client() as client:
            out = await wt.list_growth_tasks(TOKEN, dm, client=client)
        assert out["ok"] is True
        assert any("www.workbuddy.cn" in p for p in rec.paths())


# ---------------------------------------------------------------------------
# growth 执行面
# ---------------------------------------------------------------------------


class TestRunGrowth:
    async def test_dry_run_performs_zero_write_calls(self):
        rec = Recorder({PATH_GROWTH_TASKS: ok_envelope({"tasks": [task_row()]})})
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=True, client=client)
        assert out["ok"] is True and out["kind"] == "growth"
        assert out["accepted"] == [] and out["claimed"] == []
        paths = " ".join(rec.paths())
        assert PATH_GROWTH_TASKS_ACCEPT not in paths
        assert "/billing/meter/checkin-status" not in paths  # dry-run 连探针都不发
        assert all(PATH_TRAVEL_DEPART not in p and PATH_GROWTH_STREAK not in p for p in rec.paths())

    async def test_accept_refused_until_field_configured(self, monkeypatch: pytest.MonkeyPatch):
        """accept 字段名留空 ⇒ 一个 accept 请求都不发,并点名"不猜字段"(§0.3)。
        出厂默认现已填 task_codes(README 实证),故此处临时清空字段名来验拒绝路径。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_accept_field", "")
        assert settings.workbuddy_tasks_accept_field == ""
        rec = Recorder(
            {
                PATH_GROWTH_TASKS_ACCEPT: ok_envelope({}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: ok_envelope(
                    {"tasks": [task_row(code="Expert_lighthouse", status="available")]}
                ),
            }
        )
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        assert out["accepted"] == []
        assert out["unjudged"] is True
        assert "字段名未判定" in (out["reason"] or "")
        assert PATH_GROWTH_TASKS_ACCEPT not in " ".join(rec.paths())
        # 唯一被允许的 POST 是余额探针(读语义、上游用 POST 空体);任务写侧一次都没发。
        for method, url in zip(rec.methods(), rec.paths(), strict=True):
            if method == "POST":
                assert PATH_CREDIT_SUMMARY in url, f"意外发出写侧 POST:{url}"

    async def test_accept_live_flow_with_measured_credit_delta(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_accept_field", "codes")
        balances = iter(
            [
                ok_envelope({"TotalCredits": "100"}),
                ok_envelope({"TotalCredits": "130"}),
            ]
        )
        rec = Recorder(
            {
                PATH_CREDIT_SUMMARY: lambda _r: httpx.Response(
                    200, json=next(balances)
                ),
                # 注意路由表按插入序前缀匹配:"/activity/growth/tasks" 是 accept 路径的
                # 前缀,更长的 fragment 必须登记在前。
                PATH_GROWTH_TASKS_ACCEPT: ok_envelope({}),
                # streak 真形态是嵌套对象(旧实现按顶层平铺取 ⇒ 恒 None)
                PATH_GROWTH_STREAK: ok_envelope(
                    {"streak": {"days": 5, "next_tier": "7d"}, "makeup_cards": {"balance": 0, "max": 4}}
                ),
                PATH_GROWTH_TASKS: ok_envelope(
                    {"tasks": [task_row(code="Expert_lighthouse", status="available")]}
                ),
            }
        )
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is True
        assert out["accepted"] == ["Expert_lighthouse"]
        assert out["credit_delta"] == 30  # 130-100 实测差量,不是猜的
        assert out["unjudged"] is False
        assert "streak_days=5" in (out["reason"] or "")
        accept_call = [c for c in rec.calls if PATH_GROWTH_TASKS_ACCEPT in c[1]][0]
        assert accept_call[0] == "POST"
        assert accept_call[2] == {"codes": ["Expert_lighthouse"]}

    async def test_accept_envelope_ok_but_pertask_error_not_counted(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """2026-11-05 真机实证:accept 信封 code=0 但 data.results[] 逐任务回
        status=error/message=task not found ⇒ 不得冒充 accepted,须逐条记账。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_accept_field", "task_codes")
        rec = Recorder(
            {
                PATH_GROWTH_TASKS_ACCEPT: ok_envelope(
                    {
                        "results": [
                            {
                                "task_code": "Expert_lighthouse",
                                "status": "error",
                                "message": "task not found",
                            },
                            {"task_code": "template_5", "status": "ok"},
                        ]
                    }
                ),
                PATH_GROWTH_STREAK: ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: ok_envelope(
                    {
                        "tasks": [
                            task_row(code="Expert_lighthouse", status="available"),
                            task_row(code="template_5", status="available"),
                        ]
                    }
                ),
            }
        )
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        # 只有任务级成功的进入 accepted;失败的如实落 reason,不冒充成功
        assert out["accepted"] == ["template_5"]
        assert "Expert_lighthouse 失败" in (out["reason"] or "")
        assert "task not found" in (out["reason"] or "")
        accept_call = [c for c in rec.calls if PATH_GROWTH_TASKS_ACCEPT in c[1]][0]
        assert accept_call[0] == "POST"
        assert accept_call[2] == {"task_codes": ["Expert_lighthouse", "template_5"]}

    async def test_accept_already_accepted_is_success_state(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """2026-11-05 真机(账号 3564):results[] 里 status="already_accepted"(无 message、
        无 error 字段)= **成功态** —— 该任务此前已被接受、现在等真实行为(progress 仍 0/1)。
        ⇒ 必须记为 accepted,不得当失败;而 accepted 的语义是「已接受等行为」不是「完成待领」。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_accept_field", "task_codes")
        rec = Recorder(
            {
                PATH_GROWTH_TASKS_ACCEPT: ok_envelope(
                    {
                        "results": [
                            {"task_code": "Expert_lighthouse", "status": "already_accepted"},
                            {
                                "task_code": "template_5",
                                "status": "error",
                                "message": "task already completed",
                            },
                        ]
                    }
                ),
                PATH_GROWTH_STREAK: ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: ok_envelope(
                    {
                        "tasks": [
                            task_row(code="Expert_lighthouse", status="available"),
                            task_row(code="template_5", status="available"),
                        ]
                    }
                ),
            }
        )
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        assert out["accepted"] == ["Expert_lighthouse"]
        # 已完成的那条按失败态记账(如实说明原因),不进 accepted
        assert "task already completed" in (out["reason"] or "")
        assert "template_5" not in out["accepted"]

    async def test_cli_guidance_skips_accept_and_does_not_fail_growth(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """2027-01-01 真机:CLI 域 5 项是非计分新手引导,accept 永远 task not found。
        不得再发包,也不得把整族 ok 拖成 False(否则每轮巡检都误红)。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_behavior_driver_enabled", False)
        cli_codes = [
            "first_chat",
            "skill_installed",
            "wechat_linked",
            "expert_summoned",
            "template_used",
        ]
        rec = Recorder(
            {
                PATH_GROWTH_TASKS_ACCEPT: ok_envelope({}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: ok_envelope(
                    {"tasks": [task_row(code=c, status="available") for c in cli_codes]}
                ),
            }
        )
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is True
        assert out["accepted"] == []
        assert out["unjudged"] is False
        assert PATH_GROWTH_TASKS_ACCEPT not in " ".join(rec.paths())
        assert "CLI 新手引导 5 项不计分" in (out["reason"] or "")

    async def test_growth_auto_accepts_web_not_accepted_tasks(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """WEB 域 not_accepted 任务由 growth 自动 accept;接受后不再当待处理失败。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_behavior_driver_enabled", False)
        state = {"accepted": False}

        def web_list(_request: httpx.Request) -> httpx.Response:
            status = "accepted" if state["accepted"] else "not_accepted"
            return httpx.Response(
                200,
                json=ok_envelope(
                    {
                        "tasks": [
                            {
                                "task_code": "Buddy_APP_Click",
                                "title": "体验发现应用",
                                "accept_status": status,
                                "progress": {"current": 0, "target": 1},
                            }
                        ]
                    }
                ),
            )

        def accept(_request: httpx.Request) -> httpx.Response:
            state["accepted"] = True
            return httpx.Response(
                200,
                json=ok_envelope(
                    {"results": [{"task_code": "Buddy_APP_Click", "status": "ok"}]}
                ),
            )

        rec = Recorder(
            {
                "www.workbuddy.cn/v2/activity/growth/tasks": web_list,
                PATH_GROWTH_TASKS_ACCEPT: accept,
                PATH_GROWTH_STREAK: ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: ok_envelope({"tasks": []}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        assert out["accepted"] == ["Buddy_APP_Click"]
        assert out["unjudged"] is False
        assert state["accepted"] is True
        assert "Buddy_APP_Click" not in (out["user_action_required"] or [])
        assert any(PATH_GROWTH_TASKS_ACCEPT in p for p in rec.paths())

    async def test_claim_refused_without_configured_path(self, monkeypatch: pytest.MonkeyPatch):
        """claim 路径留空 ⇒ 拒绝执行并点名"不猜 URL"(§0.3)。
        出厂默认现已填 /activity/growth/tasks/{code}/claim(README 实证),故此处临时清空验拒绝路径。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_claim_path", "")
        done = task_row(status="completed", progress=3, limit_num=3)
        rec = Recorder(
            {
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: ok_envelope({"tasks": [done]}),
                PATH_GROWTH_STREAK: ok_envelope({}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        assert out["claimed"] == []
        assert out["unjudged"] is False  # 这是"判过并拒绝",不是读不懂
        assert "拒绝猜 URL" in (out["reason"] or "")

    async def test_claim_executes_when_path_configured(self, monkeypatch: pytest.MonkeyPatch):
        """有 web_cookie ⇒ Web 域 + /v2 + x-client-platform: web,模板 {code} 被替换、体为空。

        体为空是**真机取证**结论:对未完成任务,空体 / `{code}` / `{task_code}` 三种 body
        上游一律回同一句 400 `task not completed` ⇒ 任务码取自 URL 路径,body 无关。
        """
        monkeypatch.setattr(
            settings, "workbuddy_tasks_claim_path", "/activity/growth/tasks/{code}/claim"
        )
        done = task_row(status="completed", progress=3, limit_num=3)
        captured: dict[str, Any] = {}

        def claim_handler(request: httpx.Request) -> httpx.Response:
            captured["url"] = str(request.url)
            captured["headers"] = dict(request.headers)
            captured["body"] = json.loads(request.content) if request.content else {}
            return httpx.Response(200, json=ok_envelope({}))

        # "tasks/first_chat/claim" 须排在 PATH_GROWTH_TASKS 之前(后者是其父串,否则误匹配)。
        rec = Recorder(
            {
                "tasks/first_chat/claim": claim_handler,
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                PATH_GROWTH_TASKS: ok_envelope({"tasks": [done]}),
            }
        )
        dm = {"web_cookie": "session=abc"}  # 有网页登录态 ⇒ 走 Web 域(README 形态)
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, dm, dry_run=False, client=client)
        assert out["claimed"] == ["first_chat"]
        assert captured, "claim 未打到 Web 域"
        assert captured["url"].startswith(
            "https://www.workbuddy.cn/v2/activity/growth/tasks/first_chat/claim"
        )
        assert captured["body"] == {}  # 领奖空体(任务码在路径里,真机实证)
        assert captured["headers"].get("x-client-platform") == "web"

    async def test_claim_falls_back_to_token_domain_without_web_cookie(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """回归:无 web_cookie(默认令牌采集形态)时,旧实现直接"跳过"⇒ 永远领不到奖。

        真机:令牌域 copilot.tencent.com 打同一路径回业务错误 `task not completed`
        (非 404/401)⇒ 令牌域同样可用,必须兜底而不是跳过。
        """
        monkeypatch.setattr(
            settings, "workbuddy_tasks_claim_path", "/activity/growth/tasks/{code}/claim"
        )
        done = task_row(status="completed", progress=3, limit_num=3)
        captured: dict[str, Any] = {}

        def claim_handler(request: httpx.Request) -> httpx.Response:
            captured["url"] = str(request.url)
            return httpx.Response(200, json=ok_envelope({}))

        rec = Recorder(
            {
                "tasks/first_chat/claim": claim_handler,
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                PATH_GROWTH_TASKS: ok_envelope({"tasks": [done]}),
            }
        )
        async with rec.client() as client:  # 无 web_cookie
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        assert out["claimed"] == ["first_chat"]
        assert "workbuddy.cn" not in captured["url"], "令牌模式不应强制打 Web 域"

    async def test_claim_web_cookie_401_falls_back_to_bearer_token(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """Bearer 票 + 残留旧 web_cookie:Web 域 401 不能直接判死,须回落令牌域。"""
        monkeypatch.setattr(
            settings, "workbuddy_tasks_claim_path", "/activity/growth/tasks/{code}/claim"
        )
        hosts: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            hosts.append(request.url.host)
            if request.url.host == "www.workbuddy.cn":
                return httpx.Response(401, json={"code": 401, "msg": "web session expired"})
            if request.url.host == "copilot.tencent.com":
                return httpx.Response(200, json=ok_envelope({"credit": 20}))
            return httpx.Response(500, json={"code": 500})

        async with httpx.AsyncClient(
            transport=httpx.MockTransport(handler), trust_env=False
        ) as client:
            ok, why, is_net = await wt._claim_one_web(
                TOKEN, {"web_cookie": "session=stale"}, "first_chat", client, 5
            )
        assert ok is True and why == "" and is_net is False
        assert hosts == ["www.workbuddy.cn", "copilot.tencent.com"]

    async def test_growth_partial_claim_failure_does_not_report_ok(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """两项可领,一项成功一项业务失败 ⇒ 整族 ok=False,不得被成功项掩盖。"""
        monkeypatch.setattr(
            settings, "workbuddy_tasks_claim_path", "/activity/growth/tasks/{code}/claim"
        )
        monkeypatch.setattr(settings, "workbuddy_tasks_behavior_driver_enabled", False)
        rec = Recorder(
            {
                "www.workbuddy.cn/v2/activity/growth/tasks": ok_envelope({"tasks": []}),
                "tasks/first_chat/claim": ok_envelope({"credit": 10}),
                "tasks/template_5/claim": {"code": 500, "msg": "busy"},
                "/billing/meter/checkin-status": ok_envelope({"TotalCredits": "100"}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                PATH_GROWTH_TASKS: ok_envelope(
                    {
                        "tasks": [
                            task_row(code="first_chat", status="completed", progress=1, limit_num=1),
                            task_row(code="template_5", status="completed", progress=1, limit_num=1),
                        ]
                    }
                ),
            }
        )
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        assert out["claimed"] == ["first_chat"]
        assert out["ok"] is False
        assert "claim template_5 失败" in (out["reason"] or "")

    async def test_unparseable_balance_never_reports_zero(self):
        rec = Recorder(
            {
                "/billing/meter/checkin-status": {"code": 0, "data": {}},  # 无余额字段
                PATH_GROWTH_TASKS: ok_envelope({"tasks": []}),
                PATH_GROWTH_STREAK: ok_envelope({}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, {}, dry_run=False, client=client)
        assert out["credit_delta"] is None  # 测不到 ⇒ null,不冒 0
        assert out["ok"] is True  # 无待办任务本身是成功判定

    async def test_report_then_rejudge_then_claim(self, monkeypatch: pytest.MonkeyPatch):
        """注入 activity_reporter 后:先为本轮 to_accept 计分,重列后该任务流转到 completed
        ⇒ 进入 to_claim,并最终在 Web 域领奖。验证"上报→重判→claim"闭环(与 wb2api 同语义)。"""
        monkeypatch.setattr(
            settings, "workbuddy_tasks_claim_path", "/activity/growth/tasks/{code}/claim"
        )
        first_list = ok_envelope({"tasks": [task_row(status="available")]})
        second_list = ok_envelope({"tasks": [task_row(status="completed")]})
        lists = iter([first_list, second_list])

        def list_router(request: httpx.Request) -> httpx.Response:
            try:
                return httpx.Response(200, json=next(lists))
            except StopIteration:
                return httpx.Response(200, json=ok_envelope({"tasks": []}))

        captured_claim: dict[str, Any] = {}

        def claim_handler(request: httpx.Request) -> httpx.Response:
            captured_claim["url"] = str(request.url)
            return httpx.Response(200, json=ok_envelope({}))

        # "tasks/first_chat/claim" 须排在 PATH_GROWTH_TASKS 之前(后者是其父串)。
        rec = Recorder(
            {
                "tasks/first_chat/claim": claim_handler,
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                PATH_GROWTH_TASKS: list_router,
            }
        )
        dm = {"web_cookie": "session=abc"}
        reported: list[str] = []

        async def reporter(task_code: str) -> None:
            reported.append(task_code)

        async with rec.client() as client:
            out = await wt.run_growth(
                TOKEN, dm, dry_run=False, client=client, activity_reporter=reporter
            )
        assert reported == ["first_chat"]
        assert out["accepted"] == []  # available 态未走 accept,改走 报告→completed→claim
        assert out["claimed"] == ["first_chat"]
        assert "重判" in (out["reason"] or "")
        assert captured_claim["url"].startswith(
            "https://www.workbuddy.cn/v2/activity/growth/tasks/first_chat/claim"
        )


class TestBehaviorDriver:
    """2026-11-05 新增:growth 族「行为规划」—— 完整理解任务生命周期。

    覆盖:已知行为任务分类为待用户实操 / 未知 code 返回 None / 待用户实操清单去重 /
    默认行为计分回调把不可自动的任务登记进 tracker / growth 实跑把行为任务如实标为
    user_action_required(不伪造、不空转刷次数、不误判为失败)。
    """

    def test_known_behavior_task_is_not_automatable(self):
        plan = wbb.classify_growth_task_automation("first_chat")
        assert plan is not None
        assert plan.can_automate is False
        assert "对话" in plan.instruction

    def test_unknown_code_is_none(self):
        assert wbb.classify_growth_task_automation("no_such_task") is None
        assert wbb.classify_growth_task_automation("") is None

    def test_behavior_event_codes_match_official_client_enum(self):
        """事件码映射必须与 WorkBuddy 官方客户端埋点枚举表一致
        (G:\\workbuddy\\resources\\app.asar 取证)。

        关键一条:expert_summoned(召唤)与 expert_actual_use(实际使用)是**两个不同事件码**,
        映射表不得把 expert_summoned 任务错映射到 expert_actual_use。"""
        plan = wbb.classify_growth_task_automation("expert_summoned")
        assert plan is not None
        assert plan.events == ("expert_summoned",)
        # 客户端枚举表里确实存在这两个不同的码
        lighthouse = wbb.classify_growth_task_automation("Expert_lighthouse")
        assert lighthouse is not None
        assert "expert_actual_use" in lighthouse.events
        # 2026-11-09 语义收口:can_automate 不再恒为 False,改为集合精确比对
        plans = wbb.BEHAVIOR_PLANS
        automatable = {c for c, p in plans.items() if p.can_automate}
        manual = {c for c, p in plans.items() if not p.can_automate}
        # 2026-11-09 22:00 desktop 口径计分链打通后,5 项实测点亮(can_automate 升 True);
        # 2026-11-09 深夜 Sequential 族 2..7 直连链登记(与实测点亮码同构)后升 True ⇒ 14 码
        assert automatable == {
            "Expert_lighthouse",
            "Sequential_Tasks_1",
            "Sequential_Tasks_2",
            "Sequential_Tasks_3",
            "Sequential_Tasks_4",
            "Sequential_Tasks_5",
            "Sequential_Tasks_6",
            "Sequential_Tasks_7",
            "expert_use_maidehao",
            "expert_use_douyinyin",
            "expert_use_shangjia_xuanchuan",
            "expert_use_bowangwang",
            "WorkBuddy_Valorant",
            "Buddy_APP_Click",
            "wb_finder_follow",
        }
        # 其余仍为 False(逐码精确列出)
        assert manual == {
            "first_chat",
            "skill_installed",
            "wechat_linked",
            "expert_summoned",
            "template_used",
            "wb_wechat_oa_subscribe_task",
            "first_buddy",
        }
        # 全表恰为两集合之并 ⇒ 无「裸 can_automate=True 却无依据」的漏网项
        assert set(plans) == automatable | manual
        for code in automatable:
            assert plans[code].can_automate is True
            assert plans[code].instruction and plans[code].evidence

    def test_human_action_checklist_dedups_and_skips_automatable(self):
        # 重复 code 应去重;这三项仍不可自动(can_automate=False),故全部保留在待实操清单
        items = wbb.human_action_checklist(["first_chat", "first_chat", "skill_installed"])
        codes = [i["code"] for i in items]
        assert codes == ["first_chat", "skill_installed"]
        for it in items:
            assert it["instruction"] and it["title"]

    def test_human_action_checklist_excludes_automatable_codes(self):
        """2026-11-09 收口:可自动项(Expert_lighthouse)不进待实操清单,
        仍需实操项(wechat_linked)保留 —— 验证 checklist 显式判 can_automate。"""
        items = wbb.human_action_checklist(["Expert_lighthouse", "wechat_linked"])
        assert [i["code"] for i in items] == ["wechat_linked"]

    async def test_default_reporter_tracks_user_action(self):
        tracker: list[str] = []
        reporter = wbb.build_default_activity_reporter(tracker)
        # 行为任务:无真实驱动器 ⇒ 登记进 tracker,不抛栈
        await reporter("first_chat")
        await reporter("expert_summoned")
        # 未知 code:不动作、不登记
        await reporter("mystery_task")
        assert tracker == ["first_chat", "expert_summoned"]

    async def test_growth_surfaces_user_action_required(self, monkeypatch: pytest.MonkeyPatch):
        """行为驱动器开启时,growth 实跑把 `first_chat`(available 行为任务)如实标为
        user_action_required,并在 reason 里给出可执行指引;不 claim、不误判失败。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_claim_path", "/activity/growth/tasks/{code}/claim")
        monkeypatch.setattr(settings, "workbuddy_tasks_behavior_driver_enabled", True)
        # 列表两次一致:first_chat 始终 available(行为任务,不会被自动完成)
        first_list = ok_envelope({"tasks": [task_row(code="first_chat", status="available")]})
        lists = iter([first_list, first_list])

        def list_router(request: httpx.Request) -> httpx.Response:
            try:
                return httpx.Response(200, json=next(lists))
            except StopIteration:
                return httpx.Response(200, json=ok_envelope({"tasks": []}))

        rec = Recorder(
            {
                PATH_GROWTH_TASKS_ACCEPT: ok_envelope({}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: list_router,
            }
        )
        dm = {"web_cookie": "session=abc"}
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, dm, dry_run=False, client=client)
        assert out["user_action_required"] == ["first_chat"]
        assert out["claimed"] == []  # 行为任务不可自动领奖
        assert out["unjudged"] is False  # 如实登记,不是"未判定"
        assert "待用户在客户端实操" in (out["reason"] or "")
        assert "对话" in (out["reason"] or "")

    async def test_growth_dry_run_still_zero_write_and_no_user_action(self, monkeypatch: pytest.MonkeyPatch):
        """dry-run 收窄到读面:不调用行为计分回调,user_action_required 为空。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_behavior_driver_enabled", True)
        rec = Recorder(
            {
                PATH_GROWTH_STREAK: ok_envelope({}),
                PATH_GROWTH_TASKS: ok_envelope({"tasks": [task_row(code="first_chat", status="available")]}),
            }
        )
        dm = {"web_cookie": "session=abc"}
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, dm, dry_run=True, client=client)
        assert out["user_action_required"] == []
        # dry-run 不得发写侧调用(accept/claim)
        assert all(m == "GET" for m in rec.methods())

    async def test_reporter_fire_true_skips_tracker(self):
        """fire 返回 True(已自动计分)⇒ 不登记待用户实操。"""

        async def fire_true(code: str) -> bool:
            return True

        tracker: list[str] = []
        reporter = wbb.build_default_activity_reporter(tracker, fire=fire_true)
        await reporter("first_chat")
        assert tracker == []

    async def test_reporter_fire_false_records_tracker(self):
        """fire 返回 False(无会话/无对应事件)⇒ 如实登记待用户实操。"""

        async def fire_false(code: str) -> bool:
            return False

        tracker: list[str] = []
        reporter = wbb.build_default_activity_reporter(tracker, fire=fire_false)
        await reporter("first_chat")
        assert tracker == ["first_chat"]

    async def test_fire_growth_events_sends_mapped_event(self, monkeypatch: pytest.MonkeyPatch):
        """_fire_growth_events 把任务码映射成官方客户端遥测事件码并发出。

        2026-11-05 真机:受理(code:0)**不等于**计分 —— 无 verify 探针时必须返回 False,
        不得拿 200/code:0 冒充「已计分」(§0.3)。"""
        captured: dict[str, Any] = {}

        async def fake_wb_request(path, jwt, dm, body, *, client, timeout, absolute_url, extra_headers):
            captured["url"] = absolute_url
            captured["body"] = body
            captured["headers"] = extra_headers
            return (200, {"code": 0, "msg": "OK"}, "json")

        monkeypatch.setattr(wt, "_wb_request", fake_wb_request)
        dm = {"login_type": "web", "web_cookie": "x", "uid": "123"}
        ok = await wt._fire_growth_events(TOKEN, dm, ("template_used",), client=None, timeout=10)
        # 报文形态与官方客户端同构:数组 [{eventCode,timestamp,reportDelay,...}]
        # (G:\\workbuddy\\resources\\app.asar 的 CloudProductMetricsReporter.report() 取证)
        assert isinstance(captured["body"], list)
        assert captured["body"][0]["eventCode"] == "template_used"
        assert isinstance(captured["body"][0].get("timestamp"), int)
        assert captured["body"][0].get("reportDelay") == 0
        # 但受理不等于计分 ⇒ 无进度凭据时不得回报「已计分」
        assert ok is False

    async def test_fire_growth_events_requires_progress_advance_claim(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """带 verify 探针时:探针确认进度前进 ⇒ 回报 True;探针说没动 ⇒ False。"""

        async def fake_wb_request(path, jwt, dm, body, *, client, timeout, absolute_url, extra_headers):
            return (200, {"code": 0, "msg": "OK"}, "json")

        monkeypatch.setattr(wt, "_wb_request", fake_wb_request)
        dm = {"login_type": "web", "web_cookie": "x", "uid": "123"}

        async def verify_advanced() -> bool:
            return True

        async def verify_stuck() -> bool:
            return False

        assert (
            await wt._fire_growth_events(
                TOKEN, dm, ("template_used",), client=None, timeout=10, verify=verify_advanced
            )
            is True
        )
        assert (
            await wt._fire_growth_events(
                TOKEN, dm, ("template_used",), client=None, timeout=10, verify=verify_stuck
            )
            is False
        )

    def test_growth_progress_advanced_rules(self):
        """进度前进判据(纯函数):受理回执不算,必须 progress 变大或状态翻已完成。"""
        # progress 前进
        assert (
            wt._growth_progress_advanced(
                {"progress": 0, "status": "accepted"}, {"progress": 1, "status": "accepted"}
            )
            is True
        )
        # progress 未动
        assert (
            wt._growth_progress_advanced(
                {"progress": 0, "status": "accepted"}, {"progress": 0, "status": "accepted"}
            )
            is False
        )
        # 状态翻已完成
        assert (
            wt._growth_progress_advanced(
                {"progress": 0, "status": "accepted"}, {"progress": 0, "status": "claimed"}
            )
            is True
        )
        # 取不到任一侧 ⇒ 未判定,按未前进处理
        assert wt._growth_progress_advanced(None, {"progress": 1}) is False
        assert wt._growth_progress_advanced({"progress": 0}, None) is False
        # 已是完成态 ⇒ 不算前进
        assert (
            wt._growth_progress_advanced(
                {"progress": 1, "status": "claimed"}, {"progress": 1, "status": "claimed"}
            )
            is False
        )
        # 状态带空白/大写、以及 rewarded 终态也按已完成识别
        assert (
            wt._growth_progress_advanced(
                {"progress": 0, "status": "accepted"},
                {"progress": 0, "status": "  REWARDED "},
            )
            is True
        )

    def test_classify_growth_tasks_status_normalization(self):
        """上游状态大小写/首尾空白漂移不影响 accept/claim 分类。"""
        to_accept, to_claim = wt.classify_growth_tasks(
            [
                {"task_code": "A", "status": " Available "},
                {"task_code": "B", "status": "COMPLETED"},
                {"task_code": "C", "status": "claimed"},
            ]
        )
        assert to_accept == ["A"]
        assert to_claim == ["B"]

    async def test_growth_auto_completes_behavior_task_when_web_session_present(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """账号有浏览器会话且代发事件后**进度确已前进**时,growth 走上报→重判→claim 闭环,
        user_action_required 为空。

        桩数据:fire 前 first_chat progress 0/available;fire 后 progress 1/completed
        ⇒ 「受理 + 进度前进」双凭据齐备 ⇒ 自动 claim。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_claim_path", "/activity/growth/tasks/{code}/claim")
        monkeypatch.setattr(settings, "workbuddy_tasks_behavior_driver_enabled", True)

        fired = {"done": False}

        async def fake_fire(*a, **k):
            fired["done"] = True
            return True

        monkeypatch.setattr(wt, "_fire_growth_events", fake_fire)

        def list_router(request: httpx.Request) -> httpx.Response:
            if fired["done"]:
                row = task_row(code="first_chat", status="completed", progress=1, limit_num=1)
            else:
                row = task_row(code="first_chat", status="available", progress=0, limit_num=1)
            return httpx.Response(200, json=ok_envelope({"tasks": [row]}))

        rec = Recorder(
            {
                PATH_GROWTH_TASKS_ACCEPT: ok_envelope({}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: list_router,
            }
        )
        dm = {"login_type": "web", "web_cookie": "session=abc", "uid": "123"}
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, dm, dry_run=False, client=client)
        assert out["user_action_required"] == []  # 已自动完成,无待实操
        assert "first_chat" in out["claimed"]  # 自动 claim 落袋
        assert out["unjudged"] is False

    async def test_growth_does_not_claim_when_event_accepted_but_progress_stuck(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """2026-11-05 真机:事件 200/code:0 受理但 progress 零变化 ⇒ **不得**自动 claim,
        必须如实登记为待用户实操(受理回执不是计分凭据)。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_claim_path", "/activity/growth/tasks/{code}/claim")
        monkeypatch.setattr(settings, "workbuddy_tasks_behavior_driver_enabled", True)

        async def fake_fire(*a, **k):
            return False  # 受理了,但重读列表确认进度没动

        monkeypatch.setattr(wt, "_fire_growth_events", fake_fire)

        rec = Recorder(
            {
                PATH_GROWTH_TASKS_ACCEPT: ok_envelope({}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: ok_envelope(
                    {"tasks": [task_row(code="first_chat", status="available")]}
                ),
            }
        )
        dm = {"login_type": "web", "web_cookie": "session=abc", "uid": "123"}
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, dm, dry_run=False, client=client)
        assert "first_chat" in out["user_action_required"]
        assert "first_chat" not in out["claimed"]

    def test_parse_task_row_web_shape_normalizes_accept_status_and_nested_progress(self):
        """WEB 域行无顶层 status、progress 为嵌套对象 ⇒ 必须归一化,否则 18 行全丢。"""
        row, understood = wt.parse_task_row(
            {
                "task_code": "Expert_lighthouse",
                "title": "体验「腾讯轻量云」专家",
                "accept_status": "claimed",
                "progress": {"current": 3, "target": 5},
            }
        )
        assert understood is True
        assert row["task_code"] == "Expert_lighthouse"
        assert row["status"] == "claimed"  # 归一化自 accept_status(无顶层 status)
        assert row["accept_status"] == "claimed"
        assert row["progress"] == 3
        assert row["target"] == 5

    def test_parse_task_row_web_shape_without_status_is_understood(self):
        """WEB 域缺省 status 字段 ⇒ 回退读 accept_status,读懂(不整行丢弃)。"""
        row, understood = wt.parse_task_row(
            {"task_code": "wb_wechat_oa_subscribe_task", "title": "关注官方", "accept_status": "accepted"}
        )
        assert understood is True
        assert row["status"] == "accepted"

    async def test_growth_web_domain_merge_surfaces_accepted_and_skips_claimed(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """WEB 域并域扫描:行为任务中 `accepted`(动作做完待领奖)如实报待实操,
        `claimed`(已闭环)正确跳过;CLI 域 5 项照常合并,不重不漏。零真实网络。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_claim_path", "/activity/growth/tasks/{code}/claim")
        monkeypatch.setattr(settings, "workbuddy_tasks_behavior_driver_enabled", True)

        cli_tasks = [
            task_row(code=c, status="available")
            for c in (
                "first_chat",
                "skill_installed",
                "wechat_linked",
                "expert_summoned",
                "template_used",
            )
        ]
        # WEB 域真形态:task_code + accept_status(无顶层 status)+ 嵌套 progress
        web_tasks = [
            {"task_code": "wb_wechat_oa_subscribe_task", "title": "关注官方", "accept_status": "accepted", "progress": {"current": 1, "target": 1}},
            {"task_code": "WorkBuddy_Valorant", "title": "体验无畏契约", "accept_status": "accepted", "progress": {"current": 1, "target": 1}},
            {"task_code": "Expert_lighthouse", "title": "体验轻量云", "accept_status": "claimed", "progress": {"current": 1, "target": 1}},
        ]
        # WEB 列表 URL 含 www.workbuddy.cn/v2;放在 PATH_GROWTH_TASKS 之前以精确区分两域。
        rec = Recorder(
            {
                "www.workbuddy.cn/v2/activity/growth/tasks": ok_envelope({"tasks": web_tasks}),
                PATH_GROWTH_TASKS_ACCEPT: ok_envelope({}),
                PATH_GROWTH_STREAK: ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 10}),
                PATH_GROWTH_TASKS: ok_envelope({"tasks": cli_tasks}),
            }
        )
        dm = {"web_cookie": "session=abc"}
        async with rec.client() as client:
            out = await wt.run_growth(TOKEN, dm, dry_run=False, client=client)

        assert out["ok"] is True
        uar = out["user_action_required"] or []
        # CLI 5 项 + WEB 两项 accepted,均如实上报
        for expected in (
            "first_chat",
            "skill_installed",
            "wechat_linked",
            "expert_summoned",
            "template_used",
            "wb_wechat_oa_subscribe_task",
        ):
            assert expected in uar, f"缺少待实操项: {expected}"
        # 2026-11-09 22:00 起 WorkBuddy_Valorant 已 can_automate=True(desktop 链实测点亮),
        # 不再出现在待实操清单
        assert "WorkBuddy_Valorant" not in uar
        # WEB 域已 claimed 的 Expert_lighthouse 不得误报为待实操
        assert "Expert_lighthouse" not in uar
        assert out["unjudged"] is False
        # 不得对 WEB 域行为任务发起写侧 claim(它们非可领态)
        assert out["claimed"] == []


# ---------------------------------------------------------------------------
# travel
# ---------------------------------------------------------------------------


def travel_state(**over: Any) -> dict[str, Any]:
    """真机 GET /activity/growth/buddy/travel/status 的实测形态。

    旧夹具那套 `status/remain/energy/credit` 在真响应里不存在 ⇒ 旧解析恒返回 None,
    整族永远"未判定"。真形态必读只有 `state`。
    """
    st: dict[str, Any] = {
        "state": "idle",
        "buddy_id": 0,
        "record_id": 0,
        "location": None,
        "depart_at": 0,
        "arrive_at": 0,
        "server_now": 1793201004,
        "letter": None,
        "use_deeplink": "",
        "daily_limit_reached": False,
        "duration_hours": 0,
        "reward_credit": 0,
    }
    st.update(over)
    return st


class TestTravel:
    async def test_dry_run_reads_status_only(self):
        rec = Recorder({PATH_TRAVEL_STATUS: ok_envelope(travel_state())})
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=True, client=client)
        assert out["ok"] is True and out["kind"] == "travel"
        assert rec.paths() == ["https://copilot.tencent.com" + PATH_TRAVEL_STATUS]
        assert rec.methods() == ["GET"]
        assert "待发 credit=0" in (out["reason"] or "")
        assert out["unjudged"] is False

    async def test_pending_rewards_are_claimed_with_deltas(self):
        rec = Recorder(
            {
                PATH_TRAVEL_STATUS: ok_envelope(travel_state(reward_credit=5)),
                PATH_TRAVEL_CLAIM: ok_envelope({}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is True
        assert out["claimed"] == ["travel"]
        assert out["credit_delta"] == 5
        # 真形态不带 energy 字段 ⇒ None,不冒充 0
        assert out["energy_delta"] is None

    async def test_missing_reward_credit_field_is_unjudged_not_zero(self):
        no_credit = travel_state()
        del no_credit["reward_credit"]
        rec = Recorder({PATH_TRAVEL_STATUS: ok_envelope(no_credit)})
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        assert out["claimed"] == [] and out["accepted"] == []
        assert out["unjudged"] is True
        assert "判不出有无待发奖励" in (out["reason"] or "")

    async def test_depart_requires_configured_trigger_states(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_travel_depart_states", "")
        rec = Recorder({PATH_TRAVEL_STATUS: ok_envelope(travel_state())})
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        assert out["accepted"] == [] and out["unjudged"] is False
        assert "拒绝猜 state 值域" in (out["reason"] or "")
        assert not any(PATH_TRAVEL_DEPART in p for p in rec.paths())

    async def test_depart_fires_when_state_matches_config(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_travel_depart_states", "idle")
        rec = Recorder(
            {
                PATH_TRAVEL_DEPART: ok_envelope({}),
                PATH_TRAVEL_STATUS: ok_envelope(travel_state()),
            }
        )
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        assert out["accepted"] == ["travel-depart"]

    async def test_depart_skipped_when_daily_limit_reached(self, monkeypatch: pytest.MonkeyPatch):
        """回归(2026-10-31 真机):daily_limit_reached=true 时不得再打 depart。

        旧实现无条件出发 ⇒ 上游必失败,每轮把 travel 记成 ok=False/unjudged=True(假失败),
        一键全族的聚合 ok 也被拖成 False。已用尽属正常态:跳过并写明,不算失败。
        """
        monkeypatch.setattr(settings, "workbuddy_tasks_travel_depart_states", "idle")
        rec = Recorder(
            {PATH_TRAVEL_STATUS: ok_envelope(travel_state(daily_limit_reached=True))}
        )
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is True and out["unjudged"] is False
        assert "今日出发次数已用尽" in (out["reason"] or "")
        assert not any(PATH_TRAVEL_DEPART in p for p in rec.paths())

    async def test_depart_body_uses_attested_location_id(self, monkeypatch: pytest.MonkeyPatch):
        """2026-11-11 取证:depart 只认 {"location_id": <id>},空体/其它字段一律 400。

        地点 id 现读官方 travel/config(这里给 id=3 健身房),不得写死、不得猜字段名。
        """
        monkeypatch.setattr(settings, "workbuddy_tasks_travel_depart_states", "idle")
        rec = Recorder(
            {
                PATH_TRAVEL_CONFIG: ok_envelope(
                    {"locations": [{"id": 3, "code": "gym"}, {"id": 4, "code": "ancient_town"}]}
                ),
                PATH_TRAVEL_DEPART: ok_envelope({"state": "traveling"}),
                PATH_TRAVEL_STATUS: ok_envelope(travel_state()),
            }
        )
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        depart_bodies = [b for _m, u, b in rec.calls if PATH_TRAVEL_DEPART in u]
        assert depart_bodies == [{"location_id": 3}]
        assert out["accepted"] == ["travel-depart"]

    async def test_depart_falls_back_to_attested_default_when_config_unreadable(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """config 404 ⇒ 回落真机 config 里已取证的 id=1,不是凭空猜一个数字。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_travel_depart_states", "idle")
        rec = Recorder(
            {
                PATH_TRAVEL_DEPART: ok_envelope({}),
                PATH_TRAVEL_STATUS: ok_envelope(travel_state()),
            }
        )
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        depart_bodies = [b for _m, u, b in rec.calls if PATH_TRAVEL_DEPART in u]
        assert depart_bodies == [{"location_id": 1}]
        assert out["accepted"] == ["travel-depart"]

    async def test_traveling_before_arrival_does_not_claim(self):
        """真机 2026-11-11:出发后立刻带预计奖励,但 claim 回 403 'not arrived yet'。

        这是正常进行态:不得打必然失败的 claim,也不得标成 unjudged。
        """
        st = travel_state(
            state="traveling", reward_credit=9, depart_at=100, arrive_at=1000,
            server_now=200, letter=None, daily_limit_reached=True,
        )
        rec = Recorder({PATH_TRAVEL_STATUS: ok_envelope(st)})
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is True and out["unjudged"] is False
        assert out["claimed"] == [] and out["credit_delta"] is None
        assert "未到达" in (out["reason"] or "")
        assert not any(PATH_TRAVEL_CLAIM in p for p in rec.paths())

    async def test_arrived_travel_claims_expected_credit(self):
        """到达(server_now >= arrive_at)后走既有 claim 链,积分差量照实回读。"""
        st = travel_state(
            state="traveling", reward_credit=9, depart_at=100, arrive_at=1000,
            server_now=1100, letter={"title": "明信片"}, daily_limit_reached=True,
        )
        rec = Recorder(
            {PATH_TRAVEL_STATUS: ok_envelope(st), PATH_TRAVEL_CLAIM: ok_envelope({})}
        )
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        assert out["claimed"] == ["travel"] and out["credit_delta"] == 9
        assert out["unjudged"] is False

    async def test_unparseable_travel_state_is_unjudged(self):
        rec = Recorder({PATH_TRAVEL_STATUS: ok_envelope({"oops": 1})})
        async with rec.client() as client:
            out = await wt.run_travel(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is False and out["unjudged"] is True


# ---------------------------------------------------------------------------
# 真机形态专项锁(2026-10-28 读侧实弹;判据直用生产实现,§22c 不在测试里复算)
# ---------------------------------------------------------------------------


class TestLiveShapes:
    async def test_streak_nested_shape_is_parsed(self):
        rec = Recorder(
            {
                PATH_GROWTH_STREAK: ok_envelope(
                    {
                        "streak": {
                            "days": 2,
                            "month_total_days": 2,
                            "next_tier": "7d",
                            "next_tier_remaining": 5,
                            "makeup_dates": [],
                        },
                        "makeup_cards": {"balance": 0, "max": 4},
                        "redemption_status": {"tiers": [{"tier": "7d", "days": 7}]},
                        "timezone": "Asia/Shanghai",
                    }
                )
            }
        )
        async with rec.client() as client:
            out = await wt.fetch_growth_streak(TOKEN, {}, client=client)
        assert rec.methods() == ["GET"]
        assert out is not None
        assert out["days"] == 2 and out["next_tier"] == "7d"
        assert out["makeup_card_max"] == 4 and out["tiers"] == 1

    async def test_streak_flat_binary_shape_is_not_guessed(self):
        """二进制那份平铺字段表在真域不存在 ⇒ 按嵌套判据读不到就 None,不猜回来。"""
        rec = Recorder({PATH_GROWTH_STREAK: ok_envelope({"streak": 5, "days": 5, "tier": 1})})
        async with rec.client() as client:
            assert await wt.fetch_growth_streak(TOKEN, {}, client=client) is None

    def test_binary_field_names_still_parse_as_fallback(self):
        row, understood = wt.parse_task_row(
            {"task_code": "legacy", "task_desc": "旧字段", "status": "0"}
        )
        assert understood is True
        assert row is not None and row["task_code"] == "legacy" and row["title"] == "旧字段"

    def test_real_travel_state_parses_without_inventing_energy(self):
        st = wt.parse_travel_state(
            {"state": "idle", "reward_credit": 0, "daily_limit_reached": True, "duration_hours": 0}
        )
        assert st is not None and st["state"] == "idle"
        assert st["reward_credit"] == 0 and st["daily_limit_reached"] is True


# ---------------------------------------------------------------------------
# activity
# ---------------------------------------------------------------------------


class TestActivity:
    async def test_refuses_without_attested_path(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_activity_path", "")
        rec = Recorder({})
        async with rec.client() as client:
            out = await wt.run_activity(TOKEN, {}, dry_run=False, events=("buddyapp_show",), client=client)
        assert out["ok"] is False and out["unjudged"] is True
        assert rec.calls == []  # 拒绝猜测 = 一个包都不发
        assert "拒绝猜端点" in (out["reason"] or "")

    async def test_reports_when_path_and_host_configured(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_activity_path", "/v2/telemetry/event")
        monkeypatch.setattr(
            settings,
            "workbuddy_tasks_activity_hosts",
            json.dumps({"default": "https://www.workbuddy.ai"}),
        )
        rec = Recorder({"/v2/telemetry/event": ok_envelope({})})
        async with rec.client() as client:
            out = await wt.run_activity(TOKEN, {}, dry_run=False, events=("buddyapp_show",), client=client)
        assert out["ok"] is True and out["unjudged"] is False
        assert "www.workbuddy.ai" in rec.paths()[0]

    async def test_bad_hosts_json_is_unjudged(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_activity_path", "/x")
        monkeypatch.setattr(settings, "workbuddy_tasks_activity_hosts", "{not json")
        rec = Recorder({})
        async with rec.client() as client:
            out = await wt.run_activity(TOKEN, {}, dry_run=False, client=client)
        assert out["unjudged"] is True and rec.calls == []

    async def test_dry_run_zero_calls(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_activity_path", "")
        rec = Recorder({})
        async with rec.client() as client:
            out = await wt.run_activity(TOKEN, {}, dry_run=True, client=client)
        assert out["ok"] is True and rec.calls == []

    async def test_activity_includes_user_id_and_web_header(self, monkeypatch: pytest.MonkeyPatch):
        """真机取证形态:body = {eventCode(驼峰), timestamp(毫秒), userId};Web 域带指纹头。

        2026-10-31 报文级证据:发 `event_code` ⇒ 400 10001「eventCode is empty or not
        string」;补 eventCode 但缺 timestamp ⇒ 400 10001「event missing both reportDelay
        and timestamp fields」;秒级 timestamp ⇒ 400 10001「too far from now」;毫秒 ⇒ 200。
        """
        monkeypatch.setattr(settings, "workbuddy_tasks_activity_path", "/v2/report")
        monkeypatch.setattr(
            settings,
            "workbuddy_tasks_activity_hosts",
            json.dumps({"default": "https://www.workbuddy.cn"}),
        )
        captured: dict[str, Any] = {}

        def handler(request: httpx.Request) -> httpx.Response:
            captured["headers"] = dict(request.headers)
            captured["body"] = json.loads(request.content) if request.content else {}
            return httpx.Response(200, json=ok_envelope({}))

        rec = Recorder({"/v2/report": handler})
        before_ms = int(time.time() * 1000)
        async with rec.client() as client:
            out = await wt.run_activity(
                TOKEN, {"web_cookie": "s=1"}, dry_run=False,
                events=("buddyapp_show",), client=client,
            )
        after_ms = int(time.time() * 1000)
        assert out["ok"] is True
        assert captured["headers"].get("x-client-platform") == "web"
        body = captured["body"]
        assert body["eventCode"] == "buddyapp_show"
        assert "event_code" not in body  # 旧字段名在上游 400,不得回潮
        assert body["userId"] == UID
        # 毫秒级(秒级会被上游判 too far from now)
        assert before_ms <= body["timestamp"] <= after_ms
        assert body["timestamp"] > 10**11

    async def test_activity_no_double_v2_prefix(self, monkeypatch: pytest.MonkeyPatch):
        """回归:activity_path 配置已是 /v2/report,绝不能再叠 /v2(旧 bug 会变成 /v2/v2/report)。"""
        monkeypatch.setattr(settings, "workbuddy_tasks_activity_path", "/v2/report")
        monkeypatch.setattr(
            settings,
            "workbuddy_tasks_activity_hosts",
            json.dumps({"default": "https://www.codebuddy.cn"}),
        )
        captured: dict[str, Any] = {}
        rec = Recorder(
            {
                "/v2/report": lambda r: (
                    captured.update({"url": str(r.url)}), httpx.Response(200, json=ok_envelope({}))
                )[1]
            }
        )
        async with rec.client() as client:
            out = await wt.run_activity(TOKEN, {}, dry_run=False, events=("chat_request_send",), client=client)
        assert out["ok"] is True
        assert captured["url"] == "https://www.codebuddy.cn/v2/report"


# ---------------------------------------------------------------------------
# blackcat(节律规则,无上游端点)
# ---------------------------------------------------------------------------


def cn_time(h: int, m: int) -> datetime:
    return datetime(2026, 10, 29, h, m, tzinfo=CN)


class TestBlackcatWindow:
    def test_boundaries_23_to_08(self):
        assert wt.blackcat_window_active("23:00-08:00", cn_time(23, 0)) is True
        assert wt.blackcat_window_active("23:00-08:00", cn_time(22, 59)) is False
        assert wt.blackcat_window_active("23:00-08:00", cn_time(4, 0)) is True
        assert wt.blackcat_window_active("23:00-08:00", cn_time(7, 59)) is True
        assert wt.blackcat_window_active("23:00-08:00", cn_time(8, 0)) is False

    def test_non_midnight_window(self):
        assert wt.blackcat_window_active("09:00-17:00", cn_time(10, 0)) is True
        assert wt.blackcat_window_active("09:00-17:00", cn_time(18, 0)) is False

    def test_bad_specs_unjudged(self):
        assert wt.blackcat_window_active("garbage", cn_time(1, 0)) is None
        assert wt.blackcat_window_active("25:00-08:00", cn_time(1, 0)) is None
        assert wt.blackcat_window_active("08:00-08:00", cn_time(1, 0)) is None


class TestBlackcatRun:
    async def test_outside_window_skips_with_reason_and_zero_calls(self):
        rec = Recorder({})
        async with rec.client() as client:
            out = await wt.run_blackcat(
                TOKEN, {}, dry_run=False, now=cn_time(12, 0), client=client
            )
        assert out["ok"] is True and out["unjudged"] is False
        assert "不在 blackcat 窗口" in (out["reason"] or "")
        assert rec.calls == []

    async def test_dry_run_reports_plan_without_calls(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_model", "wb-fast-model")
        calls: list[str] = []

        async def fake_chat(model: str) -> None:
            calls.append(model)

        out = await wt.run_blackcat(
            TOKEN, {}, dry_run=True, chat_completion=fake_chat, now=cn_time(0, 30)
        )
        assert out["ok"] is True and out["unjudged"] is False
        assert calls == []
        assert "dry-run" in (out["reason"] or "")

    async def test_bad_window_config_is_unjudged(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_window", "nonsense")
        out = await wt.run_blackcat(TOKEN, {}, dry_run=False, now=cn_time(1, 0))
        assert out["unjudged"] is True and out["ok"] is False

    async def test_live_without_blackcat_task_skips_zero_calls(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_model", "wb-fast-model")
        calls: list[str] = []

        async def fake_chat(model: str) -> None:
            calls.append(model)

        rec = Recorder(
            {
                "/activity/growth/tasks": ok_envelope(
                    {
                        "tasks": [
                            {
                                "task_code": "first_buddy",
                                "title": "领取一只 Buddy",
                                "accept_status": "claimed",
                                "progress": {"current": 1, "target": 1},
                            }
                        ]
                    }
                )
            }
        )
        async with rec.client() as client:
            out = await wt.run_blackcat(
                TOKEN,
                {},
                dry_run=False,
                chat_completion=fake_chat,
                now=cn_time(1, 0),
                client=client,
            )
        assert out["ok"] is True and out["unjudged"] is False
        assert calls == []
        assert "无未完成" in (out["reason"] or "")
        assert any("growth/tasks" in p for p in rec.paths())

    async def test_live_task_list_failure_is_unjudged_and_zero_chat(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_model", "wb-fast-model")
        calls: list[str] = []

        async def fake_chat(model: str) -> None:
            calls.append(model)

        rec = Recorder(
            {
                "/activity/growth/tasks": httpx.Response(
                    500, json={"code": 500, "msg": "server error"}
                )
            }
        )
        async with rec.client() as client:
            out = await wt.run_blackcat(
                TOKEN,
                {},
                dry_run=False,
                chat_completion=fake_chat,
                now=cn_time(1, 0),
                client=client,
            )
        assert out["ok"] is False and out["unjudged"] is True
        assert calls == []

    async def test_live_with_pending_task_reads_back_claims_and_measures_credit(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_model", "wb-fast-model")
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_count", 1)
        state = {"list_calls": 0}

        def tasks_handler(request: httpx.Request) -> httpx.Response:
            state["list_calls"] += 1
            row = {
                "task_code": "black_cat",
                "title": "夜猫子闲聊",
                "accept_status": "accepted" if state["list_calls"] == 1 else "completed",
                "progress": {
                    "current": 0 if state["list_calls"] == 1 else 1,
                    "target": 1,
                },
            }
            return httpx.Response(200, json=ok_envelope({"tasks": [row]}))

        balances = iter(
            [
                ok_envelope({"TotalCredits": "100"}),
                ok_envelope({"TotalCredits": "130"}),
            ]
        )
        rec = Recorder(
            {
                "tasks/black_cat/claim": ok_envelope({}),
                PATH_CREDIT_SUMMARY: lambda _r: httpx.Response(200, json=next(balances)),
                "/activity/growth/tasks": tasks_handler,
            }
        )
        calls: list[str] = []

        async def fake_chat(model: str) -> None:
            calls.append(model)

        async with rec.client() as client:
            out = await wt.run_blackcat(
                TOKEN,
                {},
                dry_run=False,
                chat_completion=fake_chat,
                now=cn_time(1, 0),
                client=client,
            )
        assert calls == ["wb-fast-model"]
        assert out["ok"] is True and out["unjudged"] is False
        assert out["claimed"] == ["black_cat"]
        assert out["credit_delta"] == 30
        assert any("black_cat/claim" in p for p in rec.paths())

    async def test_live_chat_done_but_task_no_progress_is_judged_failure(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_model", "wb-fast-model")
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_count", 1)
        pending_row = {
            "task_code": "black_cat",
            "title": "夜猫子闲聊",
            "accept_status": "accepted",
            "progress": {"current": 0, "target": 1},
        }
        calls: list[str] = []

        async def fake_chat(model: str) -> None:
            calls.append(model)

        rec = Recorder(
            {
                "tasks/black_cat/claim": ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 100}),
                "/activity/growth/tasks": ok_envelope({"tasks": [pending_row]}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_blackcat(
                TOKEN,
                {},
                dry_run=False,
                chat_completion=fake_chat,
                now=cn_time(1, 0),
                client=client,
            )
        assert calls == ["wb-fast-model"]
        assert out["ok"] is False and out["unjudged"] is False
        assert "未前进" in (out["reason"] or "")
        assert not any("claim" in p for p in rec.paths())

    async def test_live_chat_error_stops_early_and_reports_detail(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_model", "wb-fast-model")
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_count", 3)
        pending_row = {
            "task_code": "black_cat",
            "title": "夜猫子闲聊",
            "accept_status": "accepted",
            "progress": {"current": 0, "target": 1},
        }
        calls: list[str] = []

        async def fake_chat(model: str) -> None:
            calls.append(model)
            raise RuntimeError("chat http 403 (code=11140 账号存在异常行为已被限制使用)")

        rec = Recorder(
            {
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 100}),
                "/activity/growth/tasks": ok_envelope({"tasks": [pending_row]}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_blackcat(
                TOKEN,
                {},
                dry_run=False,
                chat_completion=fake_chat,
                now=cn_time(1, 0),
                client=client,
            )
        assert len(calls) == 1  # 失败立即停，不再对受限账号连续刷 3 次
        assert out["ok"] is False and out["unjudged"] is False
        assert "0/3" in (out["reason"] or "")
        assert "11140" in (out["reason"] or "")

    async def test_live_without_injected_callback_uses_builtin_real_chat(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        from app.services import workbuddy_direct_api as wda

        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_model", "wb-fast-model")
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_count", 1)
        state = {"list_calls": 0, "seen": []}

        async def fake_real_chat(client, token, uid, expert_id, *, model, timeout):
            state["seen"].append((token, uid, expert_id, model, timeout))
            return "conv", "rid"

        monkeypatch.setattr(wda, "real_chat_with_expert", fake_real_chat)

        def tasks_handler(request: httpx.Request) -> httpx.Response:
            state["list_calls"] += 1
            row = {
                "task_code": "black_cat",
                "title": "夜猫子闲聊",
                "accept_status": "accepted" if state["list_calls"] == 1 else "claimed",
                "progress": {"current": 0 if state["list_calls"] == 1 else 1, "target": 1},
            }
            return httpx.Response(200, json=ok_envelope({"tasks": [row]}))

        rec = Recorder(
            {
                "tasks/black_cat/claim": ok_envelope({}),
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 100}),
                "/activity/growth/tasks": tasks_handler,
            }
        )
        async with rec.client() as client:
            out = await wt.run_blackcat(
                TOKEN,
                {"uid": UID},
                dry_run=False,
                chat_completion=None,
                now=cn_time(1, 0),
                client=client,
            )
        assert out["ok"] is True and out["unjudged"] is False
        assert len(state["seen"]) == 1
        token, uid, expert_id, model, timeout = state["seen"][0]
        assert token == TOKEN and uid == UID and expert_id == "" and model == "wb-fast-model"
        assert timeout >= 60.0
        assert out["claimed"] == []

    async def test_live_readback_failure_is_unjudged_after_chat(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_model", "wb-fast-model")
        monkeypatch.setattr(settings, "workbuddy_tasks_blackcat_count", 1)
        state = {"list_calls": 0}
        pending_row = {
            "task_code": "black_cat",
            "title": "夜猫子闲聊",
            "accept_status": "accepted",
            "progress": {"current": 0, "target": 1},
        }

        def tasks_handler(request: httpx.Request) -> httpx.Response:
            state["list_calls"] += 1
            if state["list_calls"] == 1:
                return httpx.Response(200, json=ok_envelope({"tasks": [pending_row]}))
            return httpx.Response(500, json={"code": 500})

        async def fake_chat(model: str) -> None:
            return None

        rec = Recorder(
            {
                "/billing/meter/checkin-status": ok_envelope({"total_credits": 100}),
                "/activity/growth/tasks": tasks_handler,
            }
        )
        async with rec.client() as client:
            out = await wt.run_blackcat(
                TOKEN,
                {},
                dry_run=False,
                chat_completion=fake_chat,
                now=cn_time(1, 0),
                client=client,
            )
        assert out["ok"] is False and out["unjudged"] is True
        assert "回读任务失败" in (out["reason"] or "")


# ---------------------------------------------------------------------------
# run_family 派发 + 合同键集
# ---------------------------------------------------------------------------


class TestUrgencyOrder:
    def test_none_mode_keeps_order(self):
        items = [("a", 10), ("b", 5), ("c", None)]
        assert wt.order_accounts_by_credit_urgency(items, "none") == ["a", "b", "c"]

    def test_lowest_balance_first(self):
        items = [("a", 10), ("b", 5), ("c", 1), ("d", None)]
        assert wt.order_accounts_by_credit_urgency(items, "lowest_balance") == ["c", "b", "a", "d"]

    def test_highest_balance_first(self):
        items = [("a", 10), ("b", 5), ("c", 1), ("d", None)]
        assert wt.order_accounts_by_credit_urgency(items, "highest_balance") == ["a", "b", "c", "d"]

    def test_unknown_mode_keeps_order(self):
        items = [("a", 10), ("b", 5)]
        assert wt.order_accounts_by_credit_urgency(items, "bogus") == ["a", "b"]

    def test_none_balance_sorted_last_stable(self):
        items = [("a", None), ("b", None), ("c", 3)]
        assert wt.order_accounts_by_credit_urgency(items, "lowest_balance") == ["c", "a", "b"]


class TestRunFamily:
    async def test_contract_keysets(self, monkeypatch: pytest.MonkeyPatch):
        rec = Recorder({PATH_GROWTH_TASKS: ok_envelope({"tasks": []})})
        monkeypatch.setattr(wt, "client_for", lambda dm: (rec.client(), False))
        out = await wt.run_family("growth", TOKEN, {}, dry_run=True)
        assert set(out) == {
            "ok", "kind", "accepted", "claimed",
            "credit_delta", "energy_delta", "reason", "unjudged",
            "user_action_required",
        }
        assert out["kind"] == "growth"

    async def test_unknown_kind_is_unjudged(self):
        out = await wt.run_family("nope", TOKEN, {}, dry_run=True)
        assert out["ok"] is False and out["unjudged"] is True

    async def test_redeem_and_lottery_are_registered_kinds(self):
        """族五/六已登记进派发表(路由 Literal 与调度器 kind 元组同步扩展)。"""
        assert "redeem" in wt.VALID_FAMILY_KINDS
        assert "lottery" in wt.VALID_FAMILY_KINDS

    async def test_all_kind_runs_in_sweep_order(self, monkeypatch: pytest.MonkeyPatch):
        """kind="all" 按 SWEEP_ORDER 顺序跑完全族并聚合(顺序是硬契约)。

        activity 必须排在 growth 之前:上报计分先落地,growth 同轮列表才看得到
        「刚达标」的任务并在本轮 claim。顺序漂移 ⇒ 白丢一轮积分,故钉死。
        """
        seen: list[str] = []

        def make_stub(kind: str):
            async def _stub(jwt: str, dm: dict[str, Any], **_kwargs: Any) -> dict[str, Any]:
                seen.append(kind)
                return wt._run_result(kind, ok=True, claimed=[f"{kind}-x"])

            return _stub

        monkeypatch.setattr(
            wt, "_FAMILY_RUNNERS", {k: make_stub(k) for k in wt.VALID_FAMILY_KINDS}
        )
        out = await wt.run_all_families(TOKEN, {}, dry_run=False)
        assert seen == list(wt.SWEEP_ORDER)
        assert wt.SWEEP_ORDER.index("activity") < wt.SWEEP_ORDER.index("growth")
        assert out["kind"] == "all" and out["ok"] is True
        assert set(out["families"]) == set(wt.SWEEP_ORDER)
        assert len(out["claimed"]) == len(wt.SWEEP_ORDER)

    async def test_all_kind_survives_single_family_error(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """单族抛异常不中断整轮:该族记 unjudged,其余照跑。"""

        def boom(_kind: str):
            async def _stub(jwt: str, dm: dict[str, Any], **_kwargs: Any) -> dict[str, Any]:
                raise RuntimeError("上游炸了")

            return _stub

        def ok_stub(kind: str):
            async def _stub(jwt: str, dm: dict[str, Any], **_kwargs: Any) -> dict[str, Any]:
                return wt._run_result(kind, ok=True)

            return _stub

        runners = {k: ok_stub(k) for k in wt.VALID_FAMILY_KINDS}
        runners["travel"] = boom("travel")
        monkeypatch.setattr(wt, "_FAMILY_RUNNERS", runners)
        out = await wt.run_all_families(TOKEN, {}, dry_run=False)
        assert out["unjudged"] is True
        assert out["families"]["travel"]["ok"] is False
        assert len(out["families"]) == len(wt.SWEEP_ORDER)  # 其余族仍全跑

    async def test_run_family_forwards_injection_points(
        self, monkeypatch: pytest.MonkeyPatch
    ):
        """注入点必须能穿透 run_family —— 否则生产侧永远拿不到(闭环成死代码)。"""
        captured: dict[str, Any] = {}

        async def growth_stub(
            jwt: str, dm: dict[str, Any], **kwargs: Any
        ) -> dict[str, Any]:
            captured["growth_reporter"] = kwargs.get("activity_reporter")
            return wt._run_result("growth", ok=True)

        async def activity_stub(
            jwt: str, dm: dict[str, Any], **kwargs: Any
        ) -> dict[str, Any]:
            captured["activity_events"] = kwargs.get("events")
            return wt._run_result("activity", ok=True)

        monkeypatch.setattr(
            wt,
            "_FAMILY_RUNNERS",
            {"growth": growth_stub, "activity": activity_stub},
        )

        async def reporter(_code: str) -> None:
            return None

        await wt.run_family("growth", TOKEN, {}, activity_reporter=reporter)
        await wt.run_family("activity", TOKEN, {}, events=("chat_request_send",))
        assert captured["growth_reporter"] is reporter
        assert captured["activity_events"] == ("chat_request_send",)


# ---------------------------------------------------------------------------
# 族五 redeem(连签兑换):读写双侧 2026-10-31 真机实证 —— body = {tier, client_token}
# ---------------------------------------------------------------------------


def _streak_with_status(status: str, *, chances: int = 1) -> dict[str, Any]:
    """streak 真机形态裁剪版:解锁态在 `tier_<tier>_status` 平铺键上,不在 tiers[] 里。"""
    return {
        "streak": {"days": 7, "next_tier": "7d", "next_tier_remaining": 0},
        "redemption_status": {
            "tier_7d_status": status,
            "remaining_days": 7,
            "tiers": [
                {
                    "tier": "7d",
                    "days": 7,
                    "credit": 0,
                    "energy": 2,
                    "cards": 1,
                    "chances": chances,
                }
            ],
        },
    }


class TestRedeem:
    @pytest.fixture(autouse=True)
    def _no_sleep(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(wt.random, "uniform", lambda _a, _b: 0.0)

    async def test_dry_run_reads_tiers_only(self):
        rec = Recorder({PATH_GROWTH_STREAK: ok_envelope(_streak_with_status("unlocked"))})
        async with rec.client() as client:
            out = await wt.run_redeem(TOKEN, {}, dry_run=True, client=client)
        assert out["ok"] is True and out["kind"] == "redeem"
        assert rec.methods() == ["GET"]
        assert "7d" in (out["reason"] or "")
        assert out["accepted"] == []

    async def test_body_is_evidenced_shape(self):
        """钉死真机实证 body:`{"tier": <档>, "client_token": <uuid4>}`。

        对照实测:驼峰 `clientToken` 与省掉 `client_token` 均回 400
        「invalid redemption request」。此断言是对上游形态的硬约束,不是风格偏好。
        """
        rec = Recorder(
            {
                PATH_GROWTH_STREAK: ok_envelope(_streak_with_status("unlocked")),
                PATH_GROWTH_REDEEM: ok_envelope({"credit": 0}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_redeem(TOKEN, {}, dry_run=False, client=client)
        posts = [b for m, u, b in rec.calls if m == "POST" and "growth/redeem" in u]
        assert len(posts) == 1
        body = posts[0]
        assert body["tier"] == "7d"
        assert set(body) == {"tier", "client_token"}
        uuid.UUID(body["client_token"])  # 必须是合法 uuid 幂等键
        assert out["accepted"] == ["7d"]
        assert out["ok"] is True and out["unjudged"] is False

    async def test_locked_tier_is_skipped_without_write(self):
        """全 locked ⇒ 自动模式无目标,一个写请求都不发(幂等静默跳过,不是失败)。"""
        rec = Recorder({PATH_GROWTH_STREAK: ok_envelope(_streak_with_status("locked"))})
        async with rec.client() as client:
            out = await wt.run_redeem(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is True and out["unjudged"] is False
        assert out["accepted"] == []
        assert "locked" in (out["reason"] or "")
        assert PATH_GROWTH_REDEEM not in " ".join(rec.paths())

    async def test_business_403_is_not_session_dead(self):
        """真机 403「连续登录天数不足」是业务拒绝 —— 不得误报成令牌失效(既存缺陷回归)。"""
        rec = Recorder(
            {
                PATH_GROWTH_STREAK: ok_envelope(_streak_with_status("unlocked")),
                PATH_GROWTH_REDEEM: httpx.Response(
                    403,
                    json={"code": 403, "msg": "连续登录天数不足，请继续打卡或使用补签卡"},
                ),
            }
        )
        async with rec.client() as client:
            out = await wt.run_redeem(TOKEN, {}, dry_run=False, client=client)
        reason = out["reason"] or ""
        assert out["ok"] is True  # 业务拒绝 = 已判定,正常跳过
        assert out["unjudged"] is False
        assert out["accepted"] == []
        assert "天数不足" in reason
        assert "令牌" not in reason

    async def test_auth_403_still_reports_session_dead(self):
        """鉴权语义的 403 仍要报会话失效 —— 纠偏不能把真失效也放行。"""
        rec = Recorder(
            {
                PATH_GROWTH_STREAK: ok_envelope(_streak_with_status("unlocked")),
                PATH_GROWTH_REDEEM: httpx.Response(
                    403, json={"code": 403, "msg": "token expired, please login again"}
                ),
            }
        )
        async with rec.client() as client:
            out = await wt.run_redeem(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is False
        assert "令牌" in (out["reason"] or "")

    async def test_explicit_tiers_unknown_name_ignored(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_redeem_tiers", "7d,99d")
        rec = Recorder(
            {
                PATH_GROWTH_STREAK: ok_envelope(_streak_with_status("unlocked")),
                PATH_GROWTH_REDEEM: ok_envelope({}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_redeem(TOKEN, {}, dry_run=False, client=client)
        assert out["accepted"] == ["7d"]
        assert "99d" in (out["reason"] or "")

    async def test_unreadable_redemption_is_unjudged(self):
        rec = Recorder({PATH_GROWTH_STREAK: ok_envelope({})})
        async with rec.client() as client:
            out = await wt.run_redeem(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is False and out["unjudged"] is True


# ---------------------------------------------------------------------------
# 族六 lottery(抽奖):读写双侧 2026-10-31 真机实证 —— body = {client_token}
# ---------------------------------------------------------------------------


class TestLottery:
    @pytest.fixture(autouse=True)
    def _no_sleep(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(wt.random, "uniform", lambda _a, _b: 0.0)

    async def test_dry_run_reads_summary_only(self):
        rec = Recorder(
            {
                PATH_GROWTH_LOTTERY_SUMMARY: ok_envelope(
                    {"chances": 2, "module": {"enabled": True}}
                )
            }
        )
        async with rec.client() as client:
            out = await wt.run_lottery(TOKEN, {}, dry_run=True, client=client)
        assert out["ok"] is True and out["kind"] == "lottery"
        assert rec.methods() == ["GET"]
        assert out["unjudged"] is False
        assert "2" in (out["reason"] or "")

    async def test_body_is_evidenced_shape(self):
        """钉死真机实证 body:`{"client_token": <uuid4>}`(空体回 400 invalid request)。"""
        rec = Recorder(
            {
                PATH_GROWTH_LOTTERY_SUMMARY: ok_envelope({"chances": 1}),
                PATH_GROWTH_LOTTERY_DRAW: ok_envelope({"draw_uuid": "d-1"}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_lottery(TOKEN, {}, dry_run=False, client=client)
        posts = [b for m, u, b in rec.calls if m == "POST" and "lottery/draw" in u]
        assert len(posts) == 1
        assert set(posts[0]) == {"client_token"}
        uuid.UUID(posts[0]["client_token"])
        assert out["claimed"] == ["draw#1:d-1"]
        assert out["ok"] is True and out["unjudged"] is False

    async def test_draws_all_chances_up_to_limit(self):
        """对齐竞品「有次数自动抽完」:chances=3、上限 5 ⇒ 抽 3 次。"""
        rec = Recorder(
            {
                PATH_GROWTH_LOTTERY_SUMMARY: ok_envelope({"chances": 3}),
                PATH_GROWTH_LOTTERY_DRAW: ok_envelope({}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_lottery(TOKEN, {}, dry_run=False, client=client)
        assert len([1 for m, _u, _b in rec.calls if m == "POST"]) == 3
        assert out["claimed"] == ["draw#1", "draw#2", "draw#3"]

    async def test_limit_caps_draws(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_lottery_draw_count", 2)
        rec = Recorder(
            {
                PATH_GROWTH_LOTTERY_SUMMARY: ok_envelope({"chances": 10}),
                PATH_GROWTH_LOTTERY_DRAW: ok_envelope({}),
            }
        )
        async with rec.client() as client:
            out = await wt.run_lottery(TOKEN, {}, dry_run=False, client=client)
        assert len(out["claimed"]) == 2

    async def test_insufficient_balance_is_skipped_not_failed(self):
        """真机 400「insufficient lottery chance balance」= 业务拒绝(已过字段校验),不是失败。"""
        rec = Recorder(
            {
                PATH_GROWTH_LOTTERY_SUMMARY: ok_envelope({"chances": 1}),
                PATH_GROWTH_LOTTERY_DRAW: httpx.Response(
                    400, json={"code": 400, "msg": "insufficient lottery chance balance"}
                ),
            }
        )
        async with rec.client() as client:
            out = await wt.run_lottery(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is True and out["unjudged"] is False
        assert out["claimed"] == []
        assert "insufficient" in (out["reason"] or "")

    async def test_zero_chances_writes_nothing(self):
        rec = Recorder({PATH_GROWTH_LOTTERY_SUMMARY: ok_envelope({"chances": 0})})
        async with rec.client() as client:
            out = await wt.run_lottery(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is True and out["claimed"] == [] and out["unjudged"] is False
        assert "无抽奖次数" in (out["reason"] or "")
        assert PATH_GROWTH_LOTTERY_DRAW not in " ".join(rec.paths())

    async def test_count_zero_is_no_draw(self, monkeypatch: pytest.MonkeyPatch):
        monkeypatch.setattr(settings, "workbuddy_tasks_lottery_draw_count", 0)
        rec = Recorder({PATH_GROWTH_LOTTERY_SUMMARY: ok_envelope({"chances": 3})})
        async with rec.client() as client:
            out = await wt.run_lottery(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is True and out["claimed"] == []
        assert PATH_GROWTH_LOTTERY_DRAW not in " ".join(rec.paths())

    async def test_missing_chances_is_unjudged(self):
        """没有 chances 字段 ⇒ 未判定(不拿 0 冒充"没次数")。"""
        rec = Recorder({PATH_GROWTH_LOTTERY_SUMMARY: ok_envelope({})})
        async with rec.client() as client:
            out = await wt.run_lottery(TOKEN, {}, dry_run=False, client=client)
        assert out["ok"] is False and out["unjudged"] is True


# ---------------------------------------------------------------------------
# 补签卡(makeup cards)不自动消耗 —— 行为级防回潮锁 + 静态形状锁(2026-10-31 立)
#
# 口径唯一文档面 = docs/WORKBUDDY_TASKS.md §5「补签卡只读、不自动使用」;判据实现唯一源
# = app/services/workbuddy_tasks.py 的 makeup_card_write_hit / find_makeup_card_write_hookups
# (测试只 import,不另抄一份常量,§22c 单一真相源)。
# 诚实交代:写侧本来就没接线 ⇒ 本组用例是**防回潮锁**,不是修 bug;它的价值由"把某族的
# URL 换成 makeup-cards/use 立刻翻红"证明,不由"这次改了什么"证明。
# ---------------------------------------------------------------------------


def _sweep_streak_payload() -> dict[str, Any]:
    """连签读侧真形态:有可兑档位 + 补签卡余量(读得到,但绝不自动消耗)。"""
    data = _streak_with_status("unlocked")
    data["makeup_cards"] = {"balance": 2, "max": 4}
    data["streak"]["makeup_dates"] = []
    return data


def _sweep_routes() -> dict[str, Any]:
    """让六族在实跑档尽量走到各自的写腿 —— 覆盖面越大这条锁越有牙。

    路由表按插入序**前缀匹配**:`/activity/growth/tasks` 是 accept/claim 路径的前缀,
    更长的 fragment 必须登记在前(与 TestRunGrowth 同一条坑)。
    """
    return {
        "/billing/meter/checkin-status": ok_envelope({"total_credits": 100}),
        "/v2/report": ok_envelope({}),
        PATH_GROWTH_TASKS_ACCEPT: ok_envelope({}),
        "tasks/first_chat/claim": ok_envelope({}),
        PATH_TRAVEL_CLAIM: ok_envelope({"credit": 5}),
        PATH_TRAVEL_DEPART: ok_envelope({}),
        PATH_GROWTH_REDEEM: ok_envelope({"credit": 0}),
        PATH_GROWTH_LOTTERY_DRAW: ok_envelope({"draw_uuid": "d-1"}),
        PATH_GROWTH_STREAK: ok_envelope(_sweep_streak_payload()),
        PATH_TRAVEL_STATUS: ok_envelope(
            travel_state(state="idle", reward_credit=5, daily_limit_reached=True)
        ),
        PATH_GROWTH_LOTTERY_SUMMARY: ok_envelope({"chances": 1, "module": {"enabled": True}}),
        PATH_GROWTH_TASKS: ok_envelope(
            {
                "tasks": [
                    task_row(status="completed"),
                    task_row(task_id=2, code="daily_share", status="available"),
                    {
                        "task_code": "black_cat",
                        "title": "夜猫子闲聊",
                        "accept_status": "accepted",
                        "progress": {"current": 0, "target": 1},
                    },
                ]
            }
        ),
    }


class TestMakeupCardNeverAutoConsumed:
    """六族 + 聚合入口在任何档位都不得向补签卡写侧端点出网。"""

    # (kind) ⇒ 该族必须出现的读侧路径(证明这一族真的跑了,不是"零请求"骗过断言 = 假绿)
    _EXPECTED_READ: dict[str, str] = {
        "growth": PATH_GROWTH_TASKS,
        "travel": PATH_TRAVEL_STATUS,
        "activity": "/v2/report",
        "redeem": PATH_GROWTH_STREAK,
        "lottery": PATH_GROWTH_LOTTERY_SUMMARY,
    }

    @pytest.fixture(autouse=True)
    def _no_sleep(self, monkeypatch: pytest.MonkeyPatch) -> None:
        """族内节流 sleep 走 random.uniform ⇒ 压成 0,别让一次全族遍历睡十几秒。"""
        monkeypatch.setattr(wt.random, "uniform", lambda _a, _b: 0.0)

    async def _run(
        self,
        kind: str,
        dry_run: bool,
        monkeypatch: pytest.MonkeyPatch,
        completions: list[str],
    ) -> tuple[Recorder, dict[str, Any]]:
        """经 run_family(与路由/调度器同一个入口)跑一族或全族。"""

        async def fake_completion(model: str) -> None:
            completions.append(model)

        # blackcat 是时钟节律族(默认窗口 23:00-08:00):把窗口判据钉成"在窗内",
        # 否则本用例的实跑档会在白天整族跳过 ⇒ 正向对照变成看运气。
        monkeypatch.setattr(wt, "blackcat_window_active", lambda _spec, _now=None: True)
        rec = Recorder(_sweep_routes())
        async with rec.client() as client:
            out = await wt.run_family(
                kind,
                TOKEN,
                {},
                dry_run=dry_run,
                chat_completion=fake_completion,
                events=("chat_request_send",),
                client=client,
                timeout=5.0,
            )
        return rec, out

    def _assert_actually_ran(
        self,
        kind: str,
        dry_run: bool,
        rec: Recorder,
        out: dict[str, Any],
        completions: list[str],
    ) -> None:
        """正向对照(与"没打补签卡"成对):族必须真干活,否则空转也算过。"""
        paths = " ".join(rec.paths())
        if kind == "blackcat":
            # 负向对照:任何档位都不得出网打补签卡写侧(上方断言);正向对照:
            # dry-run 零调用;实跑档必须先读任务表、并在有夜猫子待办时真调用补全。
            if dry_run:
                assert rec.calls == [], f"blackcat dry-run 不该出网,实际发了:{rec.paths()}"
                assert "dry-run" in (out["reason"] or "")
            else:
                assert any("growth/tasks" in p for p in rec.paths()), (
                    f"blackcat 实跑档未先读成长任务表,实际发了:{rec.paths()}"
                )
                assert completions, "blackcat 实跑档没跑过任何补全 ⇒ 整族空转,断言失去意义"
            return
        if kind == "activity" and dry_run:
            assert rec.calls == [], "activity 的 dry-run 合同 = 零写侧调用"
            assert "dry-run" in (out["reason"] or "")
            return
        expected = self._EXPECTED_READ[kind]
        assert expected in paths, f"{kind}(dry_run={dry_run}) 未发出预期的读侧请求 {expected}"
        if not dry_run:
            assert any(m == "POST" for m, _u, _b in rec.calls), (
                f"{kind} 实跑档一个 POST 都没有 ⇒ 写腿没被覆盖,补签卡锁成了摆设"
            )

    @pytest.mark.parametrize("dry_run", [True, False])
    @pytest.mark.parametrize("kind", list(wt.SWEEP_ORDER))
    async def test_family_never_calls_makeup_card_use(
        self, kind: str, dry_run: bool, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """SWEEP_ORDER 全族逐族遍历:请求 URL 与请求体都不得命中补签卡写侧指纹。"""
        completions: list[str] = []
        rec, out = await self._run(kind, dry_run, monkeypatch, completions)
        url_hits = [url for _m, url, _b in rec.calls if wt.makeup_card_write_hit(url)]
        assert url_hits == [], f"{kind}(dry_run={dry_run}) 向补签卡写侧发了请求:{url_hits}"
        body_hits = [
            str(body) for _m, _u, body in rec.calls if wt.makeup_card_write_hit(str(body))
        ]
        assert body_hits == [], f"{kind}(dry_run={dry_run}) 请求体出现补签卡写侧形态:{body_hits}"
        self._assert_actually_ran(kind, dry_run, rec, out, completions)

    @pytest.mark.parametrize("dry_run", [True, False])
    async def test_all_entrypoint_never_calls_makeup_card_use(
        self, dry_run: bool, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """kind='all' 聚合入口(手动 task-run 的默认口径)同样不得命中 —— 且必须真跑完全族。"""
        completions: list[str] = []
        rec, out = await self._run("all", dry_run, monkeypatch, completions)
        assert set(out["families"]) == set(wt.SWEEP_ORDER)
        url_hits = [url for _m, url, _b in rec.calls if wt.makeup_card_write_hit(url)]
        assert url_hits == [], f"全族聚合向补签卡写侧发了请求:{url_hits}"
        assert rec.calls, "kind='all' 一个请求都没发 ⇒ 上面的断言是空转假绿"

    async def test_read_side_makeup_card_balance_still_parsed(self) -> None:
        """边界只在"不自动消耗",不在"读不到":balance/max 仍必须解析出来(非 0 值探针)。"""
        rec = Recorder({PATH_GROWTH_STREAK: ok_envelope(_sweep_streak_payload())})
        async with rec.client() as client:
            out = await wt.fetch_growth_streak(TOKEN, {}, client=client)
        assert out is not None
        assert out["makeup_card_balance"] == 2 and out["makeup_card_max"] == 4
        assert rec.methods() == ["GET"]


class TestMakeupCardStaticShapeLock:
    """静态形状锁:源码里不许出现"把补签卡写侧接进出网调用"的形态。

    与行为级锁互补:行为锁只在被接进的那一族真的被跑过时才有牙;静态锁不依赖夹具路由,
    新增一条"顺手补签"哪怕没有用例覆盖它,提交链上也会红。判据实现单源在生产层(§22c)。
    """

    # 射程 = WorkBuddy 全部出网面:引擎 + 自动巡检调度轮 + 手动路由。判据单源在生产层
    # (§0.6),这里只多喂几个源:以后谁在**任何一半**里加一条"顺手补签",提交链上就红,
    # 而不是只锁住引擎那半。
    _WB_WRITE_SURFACE = (wt, checkin_scheduler_mod, checkin_router)

    @pytest.mark.parametrize("mod", _WB_WRITE_SURFACE, ids=lambda m: m.__name__)
    def test_wb_write_surface_source_is_clean(self, mod: Any) -> None:
        try:
            src = inspect.getsource(mod)
        except OSError as e:
            # 读不到源码 ⇒ 显式「未判定」,绝不因为"取不到"就当"没有接线"(§0.3)
            raise ValueError(f"补签卡静态锁读不到 {mod.__name__} 源码(未判定):{e}") from e
        assert wt.find_makeup_card_write_hookups(src) == [], f"{mod.__name__} 出现补签卡写侧形态"

    def test_flags_literal_write_path_at_request_call(self) -> None:
        src = '''
async def _wb_request(path, jwt, device_map, body):
    return 200, {}, "token"

async def run_makeup_literal_write(jwt, device_map):
    return await _wb_request(
        "/activity/growth/makeup-cards/use", jwt, device_map, {"target_date": "2026-10-31"}
    )
'''
        hits = wt.find_makeup_card_write_hookups(src)
        assert len(hits) == 1, f"字面量端点没被抓到:{hits}"

    def test_flags_path_constant_and_its_use(self) -> None:
        src = '''
PATH_MAKEUP_CARD_USE = "/activity/growth/makeup-cards/use"

async def run_makeup_path_const(jwt, device_map):
    return await _wb_request(PATH_MAKEUP_CARD_USE, jwt, device_map, {})
'''
        assert wt.find_makeup_card_write_hookups(src), "路径常量形态没被抓到"

    def test_flags_snake_and_fstring_variants(self) -> None:
        src = '''
async def run_makeup_snake_fstring(base, jwt, device_map):
    return await _post_once(f"{base}/activity/growth/makeup_cards/use", jwt, device_map, {})
'''
        assert wt.find_makeup_card_write_hookups(src), "下划线/f-string 变体没被抓到"

    def test_flags_imported_identifier_at_call_site(self) -> None:
        """路径字面量住在别的模块 ⇒ 靠"出网调用子树里的标识符名"这一面兜住。"""
        src = '''
from somewhere_else import PATH_MAKEUP_CARDS_USE

async def run_makeup_imported_id(jwt, device_map):
    return await _wb_request(PATH_MAKEUP_CARDS_USE, jwt, device_map, {})
'''
        hits = wt.find_makeup_card_write_hookups(src)
        assert any("标识符" in h for h in hits), f"跨模块旁路没被抓到:{hits}"

    def test_does_not_flag_read_side_keys_or_prose(self) -> None:
        """成对锁(§12f):读侧字段名与 docstring/注释里的**说明**不许判红,
        否则后来人只能改措辞绕尺子,判据就废了。"""
        src = '''
"""模块说明:写侧 makeup-cards/use 刻意不接(target_date 未取证,先真机取证再落写侧)。"""

async def fetch_streak(data):
    cards = data.get("makeup_cards")
    used = data.get("makeup_cards_used")
    # 注释里写 makeup-cards/use 也只是说明,不是调用点
    return cards, used
'''
        assert wt.find_makeup_card_write_hookups(src) == []

    def test_unparseable_source_is_not_green(self) -> None:
        """取不到输入 ⇒ 显式「未判定」(抛错),不冒绿(§0.3)。"""
        with pytest.raises(ValueError):
            wt.find_makeup_card_write_hookups("def broken(:\n    pass\n")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
