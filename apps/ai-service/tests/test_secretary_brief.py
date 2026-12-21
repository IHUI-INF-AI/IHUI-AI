# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""每日总管秘书简报单测（2026-12-20 立）。

覆盖：
- format_secretary_brief：资讯、待处理、值班异常、无待办兜底、长度上限；
- push_daily_secretary_brief：按绑定用户推送、Redis 按天去重、无绑定不算已推、失败释放去重键。
"""
from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import pytest

from app.core.cn_time import CN_TZ
from app.services import master_notify, news_scheduler, secretary_brief


class FakeRedis:
    def __init__(self, keys: list[str]) -> None:
        self.store: dict[str, str] = {key: "1" for key in keys}

    async def scan(self, cursor: int, match: str, count: int) -> tuple[int, list[str]]:
        prefix = match.rstrip("*")
        return 0, [key for key in self.store if key.startswith(prefix)]

    async def set(self, key: str, value: str, nx: bool = False, ex: int | None = None) -> Any:
        if nx and key in self.store:
            return None
        self.store[key] = value
        return True

    async def delete(self, key: str) -> int:
        return 1 if self.store.pop(key, None) is not None else 0


def test_format_secretary_brief_contains_all_sections() -> None:
    text = secretary_brief.format_secretary_brief(
        "2026-12-20",
        news=[{"title": "模型 A 发布", "summary": "摘要"}],
        notifications={"total": 5, "unread": 2, "unread_titles": ["通知一", "通知二"]},
        approvals=["测试智能体（delete）", "人事审批待办 1 件"],
        duty={
            "total": 4,
            "failures": 1,
            "latest_titles": ["值班回报 A"],
            "failure_titles": ["定时任务失败"],
        },
    )
    assert text.startswith("【总管秘书简报 · 2026-12-20】")
    assert "【每日 AI 资讯 · 2026-12-20】" in text
    assert "【二、待您处理】站内通知：过去24小时 5 条，当前未读 2 条 · 待审批 2 件" in text
    assert "• 未读：通知一" in text
    assert "• 审批：测试智能体（delete）" in text
    assert "【三、过去 24 小时值班】共 4 条回报，异常 1 条" in text
    assert "• 异常：定时任务失败" in text
    assert f"查看总管会话：{secretary_brief.BRIEF_LINK}" in text


def test_format_secretary_brief_empty_states() -> None:
    text = secretary_brief.format_secretary_brief(
        "2026-12-20",
        news=[],
        notifications={"total": 0, "unread": 0, "unread_titles": []},
        approvals=[],
        duty={"total": 0, "failures": 0, "latest_titles": [], "failure_titles": []},
    )
    assert "• 暂无待处理事项" in text
    assert "• 暂无值班回报" in text


def test_format_secretary_brief_dedupes_repeated_titles() -> None:
    text = secretary_brief.format_secretary_brief(
        "2026-12-20",
        news=[],
        notifications={"total": 0, "unread": 0, "unread_titles": []},
        approvals=[],
        duty={
            "total": 3,
            "failures": 3,
            "latest_titles": [],
            "failure_titles": ["账号保活告警:1 个账号需要处理"] * 3,
        },
    )
    assert text.count("• 异常：账号保活告警:1 个账号需要处理") == 1


def test_should_trigger_daily_brief_window_and_retry() -> None:
    before = datetime(2026, 12, 21, 7, 59, tzinfo=CN_TZ)
    at_eight = datetime(2026, 12, 21, 8, 0, tzinfo=CN_TZ)
    assert not news_scheduler.should_trigger_daily_brief(
        before, last_success_date=None, last_attempt_at=None
    )
    assert news_scheduler.should_trigger_daily_brief(
        at_eight, last_success_date=None, last_attempt_at=None
    )
    assert not news_scheduler.should_trigger_daily_brief(
        at_eight, last_success_date="2026-12-21", last_attempt_at=None
    )
    assert not news_scheduler.should_trigger_daily_brief(
        at_eight + timedelta(minutes=5),
        last_success_date=None,
        last_attempt_at=at_eight,
        retry_seconds=600,
    )
    assert news_scheduler.should_trigger_daily_brief(
        at_eight + timedelta(minutes=10),
        last_success_date=None,
        last_attempt_at=at_eight,
        retry_seconds=600,
    )


@pytest.mark.asyncio
async def test_run_daily_brief_settles_only_after_delivery(monkeypatch) -> None:
    scheduler = news_scheduler.NewsScheduler()

    async def no_bindings(label: str) -> dict[str, Any]:
        return {"ok": True, "skipped": "no_bound_users", "pushed": 0, "suppressed": 0, "failed": 0}

    monkeypatch.setattr(secretary_brief, "push_daily_secretary_brief", no_bindings)
    await scheduler._run_daily_brief("2026-12-21")
    assert scheduler._last_brief_date is None

    async def failed(label: str) -> dict[str, Any]:
        return {"ok": False, "pushed": 0, "suppressed": 0, "failed": 1}

    monkeypatch.setattr(secretary_brief, "push_daily_secretary_brief", failed)
    await scheduler._run_daily_brief("2026-12-21")
    assert scheduler._last_brief_date is None

    async def queued(label: str) -> dict[str, Any]:
        return {"ok": True, "pushed": 0, "queued": 1, "suppressed": 0, "failed": 0}

    monkeypatch.setattr(secretary_brief, "push_daily_secretary_brief", queued)
    await scheduler._run_daily_brief("2026-12-21")
    assert scheduler._last_brief_date == "2026-12-21"

    scheduler._last_brief_date = None

    async def delivered(label: str) -> dict[str, Any]:
        return {"ok": True, "pushed": 1, "queued": 0, "suppressed": 0, "failed": 0}

    monkeypatch.setattr(secretary_brief, "push_daily_secretary_brief", delivered)
    await scheduler._run_daily_brief("2026-12-21")
    assert scheduler._last_brief_date == "2026-12-21"


def test_format_secretary_brief_caps_length() -> None:
    text = secretary_brief.format_secretary_brief(
        "2026-12-20",
        news=[{"title": "长标题" * 100, "summary": "摘要" * 100}],
        notifications={"total": 1, "unread": 1, "unread_titles": ["很长" * 200]},
        approvals=["审批" * 100],
        duty={
            "total": 99,
            "failures": 3,
            "latest_titles": ["值班" * 100],
            "failure_titles": ["异常" * 100],
        },
    )
    assert len(text) <= 4000


@pytest.mark.asyncio
async def test_push_daily_secretary_brief_once_per_user(monkeypatch) -> None:
    redis = FakeRedis(
        [
            "im:master:bind:user-1:wechat_hub:acc-1:wxid_boss",
            "im:master:bind:user-2:wechat_hub:acc-2:wxid_other",
        ]
    )
    pushed: list[dict[str, Any]] = []

    async def fake_news(now: Any, limit: int = 5) -> list[dict[str, Any]]:
        return [{"title": "模型 A 发布", "summary": "摘要"}]

    async def fake_notifications(user_id: str, since: Any) -> dict[str, Any]:
        return {"total": 2, "unread": 1, "unread_titles": [f"未读-{user_id}"]}

    async def fake_approvals(user_id: str, now: Any) -> list[str]:
        return [f"审批-{user_id}"]

    async def fake_duty(user_id: str, since: Any) -> dict[str, Any]:
        return {
            "total": 1,
            "failures": 0,
            "latest_titles": [f"值班-{user_id}"],
            "failure_titles": [],
        }

    async def fake_notify(**kwargs: Any) -> dict[str, Any]:
        pushed.append(kwargs)
        return {"ok": True, "imPushOk": 1}

    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)
    monkeypatch.setattr(master_notify, "notify_master", fake_notify)
    monkeypatch.setattr(secretary_brief, "_load_news_items", fake_news)
    monkeypatch.setattr(secretary_brief, "_load_notifications", fake_notifications)
    monkeypatch.setattr(secretary_brief, "_load_pending_approvals", fake_approvals)
    monkeypatch.setattr(secretary_brief, "_load_duty_activity", fake_duty)

    first = await secretary_brief.push_daily_secretary_brief("2026-12-20")
    assert first["pushed"] == 2
    assert first["users"] == 2
    assert [call["user_id"] for call in pushed] == ["user-1", "user-2"]
    assert pushed[0]["source"] == "news_digest"
    assert pushed[0]["metadata"]["dailyBrief"] is True
    assert "【总管秘书简报 · 2026-12-20】" in pushed[0]["text"]
    assert "未读-user-1" in pushed[0]["text"]
    assert "news:digest:sent:2026-12-20" in redis.store

    second = await secretary_brief.push_daily_secretary_brief("2026-12-20")
    assert second["skipped"] == "already_sent"
    assert len(pushed) == 2


@pytest.mark.asyncio
async def test_push_daily_secretary_brief_without_bindings(monkeypatch) -> None:
    redis = FakeRedis([])
    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)
    result = await secretary_brief.push_daily_secretary_brief("2026-12-20")
    assert result["skipped"] == "no_bound_users"
    assert "news:digest:sent:2026-12-20" not in redis.store


@pytest.mark.asyncio
async def test_push_daily_secretary_brief_releases_dedup_on_failure(monkeypatch) -> None:
    redis = FakeRedis(["im:master:bind:user-1:wechat_hub:acc-1:wxid_boss"])

    async def fake_fail(**kwargs: Any) -> dict[str, Any]:
        return {"ok": True, "imPushOk": 0}

    async def fake_news(now: Any, limit: int = 5) -> list[dict[str, Any]]:
        return [{"title": "模型 A 发布", "summary": "摘要"}]

    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)
    monkeypatch.setattr(master_notify, "notify_master", fake_fail)
    monkeypatch.setattr(secretary_brief, "_load_news_items", fake_news)
    monkeypatch.setattr(
        secretary_brief,
        "_load_notifications",
        lambda *a, **k: _async_return({"total": 0, "unread": 0, "unread_titles": []}),
    )
    monkeypatch.setattr(secretary_brief, "_load_pending_approvals", lambda *a, **k: _async_return([]))
    monkeypatch.setattr(
        secretary_brief,
        "_load_duty_activity",
        lambda *a, **k: _async_return(
            {"total": 0, "failures": 0, "latest_titles": [], "failure_titles": []}
        ),
    )

    result = await secretary_brief.push_daily_secretary_brief("2026-12-20")
    assert result["failed"] == 1
    assert result["ok"] is False
    assert "news:digest:sent:2026-12-20" not in redis.store


@pytest.mark.asyncio
async def test_push_daily_secretary_brief_queued_counts_as_settled(monkeypatch) -> None:
    redis = FakeRedis(["im:master:bind:user-1:wechat_hub:acc-1:wxid_boss"])

    async def fake_queued(**kwargs: Any) -> dict[str, Any]:
        return {"ok": True, "imPushOk": 0, "imQueuedCount": 1}

    async def fake_news(now: Any, limit: int = 5) -> list[dict[str, Any]]:
        return [{"title": "模型 A 发布", "summary": "摘要"}]

    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)
    monkeypatch.setattr(master_notify, "notify_master", fake_queued)
    monkeypatch.setattr(secretary_brief, "_load_news_items", fake_news)
    monkeypatch.setattr(
        secretary_brief,
        "_load_notifications",
        lambda *a, **k: _async_return({"total": 0, "unread": 0, "unread_titles": []}),
    )
    monkeypatch.setattr(secretary_brief, "_load_pending_approvals", lambda *a, **k: _async_return([]))
    monkeypatch.setattr(
        secretary_brief,
        "_load_duty_activity",
        lambda *a, **k: _async_return(
            {"total": 0, "failures": 0, "latest_titles": [], "failure_titles": []}
        ),
    )

    result = await secretary_brief.push_daily_secretary_brief("2026-12-20")
    assert result["queued"] == 1
    assert result["failed"] == 0
    assert result["ok"] is True
    assert "news:digest:sent:2026-12-20" in redis.store


@pytest.mark.asyncio
async def test_push_daily_secretary_brief_suppressed_is_not_failure(monkeypatch) -> None:
    redis = FakeRedis(["im:master:bind:user-1:wechat_hub:acc-1:wxid_boss"])

    async def fake_suppressed(**kwargs: Any) -> dict[str, Any]:
        return {"ok": True, "imPushOk": 0, "imSuppressed": "category_disabled:dailyNews"}

    async def fake_news(now: Any, limit: int = 5) -> list[dict[str, Any]]:
        return [{"title": "模型 A 发布", "summary": "摘要"}]

    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)
    monkeypatch.setattr(master_notify, "notify_master", fake_suppressed)
    monkeypatch.setattr(secretary_brief, "_load_news_items", fake_news)
    monkeypatch.setattr(
        secretary_brief,
        "_load_notifications",
        lambda *a, **k: _async_return({"total": 0, "unread": 0, "unread_titles": []}),
    )
    monkeypatch.setattr(secretary_brief, "_load_pending_approvals", lambda *a, **k: _async_return([]))
    monkeypatch.setattr(
        secretary_brief,
        "_load_duty_activity",
        lambda *a, **k: _async_return(
            {"total": 0, "failures": 0, "latest_titles": [], "failure_titles": []}
        ),
    )

    result = await secretary_brief.push_daily_secretary_brief("2026-12-20")
    assert result["suppressed"] == 1
    assert result["failed"] == 0
    assert result["ok"] is True
    assert "news:digest:sent:2026-12-20" in redis.store


async def _async_return(value: Any) -> Any:
    return value
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
