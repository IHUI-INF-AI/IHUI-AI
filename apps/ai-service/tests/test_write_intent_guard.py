# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""写意图收尾守卫的判据与挂点(2026-12-04)。

病例:agnes 5 题 0/5,每题都能发工具、都读了文件,但没有一次 file_edit,
workdir 与 fixture 逐字节相同。多动作守卫只认"先…再…",管不到这种
"一次写操作都没有"的收尾。本测试钉三件事:

1. `is_write_intent_goal` 只认命令式写任务,问"怎么改"不算;
2. `tool_names_of` 兼容 function 包裹与扁平两种 schema 形态;
3. `_maybe_write_intent_nudge` 的四个条件与两次上限(轻量实例,不跑真循环)。
"""

from __future__ import annotations

from app.services.agent_loop_v2 import AgentLoopV2
from app.services.multi_action_guard import (
    build_write_intent_nudge,
    is_write_intent_goal,
    tool_names_of,
)


def test_write_intent_goal_positive():
    assert is_write_intent_goal("帮我修复 tests/test_calc.py 的除零错误")
    assert is_write_intent_goal("修复 tests/test_calc.py 的除零错误")
    assert is_write_intent_goal("把 divide 函数改成能处理 0 的函数")
    assert is_write_intent_goal("implement retry in client.py")
    assert is_write_intent_goal("请把 publish.py 的 import 排序改一下")


def test_write_intent_goal_negative():
    assert not is_write_intent_goal("怎么修改这段代码?")
    assert not is_write_intent_goal("如何把这段代码改成异步?")
    assert not is_write_intent_goal("这个文件是干什么的")
    assert not is_write_intent_goal("分析一下这段代码的问题")
    assert not is_write_intent_goal("how do I fix this?")
    assert not is_write_intent_goal("")


def test_tool_names_of_two_shapes():
    wrapped = [{"type": "function", "function": {"name": "file_edit"}}]
    flat = [{"name": "read_file"}]
    assert tool_names_of(wrapped) == {"file_edit"}
    assert tool_names_of(flat) == {"read_file"}
    assert tool_names_of(None) == set()


def test_build_write_intent_nudge():
    executed = [("read_file", "{}"), ("list_files", "{}")]
    nudge = build_write_intent_nudge("帮我修复 calc.py 的除零错误", executed)
    assert nudge and "没有任何文件被修改" in nudge
    assert "read_file" in nudge
    assert build_write_intent_nudge("这个文件是干什么的", executed) is None


def _light_loop(goal: str, executed: list[tuple[str, str]]) -> AgentLoopV2:
    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._write_intent_nudges = 0
    loop.max_iterations = 10
    loop._run_goal = goal
    loop._executed_tool_signatures = list(executed)
    return loop


_SCHEMA_WITH_WRITE = [
    {"type": "function", "function": {"name": "read_file"}},
    {"type": "function", "function": {"name": "file_edit"}},
]
_SCHEMA_READ_ONLY = [{"type": "function", "function": {"name": "read_file"}}]


def test_guard_fires_when_read_but_never_write(monkeypatch):
    monkeypatch.delenv("AGENT_WRITE_INTENT_GUARD", raising=False)
    loop = _light_loop(
        "帮我修复 tests/test_calc.py 的除零错误",
        [("read_file", "{}"), ("list_files", "{}")],
    )
    assert loop._maybe_write_intent_nudge(2, _SCHEMA_WITH_WRITE)  # noqa: SLF001


def test_guard_skips_when_already_wrote(monkeypatch):
    monkeypatch.delenv("AGENT_WRITE_INTENT_GUARD", raising=False)
    loop = _light_loop(
        "帮我修复 tests/test_calc.py 的除零错误",
        [("read_file", "{}"), ("file_edit", "{}")],
    )
    assert loop._maybe_write_intent_nudge(2, _SCHEMA_WITH_WRITE) is None  # noqa: SLF001


def test_guard_skips_chat_goal_and_readonly_tools(monkeypatch):
    monkeypatch.delenv("AGENT_WRITE_INTENT_GUARD", raising=False)
    chat = _light_loop("这个项目是做什么的", [("read_file", "{}")])
    assert chat._maybe_write_intent_nudge(2, _SCHEMA_WITH_WRITE) is None  # noqa: SLF001
    readonly = _light_loop("帮我修复 calc.py", [("read_file", "{}")])
    assert readonly._maybe_write_intent_nudge(2, _SCHEMA_READ_ONLY) is None  # noqa: SLF001
    idle = _light_loop("帮我修复 calc.py", [])
    assert idle._maybe_write_intent_nudge(2, _SCHEMA_WITH_WRITE) is None  # noqa: SLF001


def test_guard_bounded_and_switchable(monkeypatch):
    monkeypatch.delenv("AGENT_WRITE_INTENT_GUARD", raising=False)
    loop = _light_loop("帮我修复 calc.py", [("read_file", "{}")])
    loop._write_intent_nudges = 2  # noqa: SLF001
    assert loop._maybe_write_intent_nudge(2, _SCHEMA_WITH_WRITE) is None  # noqa: SLF001

    fresh = _light_loop("帮我修复 calc.py", [("read_file", "{}")])
    assert fresh._maybe_write_intent_nudge(10, _SCHEMA_WITH_WRITE) is None  # noqa: SLF001

    monkeypatch.setenv("AGENT_WRITE_INTENT_GUARD", "off")
    gated = _light_loop("帮我修复 calc.py", [("read_file", "{}")])
    assert gated._maybe_write_intent_nudge(2, _SCHEMA_WITH_WRITE) is None  # noqa: SLF001


def test_business_failed_write_is_not_a_write():
    """file_edit 回执 NOT_FOUND:传输层无错但业务失败,不得记成“已写过”。"""
    from app.services.agent_loop_v2 import ToolResult

    failed = ToolResult(
        tool_call_id="c1",
        name="file_edit",
        result={"ok": False, "errorCode": "NOT_FOUND"},
    )
    ok_edit = ToolResult(tool_call_id="c2", name="file_edit", result={"ok": True})
    assert not AgentLoopV2._tool_result_succeeded(failed)  # noqa: SLF001
    assert AgentLoopV2._tool_result_succeeded(ok_edit)  # noqa: SLF001
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
