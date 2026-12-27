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
    _READ_TURN_READ_RE,
    _READ_TURN_WRITE_RE,
    AgentLoopV2,
    ToolCall,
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


def test_list_schedule_is_read_not_write() -> None:
    """`list_schedule` 名字带 schedule,但它是查询;旧正则误伤导致 32 回合长链 doom loop。"""
    loop = _loop("列一下我的日程。")
    assert loop._turn_is_read_only is True
    assert loop._readonly_turn_block(_tc("list_schedule")) is None


def test_schedule_task_is_still_blocked_on_read_only_turn() -> None:
    """真正写日程的工具仍要拦,不能因为修误伤把写面一起放掉。"""
    loop = _loop("列一下我的日程。")
    reason = loop._readonly_turn_block(_tc("schedule_task"))
    assert reason is not None
    assert "schedule_task" in reason


def test_publish_and_workbook_read_family_allowed() -> None:
    """发布/表格/待办/控制台的只读族不能被名字里的 publish/workbook 吓成写动作。"""
    loop = _loop("看看有哪些发布账号和表格范围,再看看待办和控制台。")
    assert loop._turn_is_read_only is True
    for name in (
        "list_publish_accounts",
        "get_publish_stats",
        "workbook_read_range",
        "workbook_open",
        "web_search",
        "file_search",
        "investigate_codebase",
        "publish_preflight",
        "hr_insurance_readiness",
        "todo_read",
        "browser_console_messages",
        "bg_task_status",
        "workflow_instance_status",
    ):
        assert loop._readonly_turn_block(_tc(name)) is None, name


def test_business_write_family_still_blocked() -> None:
    loop = _loop("看看这个会话里有什么。")
    assert loop._turn_is_read_only is True
    for name in ("send_to_session", "create_ticket", "write_file", "update_document"):
        assert loop._readonly_turn_block(_tc(name)) is not None, name


def test_web_search_is_non_mutating_in_readonly_turn() -> None:
    """2026-12-16:web_search 是规范名,旧表只登记了 search_web 导致联网查询被拦。"""
    from app.services.tool_approval_descriptor import is_mutating_tool

    assert is_mutating_tool("web_search") is False
    loop = _loop("帮我查一下今天长春的天气。")
    assert loop._turn_is_read_only is True
    assert loop._readonly_turn_block(_tc("web_search")) is None


def test_readonly_tool_plan_is_allowed_in_readonly_turn() -> None:
    """计划器整单只读步骤应放行(PTC 强切也只锁 run_tool_plan)。"""
    loop = _loop("帮我查一下今天长春的天气。")
    tc = ToolCall(
        id="c1",
        name="run_tool_plan",
        args={"steps": [{"id": "w1", "tool": "web_search", "arguments": {"query": "长春天气"}}]},
    )
    assert loop._readonly_turn_block(tc) is None


def test_write_step_inside_tool_plan_is_still_blocked() -> None:
    loop = _loop("帮我查一下今天长春的天气。")
    tc = ToolCall(
        id="c1",
        name="run_tool_plan",
        args={
            "steps": [
                {"id": "w1", "tool": "web_search", "arguments": {"query": "长春天气"}},
                {"id": "w2", "tool": "write_file", "arguments": {"path": "a.txt"}},
            ]
        },
    )
    reason = loop._readonly_turn_block(tc)
    assert reason is not None
    assert "run_tool_plan" in reason


def test_empty_or_unknown_tool_plan_is_blocked() -> None:
    loop = _loop("帮我查一下今天长春的天气。")
    assert loop._readonly_turn_block(
        ToolCall(id="c1", name="run_tool_plan", args={"steps": []})
    ) is not None
    assert loop._readonly_turn_block(
        ToolCall(
            id="c2",
            name="run_tool_plan",
            args={"steps": [{"tool": "mystery_action", "arguments": {}}]},
        )
    ) is not None

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
