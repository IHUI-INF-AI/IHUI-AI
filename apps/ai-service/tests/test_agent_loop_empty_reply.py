# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""空回包兜底(2026-12-09):有动作的空回先重试一次,无动作的空回仍判失败。

背景:弱模型常出现"工具已成功执行、下一轮却返回空 content 且无 tool_calls"。
旧行为直接置 stop_reason=error(AIS-059 为拦"无动作空完成"),把已完成动作
误算成失败。新行为:本回合此前已有工具结果时,注入一次"请总结"提示重试;
只重试一次,仍空则维持 AIS-059 的 ERROR 判定。
"""

from __future__ import annotations

import pytest

from app.services.agent_loop_v2 import (
    AgentLoopV2,
    ToolDefinition,
)


async def _weather_executor(args):
    return {"city": args["city"], "weather": "晴", "temp": 25}


def _weather_tool() -> ToolDefinition:
    return ToolDefinition(
        name="get_weather",
        description="查询城市天气",
        parameters={
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
        executor=_weather_executor,
    )


def _messages() -> list[dict]:
    return [
        {"role": "system", "content": "你是助手"},
        {"role": "user", "content": "查一下长春天气"},
    ]


@pytest.fixture(autouse=True)
def _isolate_force_tool_choice(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AGENT_FORCE_FIRST_TOOL_CHOICE", raising=False)


async def test_empty_reply_after_tool_result_retries_once() -> None:
    """工具成功后空回:应注入一次总结提示并重试,最终按 completed 收尾。"""
    calls = {"n": 0, "recovery_prompt_seen": False}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        for message in messages:
            if "第一句写" in str(message.get("content") or ""):
                calls["recovery_prompt_seen"] = True
        if calls["n"] == 1:
            return {
                "content": "我来查一下",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "长春"}}
                ],
            }
        if calls["n"] == 2:
            # 关键复现点:工具已执行,模型返回空 content 且无 tool_calls
            return {"content": "", "tool_calls": None}
        return {"content": "长春今天晴,25 度", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_messages())

    assert result.success is True
    assert result.stop_reason == "completed"
    assert result.final_response == "长春今天晴,25 度"
    assert calls["recovery_prompt_seen"] is True
    # 三次 LLM 调用:工具轮 + 空回轮 + 重试成功轮
    assert calls["n"] == 3


async def test_empty_reply_without_tool_prior_recovers_on_retry() -> None:
    """无动作空回:给一次"重新理解后作答"的再想机会;回上文本即按 completed 收尾。

    calls 计数放宽为 >=2:空回恢复之后,其它既有守卫(低信号/续步)也可能追加
    轮次,精确次数不是本用例要钉的行为;要钉的是"恢复提示确实注入且最终成功"。
    """
    calls = {"n": 0, "nudge_seen": False}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        for message in messages:
            if "重新理解" in str(message.get("content") or ""):
                calls["nudge_seen"] = True
        if calls["n"] == 1:
            return {"content": "", "tool_calls": None}
        return {"content": "已收到,长春晴 25 度", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_messages())

    assert result.success is True
    assert result.stop_reason == "completed"
    assert calls["nudge_seen"] is True
    assert calls["n"] >= 2


async def test_empty_reply_without_tool_prior_bounded_then_error() -> None:
    """无动作空回重试有界:再想名额耗尽后仍空 ⇒ 按 AIS-059 判 ERROR,不出环。"""
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        return {"content": "", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_messages())

    assert result.success is False
    assert result.stop_reason == "error"
    assert "空回复" in str(result.error or "")
    # 有界:首次 + 两次再想 ≤ 5(其它守卫若再插一轮也不会无界)
    assert calls["n"] <= 5


async def test_empty_reply_recovery_bounded() -> None:
    """兜底有界:工具轮 + 空回 + 两次提示重试仍空 ⇒ 用成功工具回执收口 completed,不无限重试。"""
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "我来查一下",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "长春"}}
                ],
            }
        return {"content": "", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=8)
    result = await loop.run(_messages())

    assert result.success is True
    assert result.stop_reason == "completed"
    assert "get_weather" in result.final_response
    assert "晴" in result.final_response
    # 工具轮 + 空回轮 + 两次重试轮 = 4,不会重试到 max_iterations
    assert calls["n"] == 4


async def test_llm_exception_after_tool_success_uses_receipt() -> None:
    """工具已成功后模型调用持续异常，用成功工具回执收口为完成，不判空失败。"""
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "我来查一下",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "长春"}}
                ],
            }
        raise TimeoutError("LLM 网关超时")

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool()],
        max_iterations=5,
        llm_retry_max=0,
        llm_retry_backoff=0.01,
    )
    result = await loop.run(_messages())

    assert result.success is True
    assert result.stop_reason == "completed"
    assert "get_weather" in result.final_response
    assert "晴" in result.final_response
    assert calls["n"] == 2


async def test_force_final_answer_on_last_iteration() -> None:
    """预算最后一轮已有工具结果:必须撤掉工具,只许文本收尾。"""
    seen_tools: list[list] = []
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        seen_tools.append(list(tools or []))
        calls["n"] += 1
        if calls["n"] <= 2:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": f"c{calls['n']}",
                        "name": "get_weather",
                        "args": {"city": "长春"},
                    }
                ],
            }
        return {"content": "已到最后一轮,总结:长春晴 25 度", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=3)
    result = await loop.run(_messages())

    assert result.stop_reason == "completed"
    assert result.success is True
    # 第 3 次请求必须是"无工具"形态;前两次仍带工具
    assert seen_tools[-1] == []
    assert seen_tools[0] != []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
