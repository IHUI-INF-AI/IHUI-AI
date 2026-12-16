# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""agent_loop_v2.py 单元测试:完整 ReAct 工具调用循环。

测试覆盖(11 个用例):
- 单工具调用循环(2 轮:工具调用 → 最终回复)
- 无工具直接回复(1 轮完成)
- 并行多工具调用(start_time 接近)
- 串行多工具调用(parallel_tool_calls=False,start_time 拉开)
- 达到 max_iterations 终止
- 工具执行错误继续循环
- 工具超时处理
- 未知工具处理
- LLM 调用异常
- tools schema 构建
- iterations trace 完整性

所有 mock 在测试函数内定义,无外部依赖,可 --noconftest 独立运行。
"""

from __future__ import annotations

import asyncio
import time

import pytest

from app.services.agent_loop_v2 import (
    MAX_OUTPUT_TOKEN_CONTINUATIONS,
    OUTPUT_TOKEN_CONTINUE_PROMPT,
    AgentLoopResult,
    AgentLoopV2,
    LoopIteration,
    ToolCall,
    ToolDefinition,
    ToolResult,
    is_output_token_limit_finish_reason,
)


@pytest.fixture(autouse=True)
def _isolate_force_tool_choice(monkeypatch: pytest.MonkeyPatch) -> None:
    """隔离部署侧 .env 的 AGENT_FORCE_FIRST_TOOL_CHOICE,避免污染默认行为用例。

    该开关是线上"免费模型首轮必须调工具"的部署决心;单测默认应走 auto,
    需要它的用例自己 monkeypatch.setenv。dotenv 会在导入期把 .env 灌进
    os.environ,不显式删除就会让 27 个无关用例多走一轮首轮重试。
    """
    monkeypatch.delenv("AGENT_FORCE_FIRST_TOOL_CHOICE", raising=False)

# =============================================================================
# 辅助:常用工具定义
# =============================================================================


def _weather_tool(executor=None) -> ToolDefinition:
    return ToolDefinition(
        name="get_weather",
        description="查询城市天气",
        parameters={
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
        executor=executor or _weather_executor,
    )


async def _weather_executor(args):
    return {"city": args["city"], "weather": "晴", "temp": 25}


def _default_messages() -> list[dict]:
    return [
        {"role": "system", "content": "你是助手"},
        {"role": "user", "content": "北京天气"},
    ]


# =============================================================================
# 1. 单工具调用循环(2 轮)
# =============================================================================


async def test_run_single_tool_call():
    """LLM 第 1 轮返回 tool_call,第 2 轮返回最终回复。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "我来查一下天气",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        return {"content": "北京今天晴,25度", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.final_response == "北京今天晴,25度"
    assert result.stop_reason == "completed"
    assert len(result.iterations) == 2
    assert call_count == 2
    # 第 1 轮:有 tool_calls 和 tool_results
    assert len(result.iterations[0].tool_calls) == 1
    assert result.iterations[0].tool_calls[0].name == "get_weather"
    assert len(result.iterations[0].tool_results) == 1
    assert result.iterations[0].tool_results[0].result["temp"] == 25
    # 第 2 轮:无 tool_calls(完成轮)
    assert result.iterations[1].tool_calls == []
    assert result.iterations[1].tool_results == []
    # messages 被追加:assistant + tool
    assert result.iterations[0].tool_results[0].error is None


# =============================================================================
# 2. 无工具直接回复(1 轮完成)
# =============================================================================


async def test_run_no_tools():
    """LLM 第 1 轮即返回无 tool_calls,1 轮完成。"""

    async def mock_llm(messages, tools, tool_choice=None):
        return {"content": "你好,我是助手", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.final_response == "你好,我是助手"
    assert result.stop_reason == "completed"
    assert len(result.iterations) == 1
    assert result.iterations[0].tool_calls == []
    assert result.iterations[0].tool_results == []


# =============================================================================
# 3. 并行多工具调用
# =============================================================================


async def test_run_parallel_tools():
    """同一轮 2 个只读 tool_calls 并行执行:两工具 start_time 接近。"""
    starts: list[float] = []

    async def slow_tool(args):
        starts.append(time.time())
        await asyncio.sleep(0.1)
        return {"ok": True, "tool": "read_file", "x": args["x"]}

    tools = [
        ToolDefinition(
            name="read_file",
            description="a",
            parameters={"type": "object", "properties": {"x": {"type": "integer"}}},
            executor=slow_tool,
        ),
        ToolDefinition(
            name="search_codebase",
            description="b",
            parameters={"type": "object", "properties": {"x": {"type": "integer"}}},
            executor=slow_tool,
        ),
    ]

    call_count = 0

    async def mock_llm(messages, tools_schema, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "并行执行",
                "tool_calls": [
                    {"id": "p1", "name": "read_file", "args": {"x": 1}},
                    {"id": "p2", "name": "search_codebase", "args": {"x": 2}},
                ],
            }
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, tools, max_iterations=5, parallel_tool_calls=True)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert len(result.iterations[0].tool_results) == 2
    # 并行:两工具 start_time 差距很小(< 50ms)
    assert len(starts) == 2
    assert abs(starts[1] - starts[0]) < 0.05
    # 结果正确
    results = {tr.name: tr.result for tr in result.iterations[0].tool_results}
    assert results["read_file"]["x"] == 1
    assert results["search_codebase"]["x"] == 2


# =============================================================================
# 4. 串行多工具调用
# =============================================================================


async def test_run_serial_tools():
    """parallel_tool_calls=False:两工具 start_time 拉开(>= sleep 时长)。"""
    starts: list[float] = []

    async def slow_tool(args):
        starts.append(time.time())
        await asyncio.sleep(0.1)
        return {"ok": True, "tool": "read_file", "x": args["x"]}

    tools = [
        ToolDefinition(
            name="t_a",
            description="a",
            parameters={"type": "object", "properties": {"x": {"type": "integer"}}},
            executor=slow_tool,
        ),
        ToolDefinition(
            name="t_b",
            description="b",
            parameters={"type": "object", "properties": {"x": {"type": "integer"}}},
            executor=slow_tool,
        ),
    ]

    call_count = 0

    async def mock_llm(messages, tools_schema, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "串行执行",
                "tool_calls": [
                    {"id": "s1", "name": "t_a", "args": {"x": 1}},
                    {"id": "s2", "name": "t_b", "args": {"x": 2}},
                ],
            }
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, tools, max_iterations=5, parallel_tool_calls=False)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert len(result.iterations[0].tool_results) == 2
    # 串行:第二个工具 start 晚于第一个工具 start + sleep(0.1s)
    assert len(starts) == 2
    assert starts[1] - starts[0] >= 0.08


# =============================================================================
# 5. 达到 max_iterations 终止
# =============================================================================


async def test_run_max_iterations():
    """LLM 每轮都返回 tool_calls,达到 max_iterations 终止。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        return {
            "content": f"第{call_count}轮",
            "tool_calls": [{"id": f"c{call_count}", "name": "get_weather", "args": {"city": "北京"}}],
        }

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=2)
    result = await loop.run(_default_messages())

    assert result.success is False
    assert result.stop_reason == "max_iterations"
    assert "达到最大迭代数 2" in result.error
    assert len(result.iterations) == 2
    assert call_count == 2
    assert result.final_response == ""


# =============================================================================
# 6. 工具执行错误继续循环
# =============================================================================


async def test_run_tool_error():
    """工具 executor 抛异常,错误回填后循环继续,最终完成。"""

    async def bad_executor(args):
        raise ValueError("天气服务不可用")

    bad_tool = ToolDefinition(
        name="get_weather",
        description="查天气",
        parameters={"type": "object", "properties": {"city": {"type": "string"}}},
        executor=bad_executor,
    )

    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查天气",
                "tool_calls": [{"id": "e1", "name": "get_weather", "args": {"city": "北京"}}],
            }
        return {"content": "抱歉,天气查询失败", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [bad_tool], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.stop_reason == "completed"
    assert result.final_response == "抱歉,天气查询失败"
    # 第 1 轮工具结果含 error
    tr = result.iterations[0].tool_results[0]
    assert tr.error is not None
    assert "天气服务不可用" in tr.error
    # 2026-12-05:tool_result_verifier 会给失败结果写入 [VERIFY:fail] 回执(失败要响),
    # 于是 result 不再是 None。这里只钉住「没有伪造成功输出」这一条。
    assert tr.result is not None and "[VERIFY:" in tr.result
    # 第 2 轮完成
    assert len(result.iterations) == 2


# =============================================================================
# 7. 工具超时处理
# =============================================================================


async def test_run_tool_timeout():
    """工具执行超过 tool_timeout,返回超时 error,循环继续完成。"""

    async def slow_executor(args):
        await asyncio.sleep(0.5)
        return {"should": "never reach"}

    slow_tool = ToolDefinition(
        name="get_weather",
        description="查天气",
        parameters={"type": "object", "properties": {"city": {"type": "string"}}},
        executor=slow_executor,
    )

    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查天气",
                "tool_calls": [{"id": "t1", "name": "get_weather", "args": {"city": "北京"}}],
            }
        return {"content": "天气查询超时了", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [slow_tool], max_iterations=5, tool_timeout=0.1)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.stop_reason == "completed"
    tr = result.iterations[0].tool_results[0]
    assert tr.error is not None
    assert "超时" in tr.error
    # 2026-12-05:tool_result_verifier 会给失败结果写入 [VERIFY:fail] 回执(失败要响),
    # 于是 result 不再是 None。这里只钉住「没有伪造成功输出」这一条。
    assert tr.result is not None and "[VERIFY:" in tr.result
    # duration 应 >= timeout(实际等待了 timeout 才抛)
    assert tr.duration_ms >= 90  # 约 100ms,留 10ms 容差


# =============================================================================
# 8. 未知工具处理
# =============================================================================


async def test_run_unknown_tool():
    """LLM 返回未知工具名,返回"工具 X 不存在"error,循环继续完成。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "调用未知工具",
                "tool_calls": [
                    {"id": "u1", "name": "nonexistent_tool", "args": {"x": 1}}
                ],
            }
        return {"content": "工具不存在,放弃", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.stop_reason == "completed"
    tr = result.iterations[0].tool_results[0]
    assert tr.error is not None
    assert "不存在" in tr.error
    assert tr.name == "nonexistent_tool"
    # 2026-12-05:tool_result_verifier 会给失败结果写入 [VERIFY:fail] 回执(失败要响),
    # 于是 result 不再是 None。这里只钉住「没有伪造成功输出」这一条。
    assert tr.result is not None and "[VERIFY:" in tr.result
    assert tr.duration_ms == 0  # 未知工具不执行,duration 为 0


# =============================================================================
# 9. LLM 调用异常
# =============================================================================


async def test_run_llm_error():
    """LLM 调用抛异常,stop_reason=error,success=False。

    关闭重试(llm_retry_max=0),聚焦「异常 → error 结果」链路;
    重试行为由 test_llm_retry_* 系列单独覆盖。
    """

    async def mock_llm(messages, tools, tool_choice=None):
        raise RuntimeError("LLM 网关连接失败")

    loop = AgentLoopV2(
        mock_llm, [_weather_tool()], max_iterations=5, llm_retry_max=0
    )
    result = await loop.run(_default_messages())

    assert result.success is False
    assert result.stop_reason == "error"
    assert "LLM 网关连接失败" in result.error
    assert result.final_response == ""
    # 异常轮仍被记录
    assert len(result.iterations) == 1
    assert result.iterations[0].iteration == 1


# =============================================================================
# 10. tools schema 构建
# =============================================================================


def test_build_tools_schema():
    """_build_tools_schema 输出 OpenAI function calling 格式。"""
    tools = [
        ToolDefinition(
            name="get_weather",
            description="查询天气",
            parameters={
                "type": "object",
                "properties": {"city": {"type": "string"}},
                "required": ["city"],
            },
            executor=_weather_executor,
        ),
        ToolDefinition(
            name="search",
            description="搜索",
            parameters={"type": "object", "properties": {"q": {"type": "string"}}},
            executor=_weather_executor,
        ),
    ]

    async def mock_llm(messages, tools_schema, tool_choice=None):
        return {"content": "", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, tools, max_iterations=1)
    schema = loop._build_tools_schema()

    # 批 42:_build_tools_schema 末尾追加内置 get_context_remaining(零参工具)
    assert len(schema) == 3
    assert schema[0] == {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "查询天气",
            "parameters": {
                "type": "object",
                "properties": {"city": {"type": "string"}},
                "required": ["city"],
                "additionalProperties": False,
            },
            "strict": True,
        },
    }
    search_params = schema[1]["function"]["parameters"]
    assert search_params["properties"]["q"]["anyOf"] == [
        {"type": "string"},
        {"type": "null"},
    ]
    assert search_params["required"] == ["q"]
    assert search_params["additionalProperties"] is False
    assert schema[1]["function"]["strict"] is True
    assert schema[2] == {
        "type": "function",
        "function": {
            "name": "get_context_remaining",
            "description": "Get the remaining tokens in the current context window.",
            "parameters": {"type": "object", "properties": {}},
        },
    }


# =============================================================================
# 11. iterations trace 完整性
# =============================================================================


async def test_loop_result_trace():
    """每轮 iteration 记录字段完整:iteration/start_time/end_time/duration_ms/reasoning。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查天气",
                "tool_calls": [{"id": "tr1", "name": "get_weather", "args": {"city": "北京"}}],
            }
        return {"content": "北京晴 25度", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert isinstance(result, AgentLoopResult)
    # 内存 mock 极快,total_duration_ms 可能 < 1ms 截断为 0.0,验证非负即可
    assert result.total_duration_ms >= 0
    assert result.total_tokens_used > 0

    # 2 轮 iteration,每轮字段完整
    assert len(result.iterations) == 2
    for idx, it in enumerate(result.iterations, start=1):
        assert isinstance(it, LoopIteration)
        assert it.iteration == idx
        assert it.start_time is not None
        assert it.end_time is not None
        assert "T" in it.start_time  # ISO 8601
        assert it.duration_ms >= 0
        assert isinstance(it.reasoning, str)
        assert len(it.reasoning) > 0
        assert isinstance(it.tool_calls, list)
        assert isinstance(it.tool_results, list)
        # 第 1 轮有 tool_calls/tool_results,第 2 轮为空
        if idx == 1:
            assert len(it.tool_calls) == 1
            assert isinstance(it.tool_calls[0], ToolCall)
            assert it.tool_calls[0].id == "tr1"
            assert it.tool_calls[0].args == {"city": "北京"}
            assert len(it.tool_results) == 1
            assert isinstance(it.tool_results[0], ToolResult)
            assert it.tool_results[0].tool_call_id == "tr1"
            assert it.tool_results[0].duration_ms >= 0
        else:
            assert it.tool_calls == []
            assert it.tool_results == []

    # messages 被正确追加:原 2 条 + assistant + tool = 4
    # (run 会原地修改 messages 列表)


# =============================================================================
# 额外:messages 原地追加验证(佐证 trace 与 messages 一致)
# =============================================================================


async def test_run_appends_messages_in_place():
    """run 原地修改 messages:工具轮追加 assistant + tool 消息。"""
    call_count = 0
    messages = _default_messages()

    async def mock_llm(msgs, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查天气",
                "tool_calls": [{"id": "m1", "name": "get_weather", "args": {"city": "北京"}}],
            }
        # 第 2 轮:验证 messages 已被追加 assistant + tool
        roles = [m["role"] for m in msgs]
        assert "assistant" in roles
        assert "tool" in roles
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    await loop.run(messages)

    # AIS-112 后最终 messages:system + user + assistant(tool_calls) + tool +
    # assistant(最终答复) = 5。旧实现只在工具轮写 assistant,普通收尾的答案不进历史。
    # 2026-12-05:AgentLoopV2 会注入若干 developer 片段(世界状态/补课/指令),它们不属于
    # 本轮对话本身 —— 这里只看非 developer 的对话骨架。
    dialog = [m for m in messages if m.get("role") != "developer"]
    assert len(dialog) == 5
    assert dialog[2]["role"] == "assistant"
    assert dialog[2]["tool_calls"][0]["name"] == "get_weather"
    assert dialog[3]["role"] == "tool"
    assert dialog[3]["tool_call_id"] == "m1"
    assert dialog[4]["role"] == "assistant"
    assert dialog[4]["content"] == "完成"


async def test_run_appends_final_assistant_message():
    """AIS-112:普通收尾(无 tool_calls)也必须把最终回答写回 messages。

    旧实现只在 tool-call 轮追加 assistant 消息,普通收尾整轮答案不进历史 ⇒
    thread.messages 缺每轮答复、checkpoint 恢复与在线不一致。
    """
    messages = _default_messages()

    async def mock_llm(msgs, tools, tool_choice=None):
        return {"content": "最终回答", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [], max_iterations=5)
    await loop.run(messages)

    assert messages[-1] == {"role": "assistant", "content": "最终回答"}
    assert [m["role"] for m in messages if m.get("role") != "developer"] == [
        "system",
        "user",
        "assistant",
    ]


async def test_compaction_new_list_does_not_lose_caller_messages():
    """AIS-111:压缩返回新列表时不能重绑局部变量,否则调用方/引擎持旧引用丢消息。"""
    messages = _default_messages()

    async def mock_llm(msgs, tools, tool_choice=None):
        return {"content": "压缩后的回答", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [], max_iterations=5)

    async def fake_compact(msgs):
        # 模拟真实压缩:返回**新**列表(而不是原地改)
        return [msgs[0], {"role": "assistant", "content": "[历史摘要]"}]

    loop._maybe_compact_context = fake_compact  # type: ignore[method-assign]
    await loop.run(messages)

    # 调用方持有的原列表必须看到压缩结果与最终回答(旧实现两者都丢)
    assert any(m.get("content") == "[历史摘要]" for m in messages)
    assert messages[-1] == {"role": "assistant", "content": "压缩后的回答"}


# =============================================================================
# L5-1 错误恢复:LLM 指数退避重试(2026-08-12 立)
# =============================================================================


async def test_llm_retry_success_after_transient_failure():
    """瞬时失败 2 次后成功:llm_complete 共被调 3 次,循环正常完成。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count <= 2:
            raise ConnectionError("网络抖动")
        return {"content": "重试后成功", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool()],
        max_iterations=5,
        llm_retry_max=3,
        llm_retry_backoff=0.01,
    )
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.stop_reason == "completed"
    assert result.final_response == "重试后成功"
    assert call_count == 3  # 2 次失败 + 1 次成功


async def test_llm_retry_exhausted_raises_error():
    """持续失败且重试耗尽:stop_reason=error,llm_complete 被调 retry_max+1 次。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        raise TimeoutError("LLM 网关超时")

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool()],
        max_iterations=5,
        llm_retry_max=2,
        llm_retry_backoff=0.01,
    )
    result = await loop.run(_default_messages())

    assert result.success is False
    assert result.stop_reason == "error"
    assert "超时" in result.error
    assert call_count == 3  # 2 次重试 + 1 次最终 = retry_max+1


async def test_llm_retry_zero_disables_retry():
    """llm_retry_max=0 时失败立即抛错,不重试。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        raise RuntimeError("一次性失败")

    loop = AgentLoopV2(
        mock_llm, [_weather_tool()], max_iterations=5, llm_retry_max=0
    )
    result = await loop.run(_default_messages())

    assert result.success is False
    assert result.stop_reason == "error"
    assert call_count == 1


async def test_llm_retry_cancel_not_retried():
    """asyncio.CancelledError 不重试(用户取消必须立即生效)。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        raise asyncio.CancelledError()

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool()],
        max_iterations=5,
        llm_retry_max=3,
        llm_retry_backoff=0.01,
    )
    with pytest.raises(asyncio.CancelledError):
        await loop.run(_default_messages())

    assert call_count == 1  # 取消不重试


def test_classify_error_categories():
    """_classify_error 对常见异常分类正确。"""
    from app.services.agent_loop_v2 import AgentLoopV2

    assert AgentLoopV2._classify_error(TimeoutError("timeout")) == "timeout"
    assert AgentLoopV2._classify_error(ConnectionError("conn reset")) == "connection"
    assert (
        AgentLoopV2._classify_error(RuntimeError("HTTP 503 Service Unavailable"))
        == "http_5xx"
    )
    assert AgentLoopV2._classify_error(RuntimeError("HTTP 429 rate limited")) == "http_4xx"
    assert AgentLoopV2._classify_error(asyncio.CancelledError()) == "cancelled"
    assert AgentLoopV2._classify_error(ValueError("bad args")) == "unknown"


# =============================================================================
# L5-2 错误恢复:工具瞬时失败自动重试(2026-08-12 立)
# =============================================================================


async def test_tool_retry_success_after_transient_failure():
    """工具瞬时失败(ConnectionError)1 次后成功:executor 调 2 次,retry_count=1,循环完成。"""
    exec_count = 0

    async def flaky_executor(args):
        nonlocal exec_count
        exec_count += 1
        if exec_count == 1:
            raise ConnectionError("网络抖动")
        return {"ok": True}

    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查天气",
                "tool_calls": [{"id": "t1", "name": "get_weather", "args": {"city": "北京"}}],
            }
        return {"content": "重试后完成", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool(flaky_executor)],
        max_iterations=5,
        tool_retry_max=1,
        tool_retry_backoff=0.01,
    )
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.stop_reason == "completed"
    assert exec_count == 2  # 1 次失败 + 1 次重试成功
    tr = result.iterations[0].tool_results[0]
    assert tr.error is None
    assert tr.result == {"ok": True}
    assert tr.retry_count == 1


async def test_tool_retry_not_for_business_error():
    """http_4xx 业务错误不重试:executor 只调 1 次,retry_count=0。"""
    exec_count = 0

    async def biz_error_executor(args):
        nonlocal exec_count
        exec_count += 1
        raise RuntimeError("HTTP 429 rate limited")

    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查天气",
                "tool_calls": [{"id": "t2", "name": "get_weather", "args": {"city": "北京"}}],
            }
        return {"content": "放弃", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool(biz_error_executor)],
        max_iterations=5,
        tool_retry_max=3,  # 即使允许 3 次重试,业务错误也不重试
        tool_retry_backoff=0.01,
    )
    result = await loop.run(_default_messages())

    assert result.success is True
    assert exec_count == 1  # 业务错误不重试
    tr = result.iterations[0].tool_results[0]
    assert tr.error is not None
    assert "429" in tr.error
    assert tr.retry_count == 0


async def test_tool_retry_exhausted():
    """持续超时且重试耗尽:executor 调 retry_max+1 次,retry_count=重试次数。"""
    exec_count = 0

    async def always_timeout(args):
        nonlocal exec_count
        exec_count += 1
        raise TimeoutError("工具超时")

    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查天气",
                "tool_calls": [{"id": "t3", "name": "get_weather", "args": {"city": "北京"}}],
            }
        return {"content": "工具仍失败", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool(always_timeout)],
        max_iterations=5,
        tool_retry_max=2,
        tool_retry_backoff=0.01,
    )
    result = await loop.run(_default_messages())

    assert result.success is True  # 工具失败回填 error,循环继续完成
    assert exec_count == 3  # 1 + 2 次重试
    tr = result.iterations[0].tool_results[0]
    assert tr.error is not None
    assert tr.retry_count == 2


async def test_tool_retry_zero_disabled():
    """tool_retry_max=0 时不重试:executor 只调 1 次。"""
    exec_count = 0

    async def flaky_executor(args):
        nonlocal exec_count
        exec_count += 1
        raise ConnectionError("网络抖动")

    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查天气",
                "tool_calls": [{"id": "t4", "name": "get_weather", "args": {"city": "北京"}}],
            }
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool(flaky_executor)],
        max_iterations=5,
        tool_retry_max=0,
    )
    result = await loop.run(_default_messages())

    assert result.success is True
    assert exec_count == 1  # 不重试
    tr = result.iterations[0].tool_results[0]
    assert tr.retry_count == 0


async def test_tool_retry_gets_fresh_cancel_event():
    """AIS-058:超时一次后重试必须拿到**新的、未置位**的 cancel_event。

    旧实现整轮复用同一个 event;外层 wait_for 超时取消 ``_wait_interruptible`` 时
    其 finally 会 set 该 event,下一次 run_command 的 ``_kill_on_cancel`` 立刻等到它
    并 kill 新进程 ⇒ 一次超时后所有重试秒失败,超时永不恢复。
    """
    from app.services.mcp_server import _TOOL_CANCEL_EVENT

    seen: list[bool] = []

    async def probe_executor(args):
        ev = _TOOL_CANCEL_EVENT.get()
        seen.append(bool(ev and ev.is_set()))
        if len(seen) == 1:
            await asyncio.sleep(3600)  # 第一次故意挂住,由 tool_timeout 取消
        return {"city": args["city"], "weather": "晴", "temp": 25}

    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查天气",
                "tool_calls": [
                    {"id": "t58", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool(probe_executor)],
        max_iterations=5,
        tool_timeout=0.1,
        tool_retry_max=1,
        tool_retry_backoff=0.01,
    )
    result = await loop.run(_default_messages())

    assert result.success is True
    assert len(seen) == 2, f"应发生一次超时重试,实得 {len(seen)} 次执行"
    assert seen[0] is False, "首次执行不应拿到已置位 event"
    assert seen[1] is False, "重试拿到上一轮置位的 event ⇒ 新进程会被 _kill_on_cancel 立即杀掉"


# =============================================================================
# L5-7 自进化:元认知反思注入 system prompt(2026-08-12 立)
# =============================================================================


async def test_metacognition_snippet_injected_into_system(monkeypatch):
    """metacognition.build_system_prompt_snippet 有内容时注入 system prompt。"""
    monkeypatch.setattr(
        "app.services.metacognition.metacognition.build_system_prompt_snippet",
        lambda **kw: "## 元认知提示\n- 反思发现1",
    )

    async def mock_llm(messages, tools, tool_choice=None):
        # 第 1 轮就能看到注入后的 system prompt
        sys_msg = messages[0]
        assert sys_msg["role"] == "system"
        assert "元认知提示" in sys_msg["content"]
        assert "反思发现1" in sys_msg["content"]
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.stop_reason == "completed"


async def test_metacognition_empty_snippet_noop(monkeypatch):
    """metacognition 空缓存时不注入,不影响原 system prompt。"""
    monkeypatch.setattr(
        "app.services.metacognition.metacognition.build_system_prompt_snippet",
        lambda **kw: "",
    )

    async def mock_llm(messages, tools, tool_choice=None):
        sys_msg = messages[0]
        assert sys_msg["role"] == "system"
        assert "元认知" not in sys_msg["content"]
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True


# =============================================================================
# L5-12 指标埋点回归测试(2026-08-12 立)
# =============================================================================


async def test_metrics_recorded_for_run_and_error(monkeypatch):
    """执行计数 + 错误计数埋点真实工作(增量断言,防全局污染)。"""
    from prometheus_client import REGISTRY

    def _get(name: str, labels: dict[str, str]) -> float:
        return REGISTRY.get_sample_value(name, labels) or 0.0

    base_runs_completed = _get(
        "ihui_agent_loop_runs_total", {"status": "completed"}
    )
    base_runs_error = _get("ihui_agent_loop_runs_total", {"status": "error"})
    base_errs_conn = _get(
        "ihui_agent_loop_errors_total", {"error_type": "connection"}
    )

    # 1. 成功任务 → runs_total{completed} +1
    async def ok_llm(messages, tools, tool_choice=None):
        return {"content": "完成", "tool_calls": None}

    loop_ok = AgentLoopV2(ok_llm, [], max_iterations=3)
    await loop_ok.run(_default_messages())

    # 2. 失败任务(LLM 抛连接错误,不重试)→ runs_total{error} + errors_total{connection} +1
    async def bad_llm(messages, tools, tool_choice=None):
        raise ConnectionError("network down")

    loop_bad = AgentLoopV2(bad_llm, [], max_iterations=3, llm_retry_max=0)
    await loop_bad.run(_default_messages())

    assert (
        _get("ihui_agent_loop_runs_total", {"status": "completed"})
        == base_runs_completed + 1
    )
    assert (
        _get("ihui_agent_loop_runs_total", {"status": "error"})
        == base_runs_error + 1
    )
    assert (
        _get("ihui_agent_loop_errors_total", {"error_type": "connection"})
        == base_errs_conn + 1
    )


# =============================================================================
# W1(2026-09):v2 特性闭环补齐(用户画像注入 + 完成后出口 GraphRAG/consolidate/Skill)
# 对照 v1 agent_loop.py 移植到 v2.run() 完成路径,全部 fire-and-forget + 降级不阻塞
# =============================================================================


async def test_user_profile_injected_into_system_on_run(monkeypatch):
    """W1:user_id + enable_memory 时,run() 入口把 user_profile snippet 注入 system prompt。

    复用 v1 AgentExecutor 的 _resolve_user_id/_build_profile_snippet 实现,
    v2 不应重复实现;断言 LLM 第一轮即可见注入的画像 snippet。
    """
    from unittest.mock import AsyncMock, MagicMock

    monkeypatch.setattr(
        "app.services.user_profile.user_profile_builder.build_system_prompt_snippet",
        lambda uid: f"## 用户画像\n- 用户 {uid} 偏好简洁回复",
    )
    mem_svc = MagicMock()
    mem_svc.save_insights_from_conversation = AsyncMock(return_value={"status": "ok"})
    mem_svc.load_context_for_conversation = AsyncMock(return_value="")

    async def ok_llm(messages, tools, tool_choice=None):
        sys_msgs = [m for m in messages if isinstance(m, dict) and m.get("role") == "system"]
        assert sys_msgs, "应存在 system prompt"
        assert "用户画像" in sys_msgs[0]["content"], "system prompt 应含用户画像 snippet"
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(
        ok_llm,
        [],
        max_iterations=3,
        user_id="u-profile",
        enable_memory=True,
        memory_svc=mem_svc,
    )
    result = await loop.run(_default_messages())
    assert result.success is True
    assert result.stop_reason == "completed"


async def test_user_profile_skipped_without_user_id(monkeypatch):
    """W1:无 user_id 时,run() 不注入用户画像(与 v1 行为一致,debug 跳过)。"""
    from unittest.mock import AsyncMock, MagicMock

    profile_mock = MagicMock(return_value="## 用户画像\n- 隐私偏好")
    monkeypatch.setattr(
        "app.services.user_profile.user_profile_builder.build_system_prompt_snippet",
        profile_mock,
    )
    mem_svc = MagicMock()
    mem_svc.save_insights_from_conversation = AsyncMock(return_value={"status": "ok"})
    mem_svc.load_context_for_conversation = AsyncMock(return_value="")

    async def ok_llm(messages, tools, tool_choice=None):
        sys_msgs = [m for m in messages if isinstance(m, dict) and m.get("role") == "system"]
        assert sys_msgs
        assert "用户画像" not in sys_msgs[0]["content"]
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(ok_llm, [], max_iterations=3, enable_memory=True, memory_svc=mem_svc)
    result = await loop.run(_default_messages())
    assert result.success is True
    profile_mock.assert_not_called()


async def test_post_success_closures_fired_graph_consolidate_skill(monkeypatch):
    """W1:run() 成功后触发 GraphRAG 抽取 + memory consolidate + Skill 自进化评估。

    用注入的 mock memory_svc 隔离记忆闭环,全局 mock knowledge_graph / skills;
    fire-and-forget 任务在 run() 返回后由事件循环驱动,await asyncio.sleep(0) 后断言调用发生。
    """
    from unittest.mock import AsyncMock, MagicMock

    mem_svc = MagicMock()
    mem_svc.save_insights_from_conversation = AsyncMock(return_value={"status": "ok"})
    mem_svc.consolidate = AsyncMock(return_value={"status": "ok"})

    extract_mock = AsyncMock(return_value={"status": "ok"})
    monkeypatch.setattr(
        "app.services.knowledge_graph.knowledge_graph_service.extract", extract_mock
    )
    evaluate_mock = AsyncMock(return_value={"status": "ok", "evolved": False})
    monkeypatch.setattr(
        "app.services.skills.SkillEvolutionService.evaluate", evaluate_mock
    )

    async def ok_llm(messages, tools, tool_choice=None):
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(
        ok_llm,
        [],
        max_iterations=3,
        user_id="u-w1",
        enable_memory=True,
        memory_svc=mem_svc,
    )
    result = await loop.run(_default_messages())
    assert result.success is True

    # 让 fire-and-forget 闭环任务执行
    await asyncio.sleep(0)

    extract_mock.assert_called_once()
    mem_svc.consolidate.assert_called_once()
    evaluate_mock.assert_called_once()
    # consolidate 传参校验:user_id 透传 + 最近 8 条消息
    _, kwargs = mem_svc.consolidate.call_args
    assert kwargs["user_id"] == "u-w1"
    assert len(kwargs["messages"]) <= 8
    # graph extract 截断 8000 且带 owner_uuid
    _, gkwargs = extract_mock.call_args
    assert gkwargs["owner_uuid"] == "u-w1"


async def test_post_success_closures_skipped_without_user_id(monkeypatch):
    """W1:无 user_id 时,run() 成功也不触发 GraphRAG/consolidate/Skill 闭环。"""
    from unittest.mock import AsyncMock

    extract_mock = AsyncMock()
    monkeypatch.setattr(
        "app.services.knowledge_graph.knowledge_graph_service.extract", extract_mock
    )
    evaluate_mock = AsyncMock()
    monkeypatch.setattr(
        "app.services.skills.SkillEvolutionService.evaluate", evaluate_mock
    )

    async def ok_llm(messages, tools, tool_choice=None):
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(ok_llm, [], max_iterations=3)  # 无 user_id → _enable_memory False
    result = await loop.run(_default_messages())
    assert result.success is True
    await asyncio.sleep(0)
    extract_mock.assert_not_called()
    evaluate_mock.assert_not_called()


# =============================================================================
# G-200:输出被 max_tokens 截断时的有界续写(服务端)
# =============================================================================


def test_output_token_limit_judge():
    """判据:length 与 raw 家族判截断;stop/tool_calls/None/空串一律不判。"""
    assert is_output_token_limit_finish_reason("length") is True
    assert is_output_token_limit_finish_reason("max_tokens") is True
    assert is_output_token_limit_finish_reason("max_output_tokens") is True
    assert is_output_token_limit_finish_reason("model_context_window_exceeded") is True
    assert is_output_token_limit_finish_reason("stop") is False
    assert is_output_token_limit_finish_reason("tool_calls") is False
    assert is_output_token_limit_finish_reason("") is False
    assert is_output_token_limit_finish_reason(None) is False


async def test_continuation_on_length_truncation():
    """首段 finish_reason=length ⇒ 续写一次并拼接;补丁只进请求视图不进历史。"""
    calls: list[list[dict]] = []

    async def mock_llm(messages, tools, **kwargs):
        calls.append([dict(m) for m in messages])
        sink = kwargs.get("_finish_reason_sink")
        assert sink is not None, "AgentLoopV2 应把 finish_reason 回写槽传下来"
        if len(calls) == 1:
            sink["finish_reason"] = "length"
            return {"content": "第一段", "tool_calls": None}
        # 续写请求视图:历史 + assistant(已累计) + 续写补丁
        assert messages[-1]["role"] == "user"
        assert messages[-1]["content"] == OUTPUT_TOKEN_CONTINUE_PROMPT
        assert messages[-2]["role"] == "assistant"
        assert messages[-2]["content"] == "第一段"
        sink["finish_reason"] = "stop"
        return {"content": "第二段", "tool_calls": None}

    msgs = _default_messages()
    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(msgs)

    assert result.success is True
    assert result.final_response == "第一段第二段"
    assert result.output_continuations_used == 1
    assert len(calls) == 2
    # 续写补丁是内部脚手架,绝不落持久历史
    assert all(
        OUTPUT_TOKEN_CONTINUE_PROMPT not in (m.get("content") or "") for m in msgs
    )


async def test_continuation_bounded_at_three():
    """每恢复段最多续写 3 次:持续 length 时 LLM 共被调 4 次后停止。"""
    calls = 0

    async def mock_llm(messages, tools, **kwargs):
        nonlocal calls
        calls += 1
        kwargs["_finish_reason_sink"]["finish_reason"] = "length"
        return {"content": f"段{calls}", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert calls == 1 + MAX_OUTPUT_TOKEN_CONTINUATIONS
    assert result.output_continuations_used == MAX_OUTPUT_TOKEN_CONTINUATIONS
    assert result.final_response == "段1段2段3段4"


async def test_continuation_ends_on_tool_call():
    """续写段给出工具调用 ⇒ 恢复段结束;assistant 历史带累计文本 + tool_calls。"""
    calls = 0

    async def mock_llm(messages, tools, **kwargs):
        nonlocal calls
        calls += 1
        sink = kwargs["_finish_reason_sink"]
        if calls == 1:
            sink["finish_reason"] = "length"
            return {"content": "我先查", "tool_calls": None}
        if calls == 2:
            sink["finish_reason"] = "tool_calls"
            return {
                "content": "一下天气",
                "tool_calls": [
                    {"id": "t1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        sink["finish_reason"] = "stop"
        return {"content": "完成", "tool_calls": None}

    msgs = _default_messages()
    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(msgs)

    assert result.success is True
    assert result.final_response == "完成"
    assert result.output_continuations_used == 1
    assert calls == 3
    assistant = [m for m in msgs if m["role"] == "assistant"][0]
    assert assistant["content"] == "我先查一下天气"
    assert assistant["tool_calls"][0]["name"] == "get_weather"


async def test_no_continuation_when_finish_reason_absent():
    """通道取不到 finish_reason ⇒ 不续写(宁可不续,不误报)。"""
    calls = 0

    async def mock_llm(messages, tools, **kwargs):
        nonlocal calls
        calls += 1
        return {"content": "只有一段", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert calls == 1
    assert result.final_response == "只有一段"
    assert result.output_continuations_used == 0


async def test_no_continuation_without_sink_support():
    """调用方签名不接受 **kwargs ⇒ 不传回写槽 ⇒ 不续写(夹具/固定闭包安全)。"""
    calls = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal calls
        calls += 1
        return {"content": "固定签名", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert calls == 1
    assert result.output_continuations_used == 0


async def test_ptc_hard_switch_pins_plan_tool_on_multi_step_read(monkeypatch):
    """强多步只读请求：第一轮 tool_choice 锁到 run_tool_plan，第二轮放开。"""
    monkeypatch.delenv("PTC_HARD_SWITCH", raising=False)
    seen: list[object] = []
    calls = 0

    async def mock_llm(messages, tools, **kwargs):
        nonlocal calls
        calls += 1
        seen.append(kwargs.get("tool_choice"))
        kwargs["_finish_reason_sink"]["finish_reason"] = "tool_calls"
        if calls == 1:
            return {
                "content": "一次编排",
                "tool_calls": [
                    {
                        "id": "p1",
                        "name": "run_tool_plan",
                        "args": {"steps": [{"tool": "list_files", "arguments": {}}]},
                    }
                ],
            }
        kwargs["_finish_reason_sink"]["finish_reason"] = "stop"
        return {"content": "汇总完成", "tool_calls": None}

    async def plan_executor(args):
        return {"ok": True, "count": 1, "results": []}

    tools = [
        ToolDefinition(
            name="list_files",
            description="列目录",
            parameters={"type": "object", "properties": {}},
            executor=_weather_executor,
        ),
        ToolDefinition(
            name="run_tool_plan",
            description="多工具计划",
            parameters={
                "type": "object",
                "properties": {"steps": {"type": "array", "items": {"type": "object"}}},
            },
            executor=plan_executor,
        ),
    ]
    messages = [
        {"role": "system", "content": "你是助手"},
        {"role": "user", "content": "先列目录再读文件，然后汇总"},
    ]
    loop = AgentLoopV2(mock_llm, tools, max_iterations=5)
    result = await loop.run(messages)

    assert result.success is True
    assert seen[0] == {"type": "function", "function": {"name": "run_tool_plan"}}
    assert seen[1] is None


async def test_force_first_tool_choice_only_first_iteration(monkeypatch):
    """AGENT_FORCE_FIRST_TOOL_CHOICE=required:只给第一轮传 required,第二轮回 auto。"""
    monkeypatch.setenv("AGENT_FORCE_FIRST_TOOL_CHOICE", "required")
    seen: list[object] = []
    calls = 0

    async def mock_llm(messages, tools, **kwargs):
        nonlocal calls
        calls += 1
        seen.append(kwargs.get("tool_choice"))
        kwargs["_finish_reason_sink"]["finish_reason"] = "tool_calls"
        if calls == 1:
            return {
                "content": "先查天气",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        kwargs["_finish_reason_sink"]["finish_reason"] = "stop"
        return {"content": "北京晴", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert seen == ["required", None]


async def test_low_signal_first_reply_retries_with_required_tool_choice(monkeypatch):
    """retry 档:首轮只回“好的！”时,第二轮临时 required,拿到工具调用后再正常收尾。"""
    monkeypatch.setenv("AGENT_FORCE_FIRST_TOOL_CHOICE", "retry")
    seen: list[object] = []
    calls = 0

    async def mock_llm(messages, tools, **kwargs):
        nonlocal calls
        calls += 1
        seen.append(kwargs.get("tool_choice"))
        if calls == 1:
            kwargs["_finish_reason_sink"]["finish_reason"] = "stop"
            return {"content": "好的！", "tool_calls": None}
        if calls == 2:
            kwargs["_finish_reason_sink"]["finish_reason"] = "tool_calls"
            return {
                "content": "先查天气",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        kwargs["_finish_reason_sink"]["finish_reason"] = "stop"
        return {"content": "北京晴", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.final_response == "北京晴"
    assert seen == [None, "required", None]
    assert calls == 3


async def test_required_first_tool_retry_on_substantive_text_without_tool(monkeypatch):
    """required 档:首轮就算回了完整句子,只要没调工具也要补一次 required。"""
    monkeypatch.setenv("AGENT_FORCE_FIRST_TOOL_CHOICE", "required")
    seen: list[object] = []
    calls = 0

    async def mock_llm(messages, tools, **kwargs):
        nonlocal calls
        calls += 1
        seen.append(kwargs.get("tool_choice"))
        if calls == 1:
            kwargs["_finish_reason_sink"]["finish_reason"] = "stop"
            return {"content": "我直接回答，不查了。", "tool_calls": None}
        if calls == 2:
            kwargs["_finish_reason_sink"]["finish_reason"] = "tool_calls"
            return {
                "content": "先查天气",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        kwargs["_finish_reason_sink"]["finish_reason"] = "stop"
        return {"content": "北京晴", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.final_response == "北京晴"
    assert seen == ["required", "required", None]
    assert calls == 3


async def test_low_signal_first_reply_retry_can_be_disabled(monkeypatch):
    """AGENT_FORCE_FIRST_TOOL_CHOICE=off 时保持原行为,不额外重试。"""
    monkeypatch.setenv("AGENT_FORCE_FIRST_TOOL_CHOICE", "off")
    calls = 0

    async def mock_llm(messages, tools, **kwargs):
        nonlocal calls
        calls += 1
        kwargs["_finish_reason_sink"]["finish_reason"] = "stop"
        return {"content": "好的！", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.final_response == "好的！"
    assert calls == 1


async def test_continuation_streaming_accumulates_chunks():
    """流式续写:两段 chunk 拼接后一次性返回,续写轮仍走流式通道。"""
    calls = 0
    streamed_calls = 0

    async def mock_llm(messages, tools, *, on_chunk=None, **kwargs):
        nonlocal calls, streamed_calls
        calls += 1
        if on_chunk is not None:
            streamed_calls += 1
        sink = kwargs["_finish_reason_sink"]
        if calls == 1:
            sink["finish_reason"] = "length"
            if on_chunk is not None:
                await on_chunk("甲")
            return {"content": "甲", "tool_calls": None}
        sink["finish_reason"] = "stop"
        if on_chunk is not None:
            await on_chunk("乙")
        return {"content": "乙", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.final_response == "甲乙"
    assert result.output_continuations_used == 1
    assert calls == 2
    # 续写轮仍走流式(首段已流式 ⇒ 后续段同通道,增量语义不混拼)
    assert streamed_calls == 2


async def test_on_chunk_without_kwargs_does_not_crash():
    """固定签名但显式 on_chunk(无 **kwargs)⇒ 无回写槽,不得 KeyError 打死整轮。"""
    calls = 0

    async def mock_llm(messages, tools, *, on_chunk=None, tool_choice=None):
        nonlocal calls
        calls += 1
        if on_chunk is not None:
            await on_chunk("流式")
        return {"content": "流式", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.final_response == "流式"
    assert result.output_continuations_used == 0
    assert calls == 1


async def test_content_none_does_not_crash_segment_join():
    """2026-12-16:LLM 返回 content=None(只给 tool_calls 的端点常态)不得炸 join。

    实测产品分 3 条用例死于 `TypeError: sequence item 0: expected str instance,
    NoneType found`(agent_loop_v2 `content = "".join(_seg_content_parts)`):
    旧写法 .get("content", "") 在键存在、值为 None 时返回 None。修后 None 归一成
    空串,带 tool_calls 时照常执行工具并走到最终答复。
    """
    calls = 0

    async def mock_llm(messages, tools, **kwargs):
        nonlocal calls
        calls += 1
        if calls == 1:
            kwargs["_finish_reason_sink"]["finish_reason"] = "tool_calls"
            return {
                "content": None,
                "tool_calls": [
                    {"id": "t1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        kwargs["_finish_reason_sink"]["finish_reason"] = "stop"
        return {"content": "北京晴", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=5)
    result = await loop.run(_default_messages())

    assert result.success is True
    assert result.final_response == "北京晴"
    assert calls == 2
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
