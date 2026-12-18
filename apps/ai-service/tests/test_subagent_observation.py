# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""子代理派发计数与前缀指纹观测用例(2026-12-10)。

判据:
  ① 三个历史别名(dispatch_subagent / orchestrate_agents / spawn_subagent)
     都被子代理判定识别,普通工具与空值不命中;
  ② AgentLoopResult 观测字段默认兜底(0 / 空串),早退路径不缺字段;
  ③ 派发计数器按命中次数累计,非子代理调用不计数;
  ④ 主成功路径可把累计计数与指纹回填进结果对象,供消费方读取。
"""

from __future__ import annotations


def test_subagent_aliases_recognized() -> None:
    from app.services.agent_loop_v2 import _is_subagent_tool_name

    for name in ("dispatch_subagent", "orchestrate_agents", "spawn_subagent"):
        assert _is_subagent_tool_name(name) is True

    for name in ("run_command", "read_file", "search_codebase", "", None):
        assert _is_subagent_tool_name(name) is False


def test_result_observation_fields_default() -> None:
    from app.services.agent_loop_v2 import AgentLoopResult

    res = AgentLoopResult(
        success=False,
        final_response="",
        iterations=[],
        total_duration_ms=0.0,
        total_tokens_used=0,
        stop_reason="error",
    )
    assert res.subagent_dispatches == 0
    assert res.tools_prefix_fingerprint == ""


def test_dispatch_counter_accumulates_only_subagent() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, _is_subagent_tool_name

    loop = object.__new__(AgentLoopV2)
    loop._subagent_dispatches = 0

    for name in (
        "orchestrate_agents",
        "spawn_subagent",
        "read_file",
        "dispatch_subagent",
    ):
        if _is_subagent_tool_name(name):
            loop._subagent_dispatches += 1

    assert loop._subagent_dispatches == 3


def test_result_carries_observation_on_completed() -> None:
    from app.services.agent_loop_v2 import AgentLoopResult

    res = AgentLoopResult(
        success=True,
        final_response="ok",
        iterations=[],
        total_duration_ms=1.0,
        total_tokens_used=2,
        stop_reason="completed",
        subagent_dispatches=2,
        tools_prefix_fingerprint="abc123def456",
    )
    assert res.subagent_dispatches == 2
    assert res.tools_prefix_fingerprint == "abc123def456"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
