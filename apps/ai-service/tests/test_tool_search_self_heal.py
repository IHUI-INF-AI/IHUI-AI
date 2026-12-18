# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""服务端工具检索的同轮自愈：名字解析、错拼建议、重复检索不重贴 schema。

对应 CLI 侧已量过的三条行为（tool-name-resolve / suggest-typo /
tool-search-response-economy），这里是服务端等价面。判据只钉行为，不钉文案。
"""

from __future__ import annotations

from dataclasses import dataclass

import pytest

from app.services.tool_search import (
    resolve_tool_name,
    suggest_tool_names,
)


@dataclass
class FakeTool:
    name: str
    description: str
    input_schema: dict


def _tools() -> list[FakeTool]:
    return [
        FakeTool(
            name="edu_list_arrears",
            description="查询学员欠费名单，按班级/关键词筛选",
            input_schema={"type": "object", "properties": {"keyword": {"type": "string"}}},
        ),
        FakeTool(
            name="edu_send_fee_reminder",
            description="给单个家长发送缴费提醒",
            input_schema={"type": "object", "properties": {"student_id": {"type": "string"}}},
        ),
        FakeTool(
            name="edu_payment_summary",
            description="按班级汇总缴费与欠费金额",
            input_schema={"type": "object", "properties": {"class_id": {"type": "string"}}},
        ),
        FakeTool(
            name="read_file",
            description="读取文件内容",
            input_schema={"type": "object", "properties": {"path": {"type": "string"}}},
        ),
        FakeTool(
            name="run_command",
            description="执行命令",
            input_schema={"type": "object", "properties": {"command": {"type": "string"}}},
        ),
    ]


def test_suggest_typo_returns_closest_visible_name() -> None:
    names = ["read_file", "write_file", "run_command"]
    assert suggest_tool_names("read_filez", names)[0] == "read_file"


def test_suggest_respects_visible_scope() -> None:
    # 建议只能来自传入的可见面：看不见的工具名不能被建议泄露。
    assert suggest_tool_names("secret_tool", ["read_file"]) == []


def test_resolve_wrapper_and_case_variants() -> None:
    names = ["read_file", "write_file"]
    assert resolve_tool_name("functions.read_file", names) == ("read_file", False)
    assert resolve_tool_name("mcp__ihui__read_file", names) == ("read_file", False)
    assert resolve_tool_name("read-file", names) == ("read_file", False)
    assert resolve_tool_name("read_file_tool", names) == ("read_file", False)


def test_resolve_ambiguity_refuses_to_guess() -> None:
    resolved, ambiguous = resolve_tool_name("foo-bar", ["foo_bar", "foobar"])
    assert resolved is None
    assert ambiguous is True


def test_resolve_does_not_cross_semantic_names() -> None:
    # Bash→run_command 属于语义猜测，只给建议、不自动执行。
    assert resolve_tool_name("Bash", ["run_command"]) == (None, False)


@pytest.mark.asyncio
async def test_search_empty_result_offers_suggestion(monkeypatch) -> None:
    from app.routers import agents
    from app.services import tool_search as tool_search_module

    monkeypatch.setenv("TOOL_SEARCH_TWO_STAGE", "on")
    # 服务端 BM25 带查询扩展，真实错拼未必落空；这里桩住检索内核，
    # 只钉“visible 为空时必须给可见面内的落点”这一条行为。
    monkeypatch.setattr(
        tool_search_module.ToolSearchIndex,
        "search",
        # 2026-12-08：桩签名跟上实现 —— `search` 自 0e8 版起带 keyword-only `cap`
        # （search_auto 走 `search(query, limit, cap=cap)`），旧桩只收两个位置参数，
        # 会在 traceback 里以 TypeError 掩盖真正要判的"空结果给落点"行为。
        lambda self, query, limit=5, **kwargs: [],
    )
    tools = await agents._build_tool_search_tools(_tools(), None, 0, "")
    search = next(tool for tool in tools if tool.name == "tool_search")

    result = await search.executor({"query": "read_filez"})

    assert result["count"] == 0
    assert "read_file" in result.get("suggestions", [])


@pytest.mark.asyncio
async def test_search_repeat_query_does_not_repeat_full_schema(monkeypatch) -> None:
    from app.routers import agents

    monkeypatch.setenv("TOOL_SEARCH_TWO_STAGE", "on")
    tools = await agents._build_tool_search_tools(_tools(), None, 0, "")
    search = next(tool for tool in tools if tool.name == "tool_search")

    first = await search.executor({"query": "read_file"})
    assert first["tools"][0]["name"] == "read_file"
    assert first["tools"][0]["schema_loaded"] is True
    assert "input_schema" in first["tools"][0]

    second = await search.executor({"query": "read_file"})
    assert second["tools"][0]["name"] == "read_file"
    assert second["tools"][0].get("schema_already_returned") is True
    assert "input_schema" not in second["tools"][0]


@pytest.mark.asyncio
async def test_invoke_accepts_wrapper_name_and_suggests_on_unknown(monkeypatch) -> None:
    from app.routers import agents
    from app.services.mcp_server import mcp_server

    calls: list[str] = []

    async def fake_call_tool(name, args, **kwargs):
        calls.append(name)
        return {"ok": True, "name": name, "args": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setenv("TOOL_SEARCH_TWO_STAGE", "on")
    tools = await agents._build_tool_search_tools(_tools(), None, 0, "")
    invoke = next(tool for tool in tools if tool.name == "invoke_tool")

    accepted = await invoke.executor(
        {"tool_name": "functions.read_file", "arguments": {"path": "a.txt"}}
    )
    assert accepted["ok"] is True
    assert calls == ["read_file"]

    missing = await invoke.executor(
        {"tool_name": "edu_payment_summar", "arguments": {}}
    )
    assert missing["ok"] is False
    assert "edu_payment_summary" in missing.get("suggestions", [])
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
