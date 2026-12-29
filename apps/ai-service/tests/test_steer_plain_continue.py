# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
"""2026-12-25:普通无工具回答流末引导续轮 —— 判定与注入助手契约。

覆盖:
1. `_has_inlineable_steer` 只看队首:guide 可续轮,control/空队列/无会话不放行;
2. `_inline_steers_now` 吸收队首连续 guide,追加 user 消息、回发 steer(injected) 帧并记 steer_applied;
3. control 及其后的 guide 原样留在队列,由流收口 dropped 路径处理(不破坏 G-815975 顺序语义)。
"""

from __future__ import annotations

from app.routers.llm import (
    _has_inlineable_steer,
    _inline_steers_now,
    _steer_consumed_at,
    _steer_sessions,
)


def _clean() -> None:
    _steer_sessions.clear()
    _steer_consumed_at.clear()


def test_has_inlineable_steer_only_checks_head() -> None:
    _clean()
    assert _has_inlineable_steer(None) is False
    assert _has_inlineable_steer("missing") is False
    _steer_sessions["s1"] = []
    assert _has_inlineable_steer("s1") is False
    _steer_sessions["s1"] = [{"text": "g", "queuedAt": "t1"}]
    assert _has_inlineable_steer("s1") is True
    _steer_sessions["s1"] = [{"text": "c", "kind": "control", "queuedAt": "t2"}]
    assert _has_inlineable_steer("s1") is False
    _clean()


def test_inline_steers_now_appends_messages_frames_and_stops_at_control() -> None:
    _clean()
    _steer_sessions["s2"] = [
        {"text": " 请用通俗语言 ", "queuedAt": "2026-12-25T08:00:00Z", "kind": "guide"},
        {"text": "再举一例", "queuedAt": "2026-12-25T08:00:01Z"},
        {"text": "切到设置轮", "queuedAt": "2026-12-25T08:00:02Z", "kind": "control"},
        {"text": "control 后面的 guide", "queuedAt": "2026-12-25T08:00:03Z"},
    ]
    messages = [{"role": "user", "content": "原问题"}, {"role": "assistant", "content": "第一段回答"}]
    steer_applied: list[dict[str, str]] = []

    frames, consumed = _inline_steers_now("s2", messages, "msg-1", steer_applied)

    assert consumed == 2
    assert [m["role"] for m in messages] == ["user", "assistant", "user", "user"]
    assert messages[2]["content"] == "请用通俗语言"
    assert messages[3]["content"] == "再举一例"
    assert steer_applied == [
        {"text": "请用通俗语言", "timestamp": "2026-12-25T08:00:00Z"},
        {"text": "再举一例", "timestamp": "2026-12-25T08:00:01Z"},
    ]
    assert len(frames) == 2
    assert all("event: steer" in f and '"phase": "injected"' in f for f in frames)
    assert all('"messageId": "msg-1"' in f for f in frames)
    # control 及其后的 guide 不得被提前吸收
    assert [i["text"] for i in _steer_sessions["s2"]] == ["切到设置轮", "control 后面的 guide"]
    assert _steer_consumed_at["s2"] == {"2026-12-25T08:00:00Z", "2026-12-25T08:00:01Z"}
    _clean()