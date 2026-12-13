# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""前置条件修复提示单测（2026-12-13）。

战场：BFCL 多轮集 `startEngine` 报"Brake pedal needs to be pressed"、
`send_message` 报"Sender not logged in"，模型原地重试同一调用不补前置动作。
"""
from __future__ import annotations

from dataclasses import dataclass

from app.services.precondition_repair import (
    build_precondition_nudge,
    error_text_of,
)


@dataclass
class _TD:
    description: str


TOOLS = {
    "startEngine": _TD("Start the engine. Requires the brake pedal pressed and doors locked."),
    "pressBrakePedal": _TD("Press the brake pedal with a given pedal position."),
    "lockDoors": _TD("Lock or unlock the doors of the car."),
    "send_message": _TD("Send a message to a recipient."),
    "authenticate_travel": _TD("Log in to the travel platform before searching trips."),
    "search_trips": _TD("Search available trips by origin and destination."),
}


def test_brake_error_suggests_press_brake_pedal() -> None:
    note, keys = build_precondition_nudge(
        [("startEngine", "Brake pedal needs to be pressed before starting")],
        TOOLS,
        already=set(),
    )
    assert note
    assert "pressBrakePedal" in note
    assert "不要原地重复" in note
    assert len(keys) == 1


def test_login_error_suggests_authentication() -> None:
    note, _ = build_precondition_nudge(
        [("send_message", "Sender not logged in")],
        TOOLS,
        already=set(),
    )
    assert note
    assert "authenticate_travel" in note


def test_same_error_only_nudges_once() -> None:
    note, keys = build_precondition_nudge(
        [("startEngine", "Brake pedal needs to be pressed")],
        TOOLS,
        already=set(),
    )
    again, _ = build_precondition_nudge(
        [("startEngine", "Brake pedal needs to be pressed")],
        TOOLS,
        already=set(keys),
    )
    assert note and again is None


def test_plain_error_without_precondition_cue_is_ignored() -> None:
    note, keys = build_precondition_nudge(
        [("search_trips", "internal server error 500")],
        TOOLS,
        already=set(),
    )
    assert note is None and keys == []


def test_error_text_from_official_output_string() -> None:
    assert (
        error_text_of({"ok": True, "output": '{"error": "Sender not logged in"}'})
        == "Sender not logged in"
    )
    assert error_text_of("plain text failure") == "plain text failure"
    assert error_text_of({"ok": True}) == ""
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
