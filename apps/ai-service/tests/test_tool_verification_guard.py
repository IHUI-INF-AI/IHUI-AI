# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具回执终态校验测试(2026-12-11 立)。

覆盖:
1. 同一工具后续 pass 能清掉之前的 fail/suspect;
2. 没有后续 pass 时保留最后一条失败;
3. 主链端到端:write_file 回执 changed=false → 文字收尾 → 补一轮 → 真正写入 → 完成。
"""

from __future__ import annotations

import pytest

from app.services.tool_result_verifier import unresolved_verdicts


def test_unresolved_verdict_cleared_by_later_pass() -> None:
    events = [
        (1, "write_file", "suspect", "changed=false", "回读"),
        (2, "write_file", "pass", "", ""),
    ]
    assert unresolved_verdicts(events) == ()


def test_unresolved_verdict_keeps_last_failure() -> None:
    events = [
        (1, "write_file", "suspect", "changed=false", "回读"),
        (2, "write_file", "fail", "ok=false", "重试"),
    ]
    assert unresolved_verdicts(events) == (("write_file", "fail", "ok=false", "重试"),)


@pytest.mark.asyncio
async def test_loop_nudges_after_suspect_write() -> None:
    """changed=false 不能直接收尾；补一轮真正写入后才完成。"""
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    calls = {"llm": 0, "write": 0}

    async def write_file(args):
        calls["write"] += 1
        if calls["write"] == 1:
            return {"ok": True, "changed": False, "path": args.get("path")}
        return {"ok": True, "changed": True, "path": args.get("path")}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        if calls["llm"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c1",
                        "name": "write_file",
                        "args": {"path": "report.md", "content": "v1"},
                    }
                ],
            }
        if calls["llm"] == 2:
            return {"content": "报告已经写好了。"}
        if calls["llm"] == 3:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c2",
                        "name": "write_file",
                        "args": {"path": "report.md", "content": "v2"},
                    }
                ],
            }
        return {"content": "报告已写入并确认。"}

    tools = [
        ToolDefinition(
            name="write_file",
            description="写文件",
            parameters={
                "type": "object",
                "properties": {
                    "path": {"type": "string"},
                    "content": {"type": "string"},
                },
                "required": ["path", "content"],
                "additionalProperties": False,
            },
            executor=write_file,
        )
    ]
    loop = AgentLoopV2(
        mock_llm,
        tools,
        max_iterations=6,
        approval_enabled=False,
        user_id="00000000-0000-0000-0000-000000000001",
        user_role=1,
    )
    result = await loop.run([{"role": "user", "content": "把报告写到 report.md"}])

    assert result.success is True
    assert calls["write"] == 2, "changed=false 后必须真正重写一次"
    assert calls["llm"] >= 4, "suspect 回执后不能直接 completed"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
