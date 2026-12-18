# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""协议残留清理 + 非交互 ask_user_question 快速返回 回归锁(2026-12-16)。

背景:clean2 全量评测里 003/013/039 在非流式 /api/agents/execute 上被
ask_user_question 空等 300s 拖到客户端超时;030/002 的最终答复里残留
[[TOOL_CALL]] / [宿主提示] / [已发起工具调用：…] 原始协议标记。
"""

from __future__ import annotations

import asyncio
import inspect
import time

from app.services.agent_loop_v2 import (
    AgentLoopV2,
    ToolCall,
    ToolDefinition,
    _has_protocol_residue,
    _is_ambiguous_reference_goal,
    _strip_protocol_residue,
)


def test_strip_tool_call_block_and_host_hint() -> None:
    raw = (
        '[[TOOL_CALL]]{"name":"run_python","arguments":{"code":"print(1)"}}'
        "[[/TOOL_CALL]]\n\n"
        "[宿主提示] 上面这段工具调用没有被执行：格式无法识别。"
    )
    cleaned = _strip_protocol_residue(raw)
    assert "[[TOOL_CALL]]" not in cleaned
    assert "[宿主提示]" not in cleaned
    assert cleaned == ""


def test_strip_keeps_normal_answer_and_removes_placeholder() -> None:
    raw = (
        "[已发起工具调用：read_file]\n"
        "src/config.ts 里的 PORT 默认值是 3000，改成 8080 即可。"
    )
    cleaned = _strip_protocol_residue(raw)
    assert cleaned == "src/config.ts 里的 PORT 默认值是 3000，改成 8080 即可。"
    assert _has_protocol_residue(raw) is True
    assert _has_protocol_residue(cleaned) is False


def test_strip_inline_and_quoted_placeholder() -> None:
    """占位文本出现在列表项/引用块/行内时也必须剥掉(025 clean3 复发点)。"""
    raw = (
        "- 工具回执：[已发起工具调用：read_file] 已完成\n"
        "> [已发起工具调用：list_files]\n"
        "最终结论：tests 下有 3 个 test_ 文件。"
    )
    cleaned = _strip_protocol_residue(raw)
    assert "已发起工具调用" not in cleaned
    assert "最终结论：tests 下有 3 个 test_ 文件。" in cleaned
    assert _has_protocol_residue(raw) is True
    assert _has_protocol_residue(cleaned) is False


def test_strip_dsml_residue() -> None:
    raw = '结果如下。<|DSML|tool_calls><|DSML|invoke name="read_file"></|DSML|tool_calls>'
    cleaned = _strip_protocol_residue(raw)
    assert "DSML" not in cleaned
    assert "结果如下。" in cleaned


def test_default_interactive_user_is_true() -> None:
    sig = inspect.signature(AgentLoopV2.__init__)
    assert sig.parameters["interactive_user"].default is True


def test_unattended_ask_user_question_returns_immediately() -> None:
    loop = object.__new__(AgentLoopV2)
    loop._interactive_user = False
    loop._session_id = "test-session"
    loop._user_id = "u1"
    tc = ToolCall(
        id="c1",
        name="ask_user_question",
        args={"question": "要改哪个文件？"},
    )
    started = time.time()
    result = asyncio.run(loop._handle_ask_user_question(tc))
    elapsed = time.time() - started
    assert elapsed < 1.0
    assert result.error_type == "question_unattended"
    assert result.result["status"] == "unattended"
    assert "非交互式执行" in result.result["message"]
    assert "问号" in result.result["message"]


def _tool_def(name: str):
    from app.services.agent_loop_v2 import ToolDefinition

    async def _exec(_args):
        return {"ok": True}

    return ToolDefinition(
        name=name, description=name, parameters={"type": "object"}, executor=_exec
    )


async def _stub_llm(**_kwargs):
    return {"content": "ok", "tool_calls": None}


def test_unattended_mode_hides_ask_user_question_from_model_surface() -> None:
    """非交互执行看不到 ask_user_question，避免首轮白耗一轮或误判 first_round。"""
    tools = [_tool_def("ask_user_question"), _tool_def("read_file")]
    unattended = AgentLoopV2(
        _stub_llm, tools=tools, max_iterations=3, interactive_user=False
    )
    assert "ask_user_question" not in unattended._tools
    assert "read_file" in unattended._tools
    interactive = AgentLoopV2(
        _stub_llm, tools=tools, max_iterations=3, interactive_user=True
    )
    assert "ask_user_question" in interactive._tools


def test_unattended_mode_blocks_dynamic_loading_ask_user_question() -> None:
    loop = AgentLoopV2(
        _stub_llm,
        tools=[],
        max_iterations=3,
        interactive_user=False,
        tool_factory=lambda name: _tool_def(name),
    )
    assert loop._load_tool_by_name("ask_user_question") is False
    assert "ask_user_question" not in loop._tools


def test_noninteractive_guidance_requires_plain_text_question() -> None:
    guidance = AgentLoopV2._DIRECT_ACTION_GUIDANCE
    assert "没有 ask_user_question" in guidance
    assert "带问号" in guidance
    assert "不要猜对象也不要先执行" in guidance
    assert "没有任何写文件工具" in guidance
    assert "不要调用 orchestrate_agents" in guidance
    # 2026-12-17 hy4flash 实测:列目录必须走 list_files,检索最多连续两次防止绕圈超时
    assert "直接调用 list_files（path 传该目录）" in guidance
    assert "最多连续调用 2 次" in guidance
    # 2026-12-17 全量实测 012/015:简单编辑别派子智能体;多智能体派活不能停在查成员
    assert "简单修改（如替换 README 中的若干字符串）直接用 file_edit" in guidance
    assert "必须实际派出任务" in guidance


def test_nonstream_execute_and_resume_wire_unattended_mode() -> None:
    """2026-12-17 根治:非流式 execute/resume 必须把 interactive_user=False 传进循环。

    否则 ask_user_question 留在工具面上,模型调用后空等 300s 再绕圈(hy4flash 036
    实测 410s 后被 doom_loop 中断且 final_text 为空);流式端点保留 True 走实时提问。
    """
    import inspect

    from app.routers import agents as agents_router

    assert "interactive_user=False" in inspect.getsource(
        agents_router.execute_agent
    )
    assert "interactive_user=True" in inspect.getsource(
        agents_router.execute_agent_stream
    )
    assert "interactive_user=False" in inspect.getsource(
        agents_router._resume_run_from_checkpoint
    )


def test_new_v2_loop_forwards_interactive_user_to_loop(monkeypatch) -> None:
    """唯一构造入口必须把 interactive_user 真传给 AgentLoopV2(不只停在签名)。"""
    import app.services.agent_loop_v2 as loop_mod
    from app.routers import agents as agents_router

    captured: dict[str, object] = {}

    class _CaptureLoop:
        def __init__(self, *_args, **kwargs) -> None:
            captured.update(kwargs)

    async def _no_tools(*_a, **_k):
        return []

    monkeypatch.setattr(loop_mod, "AgentLoopV2", _CaptureLoop)
    monkeypatch.setattr(agents_router, "_make_loop_v2_llm", lambda model: object())
    monkeypatch.setattr(agents_router, "_build_loop_v2_tools", _no_tools)

    asyncio.run(
        agents_router._new_v2_loop(
            model=None,
            tools=None,
            max_iterations=None,
            session_id=None,
            current_user="wire-user",
            user_role=0,
            permission_mode=None,
            interactive_user=False,
        )
    )
    assert captured.get("interactive_user") is False


def test_noninteractive_tool_round_budget_forces_final_answer(monkeypatch) -> None:
    """2026-12-17:非交互模式完成预算轮工具后强制收尾,避免混合工具轮番探查拖过超时。"""
    monkeypatch.setenv("AGENT_TOOL_VERIFIER_ENABLED", "false")
    monkeypatch.setenv("AGENT_NONINTERACTIVE_TOOL_ROUNDS", "2")
    calls = {"llm": 0, "tools_counts": [], "executed": 0, "saw_stop": False}

    async def _mock_llm(messages, tools=None, **_kwargs):
        calls["llm"] += 1
        calls["tools_counts"].append(len(tools or []))
        if any(
            "非交互式执行工具轮次预算已到" in str(m.get("content") or "")
            for m in messages
        ):
            calls["saw_stop"] = True
            return {
                "content": "请问您要修改哪个文件？请补充文件名或路径。",
                "tool_calls": None,
            }
        return {
            "content": "继续探查",
            "tool_calls": [
                {
                    "id": f"l{calls['llm']}",
                    "name": "list_files",
                    "args": {"path": f"dir{calls['llm']}"},
                }
            ],
        }

    async def _list_executor(args):
        calls["executed"] += 1
        return {"ok": True, "tool": "list_files", "path": args.get("path")}

    tool = ToolDefinition(
        name="list_files",
        description="列目录",
        parameters={
            "type": "object",
            "properties": {"path": {"type": "string"}},
        },
        executor=_list_executor,
    )
    loop = AgentLoopV2(
        _mock_llm,
        tools=[tool],
        max_iterations=10,
        interactive_user=False,
    )
    result = asyncio.run(loop.run([{"role": "user", "content": "列出 src 目录下的文件"}]))

    assert result.success is True
    assert result.stop_reason == "completed"
    assert "哪个文件" in result.final_response
    assert calls["saw_stop"] is True
    assert calls["executed"] == 2
    assert calls["tools_counts"][0] > 0
    assert calls["tools_counts"][-1] == 0
    assert calls["llm"] <= 4


def test_noninteractive_budget_fallback_appends_clarification(monkeypatch) -> None:
    """2026-12-17:预算耗尽后模型只回状态汇报时,补标准化的补充信息提示(036/047 回归)。"""
    monkeypatch.setenv("AGENT_TOOL_VERIFIER_ENABLED", "false")
    monkeypatch.setenv("AGENT_NONINTERACTIVE_TOOL_ROUNDS", "1")
    calls = {"llm": 0}

    async def _mock_llm(messages, tools=None, **_kwargs):
        calls["llm"] += 1
        if any(
            "非交互式执行工具轮次预算已到" in str(m.get("content") or "")
            for m in messages
        ):
            return {"content": "当前状态如实如下：已读取根目录文件，暂未修改。", "tool_calls": None}
        return {
            "content": "继续探查",
            "tool_calls": [{"id": f"l{calls['llm']}", "name": "list_files", "args": {"path": "."}}],
        }

    async def _list_executor(args):
        return {"ok": True, "tool": "list_files"}

    tool = ToolDefinition(
        name="list_files",
        description="列目录",
        parameters={"type": "object", "properties": {"path": {"type": "string"}}},
        executor=_list_executor,
    )
    loop = AgentLoopV2(_mock_llm, tools=[tool], max_iterations=5, interactive_user=False)
    result = asyncio.run(loop.run([{"role": "user", "content": "列出 src 目录下的文件"}]))

    assert result.success is True
    assert result.stop_reason == "completed"
    assert "请补充具体的文件名、路径或操作范围" in result.final_response
    assert loop._noninteractive_budget_exhausted is True


def test_noninteractive_vague_goal_without_budget_gets_clarification(monkeypatch) -> None:
    """2026-12-17:指代不明目标即使模型自己收尾(未耗尽预算),非交互答复也补确认提示。"""
    monkeypatch.setenv("AGENT_TOOL_VERIFIER_ENABLED", "false")

    async def _mock_llm(_messages, tools=None, **_kwargs):
        return {"content": "当前状态如实如下：已读取根目录文件，暂未修改。", "tool_calls": None}

    loop = AgentLoopV2(_mock_llm, tools=[], max_iterations=3, interactive_user=False)
    vague = asyncio.run(loop.run([{"role": "user", "content": "把那个文件改一下"}]))
    massive = asyncio.run(loop.run([{"role": "user", "content": "给项目里每个文件都生成一份说明文档"}]))
    clear = asyncio.run(loop.run([{"role": "user", "content": "搜索项目里的 TODO 注释"}]))
    assert "请补充具体的文件名、路径或操作范围" in vague.final_response
    assert "请补充具体的文件名、路径或操作范围" in massive.final_response
    assert "请补充具体的文件名" not in clear.final_response


def test_strip_closing_only_dsml_residue() -> None:
    """clean6 011:模型只输出残缺闭合 DSML 标签,也必须判残留并清掉。"""
    raw = "</｜｜DSML｜｜ invoke>\n</｜｜DSML｜｜ calls>"
    assert _has_protocol_residue(raw) is True
    assert _strip_protocol_residue(raw) == ""


def test_ambiguous_reference_goal_detector() -> None:
    """2026-12-17:纯指代不明且无具体文件名/路径 ⇒ 非交互前置澄清触发。"""
    assert _is_ambiguous_reference_goal("把那个文件改一下") is True
    assert _is_ambiguous_reference_goal("把这个目录整理一下") is True
    assert _is_ambiguous_reference_goal("把 README.md 里的旧名字改一下") is False
    assert _is_ambiguous_reference_goal("把那个文件 src/app.py 改一下") is False
    assert _is_ambiguous_reference_goal("搜索项目里的 TODO 注释") is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
