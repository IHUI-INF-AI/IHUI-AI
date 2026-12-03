# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型档位快照的判据测试（W1-1 降级可观测）。

只测纯内存态与结构化日志，不探活、不连外部服务：
- 快照必须能回答「哪档在冷却、为什么、最近降级多少次」；
- 历史窗口要新在前，错误只留一行且截断；
- 旧字段一个不能少（只加不改）；
- 快照必须可直接 JSON 序列化（FastAPI 端点原样返回）。
"""

from __future__ import annotations

import json
import logging

import pytest

from app.middleware.llm_metrics import (
    POOL_QUOTA_STATE_OK,
    POOL_QUOTA_STATE_SUSPECT,
)
from app.services.combo_router import ComboRouter


@pytest.fixture()
def router() -> ComboRouter:
    instance = ComboRouter()
    # 环境变量里若有 COMBO_CHAINS，先清干净，避免测试被本机配置污染。
    instance._combos.clear()
    instance._health.clear()
    instance._fallback_history.clear()
    instance.configure_combo(
        "ops-test",
        {"strategy": "priority", "chain": ["leg-a", "leg-b"], "description": "测试链"},
    )
    return instance


def test_snapshot_lists_combo_and_legs(router):
    snapshot = router.get_model_tier_snapshot(limit=5)
    assert snapshot["combos"][0]["name"] == "ops-test"
    assert snapshot["combos"][0]["chain"] == ["leg-a", "leg-b"]
    assert set(snapshot["legs"]) >= {"leg-a", "leg-b"}
    assert "summary" in snapshot


def test_cooldown_and_quota_appear_in_snapshot(router):
    router._mark_leg_429("leg-a", error_text="429 insufficient_quota")
    snapshot = router.get_model_tier_snapshot()
    leg = snapshot["legs"]["leg-a"]
    assert leg["in_cooldown"] is True
    assert leg["quota_state"] == POOL_QUOTA_STATE_SUSPECT
    assert leg["consecutive_failures"] == 1
    assert leg["last_429_at"]
    assert snapshot["summary"]["legs_in_cooldown"] >= 1
    assert snapshot["summary"]["legs_quota_suspect"] >= 1


def test_success_clears_cooldown(router):
    router._mark_leg_429("leg-a", error_text="boom")
    router._mark_leg_ok("leg-a")
    snapshot = router.get_model_tier_snapshot()
    assert snapshot["legs"]["leg-a"]["in_cooldown"] is False
    assert snapshot["legs"]["leg-a"]["quota_state"] == POOL_QUOTA_STATE_OK
    assert snapshot["legs"]["leg-a"]["last_success_at"]


def test_fallback_window_newest_first_and_limited(router):
    # 旧→新：失败、成功、失败、成功、失败；最后一次是最新记录。
    for success in (False, True, False, True, False):
        router._record_fallback("leg-a", "leg-b", "rate_limit", success, 12.5, None)
    snapshot = router.get_model_tier_snapshot(limit=3)
    recent = snapshot["fallbacks"]["recent"]
    assert len(recent) == 3
    # 最新一条排在最前，且是最末一次（success=False）；第二条是成功那次。
    assert recent[0]["success"] is False
    assert recent[1]["success"] is True
    assert recent[-1]["success"] is False
    assert snapshot["fallbacks"]["by_reason"]["rate_limit"] == 3
    assert snapshot["summary"]["last_fallback_at"]


def test_error_is_single_line_and_truncated(router):
    router._record_fallback("leg-a", "leg-b", "api_error", False, 1.0, "x" * 400 + "\nsecond line")
    snapshot = router.get_model_tier_snapshot(limit=1)
    error = snapshot["fallbacks"]["recent"][0]["error"]
    assert error is not None
    assert "\n" not in error
    assert len(error) <= 200


def test_structured_log_is_machine_greppable(router, caplog):
    with caplog.at_level(logging.INFO, logger="app.services.combo_router"):
        router._record_fallback("leg-a", "leg-b", "timeout", True, 8.0, None)
    messages = [record.getMessage() for record in caplog.records]
    assert any("model_fallback" in message and '"event": "model_fallback"' in message for message in messages)


def test_snapshot_is_json_serializable(router):
    router._record_fallback("leg-a", "leg-b", "unknown", False, 2.0, "err")
    json.dumps(router.get_model_tier_snapshot(), ensure_ascii=False)


def test_three_failures_force_ten_minute_cooldown():
    from app.services.combo_router import ProviderHealthState

    state = ProviderHealthState("leg-a")
    state.mark_429()
    assert state.cooldown_seconds == 60.0
    state.mark_429()
    assert state.cooldown_seconds == 120.0
    state.mark_429()
    assert state.cooldown_seconds == 600.0, "连续 3 次必须保底 10 分钟"
    state.mark_429()
    assert state.cooldown_seconds == 600.0
    state.mark_429()
    assert state.cooldown_seconds == 960.0
    state.mark_429()
    assert state.cooldown_seconds == 1800.0
    state.mark_success()
    state.mark_429()
    assert state.cooldown_seconds == 60.0, "成功一次后计数必须清零"


def test_provider_health_keeps_old_keys_and_adds_new(router):
    router._mark_leg_429("leg-a", error_text="429 rate limit")
    health = router.get_provider_health()["leg-a"]
    for key in ("in_cooldown", "last_429_at", "cooldown_seconds", "consecutive_failures"):
        assert key in health
    for key in ("cooldown_remaining_seconds", "quota_suspect", "last_success_at"):
        assert key in health
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
