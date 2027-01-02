"""意图先行运行时 V0 单元测试:可逆意图解析、先行执行、差额补齐、回滚与审计。"""

from __future__ import annotations

import asyncio

from app.services import voice_desktop_actions
from app.services.voice_intent_runtime import VoiceIntentRuntime


def _run(coro):
    return asyncio.run(coro)


def test_reversible_intent_only_accepts_safe_reversible_commands() -> None:
    full = voice_desktop_actions.reversible_desktop_intent("鼠标移到右边一点。")
    assert full is not None
    assert full["kind"] == "mouse_move"
    assert (full["dx"], full["dy"]) == (80, 0)
    assert full["reply"] == "好了，把鼠标往右挪了一点。"

    explicit = voice_desktop_actions.reversible_desktop_intent("鼠标向右移动50像素")
    assert explicit is not None and (explicit["dx"], explicit["dy"]) == (50, 0)
    assert explicit["reply"] == "好了，把鼠标往右移了50像素。"

    wheel = voice_desktop_actions.reversible_desktop_intent("滚轮往下滚两格")
    assert wheel is not None and wheel["kind"] == "mouse_scroll"
    assert (wheel["dx"], wheel["dy"]) == (0, -2)

    # 不可逆与疑问句一律不进入先行通道
    for text in ("鼠标往右点击", "打开窗口", "把文件删除", "鼠标往右是什么意思", "今天天气怎么样"):
        assert voice_desktop_actions.reversible_desktop_intent(text, allow_partial=True) is None


def test_reversible_intent_partial_prefix_uses_provisional_magnitude() -> None:
    parsed = voice_desktop_actions.reversible_desktop_intent("鼠标移到右边", allow_partial=True)
    assert parsed is not None
    assert parsed["provisional"] is True
    assert (parsed["dx"], parsed["dy"]) == (80, 0)
    assert voice_desktop_actions.reversible_desktop_intent("鼠标移到右边", allow_partial=False) is None

    explicit = voice_desktop_actions.reversible_desktop_intent("鼠标往右移50像素", allow_partial=True)
    assert explicit is not None and (explicit["dx"], explicit["dy"]) == (50, 0)


def test_runtime_speculates_early_then_commits_without_second_action() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, clock=lambda: 10.0)
    generation = runtime.begin_utterance()
    runtime.note_voiced(11.0)
    applied = _run(runtime.update_partial("鼠标移到右边", generation=generation))
    assert applied is True
    assert actions == [{"action": "mouse_move", "x": 80, "y": 0, "absolute": False}]

    resolution = _run(runtime.resolve_final("鼠标移到右边一点。"))
    assert resolution is not None
    assert resolution["reply"] == "好了，把鼠标往右挪了一点。"
    assert resolution["metrics"]["status"] == "committed"
    assert resolution["metrics"]["leadMs"] == 1000.0
    assert actions == [{"action": "mouse_move", "x": 80, "y": 0, "absolute": False}]


def test_runtime_applies_delta_when_partial_magnitude_is_refined() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, clock=lambda: 10.0)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("鼠标往右", generation=generation)) is True
    assert actions[-1] == {"action": "mouse_move", "x": 80, "y": 0, "absolute": False}
    assert _run(runtime.update_partial("鼠标往右移50像素", generation=generation)) is True
    # 已按临时 80 像素先行,真实目标 50 像素 → 只补差额 -30
    assert actions == [
        {"action": "mouse_move", "x": 80, "y": 0, "absolute": False},
        {"action": "mouse_move", "x": -30, "y": 0, "absolute": False},
    ]
    resolution = _run(runtime.resolve_final("鼠标往右移50像素"))
    assert resolution is not None
    assert resolution["reply"] == "好了，把鼠标往右移了50像素。"
    assert resolution["metrics"]["appliedDx"] == 50
    assert len(actions) == 2


def test_runtime_rolls_back_when_final_transcript_mismatches() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, clock=lambda: 10.0)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("鼠标移到右边", generation=generation)) is True
    resolution = _run(runtime.resolve_final("你好"))
    assert resolution is not None
    assert resolution["reply"] is None
    assert resolution["metrics"]["status"] == "rolled_back"
    assert actions == [
        {"action": "mouse_move", "x": 80, "y": 0, "absolute": False},
        {"action": "mouse_move", "x": -80, "y": 0, "absolute": False},
    ]
    phases = [event["phase"] for event in resolution["metrics"]["events"]]
    assert phases == ["speculative", "rollback", "discard"]


def test_runtime_scroll_speculation_and_abort_roll_back() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, clock=lambda: 10.0)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("滚轮往下滚两格", generation=generation)) is True
    assert actions == [{"action": "mouse_scroll", "deltaX": 0, "deltaY": -2}]
    assert _run(runtime.abort("user_cancelled")) is True
    assert actions == [
        {"action": "mouse_scroll", "deltaX": 0, "deltaY": -2},
        {"action": "mouse_scroll", "deltaX": 0, "deltaY": 2},
    ]
    assert runtime.status == "rolled_back"


def test_runtime_action_failure_falls_back_to_normal_path() -> None:
    async def _act(_payload):
        return {"ok": False, "errorCode": "DESKTOP_OFFLINE"}

    runtime = VoiceIntentRuntime("u1", act=_act, clock=lambda: 10.0)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("鼠标移到右边", generation=generation)) is False
    assert runtime.status == "failed"
    resolution = _run(runtime.resolve_final("鼠标移到右边一点。"))
    assert resolution is not None
    assert resolution["reply"] is None
    assert resolution["metrics"]["status"] == "rolled_back"


def test_runtime_generation_and_seal_block_stale_partial_results() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act)
    old_generation = runtime.begin_utterance()
    runtime.seal_for_commit()
    assert _run(runtime.update_partial("鼠标移到右边", generation=old_generation)) is False
    assert actions == []
    # 新发言推进代号后,旧代号的迟到分片也不能再动鼠标
    new_generation = runtime.begin_utterance()
    assert new_generation != old_generation
    assert _run(runtime.update_partial("鼠标移到右边", generation=old_generation)) is False
    assert actions == []
