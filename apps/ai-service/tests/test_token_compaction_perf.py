# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""token_compaction RTK 性能回归锁(2026-12-16)。

背景:旧 `_find_repeated_substrings` 逐字符向两端扩展,重复结构长文本退化为 O(n^2),
8805/8814 实例在记忆提炼等长上下文调用里被单次压缩阻塞事件循环 5 分钟以上,
连带同实例所有并发请求超时。本文件钉住:
1. 15 万字符重复结构文本的重复查找必须远小于 2s(旧实现分钟级);
2. RTK_CAVEMAN 整体压缩保持高压缩率且耗时有界;
3. `_apply_token_compaction` 把同步压缩放到工作线程,不阻塞事件循环。
"""

from __future__ import annotations

import asyncio
import json
import time
from typing import Any

import pytest

from app.core.config import settings
from app.core.llm_gateway import LLMGateway
from app.services.token_compaction import (
    MIN_RTK_CHARS,
    MSG_SEPARATOR,
    CompactionResult,
    CompactionStrategy,
    _extract_content_text,
    _find_repeated_substrings,
    token_compactor,
)


def _build_repetitive_messages(n_messages: int = 40) -> list[dict[str, Any]]:
    schema = json.dumps(
        {
            "name": "manage_workspace",
            "description": "工作区管理工具:列出、搜索、读取、写入项目文件",
            "parameters": {
                "type": "object",
                "properties": {
                    f"field_{i}": {
                        "type": "string",
                        "description": f"字段{i}的说明文本,用于测试重复结构的压缩表现",
                    }
                    for i in range(40)
                },
                "required": ["field_0", "field_1"],
            },
        },
        ensure_ascii=False,
    )
    msgs: list[dict[str, Any]] = []
    for i in range(n_messages):
        msgs.append(
            {
                "role": "system" if i == 0 else "assistant",
                "content": schema
                + f"\n\n第{i}轮回答:"
                + ("这是普通的中文回复内容,包含一些细节说明。" * 30),
            }
        )
    msgs.append({"role": "user", "content": "请帮我完成最后总结。"})
    return msgs


def test_find_repeated_substrings_large_repetitive_text_bounded() -> None:
    msgs = _build_repetitive_messages()
    text = MSG_SEPARATOR.join(
        _extract_content_text(m.get("content", "")) for m in msgs
    )
    assert len(text) > 120_000
    t0 = time.perf_counter()
    result = _find_repeated_substrings(text, min_len=MIN_RTK_CHARS)
    elapsed = time.perf_counter() - t0
    assert result, "重复的 schema 必须能被找到"
    assert len(result[0]) >= 3000
    assert elapsed < 2.0, f"重复子串查找耗时 {elapsed:.2f}s,疑似退化为 O(n^2)"


def test_compact_messages_rtk_caveman_bounded_and_effective() -> None:
    msgs = _build_repetitive_messages()
    t0 = time.perf_counter()
    res = token_compactor.compact_messages(
        msgs, strategy=CompactionStrategy.RTK_CAVEMAN, keep_recent=6
    )
    elapsed = time.perf_counter() - t0
    assert elapsed < 5.0, f"RTK_CAVEMAN 整体压缩耗时 {elapsed:.2f}s,阻塞风险"
    assert res.compression_ratio > 0.8
    assert res.compressed_tokens < res.original_tokens


async def test_apply_token_compaction_offloads_to_worker_thread(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "token_compaction_enabled", True)
    monkeypatch.setattr(settings, "token_compaction_min_tokens", 1)
    monkeypatch.setattr(LLMGateway, "_is_stub_mode", staticmethod(lambda: False))
    calls: list[str] = []

    def fake_compact(messages: list[dict[str, Any]], **kwargs: Any) -> CompactionResult:
        calls.append(str(kwargs.get("strategy")))
        time.sleep(0.3)  # 模拟同步 CPU 压缩
        return CompactionResult(
            original_tokens=100,
            compressed_tokens=50,
            compression_ratio=0.5,
            strategy=CompactionStrategy.RTK_CAVEMAN,
            rtk_map={},
            compressed_messages=[dict(m) for m in messages],
        )

    monkeypatch.setattr(token_compactor, "compact_messages", fake_compact)

    ticks = 0

    async def ticker(stop: asyncio.Event) -> None:
        nonlocal ticks
        while not stop.is_set():
            ticks += 1
            await asyncio.sleep(0.02)

    stop = asyncio.Event()
    task = asyncio.create_task(ticker(stop))
    gw = LLMGateway()
    messages = [{"role": "user", "content": "hello world " * 400}]
    out, info = await gw._apply_token_compaction(messages, "test-model")
    stop.set()
    await task

    assert calls, "压缩必须被调用"
    assert info is not None and info["strategy"] == "rtk_caveman"
    assert out
    # 若同步执行会占住事件循环 0.3s,ticks 最多 1;放到线程后 ticker 应能跑多轮
    assert ticks >= 5, f"事件循环被压缩阻塞(ticks={ticks})"
