# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""循环守卫:同一写工具以相同参数连续三次即阻断,读工具轮询不误伤。

守卫挂在 `GuardedToolPipeline`(生产工具执行管道)上,这些用例钉住四条边界:
写工具同参必拦、读工具轮询不拦、参数变化重开窗口、run_id 之间互不串账。
"""

from __future__ import annotations

import asyncio

from app.services.guarded_tool_pipeline import (
    ERROR_LOOP_DETECTED,
    STAGE_LOOP,
    GuardedToolPipeline,
)


def _call(pipeline: GuardedToolPipeline, tool_name: str, args: dict, calls: list, run_id: str = "run-1"):
    async def fn(payload):
        calls.append(dict(payload))
        return {"ok": True}

    return asyncio.run(pipeline.run(tool_name, args, fn=fn, run_id=run_id))


def test_third_identical_write_call_is_blocked() -> None:
    pipeline = GuardedToolPipeline()  # 默认档:循环守卫开
    calls: list[dict] = []
    first = _call(pipeline, "write_file", {"path": "a.txt", "content": "x"}, calls)
    second = _call(pipeline, "write_file", {"path": "a.txt", "content": "x"}, calls)
    third = _call(pipeline, "write_file", {"path": "a.txt", "content": "x"}, calls)

    assert first.ok and second.ok
    assert not third.ok
    assert [error.error_type for error in third.errors] == [ERROR_LOOP_DETECTED]
    assert third.errors[0].stage == STAGE_LOOP
    assert len(calls) == 2  # 第三次没有执行 fn


def test_read_tool_polling_is_not_blocked() -> None:
    pipeline = GuardedToolPipeline()
    calls: list[dict] = []
    for _ in range(6):
        assert _call(pipeline, "bg_task_status", {"task_id": "t1"}, calls).ok
    assert len(calls) == 6


def test_args_change_resets_loop_window() -> None:
    pipeline = GuardedToolPipeline()
    calls: list[dict] = []
    assert _call(pipeline, "send_team_message", {"text": "a"}, calls).ok
    assert _call(pipeline, "send_team_message", {"text": "b"}, calls).ok
    assert _call(pipeline, "send_team_message", {"text": "a"}, calls).ok


def test_run_id_isolation() -> None:
    pipeline = GuardedToolPipeline()
    calls: list[dict] = []
    assert _call(pipeline, "write_file", {"path": "a"}, calls, run_id="r1").ok
    assert _call(pipeline, "write_file", {"path": "a"}, calls, run_id="r2").ok
    assert _call(pipeline, "write_file", {"path": "a"}, calls, run_id="r3").ok


def test_switch_off_disables_guard() -> None:
    pipeline = GuardedToolPipeline(loop_guard_enabled=False)
    calls: list[dict] = []
    for _ in range(4):
        assert _call(pipeline, "write_file", {"path": "a"}, calls).ok
    assert len(calls) == 4


def test_custom_threshold() -> None:
    pipeline = GuardedToolPipeline(loop_threshold=2)
    calls: list[dict] = []
    assert _call(pipeline, "delete_file", {"path": "a"}, calls).ok
    second = _call(pipeline, "delete_file", {"path": "a"}, calls)
    assert not second.ok
    assert second.errors[0].error_type == ERROR_LOOP_DETECTED
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
