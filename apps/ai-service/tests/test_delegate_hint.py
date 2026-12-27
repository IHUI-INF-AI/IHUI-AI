# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""子代理软委派提示用例(2026-12-10)。

判据:
  ① 脏工具分类单源(检索/浏览/列表/命令族)与读取族必须互斥;
  ② 提示只出现在第 3/6/9… 次,不刷屏;
  ③ 读取族调用不计数,不会把正常取证读成"该委派"。
"""

from __future__ import annotations

from types import SimpleNamespace


def test_dirty_tool_classification() -> None:
    from app.services.agent_loop_v2 import _is_dirty_tool_name

    for name in ("search_web", "search_codebase", "browser_navigate", "list_files",
                 "run_command", "run_python", "terminal", "git_operations"):
        assert _is_dirty_tool_name(name) is True, name
    for name in ("read_file", "read_tool_output", "write_file", "get_tool_schema", ""):
        assert _is_dirty_tool_name(name) is False, name


def test_hint_cadence() -> None:
    from app.services.agent_loop_v2 import _delegate_hint

    assert _delegate_hint(0) is None
    assert _delegate_hint(1) is None
    assert _delegate_hint(2) is None
    assert _delegate_hint(3) is not None
    assert _delegate_hint(4) is None
    assert _delegate_hint(5) is None
    assert _delegate_hint(6) is not None
    assert "dispatch_subagent" in (_delegate_hint(3) or "")


def _bare_loop() -> object:
    from app.services.agent_loop_v2 import AgentLoopV2

    loop = object.__new__(AgentLoopV2)
    loop._session_id = "s-hint"
    loop._dirty_streak = 0
    return loop


def _msg(loop: object, name: str) -> str:
    tr = SimpleNamespace(
        tool_call_id="c1",
        name=name,
        result={"items": []},
        error=None,
        output_artifact=None,
    )
    return loop._tool_message_for_result(tr)["content"]


def test_hint_appears_on_third_dirty_call() -> None:
    loop = _bare_loop()
    seen = [_msg(loop, "search_web") for _ in range(6)]

    assert "dispatch_subagent" not in seen[0]
    assert "dispatch_subagent" not in seen[1]
    assert "dispatch_subagent" in seen[2]
    assert "dispatch_subagent" not in seen[3]
    assert "dispatch_subagent" in seen[5]


def test_read_calls_never_count() -> None:
    loop = _bare_loop()
    seen = [_msg(loop, "read_file") for _ in range(6)]

    assert all("dispatch_subagent" not in c for c in seen)
    assert loop._dirty_streak == 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
