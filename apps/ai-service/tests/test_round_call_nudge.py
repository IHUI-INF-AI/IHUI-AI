# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


"""单轮调用数收敛提示(2026-12-15,BFCL over_call 57.6% 的对症提示层)。

在 agent_loop_v2 工具结果入史之后追加一条 developer 片段一次,语义是
「核对每个动作是否都必需」,不改执行、不入账、不进续跑回执。
"""

from __future__ import annotations

import pytest

from app.services.agent_loop_v2 import AgentLoopV2


def _make_loop():
    async def _fake_llm(messages, tools, **kwargs):
        return {"content": "ok", "tool_calls": None}

    return AgentLoopV2(
        _fake_llm,
        [],
        enable_checkpoint=False,
        checkpoint_manager=object(),
        session_id="sess-round-nudge",
    )


def test_no_nudge_below_threshold():
    loop = _make_loop()
    msgs: list[dict] = []
    loop._nudge_round_call_count([object()] * 3, msgs)
    assert msgs == []


def test_nudge_at_threshold():
    loop = _make_loop()
    msgs: list[dict] = []
    loop._nudge_round_call_count([object()] * 4, msgs)
    assert len(msgs) == 1
    assert msgs[0]["role"] == "developer"
    text = msgs[0]["content"][0]["text"]
    assert "4 个工具调用" in text
    assert "<round_actions>" in text


def test_nudge_over_threshold_reports_real_count():
    loop = _make_loop()
    msgs: list[dict] = []
    loop._nudge_round_call_count([object()] * 7, msgs)
    assert len(msgs) == 1
    assert "7 个工具调用" in msgs[0]["content"][0]["text"]


def test_no_nudge_empty_calls():
    loop = _make_loop()
    msgs: list[dict] = []
    loop._nudge_round_call_count([], msgs)
    assert msgs == []
