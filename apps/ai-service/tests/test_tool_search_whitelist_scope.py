# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""白名单区间的装载边界回归（2026-12-05）。

钉住 41–164 枚白名单这一档的真实行为。既有 `test_tool_search.py` 的 12 处
`_build_tool_search_tools(...)` 调用全部传 `None`（空名单），于是这一档从未被断言：

1. 白名单超过检索阈值（40）时走检索装载，常驻面只含核心/高危/元工具；
2. 白名单内的长尾工具经 `tool_search` 仍可命中（不是“被静默清空”）；
3. 白名单外的工具在检索面零命中（`scope` 边界不是摆设）。
"""

from __future__ import annotations

from dataclasses import dataclass

import pytest


@dataclass
class FakeTool:
    name: str
    description: str
    input_schema: dict


def _tool(name: str, description: str) -> FakeTool:
    return FakeTool(
        name=name,
        description=description,
        input_schema={
            "type": "object",
            "properties": {"keyword": {"type": "string"}},
        },
    )


def _registry() -> tuple[list[FakeTool], list[str]]:
    """构造 60 枚注册表与 45 枚白名单：白名单内有长尾，白名单外有独有关键词。"""
    base = [
        _tool("read_file", "读取文件内容"),
        _tool("write_file", "写入文件内容"),
        _tool("run_command", "执行终端命令"),
        _tool("tool_search", "按关键词检索可用工具"),
        _tool("invoke_tool", "调用检索到的工具"),
        _tool("get_tool_schema", "反查工具完整参数"),
    ]
    inner_longtail = [
        _tool(f"hr_roster_{i}", f"员工花名册查询第{i}类，含在职与离职筛选")
        for i in range(30)
    ]
    inner_tail = [_tool("hr_attendance_board", "员工考勤看板，按部门汇总")]
    outer = [
        _tool(f"fin_fx_settle_{i}", f"跨境结汇台账导出第{i}批，含汇率快照")
        for i in range(23)
    ]
    registry = [*base, *inner_longtail, *inner_tail, *outer]
    whitelist = [t.name for t in [*base, *inner_longtail, *inner_tail]]
    assert len(registry) == 60 and len(whitelist) == 37
    return registry, whitelist


@pytest.mark.asyncio
async def test_whitelist_above_threshold_keeps_scope_reachable(monkeypatch) -> None:
    from app.routers import agents

    monkeypatch.delenv("TOOL_SEARCH", raising=False)

    registry, whitelist = _registry()
    built = await agents._build_tool_search_tools(registry, whitelist, 0, "sess-scope")

    names = {tool.name for tool in built}
    # 元工具必须齐备：检索入口、调用入口、参数反查入口。
    assert {"tool_search", "invoke_tool", "get_tool_schema"} <= names
    # 常驻面不得把整张注册表端上去。
    assert len(names) < len(registry)
    # 白名单外的工具不得进常驻面。
    assert not {n for n in names if n.startswith("fin_fx_settle_")}

    search = next(tool for tool in built if tool.name == "tool_search")
    payload = await search.executor({"query": "员工花名册", "limit": 8})
    hit_names = {card["name"] for card in payload["tools"]}
    assert payload["ok"] is True
    assert hit_names, "白名单内的长尾工具必须能被检索到"
    assert hit_names <= set(whitelist), "检索结果不得越出白名单"
    assert any(name.startswith("hr_roster_") for name in hit_names)

    outside = await search.executor({"query": "跨境结汇", "limit": 8})
    assert outside["ok"] is True
    assert outside["count"] == 0, "白名单外的工具必须零命中"
    assert not {card["name"] for card in outside["tools"]}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
