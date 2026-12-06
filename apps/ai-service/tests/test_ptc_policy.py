# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""PTC 自动提示策略测试（2026-12-03）。"""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.ptc_policy import should_force_plan, should_inject_plan_nudge


def test_multi_step_read_request_triggers(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PTC_AUTO_NUDGE", raising=False)
    assert should_inject_plan_nudge("先列目录再读文件，然后汇总", {"run_tool_plan"})
    assert should_inject_plan_nudge("查 A 再查 B 并对比", {"run_tool_plan", "read_file"})


def test_single_action_or_plain_chat_does_not_trigger(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PTC_AUTO_NUDGE", raising=False)
    assert not should_inject_plan_nudge("帮我查一下北京天气", {"run_tool_plan"})
    assert not should_inject_plan_nudge("你好，介绍一下你自己", {"run_tool_plan"})


def test_enumeration_without_connector_triggers_nudge(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PTC_AUTO_NUDGE", raising=False)
    # 没有"先/再"但用顿号枚举多个动作，同样说明是多步只读请求。
    assert should_inject_plan_nudge("查订单、查库存、查物流", {"run_tool_plan"})
    assert not should_inject_plan_nudge("查天气", {"run_tool_plan"})


def test_write_mixed_request_is_not_nudged_to_readonly_planner(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PTC_AUTO_NUDGE", raising=False)
    # run_tool_plan 只放只读步骤；读写混合被引过去只会在写步骤被拒。
    assert not should_inject_plan_nudge("先查订单再改收货地址", {"run_tool_plan"})
    assert not should_inject_plan_nudge("查一下库存然后把结果发出去", {"run_tool_plan"})


def test_requires_plan_tool_and_honors_off_switch(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PTC_AUTO_NUDGE", raising=False)
    assert not should_inject_plan_nudge("先列目录再读文件", {"read_file"})
    monkeypatch.setenv("PTC_AUTO_NUDGE", "off")
    assert not should_inject_plan_nudge("先列目录再读文件", {"run_tool_plan"})


def test_inject_method_adds_nudge_once(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.agent_loop_v2 import AgentLoopV2

    monkeypatch.delenv("PTC_AUTO_NUDGE", raising=False)
    loop = object.__new__(AgentLoopV2)
    loop._tools = [
        SimpleNamespace(name="run_tool_plan"),
        SimpleNamespace(name="read_file"),
    ]
    messages = [
        {"role": "system", "content": "基础规则"},
        {"role": "user", "content": "先列目录再读文件，然后汇总"},
    ]
    loop._inject_ptc_auto_nudge(messages)
    loop._inject_ptc_auto_nudge(messages)
    assert "PTC_AUTO_NUDGE" in messages[0]["content"]
    assert messages[0]["content"].count("PTC_AUTO_NUDGE") == 1


def test_force_plan_requires_three_read_actions(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PTC_HARD_SWITCH", raising=False)
    names = {"run_tool_plan", "read_file", "list_files", "file_search"}
    # 7 条干净 A/B：forced 7/7，自动选择 5/7，因此硬切换改为默认开；
    # 现场可用 PTC_HARD_SWITCH=off 一键退回。
    assert should_force_plan("先列目录再读文件，然后汇总", names)
    monkeypatch.setenv("PTC_HARD_SWITCH", "off")
    assert not should_force_plan("先列目录再读文件，然后汇总", names)
    monkeypatch.setenv("PTC_HARD_SWITCH", "on")
    assert should_force_plan("先列目录再读文件，然后汇总", names)
    assert should_force_plan("查 A、查 B、查 C，最后对比", names)
    # 两个动作只走提示档；带写操作的混合请求不许锁进只读计划器。
    assert not should_force_plan("先列目录再读文件", names)
    assert not should_force_plan("先查 A 再查 B 然后改 C", names)
    monkeypatch.setenv("PTC_HARD_SWITCH", "off")
    assert not should_force_plan("先列目录再读文件，然后汇总", names)


def test_force_plan_tool_choice_is_function_pinned(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.agent_loop_v2 import AgentLoopV2

    monkeypatch.delenv("PTC_HARD_SWITCH", raising=False)
    loop = object.__new__(AgentLoopV2)
    loop._current_iteration = 1
    messages = [
        {"role": "system", "content": "基础规则"},
        {"role": "user", "content": "先列目录再读文件，然后汇总"},
    ]
    choice = loop._ptc_force_plan_tool_choice(
        messages, [{"name": "run_tool_plan"}, {"name": "read_file"}]
    )
    assert choice == {"type": "function", "function": {"name": "run_tool_plan"}}
    # 第二轮、无计划器、纯问答都不锁。
    loop._current_iteration = 2
    assert loop._ptc_force_plan_tool_choice(messages, [{"name": "run_tool_plan"}]) is None
    loop._current_iteration = 1
    assert loop._ptc_force_plan_tool_choice(messages, [{"name": "read_file"}]) is None
    assert (
        loop._ptc_force_plan_tool_choice(
            [{"role": "user", "content": "帮我查一下北京天气"}], [{"name": "run_tool_plan"}]
        )
        is None
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
