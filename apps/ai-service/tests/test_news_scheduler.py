# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""news_scheduler 纯逻辑单元测试(2026-08-12 立,2026-12-19 补补跑/重试判据)。

覆盖不依赖外部抓取的部分:
- HistoryEntry.to_dict: 历史记录序列化(extra 兜底为 {})
- should_trigger_daily: 8 点后补跑、同日成功不重复、失败冷却重试
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.core.cn_time import CN_TZ
from app.services.news_scheduler import HistoryEntry, should_trigger_daily


def test_history_entry_to_dict_defaults():
    """extra 为空时序列化兜底为 {}。"""
    e = HistoryEntry(triggered_at="t1", status="success", duration_ms=100)
    d = e.to_dict()
    assert d["triggered_at"] == "t1"
    assert d["status"] == "success"
    assert d["duration_ms"] == 100
    assert d["error"] is None
    assert d["extra"] == {}


def test_history_entry_to_dict_with_error_and_extra():
    """带 error/extra 时完整保留。"""
    e = HistoryEntry(
        triggered_at="t2",
        status="failed",
        duration_ms=200,
        error="boom",
        extra={"reason": "timeout"},
    )
    d = e.to_dict()
    assert d["error"] == "boom"
    assert d["extra"] == {"reason": "timeout"}


def test_should_trigger_before_8_false():
    now = datetime(2026, 12, 19, 7, 59, tzinfo=CN_TZ)
    assert not should_trigger_daily(now, last_success_date=None, last_attempt_at=None)


def test_should_trigger_after_8_when_never_success():
    now = datetime(2026, 12, 19, 13, 30, tzinfo=CN_TZ)
    assert should_trigger_daily(now, last_success_date=None, last_attempt_at=None)


def test_should_trigger_catch_up_after_restart_later_in_day():
    """服务 8 点后才启动/重启(错过 8:00 整点)也要补跑当天。"""
    now = datetime(2026, 12, 19, 14, 5, tzinfo=CN_TZ)
    assert should_trigger_daily(
        now,
        last_success_date="2026-12-18",
        last_attempt_at=datetime(2026, 12, 18, 8, 0, tzinfo=CN_TZ),
    )


def test_should_not_trigger_when_today_already_success():
    now = datetime(2026, 12, 19, 9, 0, tzinfo=CN_TZ)
    assert not should_trigger_daily(
        now,
        last_success_date="2026-12-19",
        last_attempt_at=datetime(2026, 12, 19, 8, 0, tzinfo=CN_TZ),
    )


def test_should_retry_after_cooldown_when_failed():
    now = datetime(2026, 12, 19, 8, 15, tzinfo=CN_TZ)
    failed_at = now - timedelta(minutes=5)
    assert not should_trigger_daily(now, last_success_date=None, last_attempt_at=failed_at)

    retry_at = now + timedelta(minutes=6)
    assert should_trigger_daily(retry_at, last_success_date=None, last_attempt_at=failed_at)


def test_should_trigger_accepts_utc_attempt_and_naive_now():
    attempt_utc = datetime(2026, 12, 19, 0, 0, tzinfo=timezone.utc)  # 北京时间 08:00
    now_naive = datetime(2026, 12, 19, 8, 20)  # 按东八区解释
    assert should_trigger_daily(now_naive, last_success_date=None, last_attempt_at=attempt_utc)
