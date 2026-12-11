# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""写操作幂等台账单测（2026-12-11）。

背景：企业多轮集 27 个场景里 4 例失败是同一张工单/同一封提醒被建了两遍。
判据刻意保守：只有“同一 run、同一工具、同一组规范化参数、第一次真的成功”
才回放；失败不缓存，跨 run 不缓存 —— 用户下一轮明确说“再建一张”是真实意图。
"""

from __future__ import annotations

from app.services.agent_loop_v2 import AgentLoopV2, ToolCall, ToolResult


def _loop() -> AgentLoopV2:
    loop = object.__new__(AgentLoopV2)
    loop._session_id = "s1"
    loop._tool_idempotency = {}
    loop._resumed_idempotency_keys = set()
    return loop


def _tc(name: str = "create_ticket", args: dict | None = None, call_id: str = "c1") -> ToolCall:
    return ToolCall(id=call_id, name=name, args=args or {})


def test_key_normalizes_argument_order() -> None:
    loop = _loop()
    a = loop._idempotency_key(_tc(args={"title": "A", "priority": 1}))
    b = loop._idempotency_key(_tc(args={"priority": 1, "title": "A"}))
    c = loop._idempotency_key(_tc(args={"title": "B", "priority": 1}))
    assert a is not None
    assert a == b
    assert a != c


def test_read_only_tool_has_no_key() -> None:
    loop = _loop()
    assert loop._idempotency_key(_tc(name="list_schedule")) is None
    assert loop._idempotency_key(_tc(name="read_file", args={"path": "a.md"})) is None


def test_success_is_cached_and_replayed_without_reexecution() -> None:
    loop = _loop()
    first = ToolResult(
        tool_call_id="c1",
        name="create_ticket",
        result={"ok": True, "ticket_id": "TKT-1"},
    )
    loop._remember_idempotent_result(_tc(call_id="c1"), first)

    replay = loop._replay_duplicate_write(_tc(call_id="c2"))
    assert replay is not None
    assert replay.tool_call_id == "c2"
    assert replay.result["duplicate_skipped"] is True
    assert replay.result["idempotency_replay_of"] == "c1"
    assert replay.result["ticket_id"] == "TKT-1"
    assert replay.duration_ms == 0.0


def test_business_failure_is_not_cached() -> None:
    loop = _loop()
    failed = ToolResult(
        tool_call_id="c1",
        name="create_ticket",
        result={"ok": False, "errorCode": "VALIDATION_FAILED"},
    )
    loop._remember_idempotent_result(_tc(call_id="c1"), failed)
    assert loop._replay_duplicate_write(_tc(call_id="c2")) is None


def test_transport_error_is_not_cached() -> None:
    loop = _loop()
    failed = ToolResult(
        tool_call_id="c1",
        name="schedule_event",
        result=None,
        error="timeout",
    )
    loop._remember_idempotent_result(_tc(name="schedule_event", call_id="c1"), failed)
    assert loop._replay_duplicate_write(_tc(name="schedule_event", call_id="c2")) is None


def test_different_args_do_not_replay() -> None:
    loop = _loop()
    first = ToolResult(
        tool_call_id="c1",
        name="create_ticket",
        result={"ok": True, "ticket_id": "TKT-1"},
    )
    loop._remember_idempotent_result(_tc(args={"title": "A"}, call_id="c1"), first)
    assert loop._replay_duplicate_write(_tc(args={"title": "B"}, call_id="c2")) is None


def test_resumed_key_blocks_replay_without_fake_business_result() -> None:
    loop = _loop()
    key = loop._idempotency_key(_tc(args={"title": "A"}))
    assert key
    loop._resumed_idempotency_keys = {key}

    replay = loop._replay_duplicate_write(_tc(call_id="c2", args={"title": "A"}))
    assert replay is not None
    assert replay.tool_call_id == "c2"
    assert replay.result["duplicate_skipped"] is True
    assert replay.result["resumed_previously_executed"] is True
    assert "核验" in replay.result["idempotency_note"]
    assert "ticket_id" not in replay.result
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
