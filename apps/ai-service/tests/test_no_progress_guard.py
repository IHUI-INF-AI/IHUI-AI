# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""无进展收敛守卫(A2026-12-09)单测。

背景:企业多轮集 mt-approval-02 里模型连续 6 轮重复 list_pending_approvals,
预算烧光后整题失败;旧 detect_loop 只拦写工具,读工具轮询完全在射程外。

判据:
1. 同一工具同一组参数连续 3 次相同结果 → 第 4 次拦下,回 no_progress;
2. 参数一变就是新指纹,立刻放行;
3. 结果里写着 running/pending 的轮询永不算"原地打转";
4. 失败结果清零,不把"同参数两次失败"误判成无进展;
5. 关掉开关即零行为变化。
"""

from __future__ import annotations

import pytest

from app.services.agent_loop_v2 import AgentLoopV2, ToolCall, ToolResult


def _loop(**overrides) -> AgentLoopV2:
    """最小实例:只装守卫需要的三个字段,不跑真实构造器。"""
    loop = object.__new__(AgentLoopV2)
    loop._no_progress_enabled = True
    loop._no_progress_threshold = 3
    loop._no_progress_state = {}
    loop._no_progress_blocks = 0
    loop._session_id = "test-session"
    loop._report_tool_error = lambda *a, **k: None  # type: ignore[method-assign]
    for key, value in overrides.items():
        setattr(loop, key, value)
    return loop


def _result(name: str = "list_pending_approvals", payload=None, error=None) -> ToolResult:
    return ToolResult(
        tool_call_id="call-1",
        name=name,
        result=payload if payload is not None else {"ok": True, "items": []},
        error=error,
    )


def test_blocks_on_fourth_identical_result() -> None:
    loop = _loop()
    tc = ToolCall(id="call-1", name="list_pending_approvals", args={"limit": 20})

    for _ in range(3):
        assert loop._no_progress_block(tc) is None
        loop._note_tool_progress(tc, _result())

    reason = loop._no_progress_block(tc)
    assert reason is not None
    assert "list_pending_approvals" in reason
    assert "本次不再执行" in reason
    assert loop._no_progress_blocks == 1


def test_different_args_bypass_block() -> None:
    loop = _loop()
    tc = ToolCall(id="call-1", name="list_pending_approvals", args={"limit": 20})
    for _ in range(3):
        loop._note_tool_progress(tc, _result())

    changed = ToolCall(id="call-2", name="list_pending_approvals", args={"limit": 50})
    assert loop._no_progress_block(changed) is None


def test_running_status_never_counts_as_stuck() -> None:
    loop = _loop()
    tc = ToolCall(id="call-1", name="bg_task_status", args={"task_id": "t1"})
    running = {"ok": True, "task": {"status": "running"}}
    for _ in range(6):
        assert loop._no_progress_block(tc) is None
        loop._note_tool_progress(tc, _result("bg_task_status", running))
    assert loop._no_progress_state == {}


def test_failure_clears_streak() -> None:
    loop = _loop()
    tc = ToolCall(id="call-1", name="list_files", args={"path": "."})
    loop._note_tool_progress(tc, _result("list_files", {"ok": True}))
    loop._note_tool_progress(tc, _result("list_files", {"ok": True}))
    assert loop._no_progress_state[loop._tool_signature(tc)][0] == 2
    loop._note_tool_progress(tc, _result("list_files", None, error="boom"))
    assert loop._no_progress_state == {}


def test_flag_off_is_zero_change() -> None:
    loop = _loop(_no_progress_enabled=False)
    tc = ToolCall(id="call-1", name="list_files", args={"path": "."})
    for _ in range(5):
        loop._note_tool_progress(tc, _result("list_files", {"ok": True}))
        assert loop._no_progress_block(tc) is None


def test_nested_running_status_detected() -> None:
    assert AgentLoopV2._payload_is_still_running({"data": {"items": [{"state": "queued"}]}})
    assert not AgentLoopV2._payload_is_still_running({"data": {"status": "done"}})


@pytest.mark.parametrize("threshold", [2, 3, 4])
def test_threshold_is_respected(threshold: int) -> None:
    loop = _loop(_no_progress_threshold=threshold)
    tc = ToolCall(id="call-1", name="search_web", args={"query": "同一条"})
    for _ in range(threshold):
        assert loop._no_progress_block(tc) is None
        loop._note_tool_progress(tc, _result("search_web", {"ok": True, "results": []}))
    assert loop._no_progress_block(tc) is not None


@pytest.mark.asyncio
async def test_loop_stops_repeating_identical_tool(monkeypatch: pytest.MonkeyPatch) -> None:
    """端到端:模型连续同参调用同一工具时,执行被拦在 3 次,不把预算烧光。

    这是 mt-approval-02 的复现形态:模型每轮都重复同一只读查询,旧实现跑到
    预算上限才失败;新守卫让第 4 次起直接回 no_progress。
    """
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    monkeypatch.delenv("AGENT_FORCE_FIRST_TOOL_CHOICE", raising=False)
    calls = {"llm": 0, "exec": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        return {
            "content": "再查一次待审批列表",
            "tool_calls": [
                {
                    "id": f"c{calls['llm']}",
                    "name": "list_files",
                    "args": {"path": "."},
                }
            ],
        }

    async def executor(args):
        calls["exec"] += 1
        # 输出契约要求 ok + tool 两个公共键(test_tool_arguments 之外的硬约束)。
        return {"ok": True, "tool": "list_files", "files": ["a.md", "b.md"]}

    tool = ToolDefinition(
        name="list_files",
        description="列出文件",
        parameters={
            "type": "object",
            "properties": {"path": {"type": "string"}},
            "required": ["path"],
        },
        executor=executor,
    )
    loop = AgentLoopV2(mock_llm, [tool], max_iterations=6)
    result = await loop.run([{"role": "user", "content": "看看还有哪些待审批"}])

    assert calls["exec"] == 3, "同参同果只允许真正执行 3 次"
    blocked = [
        tr
        for iteration in result.iterations
        for tr in iteration.tool_results
        if tr.error_type == "no_progress"
    ]
    assert blocked, "第 4 次起必须回 no_progress"
    assert any("本次不再执行" in (tr.error or "") for tr in blocked)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
