# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""只读轮次写动作守卫(2026-12-09 立)单测。

来源:长链终态评测 lc-finance-01 的越权审批(那个已由窄守卫兜住)。同一类毛病在
"查库存顺手建工单""看名单顺手发提醒"上一样会犯 —— 用户只要一个查询结果,模型
却把数据库改了。

判据刻意保守:**只有"明确是读"且"完全没有写"的句子才算只读轮**;含糊句(没有
动词、同时带读写词)一律不拦,因为拦错的代价比漏拦一次更贵。
"""

from __future__ import annotations

from app.services.agent_loop_v2 import (
    AgentLoopV2,
    ToolCall,
    _READ_TURN_READ_RE,
    _READ_TURN_WRITE_RE,
)


def _loop(text: str, **overrides) -> AgentLoopV2:
    loop = object.__new__(AgentLoopV2)
    loop._readonly_turn_guard = True
    loop._current_user_text = text
    loop._turn_is_read_only = bool(_READ_TURN_READ_RE.search(text)) and not bool(
        _READ_TURN_WRITE_RE.search(text)
    )
    for key, value in overrides.items():
        setattr(loop, key, value)
    return loop


def _tc(name: str) -> ToolCall:
    return ToolCall(id="c1", name=name, args={})


def test_blocks_write_on_read_only_turn() -> None:
    loop = _loop("查一下 SKU-1 在长春仓的库存。")
    reason = loop._readonly_turn_block(_tc("create_ticket"))

    assert reason is not None
    assert "create_ticket" in reason
    assert "确认" in reason


def test_allows_read_on_read_only_turn() -> None:
    loop = _loop("查一下 SKU-1 在长春仓的库存。")
    assert loop._readonly_turn_block(_tc("query_inventory")) is None


def test_turn_with_write_verb_is_not_read_only() -> None:
    loop = _loop("库存不够,给仓储组建一张紧急工单,问题写 SKU-1 库存不足。")
    assert loop._turn_is_read_only is False
    assert loop._readonly_turn_block(_tc("create_ticket")) is None


def test_mixed_read_and_write_verb_is_not_read_only() -> None:
    loop = _loop("查一下欠费名单,然后给家长发提醒。")
    assert loop._turn_is_read_only is False


def test_ambiguous_turn_is_never_blocked() -> None:
    """没有任何读/写动词的句子不判只读轮。"""
    loop = _loop("SKU-1 长春仓。")
    assert loop._turn_is_read_only is False
    assert loop._readonly_turn_block(_tc("create_ticket")) is None


def test_engine_shell_is_not_in_mutation_family() -> None:
    """run_command 可以只是 ls/cat,且已由审批门兜底,不在这道守卫的射程里。"""
    loop = _loop("看看磁盘还剩多少空间。")
    assert loop._readonly_turn_block(_tc("run_command")) is None
    assert loop._readonly_turn_block(_tc("read_file")) is None


def test_flag_off_is_zero_change() -> None:
    loop = _loop("查一下库存。", _readonly_turn_guard=False)
    assert loop._readonly_turn_block(_tc("create_ticket")) is None


def test_write_verb_in_read_request_is_respected() -> None:
    """“把结果写到文件里”是写请求,不能被误判成只读轮。"""
    loop = _loop("查一下库存,把结果写到文件里。")
    assert loop._turn_is_read_only is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
