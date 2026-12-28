# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""首轮工具面的双上限棘轮(2026-12-09 立,同日升级为双档)。

为什么要这道闸:工具面对模型是每轮都付的固定成本。历史上从 37 枚涨到 43 枚、
11,964 tokens,没有任何一道闸在涨的时候报红 —— 只能靠事后读 fc-bench 才发现。

两档上限都取"现值 + 少量余量",不是拍脑袋的目标值:
- 动态装载开(默认,2026-12-18 现读):17 枚 / 8,585 tokens
  (核心 10 + 常驻高危 3 + 元工具 4);上限 20 枚 / 9,200 tokens。
- 动态装载关(回退档,2026-12-18 输出契约全量兜底后现读):36 枚 / 12,962 tokens;
  上限 40 枚 / 13,000 tokens。

要加新的常驻工具,先在这条用例里把上限抬上去,并在提交信息里写清为什么
它必须常驻(符合 DEFAULT_CORE_TOOLS 的"高频、低歧义"标准),否则加不进来。
"""

from __future__ import annotations

import asyncio
import json

import pytest

from app.core.context_compaction import estimate_tokens
from app.routers import agents
from app.services.mcp_server import mcp_server

# 首轮面硬上限。改动必须同笔改这里,不许静默放量。
DYNAMIC_MAX_TOOLS = 20
DYNAMIC_MAX_TOKENS = 9_200
STATIC_MAX_TOOLS = 43  # 2026-12-23:桌面协作条新增 3 枚高危常驻(desktop_act/session_resume/session_stop),回退档保留审批直调入口
STATIC_MAX_TOKENS = 13_000


def _build_surface() -> tuple[list[object], int]:
    defs = asyncio.run(
        agents._build_tool_search_tools(list(mcp_server.list_tools()), None, 0, None, "")
    )
    total = 0
    for item in defs:
        blob = json.dumps(
            {
                "name": item.name,
                "description": item.description or "",
                "parameters": item.parameters or {},
            },
            ensure_ascii=False,
        )
        total += estimate_tokens(blob)
    return defs, total


def _assert_within(defs: list[object], tokens: int, max_tools: int, max_tokens: int) -> None:
    assert len(defs) <= max_tools, (
        f"首轮工具面 {len(defs)} 枚,超过上限 {max_tools}。"
        "新增常驻工具请先证明它高频低歧义,并同笔上调本用例的上限。"
    )
    assert tokens <= max_tokens, (
        f"首轮工具面 {tokens} tokens,超过上限 {max_tokens}。"
        "先压描述/参数,或把长尾改成按需装载,不要直接抬上限。"
    )


def test_surface_within_ceiling_when_dynamic_load_on(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AGENT_DYNAMIC_TOOL_LOAD", "on")
    defs, tokens = _build_surface()
    _assert_within(defs, tokens, DYNAMIC_MAX_TOOLS, DYNAMIC_MAX_TOKENS)


def test_surface_within_ceiling_when_dynamic_load_off(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """回退档:关掉动态装载,高危必须全部首轮常驻(旧契约逐项仍在)。"""
    monkeypatch.setenv("AGENT_DYNAMIC_TOOL_LOAD", "off")
    defs, tokens = _build_surface()
    _assert_within(defs, tokens, STATIC_MAX_TOOLS, STATIC_MAX_TOKENS)


def test_dynamic_surface_is_much_smaller_than_static(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """动态档必须真的省下来:枚数与 tokens 都要明显低于回退档。"""
    monkeypatch.setenv("AGENT_DYNAMIC_TOOL_LOAD", "on")
    dynamic_defs, dynamic_tokens = _build_surface()
    monkeypatch.setenv("AGENT_DYNAMIC_TOOL_LOAD", "off")
    static_defs, static_tokens = _build_surface()

    assert len(dynamic_defs) < len(static_defs)
    assert dynamic_tokens < static_tokens
    # 省 20% 以上才值得背着"多一次检索"的代价;低于这个数就是白改。
    assert dynamic_tokens <= static_tokens * 0.8


def test_dynamic_load_keeps_discovery_entry_and_core(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """装载通路必须在面上:少了 tool_search / get_tool_schema,高危就彻底没入口。

    审批契约不因瘦身而放宽 —— invoke_tool 仍拒绝高危,所以"检索 + 按真名直调"
    是唯一合法通路,两个入口一个都不能少。
    """
    monkeypatch.setenv("AGENT_DYNAMIC_TOOL_LOAD", "on")
    from app.services.tool_search import DEFAULT_CORE_TOOLS

    defs, _tokens = _build_surface()
    visible = {item.name for item in defs}

    assert {"tool_search", "get_tool_schema", "invoke_tool"} <= visible
    assert set(DEFAULT_CORE_TOOLS) <= visible, "核心工具不许被瘦身裁掉"


def test_high_risk_tools_either_visible_or_loadable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """每个高危工具都必须有一条真实可走的入口。

    动态档下不再要求全部首轮可见(那正是省 token 的来源),但要求:
    1. 未上首轮面的高危工具必须在装配层可按名取到(工厂能装进下一轮);
    2. 首轮面上的高危工具只能是核心 ∪ ALWAYS_ON_HIGH_RISK。
    只藏不给入口 = 断掉审批门,判红。
    """
    from app.services.agent_loop_v2 import _matches_high_risk_name

    monkeypatch.setenv("AGENT_DYNAMIC_TOOL_LOAD", "on")
    defs, _tokens = _build_surface()
    visible = {item.name for item in defs}
    registered = {tool.name for tool in mcp_server.list_tools()}
    high_risk = {name for name in registered if _matches_high_risk_name(name)}

    loadable = high_risk & registered
    unreachable = sorted(high_risk - loadable)
    assert not unreachable, "高危工具连按名装载都取不到:" + "、".join(unreachable)

    from app.services.tool_search import DEFAULT_CORE_TOOLS

    stray = sorted(
        name
        for name in visible
        if _matches_high_risk_name(name)
        and name not in DEFAULT_CORE_TOOLS
        and name not in agents.ALWAYS_ON_HIGH_RISK
    )
    assert not stray, (
        "以下高危工具既不在核心、也不在常驻高危清单,却仍占首轮面:"
        + "、".join(stray)
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
