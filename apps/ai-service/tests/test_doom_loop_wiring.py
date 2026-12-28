# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""V3#54 —— 主链路接线源码锁(agent_loop_v2 真的用上了 doom_loop)。

为什么做源码级断言而不是跑整条 AgentLoopV2:
- 构造并驱动完整循环需要 LLM/DB 替身,受共享工作区并行会话影响大;
- "上提到主链路"的可回归契约就是那几条接线字面量(import / 构造 / 两个观测点 /
  三个动作分支),源码锁对它们的保护与端到端等价且零副作用。
真正的行为验证在 test_doom_loop.py(纯内存),跨语言等值验证在
scripts/check-doom-loop-parity.mjs。
"""

from __future__ import annotations

import asyncio
import re
from pathlib import Path

from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

_LOOP_FILE = (
    Path(__file__).resolve().parents[1] / 'app' / 'services' / 'agent_loop_v2.py'
)


def _loop_source() -> str:
    text = _LOOP_FILE.read_text(encoding='utf-8')
    assert text, 'agent_loop_v2.py 读取为空 ⇒ 判据失效,不是"没有接线"'
    return text


def test_导入哨兵与阈值常量() -> None:
    src = _loop_source()
    assert re.search(r'from \.\.core\.doom_loop import', src), '主链路未 import doom_loop'
    assert 'DoomLoopSentinel' in src


def test_每次run重置哨兵() -> None:
    src = _loop_source()
    reset_body = src[src.index('def _reset_run_state'):]
    reset_body = reset_body[: reset_body.index('\n    def ', 10)]
    assert 'DoomLoopSentinel()' in reset_body, '_reset_run_state 未重建哨兵(跨 run 残留计数)'


def test_两个观测点都在主循环体内() -> None:
    src = _loop_source()
    assert '.observe_calls(' in src, '执行前观测点被摘线'
    assert '.observe_results(' in src, '结果侧观测点被摘线'


def test_三个策略动作都有分支() -> None:
    src = _loop_source()
    for action in ('terminate_loop', 'skip_tool_execution', 'inject_reflection'):
        assert f'"{action}" in doom_actions' in src, f'动作 {action} 无消费分支(装饰品)'


def test_终止动作真的return中带doom_loop元数据() -> None:
    src = _loop_source()
    assert '"doom loop detected' in src, '终止路径缺少可诊断的 doom loop 文案'
    assert 'error_type": "doom_loop"' in src, 'checkpoint 元数据未按 doom_loop 归类'


def test_主链路不得二次声明策略数字() -> None:
    src = _loop_source()
    for name in (
        'DOOM_LOOP_WINDOW_SIZE',
        'DOOM_LOOP_REPEAT_THRESHOLD',
        'STUCK_CONSECUTIVE_THRESHOLD',
        'FAILURE_STREAK_STRATEGY_THRESHOLD',
        'DOOM_ALERT_ROUNDS_TO_TERMINATE',
    ):
        assert not re.search(rf'^\s*{name}\s*=\s*\d', src, re.M), f'{name} 在 agent_loop_v2 被重新抄了一份'


async def _repeat_tool_executor(args):
    return {"ok": True, "n": args.get("n")}


def _repeat_tool() -> ToolDefinition:
    return ToolDefinition(
        name="mutate_phase",
        description="测试用非只读工具",
        parameters={
            "type": "object",
            "properties": {"n": {"type": "integer"}},
            "required": ["n"],
        },
        executor=_repeat_tool_executor,
    )


async def test_doom_loop_first_hit_concludes_with_final_answer() -> None:
    """首次命中死循环:回填被拦截的调用、关闭工具面、让模型纯文本收尾。"""
    calls = {"llm": 0, "tools_counts": [], "saw_stop_prompt": False, "executed": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        calls["tools_counts"].append(len(tools or []))
        if any(
            "系统检测到重复工具调用" in str(m.get("content") or "")
            for m in messages
        ):
            calls["saw_stop_prompt"] = True
            return {"content": "已完成部分查询，未生成最终文件。", "tool_calls": None}
        return {
            "content": "继续调用",
            "tool_calls": [
                {"id": f"c{calls['llm']}", "name": "mutate_phase", "args": {"n": 1}}
            ],
        }

    async def counting_executor(args):
        calls["executed"] += 1
        return {"ok": True, "n": args.get("n")}

    tool = ToolDefinition(
        name="mutate_phase",
        description="测试用非只读工具",
        parameters={"type": "object", "properties": {"n": {"type": "integer"}}},
        executor=counting_executor,
    )
    loop = AgentLoopV2(mock_llm, [tool], max_iterations=10)
    result = await loop.run([{"role": "user", "content": "测试死循环收尾"}])

    assert result.success is True
    assert result.stop_reason == "completed"
    assert result.final_response == "已完成部分查询，未生成最终文件。"
    assert result.error is None
    assert calls["saw_stop_prompt"] is True
    # 收尾轮不再向模型提供任何工具,防止再次被拖回工具循环。
    assert calls["tools_counts"][-1] == 0
    # 命中终止的那一轮调用不得真实执行(只回填拦截结果)。
    assert calls["executed"] < calls["llm"]


async def test_doom_loop_graceful_applies_even_past_max_iterations() -> None:
    """第 6 轮(已超过 max_iterations=5)首次命中死循环也必须纯文本收尾,不能空答复硬失败。"""
    calls = {"llm": 0, "saw_stop_prompt": False}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        if any(
            "系统检测到重复工具调用" in str(m.get("content") or "")
            for m in messages
        ):
            calls["saw_stop_prompt"] = True
            return {"content": "范围很大，请确认要处理哪些文件，我再继续。", "tool_calls": None}
        return {
            "content": "继续调用",
            "tool_calls": [
                {"id": f"c{calls['llm']}", "name": "mutate_phase", "args": {"n": 1}}
            ],
        }

    loop = AgentLoopV2(mock_llm, [_repeat_tool()], max_iterations=3)
    result = await loop.run([{"role": "user", "content": "给项目里每个文件都生成一份说明文档"}])

    assert result.success is True, (
        result.error, result.stop_reason, calls,
        [(it.iteration, len(it.tool_results or [])) for it in result.iterations],
    )
    assert result.stop_reason == "completed"
    assert result.error is None
    assert "请确认" in result.final_response
    assert calls["saw_stop_prompt"] is True


async def test_doom_loop_second_hit_still_hard_fails() -> None:
    """模型无视停止指令仍继续请求工具:第二次命中走硬失败,保证有界退出。"""
    calls = {"llm": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        return {
            "content": "继续调用",
            "tool_calls": [
                {"id": f"c{calls['llm']}", "name": "mutate_phase", "args": {"n": 1}}
            ],
        }

    loop = AgentLoopV2(mock_llm, [_repeat_tool()], max_iterations=10)
    result = await loop.run([{"role": "user", "content": "测试死循环硬失败"}])

    assert result.success is False
    assert result.stop_reason == "error"
    assert "doom loop detected" in str(result.error or "")
    assert calls["llm"] <= 6


def test_consecutive_search_only_rounds_conclude_with_final_answer(
    monkeypatch,
) -> None:
    """连续多轮只检索时,第 3 轮拦截并关闭工具面,强制最终答复收尾。"""
    monkeypatch.setenv("AGENT_TOOL_VERIFIER_ENABLED", "false")
    calls = {"llm": 0, "tools_counts": [], "saw_stop_prompt": False, "executed": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        calls["tools_counts"].append(len(tools or []))
        if any(
            "系统检测到连续多轮只调用检索工具" in str(m.get("content") or "")
            for m in messages
        ):
            calls["saw_stop_prompt"] = True
            return {"content": "请告诉我是哪个文件，我再帮你修改。", "tool_calls": None}
        return {
            "content": "继续检索",
            "tool_calls": [
                {
                    "id": f"s{calls['llm']}",
                    "name": "search_codebase",
                    "args": {"query": f"kw{calls['llm']}", "path": "."},
                }
            ],
        }

    async def search_executor(args):
        calls["executed"] += 1
        return {"ok": True, "hits": []}

    tool = ToolDefinition(
        name="search_codebase",
        description="测试用检索工具",
        parameters={
            "type": "object",
            "properties": {"query": {"type": "string"}, "path": {"type": "string"}},
        },
        executor=search_executor,
    )
    loop = AgentLoopV2(mock_llm, [tool], max_iterations=10)
    result = asyncio.run(
        loop.run([{"role": "user", "content": "把那个文件改一下"}])
    )

    assert result.success is True
    assert result.stop_reason == "completed"
    assert "哪个文件" in result.final_response
    assert calls["saw_stop_prompt"] is True
    assert calls["tools_counts"][-1] == 0
    assert calls["executed"] == 2
    assert calls["llm"] <= 7
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
