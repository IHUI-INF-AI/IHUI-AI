# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P2-8 上下文编辑:工具结果按引用频次+年龄淘汰,占位符留摘要,原文可回捞。

钉住四件事:
1. 被后续 assistant 反复引用(≥ MICRO_COMPACT_REF_PROTECT_THRESHOLD)的旧工具结果
   不被回收;其余低引用旧结果照常回收;
2. 候选排序按 (引用频次升序, 年龄降序):引用少的先淘汰,同引用更老的先淘汰;
3. 有工具名的结果占位符附 tool/chars/excerpt 摘要,未命名结果保持历史常量原文;
4. 回收原文进 evicted_for_recall,执行器可异步写入 context_recall 向量库回捞。
"""

from __future__ import annotations

import asyncio
from typing import Any

from app.core.context_compaction import (
    MICRO_COMPACT_PLACEHOLDER,
    MICRO_COMPACT_REF_PROTECT_THRESHOLD,
    _count_result_references,
    _micro_placeholder,
    micro_compact_messages,
)


def _long(tag: str) -> str:
    return (tag + " alpha beta gamma delta ") * 80


def _msgs_named() -> list[dict[str, Any]]:
    """3 轮:round0 结果被后续 assistant 引用两次(热),round1 引用 0 次。"""
    return [
        {
            "role": "assistant",
            "content": "先读配置文件",
            "tool_calls": [
                {
                    "id": "c0",
                    "type": "function",
                    "function": {"name": "read_file", "arguments": '{"path":"config.ts"}'},
                }
            ],
        },
        {
            "role": "tool",
            "tool_call_id": "c0",
            "name": "read_file",
            "content": "CONFIG_TOKEN=3000 " + _long("cfg"),
        },
        {
            "role": "assistant",
            "content": "read_file 显示端口 3000,再看日志",
            "tool_calls": [
                {
                    "id": "c1",
                    "type": "function",
                    "function": {"name": "read_file", "arguments": '{"path":"app.log"}'},
                }
            ],
        },
        {
            "role": "tool",
            "tool_call_id": "c1",
            "name": "read_file",
            "content": "LOG_ONLY_9999 " + _long("log"),
        },
        {
            "role": "assistant",
            "content": "read_file 里端口是 3000,可以下结论",
        },
    ]


def test_referenced_result_is_protected_and_cold_one_evicted():
    msgs = _msgs_named()
    refs0 = _count_result_references(msgs, 1, "read_file", msgs[1]["content"])
    assert refs0 >= MICRO_COMPACT_REF_PROTECT_THRESHOLD
    out, info = micro_compact_messages(msgs, keep_recent_rounds=1, min_saved_tokens=50)
    assert info["compressed"] is True
    assert info["protected_referenced"] == 1
    assert info["tools_removed"] == 1
    # 热结果(round0)原样保留
    assert out[1] == msgs[1]
    # 冷结果(round1,引用 0 次)被回收
    assert out[3]["content"].startswith(MICRO_COMPACT_PLACEHOLDER)
    assert "tool=read_file" in out[3]["content"]
    assert "excerpt=" in out[3]["content"]
    # 原文进回捞清单,配对字段与 name 保留
    evicted = info["evicted_for_recall"]
    assert len(evicted) == 1
    assert evicted[0]["content"] == msgs[3]["content"]
    assert evicted[0]["tool_call_id"] == "c1"
    assert evicted[0]["name"] == "read_file"


def test_protect_flag_off_evicts_hot_result_too():
    msgs = _msgs_named()
    out, info = micro_compact_messages(
        msgs, keep_recent_rounds=1, min_saved_tokens=50, protect_referenced=False
    )
    assert info["protected_referenced"] == 0
    assert info["tools_removed"] == 2
    assert out[1]["content"].startswith(MICRO_COMPACT_PLACEHOLDER)
    assert len(info["evicted_for_recall"]) == 2
    # 低引用(0 次)的冷结果排在热结果之前
    assert info["evicted_for_recall"][0]["tool_call_id"] == "c1"
    assert info["evicted_for_recall"][1]["tool_call_id"] == "c0"


def test_same_ref_count_older_evicted_first():
    """引用同为 0 次时,更老的(round 更早)排在前面。"""
    msgs = [
        {"role": "assistant", "content": "轮0", "tool_calls": [
            {"id": "a", "type": "function", "function": {"name": "read_file", "arguments": "{}"}}
        ]},
        {"role": "tool", "tool_call_id": "a", "name": "read_file", "content": "OLD " + _long("a")},
        {"role": "assistant", "content": "轮1", "tool_calls": [
            {"id": "b", "type": "function", "function": {"name": "read_file", "arguments": "{}"}}
        ]},
        {"role": "tool", "tool_call_id": "b", "name": "read_file", "content": "NEW " + _long("b")},
        {"role": "assistant", "content": "轮2", "tool_calls": [
            {"id": "c", "type": "function", "function": {"name": "read_file", "arguments": "{}"}}
        ]},
        {"role": "tool", "tool_call_id": "c", "name": "read_file", "content": "TIP " + _long("c")},
    ]
    _out, info = micro_compact_messages(msgs, keep_recent_rounds=1)
    ids = [m["tool_call_id"] for m in info["evicted_for_recall"]]
    assert ids == ["a", "b"]


def test_placeholder_unnamed_keeps_legacy_constant():
    assert _micro_placeholder("", "x" * 500) == MICRO_COMPACT_PLACEHOLDER
    named = _micro_placeholder("read_file", "A" * 500)
    assert named.startswith(MICRO_COMPACT_PLACEHOLDER)
    assert "tool=read_file" in named and "chars=500" in named
    assert len(named) < len("A" * 500)


def test_schedule_micro_recall_snapshot_writes_evicted_with_owner(monkeypatch):
    """执行器写回 context_recall 时带 session/user;无 user_id 时 fail-closed 不写。"""
    from app.services import agent_loop_v2 as loop_mod
    from app.services import context_recall as recall_mod

    calls: list[dict[str, Any]] = []

    class _FakeRecall:
        async def snapshot_compacted(self, session_id, user_id, removed_messages, summary=None, reason="compaction"):
            calls.append(
                {
                    "session_id": session_id,
                    "user_id": user_id,
                    "removed": list(removed_messages),
                    "reason": reason,
                }
            )
            return len(removed_messages)

    monkeypatch.setattr(recall_mod, "context_recall", _FakeRecall())

    dummy = loop_mod.AgentLoopV2.__new__(loop_mod.AgentLoopV2)
    dummy._session_id = "sess-1"
    dummy._user_id = "user-1"
    dummy._pending_micro_recall = [
        {"role": "tool", "tool_call_id": "c1", "name": "read_file", "content": "FULL"}
    ]

    async def _run() -> None:
        dummy._schedule_micro_recall_snapshot()
        for _ in range(5):
            await asyncio.sleep(0)
            pending = getattr(dummy, "_micro_recall_tasks", set())
            if pending:
                await asyncio.gather(*list(pending))

    asyncio.run(_run())
    assert calls and calls[0]["session_id"] == "sess-1"
    assert calls[0]["user_id"] == "user-1"
    assert calls[0]["reason"] == "micro_tool_reclaim"
    assert calls[0]["removed"][0]["content"] == "FULL"

    # 无用户归属:放弃写入(fail-closed),不把工具输出写进无属主条目
    calls.clear()
    dummy2 = loop_mod.AgentLoopV2.__new__(loop_mod.AgentLoopV2)
    dummy2._session_id = "sess-2"
    dummy2._user_id = None
    dummy2._pending_micro_recall = [{"role": "tool", "content": "SECRET"}]

    async def _run2() -> None:
        dummy2._schedule_micro_recall_snapshot()
        await asyncio.sleep(0)

    asyncio.run(_run2())
    assert calls == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
