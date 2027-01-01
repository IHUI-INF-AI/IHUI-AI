# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""checkin_qwenwork 单测(2027-01-01 立,千问办公任务中心自动做任务领积分引擎)。

纯函数面:fill_task_prompt / select_tasks / parse_daily_rule。
行为面(httpx.MockTransport 假上游,零真实网络):
- 每日规则 used=1/limit=3 时,自动挑 2 个可执行任务并真实走完
  pending → report session → mint → chat → report turn → detail COMPLETED,
  返回 credits/credits_delta=60;
- used=3/limit=3 ⇒ skip_already,零写请求;
- 规则接口 401 ⇒ SessionDead 永久冷却;
- 任务占位 403 task_phone_required ⇒ 明确提示绑定手机号,零冷却;
- probe / query_credits 如实返回。
"""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest

from app.services.checkin_qwenwork import (
    fill_task_prompt,
    parse_daily_rule,
    qwenwork_checkin_account,
    qwenwork_probe_status,
    qwenwork_query_credits,
    select_tasks,
)

RULE_ID = "rule-daily-1"


def _rule_detail(*, used: int = 0, limit: int = 3) -> dict[str, Any]:
    return {
        "rule_id": RULE_ID,
        "rule_type": "OFFICE_DAILY_PER_USER",
        "enabled": True,
        "scope_mode": "SELECTED",
        "task_ids": ["rw_a", "rw_b", "rw_c", "rw_d", "rw_e", "rw_f"],
        "params": {"limit": limit},
        "progress": {"used": used},
    }


def _task(
    task_id: str,
    name: str,
    *,
    priority: int = 10,
    points: int = 30,
    allowed: list[str] | None = None,
    can_execute: bool = True,
    sold_out: bool = False,
    latest: str | None = None,
    hide: bool = False,
    task_type: str = "EXECUTION",
) -> dict[str, Any]:
    extra: dict[str, Any] = {}
    if allowed is not None:
        extra["allowed_platforms"] = allowed
    if hide:
        extra["hide_in_list"] = True
    return {
        "task_id": task_id,
        "name": name,
        "prompt": "帮我处理【文档主题或用途】，给【阅读对象】看。",
        "priority": priority,
        "task_type": task_type,
        "task_status": "ENABLED",
        "can_execute": can_execute,
        "sold_out": sold_out,
        "latest_execution_status": latest,
        "allow_repeat_execution": False,
        "benefits": [
            {
                "benefit_type": "POINTS",
                "quantity": points,
                "period_type": "monthly_credits",
            }
        ],
        "extra": extra,
    }


def _tasks() -> list[dict[str, Any]]:
    return [
        _task("rw_b", "把想法做成网页", priority=1, allowed=["web"]),
        _task("rw_c", "已隐藏任务", priority=1, hide=True),
        _task("rw_d", "已售罄任务", priority=1, sold_out=True),
        _task("rw_e", "已完成任务", priority=1, latest="COMPLETED"),
        _task("rw_f", "帮你推进一件卡住的事", priority=2, allowed=["desktop"]),
        _task("rw_a", "把想说的话写得清楚得体", priority=5, allowed=["desktop"]),
    ]


@pytest.fixture(autouse=True)
def _fast_outbound_gate(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CHECKIN_OUTBOUND_MIN", "0")
    monkeypatch.setenv("CHECKIN_OUTBOUND_MAX", "0")
    from app.services.checkin_outbound import checkin_outbound_gate

    checkin_outbound_gate.reset()
    yield
    checkin_outbound_gate.reset()


class _FakeUpstream:
    def __init__(
        self,
        *,
        used: int = 1,
        limit: int = 3,
        rules_status: int = 200,
        pending_status: int = 200,
        pending_body: dict[str, Any] | None = None,
        detail_status: dict[str, str] | None = None,
        quota_remaining: float = 189.5943,
    ) -> None:
        self.used = used
        self.limit = limit
        self.rules_status = rules_status
        self.pending_status = pending_status
        self.pending_body = pending_body
        self.detail_status = detail_status or {}
        self.quota_remaining = quota_remaining
        self.calls: list[dict[str, Any]] = []
        self.completed_tasks: set[str] = set()

    def handler(self, request: httpx.Request) -> httpx.Response:
        body: Any = None
        if request.content:
            try:
                body = json.loads(request.content.decode("utf-8"))
            except Exception:  # noqa: BLE001
                body = request.content.decode("utf-8", errors="replace")
        self.calls.append(
            {
                "method": request.method,
                "url": str(request.url),
                "path": request.url.path,
                "headers": dict(request.headers),
                "body": body,
            }
        )
        path = request.url.path
        if request.method == "GET" and path == "/api/marketing/v1/campaigns/task-center/task-rules":
            if self.rules_status != 200:
                return httpx.Response(self.rules_status, json={"code": "unauthorized"})
            return httpx.Response(
                200,
                json={"items": [{"rule_id": RULE_ID, "rule_type": "OFFICE_DAILY_PER_USER"}]},
            )
        if (
            request.method == "GET"
            and path == f"/api/marketing/v1/campaigns/task-center/task-rules/{RULE_ID}"
        ):
            # 与真实平台一致:任务详情 COMPLETED 后次日规则 progress.used 会推进
            used_now = min(self.limit, self.used + len(self.completed_tasks))
            return httpx.Response(200, json=_rule_detail(used=used_now, limit=self.limit))
        if request.method == "GET" and path == "/api/marketing/v1/campaigns/task-center/tasks":
            return httpx.Response(200, json={"tasks": _tasks()})
        if request.method == "POST" and path.endswith("/pending"):
            if self.pending_status != 200:
                return httpx.Response(
                    self.pending_status,
                    json=self.pending_body or {"code": "task_phone_required"},
                )
            task_id = path.split("/")[-2]
            return httpx.Response(
                200,
                json=self.pending_body
                if self.pending_body is not None
                else {"task_id": task_id, "sold_out": False},
            )
        if request.method == "POST" and path == "/api/desktop-sessions/report":
            return httpx.Response(200, json={"result": "created"})
        if request.method == "POST" and path == "/api/desktop-sessions":
            return httpx.Response(
                201,
                json={
                    "data": {
                        "access_token": "maas-short-token",
                        "base_url": "https://api9.qwenwork.cn",
                    }
                },
            )
        if request.method == "POST" and path == "/v1/chat/completions":
            return httpx.Response(
                200,
                json={
                    "choices": [{"message": {"role": "assistant", "content": "已完成任务结果"}}],
                    "usage": {"prompt_tokens": 10, "completion_tokens": 20},
                },
            )
        if request.method == "POST" and path == "/api/desktop-sessions/turns/report":
            return httpx.Response(200, json={"result": "created"})
        if request.method == "GET" and path.startswith("/api/marketing/tasks/"):
            task_id = path.rsplit("/", 1)[-1]
            status = self.detail_status.get(task_id, "COMPLETED")
            if status == "COMPLETED":
                self.completed_tasks.add(task_id)
            return httpx.Response(
                200,
                json={
                    "task_id": task_id,
                    "latest_execution_status": status,
                    "completion_rewards": {"points": 30} if status == "COMPLETED" else {},
                },
            )
        if request.method == "GET" and path == "/api/v1/adapter/user/account-context":
            return httpx.Response(
                200,
                json={"code": 0, "data": {"quota": {"remaining": self.quota_remaining}}},
            )
        return httpx.Response(404, json={"error": "not found", "path": path})


def _client(fake: _FakeUpstream) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(fake.handler))


def test_fill_task_prompt_replaces_all_placeholders_and_adds_directive() -> None:
    prompt = "我想写一份【文档主题或用途】，给【阅读对象】看；重点【未知占位】。"
    filled = fill_task_prompt(prompt)
    assert "【" not in filled and "】" not in filled
    assert "智汇AI团队 2027 年第一季度工作规划说明" in filled
    assert "公司管理层和研发同事" in filled
    assert "智汇AI团队日常办公场景" in filled
    assert filled.endswith("输出一份结构清晰、可直接使用或稍作修改即可交付的结果。")


def test_parse_daily_rule_and_select_tasks() -> None:
    parsed = parse_daily_rule(_rule_detail(used=1, limit=3))
    assert parsed is not None
    assert parsed["limit"] == 3 and parsed["used"] == 1
    picked = select_tasks(_tasks(), parsed)
    assert [t["task_id"] for t in picked] == ["rw_a", "rw_f"]
    assert select_tasks(_tasks(), {**parsed, "used": 3}) == []
    assert parse_daily_rule({"rule_type": "OTHER", "params": {"limit": 3}}) is None


async def test_checkin_runs_two_tasks_and_reports_points() -> None:
    fake = _FakeUpstream(used=1, limit=3)
    async with _client(fake) as client:
        result = await qwenwork_checkin_account(
            "千问办公号", "device-token", {"uid": "u1"}, client=client
        )
    assert result["ok"] is True
    assert result["action"] == "checkin"
    assert result["credits"] == 60 and result["credits_delta"] == 60
    assert "2 个任务" in result["message"] and "60 积分" in result["message"]
    assert "3/3" in result["message"]

    pending = [c for c in fake.calls if c["path"].endswith("/pending")]
    assert [c["path"].split("/")[-2] for c in pending] == ["rw_a", "rw_f"]
    assert all(c["headers"].get("x-marketing-csrf") == "1" for c in pending)
    assert all(c["headers"].get("authorization") == "Bearer device-token" for c in pending)

    session_reports = [c for c in fake.calls if c["path"] == "/api/desktop-sessions/report"]
    assert len(session_reports) == 2
    assert [c["body"]["marketing_task_id"] for c in session_reports] == ["rw_a", "rw_f"]
    assert all(c["body"]["session_name"] for c in session_reports)
    session_ids = {c["body"]["session_id"] for c in session_reports}
    mints = [c for c in fake.calls if c["path"] == "/api/desktop-sessions"]
    assert {c["body"]["session_id"] for c in mints} == session_ids

    chats = [c for c in fake.calls if c["path"] == "/v1/chat/completions"]
    assert len(chats) == 2
    assert all(c["headers"].get("authorization") == "Bearer maas-short-token" for c in chats)
    for chat_call in chats:
        prompt = chat_call["body"]["messages"][0]["content"]
        assert "【" not in prompt and "】" not in prompt
        assert chat_call["body"]["model"] == "qwen3.8-flash"
    turns = [c for c in fake.calls if c["path"] == "/api/desktop-sessions/turns/report"]
    assert len(turns) == 2 and all(c["body"]["status"] == "completed" for c in turns)
    details = [c for c in fake.calls if c["path"].startswith("/api/marketing/tasks/")]
    assert [c["path"].rsplit("/", 1)[-1] for c in details] == ["rw_a", "rw_f"]


async def test_partial_completion_is_not_marked_settled() -> None:
    # 第 1 个任务完成、第 2 个任务一直未确认 COMPLETED:只能报 partial(ok=False),
    # 让调度器继续补跑;绝不能再像旧版那样 completed>0 就 ok=True 把当天封账。
    fake = _FakeUpstream(used=1, limit=3, detail_status={"rw_f": "RUNNING"})
    async with _client(fake) as client:
        result = await qwenwork_checkin_account("千问办公号", "device-token", {}, client=client)
    assert result["ok"] is False
    assert result["status"] == "partial" and result["action"] == "checkin_partial"
    assert result["credits"] == 30 and result["credits_delta"] == 30
    assert "2/3" in result["message"] and "自动补跑" in result["message"]
    # 收尾必须重新读一次每日规则确认进度(判据是平台 progress.used,不是本地计数)
    rule_calls = [
        c for c in fake.calls
        if c["method"] == "GET" and c["path"].endswith(f"/task-rules/{RULE_ID}")
    ]
    assert len(rule_calls) == 2


async def test_checkin_skips_when_daily_limit_reached() -> None:
    fake = _FakeUpstream(used=3, limit=3)
    async with _client(fake) as client:
        result = await qwenwork_checkin_account("千问办公号", "device-token", {}, client=client)
    assert result["ok"] is True and result["action"] == "skip_already"
    assert result["status"] == "already" and result["credits"] is None
    assert "3/3" in result["message"]
    assert all(c["method"] == "GET" for c in fake.calls)
    assert not any(c["path"].endswith("/pending") for c in fake.calls)


async def test_checkin_auth_failure_marks_session_dead() -> None:
    fake = _FakeUpstream(rules_status=401)
    async with _client(fake) as client:
        result = await qwenwork_checkin_account("千问办公号", "device-token", {}, client=client)
    assert result["ok"] is False
    assert result["classified_error"] == {"type": "SessionDead", "cooldown_seconds": -1}


async def test_checkin_phone_required_is_clear_and_no_cooldown() -> None:
    fake = _FakeUpstream(
        used=0, limit=3, pending_status=403, pending_body={"code": "task_phone_required"}
    )
    async with _client(fake) as client:
        result = await qwenwork_checkin_account("千问办公号", "device-token", {}, client=client)
    assert result["ok"] is False
    assert "绑定手机号" in result["message"]
    assert result["classified_error"] is None


async def test_probe_reports_daily_progress() -> None:
    done_fake = _FakeUpstream(used=3, limit=3)
    async with _client(done_fake) as done_client:
        ok, checked_in, credits, message = await qwenwork_probe_status(
            "千问办公号", "device-token", {}, client=done_client
        )
    assert (ok, checked_in, credits) == (True, True, None)
    assert "3/3" in message

    todo_fake = _FakeUpstream(used=1, limit=3)
    async with _client(todo_fake) as todo_client:
        ok2, checked_in2, credits2, message2 = await qwenwork_probe_status(
            "千问办公号", "device-token", {}, client=todo_client
        )
    assert (ok2, checked_in2, credits2) == (True, False, None)
    assert "1/3" in message2


async def test_query_credits_parses_remaining_int() -> None:
    fake = _FakeUpstream(quota_remaining=189.5943)
    async with _client(fake) as client:
        result = await qwenwork_query_credits("device-token", {}, client=client)
    assert result == {"error": None, "remaining": 189}
    assert fake.calls[0]["headers"].get("authorization") == "Bearer device-token"
