# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""C01 接线测试：直接打 `_gather_tools_readonly_gated`，绕开审批与 LLM。

判据层已在 test_tool_scheduler.py 钉死；这里验证"接线没接反"——
无冲突的读真的能在写还在跑时开工，同文件读真的会等，全局写真的锁住全批。
用 `object.__new__` 造裸实例，只替换 `_execute_single`，不碰真实工具。
"""

from __future__ import annotations

import asyncio
import time

import pytest

from app.services.agent_loop_v2 import AgentLoopV2, ToolCall


def _calls(*items: tuple[str, dict]) -> list[ToolCall]:
    return [ToolCall(id=f"c{i}", name=name, args=args) for i, (name, args) in enumerate(items)]


def _bare_loop(spans: dict[str, list[float]], delays: dict[str, float]) -> AgentLoopV2:
    loop = object.__new__(AgentLoopV2)

    async def fake_execute(tc: ToolCall):
        spans.setdefault(tc.name, []).append(time.monotonic())
        await asyncio.sleep(delays.get(tc.name, 0.05))
        spans[tc.name].append(time.monotonic())
        return {"ok": True, "tool": tc.name}

    loop._execute_single = fake_execute  # type: ignore[method-assign]
    return loop


@pytest.mark.asyncio
async def test_disjoint_read_starts_before_write_finishes() -> None:
    spans: dict[str, list[float]] = {}
    loop = _bare_loop(spans, {"write_file": 0.15, "read_file": 0.05})
    await loop._gather_tools_readonly_gated(
        _calls(
            ("write_file", {"path": "src/a.ts", "content": "x"}),
            ("read_file", {"path": "src/b.ts"}),
        )
    )
    write_start, write_end = spans["write_file"]
    read_start = spans["read_file"][0]
    assert read_start >= write_start
    assert read_start < write_end, "无冲突的读被写堵住了，依赖调度没接上"


@pytest.mark.asyncio
async def test_same_file_read_waits_for_write() -> None:
    spans: dict[str, list[float]] = {}
    loop = _bare_loop(spans, {"write_file": 0.15, "read_file": 0.05})
    await loop._gather_tools_readonly_gated(
        _calls(
            ("write_file", {"path": "src/a.ts", "content": "x"}),
            ("read_file", {"path": "src/a.ts"}),
        )
    )
    write_end = spans["write_file"][1]
    read_start = spans["read_file"][0]
    assert read_start >= write_end, "同文件读在写中途开工了，资源冲突判据失效"


@pytest.mark.asyncio
async def test_global_write_blocks_read() -> None:
    spans: dict[str, list[float]] = {}
    loop = _bare_loop(spans, {"run_command": 0.15, "read_file": 0.05})
    await loop._gather_tools_readonly_gated(
        _calls(
            ("run_command", {"command": "pnpm build"}),
            ("read_file", {"path": "src/b.ts"}),
        )
    )
    command_end = spans["run_command"][1]
    read_start = spans["read_file"][0]
    assert read_start >= command_end, "无资源键的写被当成可并行，全局写锁失效"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
