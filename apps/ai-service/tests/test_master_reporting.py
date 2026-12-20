# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管汇报设置过滤回归（2026-12-20 立）。

锁死：来源→分类映射、东八区免打扰跨午夜、审批/保活紧急穿透、
关闭分类时 notify_master 只静音 IM 推送且会话照常留痕。
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import pytest

from app.services import master_notify, master_reporting


class FakeRedis:
    async def scan(self, cursor: int, match: str, count: int) -> tuple[int, list[str]]:
        return 0, ["im:master:bind:11111111-1111-4111-8111-111111111111:wechat_hub:acc:wxid_boss"]


@pytest.fixture(autouse=True)
def _clear_cache() -> None:
    master_reporting.clear_cache()


def _prefs(**overrides: Any) -> dict[str, Any]:
    base = master_reporting.default_prefs()
    base.update(overrides)
    return base


def test_resolve_category_maps_every_notify_source() -> None:
    assert master_reporting.resolve_category("news_digest") == "dailyNews"
    assert master_reporting.resolve_category("publish_complete") == "publish"
    assert master_reporting.resolve_category("keepalive_alert") == "keepalive"
    assert master_reporting.resolve_category("scheduler") == "scheduled"
    assert master_reporting.resolve_category("automation") == "automation"
    assert master_reporting.resolve_category("agent_ops_async") == "execution"
    assert master_reporting.resolve_category("master_auto_execution") == "execution"
    assert master_reporting.resolve_category("agent_report") == "execution"
    assert master_reporting.resolve_category("weird_new_source") == "execution"


def test_is_quiet_now_uses_utc_plus_8_and_crosses_midnight() -> None:
    prefs = _prefs(quietHoursEnabled=True, quietStart="22:00", quietEnd="08:00")
    assert master_reporting.is_quiet_now(prefs, datetime(2026, 12, 20, 13, 59, tzinfo=UTC)) is False
    assert master_reporting.is_quiet_now(prefs, datetime(2026, 12, 20, 14, 0, tzinfo=UTC)) is True
    assert master_reporting.is_quiet_now(prefs, datetime(2026, 12, 20, 23, 30, tzinfo=UTC)) is True
    assert master_reporting.is_quiet_now(prefs, datetime(2026, 12, 21, 0, 0, tzinfo=UTC)) is False
    assert master_reporting.is_quiet_now(_prefs(quietHoursEnabled=False)) is False


@pytest.mark.asyncio
async def test_category_off_and_quiet_hours_filter(monkeypatch: pytest.MonkeyPatch) -> None:
    uid = "11111111-1111-4111-8111-111111111111"
    stored = _prefs(
        categories={**master_reporting.default_prefs()["categories"], "dailyNews": False},
        quietHoursEnabled=True,
        quietStart="22:00",
        quietEnd="08:00",
    )

    async def fake_fetch(_uid: str) -> Any:
        return stored

    monkeypatch.setattr(master_reporting, "_fetch_raw", fake_fetch)
    quiet = datetime(2026, 12, 20, 15, 30, tzinfo=UTC)  # 东八区 23:30
    assert await master_reporting.check_push_allowed(uid, "news_digest", quiet) == (
        False,
        "category_disabled:dailyNews",
    )
    assert await master_reporting.check_push_allowed(uid, "scheduler", quiet) == (
        False,
        "quiet_hours:scheduled",
    )
    assert await master_reporting.check_push_allowed(uid, "keepalive_alert", quiet) == (True, None)
    assert await master_reporting.check_push_allowed(uid, "approval", quiet) == (True, None)


@pytest.mark.asyncio
async def test_db_failure_defaults_to_all_on(monkeypatch: pytest.MonkeyPatch) -> None:
    uid = "11111111-1111-4111-8111-111111111111"

    async def boom(_uid: str) -> Any:
        raise RuntimeError("db down")

    monkeypatch.setattr(master_reporting, "_fetch_raw", boom)
    assert await master_reporting.is_push_allowed(uid, "news_digest") is True


@pytest.mark.asyncio
async def test_notify_master_suppresses_im_but_keeps_session(monkeypatch: pytest.MonkeyPatch) -> None:
    uid = "11111111-1111-4111-8111-111111111111"
    written: list[str] = []
    pushed: list[tuple[str, str]] = []

    async def fake_add(session_id: str, role: str, content: str, **kwargs: Any) -> None:
        written.append(content)

    async def fake_push(user_id: str, platform: str, chat_id: str, text: str) -> dict[str, Any]:
        pushed.append((platform, chat_id))
        return {"platform": platform, "chatId": chat_id, "ok": True}

    async def fake_fetch(_uid: str) -> Any:
        return _prefs(
            categories={**master_reporting.default_prefs()["categories"], "scheduled": False}
        )

    monkeypatch.setattr(master_notify.memory_store, "add", fake_add)
    monkeypatch.setattr(master_notify, "_push_im", fake_push)
    monkeypatch.setattr(master_notify, "_redis_client", lambda: FakeRedis())
    monkeypatch.setattr(master_reporting, "_fetch_raw", fake_fetch)

    result = await master_notify.notify_master(
        user_id=uid,
        text="值班失败",
        title="7x24 巡检",
        source="scheduler",
    )

    assert result["written"] is True
    assert written and "值班失败" in written[0]
    assert pushed == []
    assert result["imPushCount"] == 0
    assert result["imSuppressed"] == "category_disabled:scheduled"
