# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""能力放量计划纯判据测试（只读台账，不改默认值）。"""

from __future__ import annotations

from bench.capability_rollout import (
    build_plan,
    classify_risk,
    classify_surface,
    is_currently_on,
    is_default_off,
    render_markdown,
)


def test_surface_classification_by_keywords() -> None:
    assert classify_surface({"env": "REMOTE_COMPACT_V2_ENABLED"}) == "上下文与长任务"
    assert classify_surface({"env": "AGENT_TOOL_VERIFIER_ENABLED"}) == "工具执行与沙箱"
    assert classify_surface({"env": "VOICE_FAST_PATH"}) == "感知"
    assert classify_surface({"env": "MODEL_ROUTER_V2"}) == "推理大脑"
    assert classify_surface({"env": "SOMETHING_ELSE"}) == "通用"


def test_risk_classification() -> None:
    assert classify_risk({"env": "SANDBOX_NET_BLOCK"}) == "高"
    assert classify_risk({"env": "APPROVAL_MODE"}) == "高"
    assert classify_risk({"env": "MEMORY_DECAY_V2"}) == "中"
    assert classify_risk({"env": "OUTPUT_STYLE"}) == "低"


def test_default_and_current_flags_are_case_insensitive() -> None:
    assert is_default_off({"default": "FALSE"})
    assert not is_default_off({"default": "true"})
    assert is_currently_on({"current": "TRUE"})
    assert is_currently_on({"current": "1"})
    assert not is_currently_on({"current": "false"})


def test_build_plan_splits_pending_and_rollout() -> None:
    rows = [
        {"key": "a", "env": "A", "default": "false", "current": "false", "owner_module": "m"},
        {"key": "b", "env": "B", "default": "false", "current": "true", "owner_module": "m"},
        {"key": "c", "env": "C", "default": "true", "current": "true", "owner_module": "m"},
    ]
    pending, in_rollout, held = build_plan(rows)
    assert [item.key for item in pending] == ["a"]
    assert [row["key"] for row in in_rollout] == ["b"]
    assert held == []


def test_hold_disposition_wins_over_current() -> None:
    """已定档终态不进「灰度中」:current=true 只是部署方显式开启,不是放量欠账。"""
    rows = [
        {
            "key": "hold_on", "env": "HOLD_ON", "default": "false", "current": "true",
            "disposition": "hold-external", "disposition_reason": "外发副作用闸",
        },
        {
            "key": "roll_on", "env": "ROLL_ON", "default": "false", "current": "true",
            "disposition": "rollout",
        },
    ]
    pending, in_rollout, held = build_plan(rows)
    assert pending == []
    assert [row["key"] for row in in_rollout] == ["roll_on"]
    assert [row["key"] for row in held] == ["hold_on"]


def test_build_plan_orders_low_risk_first() -> None:
    rows = [
        {"key": "high", "env": "SANDBOX_X", "default": "false", "current": "false"},
        {"key": "mid", "env": "MEMORY_X", "default": "false", "current": "false"},
        {"key": "low", "env": "STYLE_X", "default": "false", "current": "false"},
    ]
    pending, _, held = build_plan(rows)
    assert held == []
    assert [item.key for item in pending] == ["low", "mid", "high"]


def test_render_declares_that_classification_is_advisory() -> None:
    rows = [{"key": "a", "env": "A", "default": "false", "current": "false", "reason_if_off": "为什么关"}]
    pending, in_rollout, held = build_plan(rows)
    text = render_markdown(pending, in_rollout, held, total=3)
    assert "不是判据" in text
    assert "待放量 1 条" in text
    assert "为什么关" in text
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
