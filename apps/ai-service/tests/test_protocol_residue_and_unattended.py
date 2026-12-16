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
    _has_protocol_residue,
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


def test_strip_closing_only_dsml_residue() -> None:
    """clean6 011:模型只输出残缺闭合 DSML 标签,也必须判残留并清掉。"""
    raw = "</｜｜DSML｜｜ invoke>\n</｜｜DSML｜｜ calls>"
    assert _has_protocol_residue(raw) is True
    assert _strip_protocol_residue(raw) == ""
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
