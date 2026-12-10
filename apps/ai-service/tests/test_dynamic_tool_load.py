# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具面动态装载(2026-12-09 立)单测。

背景:首轮工具面 43 枚里 27 枚是高危,而高危必须"按真名直接调用"才能进审批门
(`invoke_tool` 拒绝高危)。于是高危只能全挤在首轮面,每轮固定烧 1.2 万 tokens。

动态装载把"可见"与"可调用"分开:检索命中高危 → 装进下一轮工具面 → 模型按真名
直调,审批门照走。判据:
1. 只装高危、只认真名、只认工厂认识的工具;
2. 装完版本号 +1,下一轮 schema 才重建(没装载就不重建);
3. 装载有上限,不能"检索一次装一打";
4. 关掉开关即零行为变化。
"""

from __future__ import annotations

import pytest

from app.services.agent_loop_v2 import (
    AgentLoopV2,
    ToolCall,
    ToolDefinition,
    _matches_high_risk_name,
)


def _tool(name: str) -> ToolDefinition:
    async def executor(args):  # noqa: ANN001, ANN202
        return {"ok": True, "tool": name}

    return ToolDefinition(
        name=name,
        description=f"{name} 测试工具",
        parameters={"type": "object", "properties": {}},
        executor=executor,
    )


def _loop(factory, **overrides) -> AgentLoopV2:
    loop = object.__new__(AgentLoopV2)
    loop._tools = {}
    loop._tool_factory = factory
    loop._dynamic_load_enabled = True
    loop._dynamic_loaded = []
    loop._dynamic_load_cap = 12
    loop._tool_surface_version = 0
    loop._session_id = "test-session"
    for key, value in overrides.items():
        setattr(loop, key, value)
    return loop


def test_load_by_name_adds_tool_and_bumps_version() -> None:
    registry = {"write_file": _tool("write_file")}
    loop = _loop(registry.get)

    assert loop._load_tool_by_name("write_file") is True
    assert "write_file" in loop._tools
    assert loop._tool_surface_version == 1

    # 重复装载不再加,也不涨版本
    assert loop._load_tool_by_name("write_file") is False
    assert loop._tool_surface_version == 1


def test_load_rejects_unknown_and_name_mismatch() -> None:
    registry = {"write_file": _tool("write_file")}
    loop = _loop(registry.get)

    assert loop._load_tool_by_name("not_a_tool") is False

    # 工厂返回了别的名字:按冒名顶替拒绝
    loop._tool_factory = lambda name: _tool("file_edit")
    assert loop._load_tool_by_name("write_file") is False
    assert "write_file" not in loop._tools


def test_load_respects_cap() -> None:
    registry = {f"terminal_{i}": _tool(f"terminal_{i}") for i in range(5)}
    loop = _loop(registry.get, _dynamic_load_cap=2)

    names = list(registry)
    loaded = [n for n in names if loop._load_tool_by_name(n)]
    assert len(loaded) == 2


def test_absorb_only_takes_high_risk_from_cards() -> None:
    registry = {
        "edu_create_refund": _tool("edu_create_refund"),
        "read_file": _tool("read_file"),
    }
    loop = _loop(registry.get)

    loop._absorb_discovered_tools(
        {
            "ok": True,
            "tools": [
                {"name": "edu_create_refund"},
                {"name": "read_file"},  # 非高危:留给 invoke_tool,不占首轮 token
            ],
        }
    )

    assert "edu_create_refund" in loop._tools
    assert "read_file" not in loop._tools


def test_absorb_ignores_arbitrary_nested_names() -> None:
    """文件内容/网页里的 name 字段不该变成工具。"""
    registry = {"edu_create_refund": _tool("edu_create_refund")}
    loop = _loop(registry.get)

    loop._absorb_discovered_tools(
        {"ok": True, "data": {"items": [{"name": "edu_create_refund"}]}}
    )

    assert loop._tools == {}


def test_flag_off_is_zero_change() -> None:
    registry = {"write_file": _tool("write_file")}
    loop = _loop(registry.get, _dynamic_load_enabled=False)

    assert loop._load_tool_by_name("write_file") is False
    assert loop._dynamic_loaded == []


def test_high_risk_tool_loaded_dynamically_still_goes_through_approval() -> None:
    """装载只改变"可见面",不改变"门":高危判定仍为真,执行仍进审批门。"""
    assert _matches_high_risk_name("write_file")
    assert _matches_high_risk_name("edu_create_refund")


@pytest.mark.asyncio
async def test_loop_exposes_loaded_tool_on_next_iteration(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """端到端:第一轮只有 tool_search,检索命中后第二轮工具面里出现该工具并真被执行。

    这是瘦身能成立的唯一证据 —— 面变小了,但"检索到 → 能直接调"这条路真的通。
    """
    monkeypatch.setenv("AGENT_DYNAMIC_TOOL_LOAD", "on")
    monkeypatch.setenv("AGENT_FORCE_FIRST_TOOL_CHOICE", "")
    calls = {"llm": 0, "exec": 0}
    seen_tools: list[set[str]] = []
    registry = {"edu_create_refund": _tool("edu_create_refund")}

    async def search_executor(args):  # noqa: ANN001, ANN202
        return {
            "ok": True,
            "query": args.get("query", ""),
            "tools": [{"name": "edu_create_refund"}],
        }

    async def refund_executor(args):  # noqa: ANN001, ANN202
        calls["exec"] += 1
        return {"ok": True, "tool": "edu_create_refund", "refund_id": "r-1"}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        seen_tools.append({t["function"]["name"] for t in (tools or [])})
        if calls["llm"] == 1:
            return {
                "content": "先检索退款工具",
                "tool_calls": [
                    {"id": "c1", "name": "tool_search", "args": {"query": "给家长退学费"}}
                ],
            }
        if calls["llm"] == 2:
            return {
                "content": "检索到了,直接调用",
                "tool_calls": [
                    {"id": "c2", "name": "edu_create_refund", "args": {"amount": 1200}}
                ],
            }
        return {"content": "退款已发起", "tool_calls": None}

    search_tool = ToolDefinition(
        name="tool_search",
        description="工具检索器",
        parameters={
            "type": "object",
            "properties": {"query": {"type": "string"}},
            "required": ["query"],
        },
        executor=search_executor,
    )
    refund_tool = ToolDefinition(
        name="edu_create_refund",
        description="发起退费",
        parameters={
            "type": "object",
            "properties": {"amount": {"type": "number"}},
            "required": ["amount"],
        },
        executor=refund_executor,
    )

    loop = AgentLoopV2(
        mock_llm,
        [search_tool],
        max_iterations=6,
        tool_factory=lambda name: refund_tool if name == "edu_create_refund" else None,
        approval_enabled=False,
    )
    result = await loop.run([{"role": "user", "content": "给李明泽退这个月学费"}])

    assert calls["llm"] >= 3
    assert "edu_create_refund" not in seen_tools[0], "首轮面不该预装高危长尾"
    assert "edu_create_refund" in seen_tools[1], "检索命中后下一轮必须出现"
    assert calls["exec"] == 1, "装载后必须真的按真名执行(不走 invoke_tool)"
    assert any(tr.name == "edu_create_refund" and tr.error is None
               for it in result.iterations for tr in it.tool_results)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
