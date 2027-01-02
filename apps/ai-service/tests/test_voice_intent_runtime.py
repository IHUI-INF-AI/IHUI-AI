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


def test_reversible_intent_window_relative_move_and_resize_only() -> None:
    full = voice_desktop_actions.reversible_desktop_intent("窗口往右移50像素")
    assert full is not None and full["kind"] == "window_move"
    assert (full["dx"], full["dy"], full["dw"], full["dh"]) == (50, 0, 0, 0)
    assert full["reply"] == "好了，把窗口往右移了50像素。"

    partial = voice_desktop_actions.reversible_desktop_intent("窗口往右", allow_partial=True)
    assert partial is not None and partial["kind"] == "window_move"
    assert partial["provisional"] is True and partial["dx"] == 80
    assert voice_desktop_actions.reversible_desktop_intent("窗口往右", allow_partial=False) is None

    resize = voice_desktop_actions.reversible_desktop_intent("窗口放大")
    assert resize is not None and resize["kind"] == "window_move"
    assert (resize["dw"], resize["dh"]) == (80, 80)
    assert resize["reply"] == "好了，把窗口放大了。"

    # 最小化/跨屏/关闭/复合点击/带改大小的贴边都不属于可精确反向抵消的动作
    for text in (
        "窗口最小化",
        "关闭窗口",
        "窗口往右点击",
        "窗口往右移50像素然后点击",
        "窗口贴左边然后点击",
        "窗口贴左边宽度500像素",
    ):
        assert voice_desktop_actions.reversible_desktop_intent(text, allow_partial=True) is None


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


def test_runtime_window_translation_speculates_and_commits_without_duplicate() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, clock=lambda: 10.0)
    generation = runtime.begin_utterance()
    runtime.note_voiced(11.0)
    assert _run(runtime.update_partial("窗口往右", generation=generation)) is True
    assert actions == [{"action": "move_window", "dx": 80}]
    resolution = _run(runtime.resolve_final("窗口往右挪一点。"))
    assert resolution is not None
    assert resolution["reply"] == "好了，把窗口往右挪了一点。"
    assert resolution["metrics"]["status"] == "committed"
    assert resolution["metrics"]["kind"] == "window_move"
    assert resolution["metrics"]["appliedDx"] == 80
    assert actions == [{"action": "move_window", "dx": 80}]


def test_runtime_window_partial_refines_translation_delta() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, clock=lambda: 10.0)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口往右", generation=generation)) is True
    assert _run(runtime.update_partial("窗口往右移50像素", generation=generation)) is True
    assert actions == [
        {"action": "move_window", "dx": 80},
        {"action": "move_window", "dx": -30},
    ]
    resolution = _run(runtime.resolve_final("窗口往右移50像素"))
    assert resolution is not None
    assert resolution["reply"] == "好了，把窗口往右移了50像素。"
    assert resolution["metrics"]["appliedDx"] == 50
    assert len(actions) == 2


def test_runtime_window_rollback_restores_absolute_origin_bounds() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    async def _observe():
        return [100, 200, 800, 600]

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口往右", generation=generation)) is True
    assert actions == [{"action": "move_window", "dx": 80}]
    assert _run(runtime.abort("mismatch")) is True
    assert actions == [
        {"action": "move_window", "dx": 80},
        {"action": "move_window", "x": 100, "y": 200, "width": 800, "height": 600},
    ]
    assert runtime.status == "rolled_back"


def test_runtime_window_resize_abort_and_mismatch_roll_back() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, clock=lambda: 10.0)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口放大", generation=generation)) is True
    assert actions == [{"action": "move_window", "dw": 80, "dh": 80}]
    assert _run(runtime.abort("cancelled")) is True
    assert actions == [
        {"action": "move_window", "dw": 80, "dh": 80},
        {"action": "move_window", "dw": -80, "dh": -80},
    ]

    actions.clear()
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口变宽50像素", generation=generation)) is True
    assert actions == [{"action": "move_window", "dw": 50}]
    resolution = _run(runtime.resolve_final("你好"))
    assert resolution is not None and resolution["reply"] is None
    assert resolution["metrics"]["status"] == "rolled_back"
    assert actions == [
        {"action": "move_window", "dw": 50},
        {"action": "move_window", "dw": -50},
    ]


def test_runtime_matches_final_text_only_exact_full_match() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act)
    generation = runtime.begin_utterance()
    assert runtime.matches_final_text("鼠标往右挪一点") is False
    assert _run(runtime.update_partial("鼠标往右", generation=generation)) is True
    assert runtime.matches_final_text("鼠标往右挪一点。") is True
    assert runtime.matches_final_text("鼠标往右移50像素") is False
    assert runtime.matches_final_text("鼠标往右") is False
    assert runtime.matches_final_text("你好") is False


def test_runtime_verified_final_text_tracks_full_match_and_invalidates_on_change() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("鼠标往右", generation=generation)) is True
    assert runtime.has_verified_final_text is False
    # 先行后继续探测到完整句(与当前目标一致)→ 记住候选,静音后可免预转写直接提交
    assert _run(runtime.update_partial("鼠标往右挪一点。", generation=generation)) is True
    assert runtime.has_verified_final_text is True
    assert runtime.verified_final_text == "鼠标往右挪一点。"
    # 用户停顿后又继续说话时清掉过期候选
    runtime.clear_verified_final_text()
    assert runtime.has_verified_final_text is False
    # 目标数量被修正(80→50)时旧候选作废,并以新完整句为准
    assert _run(runtime.update_partial("鼠标往右", generation=generation)) is True
    assert runtime.has_verified_final_text is False
    assert _run(runtime.update_partial("鼠标往右移50像素", generation=generation)) is True
    assert runtime.has_verified_final_text is True
    assert runtime.verified_final_text == "鼠标往右移50像素"


def test_runtime_rollback_retries_once_on_transient_failure() -> None:
    state = {"failed_negative": 0}

    async def _act(payload):
        actions.append(payload)
        if payload.get("x", 0) < 0 and state["failed_negative"] == 0:
            state["failed_negative"] += 1
            return {"ok": False, "errorCode": "TRANSIENT"}
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, clock=lambda: 10.0)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("鼠标移到右边", generation=generation)) is True
    resolution = _run(runtime.resolve_final("你好"))
    assert resolution is not None
    assert resolution["metrics"]["status"] == "rolled_back"
    assert actions == [
        {"action": "mouse_move", "x": 80, "y": 0, "absolute": False},
        {"action": "mouse_move", "x": -80, "y": 0, "absolute": False},
        {"action": "mouse_move", "x": -80, "y": 0, "absolute": False},
    ]
    phases = [event["phase"] for event in resolution["metrics"]["events"]]
    assert phases == ["speculative", "rollback", "discard"]


def test_runtime_resolve_after_abort_does_not_reexecute() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("鼠标移到右边", generation=generation)) is True
    assert _run(runtime.abort("connection_closed")) is True
    assert _run(runtime.resolve_final("鼠标移到右边一点。")) is None
    assert actions == [
        {"action": "mouse_move", "x": 80, "y": 0, "absolute": False},
        {"action": "mouse_move", "x": -80, "y": 0, "absolute": False},
    ]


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


def test_reversible_intent_yi_dian_fuzzy_phrase_is_not_one_pixel() -> None:
    """口语“往右一点/向右一点”的“一点”是模糊量,不能把“一”当成 1 像素。"""
    for text, expected in (
        ("鼠标往右一点。", (80, 0)),
        ("鼠标往左一点。", (-80, 0)),
        ("鼠标往上一点。", (0, -80)),
        ("鼠标往下一点。", (0, 80)),
        ("鼠标向右一点", (80, 0)),
        ("鼠标往右边一点。", (80, 0)),
        ("把鼠标往右一点", (80, 0)),
    ):
        parsed = voice_desktop_actions.reversible_desktop_intent(text)
        assert parsed is not None and parsed["kind"] == "mouse_move", text
        assert (parsed["dx"], parsed["dy"]) == expected, (text, parsed)
        assert parsed["explicit"] is False, (text, parsed)
    for text, expected in (("窗口往右一点。", 80), ("窗口往左一点。", -80)):
        parsed = voice_desktop_actions.reversible_desktop_intent(text)
        assert parsed is not None and parsed["kind"] == "window_move", text
        assert (parsed["dx"], parsed["dy"], parsed["dw"], parsed["dh"]) == (expected, 0, 0, 0), text
    # 明确数量仍然按真实像素数走
    explicit = voice_desktop_actions.reversible_desktop_intent("鼠标往右移50像素")
    assert explicit is not None and explicit["explicit"] is True and explicit["dx"] == 50
    explicit_one = voice_desktop_actions.reversible_desktop_intent("鼠标往右移1像素")
    assert explicit_one is not None and explicit_one["explicit"] is True and explicit_one["dx"] == 1


def test_runtime_mouse_rollback_restores_captured_absolute_cursor() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    async def _observe():
        return {
            "window": {"bounds": [100, 100, 800, 600], "maximized": False},
            "cursorX": 1900,
            "cursorY": 520,
        }

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("鼠标往右", generation=generation)) is True
    assert actions == [{"action": "mouse_move", "x": 80, "y": 0, "absolute": False}]
    resolution = _run(runtime.resolve_final("你好"))
    assert resolution is not None and resolution["reply"] is None
    assert resolution["metrics"]["status"] == "rolled_back"
    assert actions == [
        {"action": "mouse_move", "x": 80, "y": 0, "absolute": False},
        {"action": "mouse_move", "x": 1900, "y": 520, "absolute": True},
    ]
    rollback_event = next(e for e in resolution["metrics"]["events"] if e["phase"] == "rollback")
    assert rollback_event["absolute"] == {"x": 1900, "y": 520}


def test_runtime_window_maximized_refuses_speculation() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    async def _observe():
        return {"window": {"bounds": [0, 0, 1920, 1080], "maximized": True}}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口往右", generation=generation)) is False
    assert actions == [], "最大化窗口不发起投机移动,交回最终原链路"
    assert runtime.status == "idle"
    resolution = _run(runtime.resolve_final("窗口往右挪一点。"))
    assert resolution is None and actions == []


def test_reversible_intent_window_maximize_and_restore_phrases() -> None:
    for text in ("窗口最大化", "把窗口最大化", "将当前窗口最大化", "最大化窗口", "窗口最大化吧"):
        parsed = voice_desktop_actions.reversible_desktop_intent(text)
        assert parsed is not None and parsed["kind"] == "window_maximize", text
        assert parsed["maximized"] is True and parsed["provisional"] is False, text
        assert parsed["reply"] == "好了，把窗口最大化了。", text
    for text in ("窗口还原", "还原窗口", "把窗口恢复", "窗口取消最大化", "退出最大化"):
        parsed = voice_desktop_actions.reversible_desktop_intent(text)
        assert parsed is not None and parsed["kind"] == "window_maximize", text
        assert parsed["maximized"] is False and parsed["provisional"] is False, text
        assert parsed["reply"] == "好了，把窗口还原了。", text
    prefix = voice_desktop_actions.reversible_desktop_intent("窗口最大", allow_partial=True)
    assert prefix is not None and prefix["kind"] == "window_maximize"
    assert prefix["provisional"] is True and prefix["maximized"] is True
    assert voice_desktop_actions.reversible_desktop_intent("窗口最大", allow_partial=False) is None
    for text in ("窗口最大化然后点击", "窗口最小化", "最大化什么", "窗口最大了", "最大"):
        assert voice_desktop_actions.reversible_desktop_intent(text, allow_partial=True) is None, text


def test_runtime_window_maximize_speculates_commits_and_noops_when_already_max() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    async def _observe():
        return {"window": {"bounds": [100, 100, 800, 600], "maximized": False}}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口最大化", generation=generation)) is True
    assert actions == [{"action": "maximize_window"}]
    resolution = _run(runtime.resolve_final("窗口最大化。"))
    assert resolution is not None and resolution["reply"] == "好了，把窗口最大化了。"
    assert resolution["metrics"]["status"] == "committed"
    assert actions == [{"action": "maximize_window"}]

    # 已经最大化的窗口再收到最大化:不重复发动作,但可正常提交回执
    async def _observe_max():
        return {"window": {"bounds": [0, 0, 1920, 1080], "maximized": True}}

    actions2: list[dict] = []

    async def _act2(payload):
        actions2.append(payload)
        return {"ok": True}

    runtime2 = VoiceIntentRuntime("u1", act=_act2, observe_window=_observe_max)
    generation = runtime2.begin_utterance()
    assert _run(runtime2.update_partial("窗口最大化", generation=generation)) is True
    assert actions2 == []
    resolution = _run(runtime2.resolve_final("窗口最大化。"))
    assert resolution is not None and resolution["metrics"]["status"] == "committed"
    assert actions2 == []


def test_runtime_window_maximize_mismatch_restores_original_state() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    async def _observe_normal():
        return {"window": {"bounds": [100, 100, 800, 600], "maximized": False}}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe_normal)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口最大", generation=generation)) is True
    assert actions == [{"action": "maximize_window"}]
    resolution = _run(runtime.resolve_final("你好"))
    assert resolution is not None and resolution["reply"] is None
    assert resolution["metrics"]["status"] == "rolled_back"
    assert actions == [
        {"action": "maximize_window"},
        {"action": "restore_window"},
    ]
    rollback_event = next(e for e in resolution["metrics"]["events"] if e["phase"] == "rollback")
    assert rollback_event["state"] == 0

    # 原来已最大化,口令“窗口还原”先行 restore,最终不匹配时必须重新最大化
    async def _observe_max():
        return {"window": {"bounds": [0, 0, 1920, 1080], "maximized": True}}

    actions2: list[dict] = []

    async def _act2(payload):
        actions2.append(payload)
        return {"ok": True}

    runtime2 = VoiceIntentRuntime("u1", act=_act2, observe_window=_observe_max)
    generation = runtime2.begin_utterance()
    assert _run(runtime2.update_partial("窗口还原", generation=generation)) is True
    assert actions2 == [{"action": "restore_window"}]
    resolution = _run(runtime2.resolve_final("你好"))
    assert resolution is not None and resolution["metrics"]["status"] == "rolled_back"
    assert actions2 == [
        {"action": "restore_window"},
        {"action": "maximize_window"},
    ]


def test_runtime_window_maximize_refuses_without_maximized_state() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    async def _observe_legacy():
        return {"window": {"bounds": [100, 100, 800, 600]}}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe_legacy)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口最大化", generation=generation)) is False
    assert actions == []
    assert runtime.status == "idle"


def test_reversible_intent_window_place_phrases() -> None:
    for text, anchor, center, reply in (
        ("窗口贴左边", "left", False, "好了，把窗口靠左了。"),
        ("窗口靠右", "right", False, "好了，把窗口靠右了。"),
        ("窗口移到左边", "left", False, "好了，把窗口靠左了。"),
        ("窗口贴左上角", "top-left", False, "好了，把窗口贴到屏幕左上角了。"),
        ("窗口居中", "", True, "好了，把窗口居中了。"),
        ("窗口放中间", "", True, "好了，把窗口居中了。"),
    ):
        parsed = voice_desktop_actions.reversible_desktop_intent(text)
        assert parsed is not None and parsed["kind"] == "window_place", text
        assert parsed["anchor"] == anchor and parsed["center"] is center, (text, parsed)
        assert parsed["reply"] == reply, text


def test_runtime_window_place_speculates_commits_and_rolls_back_absolute() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    async def _observe():
        return {"window": {"bounds": [120, 80, 900, 650], "maximized": False}}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口靠左", generation=generation)) is True
    assert actions == [{"action": "move_window", "anchor": "left"}]
    resolution = _run(runtime.resolve_final("窗口靠左。"))
    assert resolution is not None and resolution["reply"] == "好了，把窗口靠左了。"
    assert resolution["metrics"]["status"] == "committed"
    assert actions == [{"action": "move_window", "anchor": "left"}]

    actions2: list[dict] = []

    async def _act2(payload):
        actions2.append(payload)
        return {"ok": True}

    runtime2 = VoiceIntentRuntime("u1", act=_act2, observe_window=_observe)
    generation = runtime2.begin_utterance()
    assert _run(runtime2.update_partial("窗口居中", generation=generation)) is True
    assert actions2 == [{"action": "move_window", "center": True}]
    resolution = _run(runtime2.resolve_final("你好"))
    assert resolution is not None and resolution["reply"] is None
    assert resolution["metrics"]["status"] == "rolled_back"
    assert actions2 == [
        {"action": "move_window", "center": True},
        {"action": "move_window", "x": 120, "y": 80, "width": 900, "height": 650},
    ]


def test_runtime_window_place_refuses_maximized_or_legacy_window() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []

    async def _observe_max():
        return {"window": {"bounds": [0, 0, 1920, 1080], "maximized": True}}

    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe_max)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口靠左", generation=generation)) is False
    assert actions == []

    async def _observe_legacy():
        return {"window": {"bounds": [100, 100, 800, 600]}}

    runtime2 = VoiceIntentRuntime("u1", act=_act, observe_window=_observe_legacy)
    generation = runtime2.begin_utterance()
    assert _run(runtime2.update_partial("窗口居中", generation=generation)) is False
    assert actions == []


def test_reversible_intent_window_topmost_phrases() -> None:
    for text in ("窗口置顶", "把窗口置顶", "置顶窗口", "当前窗口置顶", "窗口置顶吧"):
        parsed = voice_desktop_actions.reversible_desktop_intent(text)
        assert parsed is not None and parsed["kind"] == "window_topmost", text
        assert parsed["topmost"] is True and parsed["provisional"] is False, text
        assert parsed["reply"] == "好了，把窗口置顶了。", text
    for text in ("取消置顶", "取消窗口置顶", "窗口取消置顶", "把窗口取消置顶"):
        parsed = voice_desktop_actions.reversible_desktop_intent(text)
        assert parsed is not None and parsed["kind"] == "window_topmost", text
        assert parsed["topmost"] is False and parsed["provisional"] is False, text
        assert parsed["reply"] == "好了，取消窗口置顶了。", text
    for text in ("窗口置顶然后点击", "窗口最小化", "窗口取消", "关闭窗口"):
        assert voice_desktop_actions.reversible_desktop_intent(text, allow_partial=True) is None, text


def test_runtime_window_topmost_speculates_commits_and_rolls_back_state() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    async def _observe_off():
        return {"window": {"bounds": [100, 100, 800, 600], "topmost": False}}

    actions: list[dict] = []
    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe_off)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口置顶", generation=generation)) is True
    assert actions == [{"action": "topmost_window", "enabled": True}]
    resolution = _run(runtime.resolve_final("窗口置顶。"))
    assert resolution is not None and resolution["reply"] == "好了，把窗口置顶了。"
    assert resolution["metrics"]["status"] == "committed"
    assert actions == [{"action": "topmost_window", "enabled": True}]

    actions2: list[dict] = []

    async def _act2(payload):
        actions2.append(payload)
        return {"ok": True}

    runtime2 = VoiceIntentRuntime("u1", act=_act2, observe_window=_observe_off)
    generation = runtime2.begin_utterance()
    assert _run(runtime2.update_partial("窗口置顶", generation=generation)) is True
    assert actions2 == [{"action": "topmost_window", "enabled": True}]
    resolution = _run(runtime2.resolve_final("你好"))
    assert resolution is not None and resolution["reply"] is None
    assert resolution["metrics"]["status"] == "rolled_back"
    assert actions2 == [
        {"action": "topmost_window", "enabled": True},
        {"action": "topmost_window", "enabled": False},
    ]

    async def _observe_on():
        return {"window": {"bounds": [100, 100, 800, 600], "topmost": True}}

    actions3: list[dict] = []

    async def _act3(payload):
        actions3.append(payload)
        return {"ok": True}

    runtime3 = VoiceIntentRuntime("u1", act=_act3, observe_window=_observe_on)
    generation = runtime3.begin_utterance()
    assert _run(runtime3.update_partial("取消置顶", generation=generation)) is True
    assert actions3 == [{"action": "topmost_window", "enabled": False}]
    resolution = _run(runtime3.resolve_final("取消置顶。"))
    assert resolution is not None and resolution["metrics"]["status"] == "committed"
    assert actions3 == [{"action": "topmost_window", "enabled": False}]


def test_runtime_window_topmost_refuses_without_state_or_bounds() -> None:
    async def _act(payload):
        actions.append(payload)
        return {"ok": True}

    actions: list[dict] = []

    async def _observe_legacy():
        return {"window": {"bounds": [100, 100, 800, 600], "maximized": False}}

    runtime = VoiceIntentRuntime("u1", act=_act, observe_window=_observe_legacy)
    generation = runtime.begin_utterance()
    assert _run(runtime.update_partial("窗口置顶", generation=generation)) is False
    assert actions == []

    async def _observe_no_bounds():
        return {"window": {"topmost": False}}

    runtime2 = VoiceIntentRuntime("u1", act=_act, observe_window=_observe_no_bounds)
    generation = runtime2.begin_utterance()
    assert _run(runtime2.update_partial("窗口置顶", generation=generation)) is False
    assert actions == []
