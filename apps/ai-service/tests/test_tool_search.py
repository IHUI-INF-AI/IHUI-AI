# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""tool_search 生产内核的最小回归：检索命中、条数上限、默认 auto 装载策略。"""

from __future__ import annotations

from dataclasses import dataclass

import pytest

from app.services.tool_search import (
    ToolSearchIndex,
    expand_query,
    is_tool_search_embedding_enabled,
    is_tool_search_enabled,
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


def test_search_prefers_arrears_for_colloquial_query() -> None:
    index = ToolSearchIndex(_tools())
    hits = index.search("谁没交钱", 5)
    assert hits[0].name == "edu_list_arrears"
    assert hits[0].input_schema["properties"]["keyword"]["type"] == "string"


def test_search_respects_limit() -> None:
    index = ToolSearchIndex(_tools())
    hits = index.search("缴费", 2)
    assert len(hits) == 2


def test_sheet_intent_surfaces_workbook_tools_beyond_bm25_top12() -> None:
    """表格/工作簿查询必须有确定性候选兜底，不能被“报销/费用”类 HR 工具挤出可见面。"""
    tools = [
        FakeTool(
            name="hr_my_payroll",
            description="查询我的工资、报销、费用、金额明细",
            input_schema={"type": "object", "properties": {}},
        ),
        FakeTool(
            name="ai_reimbursement",
            description="查询报销单金额与费用明细",
            input_schema={"type": "object", "properties": {}},
        ),
        FakeTool(
            name="workbook_open",
            description="打开工作簿文件，返回会话句柄与工作表清单",
            input_schema={"type": "object", "properties": {}},
        ),
        FakeTool(
            name="workbook_read_range",
            description="按 A1 区域读取工作簿单元格",
            input_schema={"type": "object", "properties": {}},
        ),
        FakeTool(
            name="document_tables",
            description="提取文档中的规范化数据表格",
            input_schema={"type": "object", "properties": {}},
        ),
        FakeTool(
            name="parse_document",
            description="解析本地文档为文本，支持 xlsx/docx/pdf",
            input_schema={"type": "object", "properties": {}},
        ),
    ]
    index = ToolSearchIndex(tools)
    query = "帮我核对 data/费用明细.xlsx 里 A款 的金额是多少，不要改动表格。"
    hits = index.search(query, 4)
    names = [h.name for h in hits]
    assert "workbook_open" in names
    assert "workbook_read_range" in names
    assert len(hits) == 4


def test_sheet_query_keeps_full_table_tool_group_in_visible_limit() -> None:
    """188 工具实测：普通重排会把 workbook_open/document_tables 挤出 top8，表格意图须整组保底。"""
    tools = [
        FakeTool(
            name=f"noise_tool_{i}",
            description="订单金额汇总、客户订单号查询、表格数据核对、公司财务统计",
            input_schema={"type": "object", "properties": {}},
        )
        for i in range(10)
    ] + [
        FakeTool(
            name="workbook_open",
            description="打开工作簿文件，返回会话句柄与工作表清单",
            input_schema={"type": "object", "properties": {}},
        ),
        FakeTool(
            name="workbook_read_range",
            description="按 A1 区域读取工作簿单元格",
            input_schema={"type": "object", "properties": {}},
        ),
        FakeTool(
            name="document_tables",
            description="提取文档中的规范化数据表格",
            input_schema={"type": "object", "properties": {}},
        ),
        FakeTool(
            name="parse_document",
            description="解析本地文档为文本，支持 xlsx/docx/pdf",
            input_schema={"type": "object", "properties": {}},
        ),
    ]
    index = ToolSearchIndex(tools)
    hits = index.search("核对一下 data/订单表.xlsx，丁公司的金额总和是多少？", 4)
    names = {h.name for h in hits}
    assert {"workbook_open", "workbook_read_range", "document_tables", "parse_document"} <= names
    assert len(hits) == 4


def test_examples_expand_search_document() -> None:
    from app.services.tool_search import _document

    tool = FakeTool(
        name="browser_navigate",
        description="浏览器导航到指定 URL",
        input_schema={"type": "object", "properties": {}},
    )
    tokens = _document(tool, examples=["打开后台页面"])
    assert "后台" in tokens
    assert "打开" in tokens


def test_expand_query_maps_variant_to_canonical() -> None:
    synonyms = [{"canonical": "欠费", "variants": ["没交钱", "未缴"]}]
    expanded = expand_query("谁没交钱", synonyms)
    assert "欠费" in expanded


def test_tool_search_default_auto_by_tool_count(monkeypatch) -> None:
    """默认 auto：大工具面自动检索装载，小工具面全量直给，显式开关压过 auto。"""
    monkeypatch.delenv("TOOL_SEARCH_ENABLED", raising=False)
    assert is_tool_search_enabled(10) is False
    assert is_tool_search_enabled(40) is False
    assert is_tool_search_enabled(41) is True
    assert is_tool_search_enabled(None) is False
    monkeypatch.setenv("TOOL_SEARCH_ENABLED", "off")
    assert is_tool_search_enabled(159) is False
    monkeypatch.setenv("TOOL_SEARCH_ENABLED", "on")
    assert is_tool_search_enabled(1) is True


def test_tool_selector_default_off_and_parse(monkeypatch) -> None:
    from app.services.tool_search import ToolSearchHit
    from app.services.tool_selector import (
        _parse_tool,
        is_tool_selector_enabled,
        needs_selection,
        selector_margin,
    )

    monkeypatch.delenv("TOOL_SELECTOR_ENABLED", raising=False)
    assert is_tool_selector_enabled() is False
    monkeypatch.setenv("TOOL_SELECTOR_ENABLED", "on")
    assert is_tool_selector_enabled() is True
    assert _parse_tool('{"tool":"read_file"}', ["read_file", "run_command"]) == "read_file"
    assert _parse_tool("not-json", ["read_file"]) is None

    monkeypatch.delenv("TOOL_SELECTOR_MARGIN", raising=False)
    assert selector_margin() == 0.05
    close = [
        ToolSearchHit("a", "", {}, 0.90),
        ToolSearchHit("b", "", {}, 0.87),
    ]
    far = [
        ToolSearchHit("a", "", {}, 0.90),
        ToolSearchHit("b", "", {}, 0.80),
    ]
    assert needs_selection(close) is True
    assert needs_selection(far) is False


@pytest.mark.asyncio
async def test_tool_search_selector_reorders_and_survives_error(monkeypatch) -> None:
    from app.routers import agents
    from app.services import tool_selector

    monkeypatch.setenv("TOOL_SEARCH_ENABLED", "on")
    monkeypatch.setenv("TOOL_SELECTOR_ENABLED", "on")

    def fake_select(query, hits):
        return {
            "name": "edu_payment_summary",
            "provider": "fake",
            "model": "fake",
            "latency_ms": 1,
        }

    monkeypatch.setattr(tool_selector, "select_tool", fake_select)
    tools = await agents._build_tool_search_tools(_tools(), None, 0, "sess-test")
    search = next(tool for tool in tools if tool.name == "tool_search")

    result = await search.executor({"query": "缴费", "select": True})
    assert result["selected"] == "edu_payment_summary"
    assert result["tools"][0]["name"] == "edu_payment_summary"

    def failing_select(query, hits):
        return {"error": "boom", "provider": "fake", "model": "fake"}

    monkeypatch.setattr(tool_selector, "select_tool", failing_select)
    result = await search.executor({"query": "缴费", "select": True})
    assert result["ok"] is True
    assert result["selector_error"] == "boom"
    assert "selected" not in result


@pytest.mark.asyncio
async def test_router_exposes_meta_and_rejects_high_risk_invoke(monkeypatch) -> None:
    from app.routers import agents
    from app.services.mcp_server import mcp_server

    async def fake_call_tool(name, args, **kwargs):
        return {"ok": True, "name": name, "args": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = await agents._build_tool_search_tools(_tools(), None, 0, "")
    names = {tool.name for tool in tools}
    assert {
        "tool_search",
        "invoke_tool",
        "run_tool_plan",
        "read_file",
        "run_command",
    }.issubset(names)

    invoke = next(tool for tool in tools if tool.name == "invoke_tool")
    rejected = await invoke.executor({"tool_name": "run_command", "arguments": {"command": "echo x"}})
    assert rejected["ok"] is False
    assert "高危工具" in rejected["error"]

    accepted = await invoke.executor({"tool_name": "read_file", "arguments": {"path": "a.txt"}})
    assert accepted["ok"] is True
    assert accepted["name"] == "read_file"


@pytest.mark.asyncio
async def test_run_tool_plan_executes_sequential_and_rejects_high_risk(monkeypatch) -> None:
    from app.routers import agents
    from app.services.mcp_server import mcp_server

    calls: list[tuple[str, dict]] = []

    async def fake_call_tool(name, args, **kwargs):
        calls.append((name, args))
        return {"ok": True, "name": name, "args": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = [
        *_tools(),
        FakeTool(
            name="finance_ledger_ops",
            description="记账/改账/删账",
            input_schema={"type": "object", "properties": {}},
        ),
    ]
    tools = await agents._build_tool_search_tools(tools, None, 0, "sess-plan")
    plan = next(tool for tool in tools if tool.name == "run_tool_plan")

    blocked = await plan.executor(
        {"steps": [{"tool": "run_command", "arguments": {"command": "echo x"}}]}
    )
    assert blocked["ok"] is False
    assert blocked["errorCode"] == "TOOL_NOT_PLANNABLE"

    write_action = await plan.executor(
        {"steps": [{"tool": "finance_ledger_ops", "arguments": {}}]}
    )
    assert write_action["ok"] is False
    assert write_action["errorCode"] == "TOOL_NOT_READ_ONLY"

    unknown = await plan.executor(
        {"steps": [{"tool": "not_in_scope", "arguments": {}}]}
    )
    assert unknown["errorCode"] == "TOOL_NOT_VISIBLE"
    assert calls == []

    # 名字写歪要带候选(2026-12-08 补):旧回执只说"不在可见面",模型只能瞎猜
    # 下一个名字,执行层实测连调 4 次 run_tool_plan 都卡在这一步。
    misspelled = await plan.executor(
        {"steps": [{"tool": "read_fil", "arguments": {}}]}
    )
    assert misspelled["errorCode"] == "TOOL_NOT_VISIBLE"
    assert misspelled["suggestions"], "近似名必须回候选"
    assert "read_file" in misspelled["suggestions"]
    assert "read_file" in misspelled["error"]
    assert calls == []

    result = await plan.executor(
        {
            "steps": [
                {"id": "read-1", "tool": "read_file", "arguments": {"path": "a.txt"}},
                {"id": "read-2", "tool": "read_file", "arguments": {"path": "b.txt"}},
            ],
            "parallel": False,
        }
    )
    assert result["ok"] is True
    assert result["count"] == 2
    assert [item["id"] for item in result["results"]] == ["read-1", "read-2"]
    assert [name for name, _ in calls] == ["read_file", "read_file"]

    # strict 档的可选参数被表达成 nullable，模型会写 null；计划器必须和单工具
    # 入口一样先剥掉可选 null，不能因为一个 class_id=None 把整条计划判死。
    optional_null = await plan.executor(
        {
            "steps": [
                {
                    "id": "summary-1",
                    "tool": "edu_payment_summary",
                    "arguments": {"class_id": None},
                }
            ]
        }
    )
    assert optional_null["ok"] is True
    assert calls[-1] == ("edu_payment_summary", {})


@pytest.mark.asyncio
async def test_run_tool_plan_write_steps_require_approval_context(monkeypatch) -> None:
    """写计划只在宿主批准后的上下文里执行;模型参数本身不能伪造批准位。"""
    from app.routers import agents
    from app.services.mcp_server import mcp_server
    from app.services.tool_plan_policy import (
        plan_has_write_steps,
        plan_requires_user_approval,
        plan_write_approval,
    )

    calls: list[tuple[str, dict]] = []

    async def fake_call_tool(name, args, **kwargs):
        calls.append((name, args))
        return {"ok": True, "name": name, "args": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = [
        *_tools(),
        FakeTool(
            name="finance_ledger_ops",
            description="记账/改账/删账",
            input_schema={"type": "object", "properties": {}},
        ),
    ]
    built = await agents._build_tool_search_tools(tools, None, 0, "sess-write-plan")
    plan = next(tool for tool in built if tool.name == "run_tool_plan")
    steps = {"steps": [{"tool": "finance_ledger_ops", "arguments": {}}]}

    assert plan_has_write_steps(steps, {"finance_ledger_ops"}) is True
    assert plan_has_write_steps({"steps": [{"tool": "ls"}]}, {"list_files"}) is False
    assert plan_requires_user_approval(
        steps,
        {"finance_ledger_ops"},
        approval_enabled=True,
        permission_mode="default",
        policy=None,
    )
    assert not plan_requires_user_approval(
        steps,
        {"finance_ledger_ops"},
        approval_enabled=False,
        permission_mode="default",
        policy=None,
    )
    assert not plan_requires_user_approval(
        steps,
        {"finance_ledger_ops"},
        approval_enabled=True,
        permission_mode="bypassPermissions",
        policy=None,
    )
    assert not plan_requires_user_approval(
        steps,
        {"finance_ledger_ops"},
        approval_enabled=True,
        permission_mode="default",
        policy="never",
    )

    blocked = await plan.executor(steps)
    assert blocked["ok"] is False
    assert blocked["errorCode"] == "TOOL_NOT_READ_ONLY"
    assert calls == []

    with plan_write_approval():
        approved = await plan.executor(steps)
    assert approved["ok"] is True
    assert calls == [("finance_ledger_ops", {})]


@pytest.mark.asyncio
async def test_run_tool_plan_allows_query_prefix_as_read_only(monkeypatch) -> None:
    """`query_*` 是业务读接口，不能因为不在 list/read/get 前缀里被计划器误拒。"""
    from app.routers import agents
    from app.services.mcp_server import mcp_server

    calls: list[tuple[str, dict]] = []

    async def fake_call_tool(name, args, **kwargs):
        calls.append((name, args))
        return {"ok": True, "name": name, "args": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = [
        *_tools(),
        FakeTool(
            name="query_inventory",
            description="查库存",
            input_schema={"type": "object", "properties": {"sku": {"type": "string"}}},
        ),
    ]
    built = await agents._build_tool_search_tools(tools, None, 0, "sess-query-plan")
    plan = next(tool for tool in built if tool.name == "run_tool_plan")
    assert "query_inventory" in plan.parameters["properties"]["steps"]["items"]["properties"]["tool"]["enum"]

    result = await plan.executor(
        {"steps": [{"tool": "query_inventory", "arguments": {"sku": "SKU-1"}}]}
    )
    assert result["ok"] is True
    assert calls == [("query_inventory", {"sku": "SKU-1"})]


@pytest.mark.asyncio
async def test_run_tool_plan_normalizes_readonly_aliases(monkeypatch) -> None:
    from app.routers import agents
    from app.services.mcp_server import mcp_server

    calls: list[tuple[str, dict]] = []

    async def fake_call_tool(name, args, **kwargs):
        calls.append((name, args))
        return {"ok": True, "name": name, "args": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = [
        *_tools(),
        FakeTool(
            name="list_files",
            description="列出目录",
            input_schema={"type": "object", "properties": {"path": {"type": "string"}}},
        ),
    ]
    built = await agents._build_tool_search_tools(tools, None, 0, "sess-alias")
    plan = next(tool for tool in built if tool.name == "run_tool_plan")

    result = await plan.executor(
        {
            "steps": [
                {"tool": "ls", "arguments": {"path": "."}},
                {"tool": "cat", "arguments": {"path": "README.md"}},
                {
                    "tool": "invoke_tool:tool_search:list_files",
                    "arguments": {"path": "."},
                },
            ]
        }
    )
    assert result["ok"] is True
    assert [item["tool"] for item in result["results"]] == [
        "list_files",
        "read_file",
        "list_files",
    ]
    assert [name for name, _ in calls] == ["list_files", "read_file", "list_files"]


@pytest.mark.asyncio
async def test_run_tool_plan_fail_fast_marks_remaining_skipped(monkeypatch) -> None:
    from app.routers import agents
    from app.services.mcp_server import mcp_server

    async def fake_call_tool(name, args, **kwargs):
        if args.get("path") == "bad.txt":
            return {"ok": False, "error": "boom"}
        return {"ok": True, "name": name, "args": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = await agents._build_tool_search_tools(_tools(), None, 0, "sess-plan")
    plan = next(tool for tool in tools if tool.name == "run_tool_plan")

    result = await plan.executor(
        {
            "steps": [
                {"tool": "read_file", "arguments": {"path": "bad.txt"}},
                {"tool": "read_file", "arguments": {"path": "good.txt"}},
            ],
            "fail_fast": True,
        }
    )
    assert result["ok"] is False
    assert result["success_count"] == 0
    assert result["results"][1]["errorCode"] == "SKIPPED_AFTER_FAILURE"


@pytest.mark.asyncio
async def test_run_tool_plan_parallel_runs_all_steps(monkeypatch) -> None:
    from app.routers import agents
    from app.services.mcp_server import mcp_server

    async def fake_call_tool(name, args, **kwargs):
        return {"ok": True, "name": name, "args": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = await agents._build_tool_search_tools(_tools(), None, 0, "sess-plan")
    plan = next(tool for tool in tools if tool.name == "run_tool_plan")
    result = await plan.executor(
        {
            "steps": [
                {"tool": "read_file", "arguments": {"path": "a.txt"}},
                {"tool": "read_file", "arguments": {"path": "b.txt"}},
            ],
            "parallel": True,
        }
    )
    assert result["ok"] is True
    assert result["success_count"] == 2


@pytest.mark.asyncio
async def test_invoke_tool_emits_inner_tool_after_event(monkeypatch) -> None:
    from app.routers import agents
    from app.services.hook_engine import hook_engine
    from app.services.mcp_server import mcp_server

    events: list[tuple[str, dict]] = []

    async def fake_emit(event: str, payload: dict) -> None:
        events.append((event, payload))

    async def fake_call_tool(name, args, **kwargs):
        return {"ok": True, "name": name, "args": args}

    monkeypatch.setattr(hook_engine, "emit", fake_emit)
    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = await agents._build_tool_search_tools(_tools(), None, 0, "sess-test")
    invoke = next(tool for tool in tools if tool.name == "invoke_tool")

    result = await invoke.executor(
        {"tool_name": "read_file", "arguments": {"path": "a.txt"}}
    )
    assert result["ok"] is True
    assert events and events[-1][0] == "tool.after"
    payload = events[-1][1]
    assert payload["source"] == "invoke_tool"
    assert payload["tool_results"][0]["name"] == "read_file"
    assert payload["tool_results"][0]["status"] == "ok"


@pytest.mark.asyncio
async def test_invoke_tool_event_marks_failure(monkeypatch) -> None:
    from app.routers import agents
    from app.services.hook_engine import hook_engine
    from app.services.mcp_server import mcp_server

    events: list[tuple[str, dict]] = []

    async def fake_emit(event: str, payload: dict) -> None:
        events.append((event, payload))

    async def fake_call_tool(name, args, **kwargs):
        return {"ok": False, "error": "boom", "errorCode": "BOOM"}

    monkeypatch.setattr(hook_engine, "emit", fake_emit)
    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = await agents._build_tool_search_tools(_tools(), None, 0, "sess-test")
    invoke = next(tool for tool in tools if tool.name == "invoke_tool")

    result = await invoke.executor(
        {"tool_name": "read_file", "arguments": {"path": "a.txt"}}
    )
    assert result["ok"] is False
    payload = events[-1][1]
    assert payload["tool_results"][0]["status"] == "error"
    assert payload["tool_results"][0]["error_type"] == "BOOM"


@pytest.mark.asyncio
async def test_invoke_tool_forwards_jwt_user_id_to_mcp(monkeypatch) -> None:
    """2026-11-29 真实 E2E 回归：invoke_tool 内层必须带 JWT 主体。

    edu_* 与 api-tools 都是靠 mcp_server.call_tool(user_id=...) 注入
    __user_id 再签内部票；丢掉它就会在真实 `/api/agents/execute` 里
    稳定报 INTERNAL_AUTH_UNAVAILABLE，检索选对了也执行不了。
    """
    from app.routers import agents
    from app.services.mcp_server import mcp_server

    calls: list[dict] = []

    async def fake_call_tool(name, args, **kwargs):
        calls.append({"name": name, **kwargs})
        return {"ok": True, "name": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = await agents._build_tool_search_tools(
        _tools(), None, 0, "sess-e2e", "96c148d0-763d-4100-b35f-8157491a2cbb"
    )
    invoke = next(tool for tool in tools if tool.name == "invoke_tool")

    result = await invoke.executor(
        {"tool_name": "read_file", "arguments": {"path": "a.txt"}}
    )
    assert result["ok"] is True
    assert calls[-1]["name"] == "read_file"
    assert calls[-1]["user_id"] == "96c148d0-763d-4100-b35f-8157491a2cbb"
    assert calls[-1]["session_id"] == "sess-e2e"


@pytest.mark.asyncio
async def test_resident_tool_forwards_jwt_user_id_to_mcp(monkeypatch) -> None:
    """常驻高危工具直调同样必须带主体（审批门之外的 handler 也依赖它）。"""
    from app.routers import agents
    from app.services.mcp_server import mcp_server

    calls: list[dict] = []

    async def fake_call_tool(name, args, **kwargs):
        calls.append({"name": name, **kwargs})
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    tools = await agents._build_tool_search_tools(
        _tools(), None, 0, "sess-e2e", "96c148d0-763d-4100-b35f-8157491a2cbb"
    )
    resident = next(tool for tool in tools if tool.name == "run_command")
    result = await resident.executor({"command": "echo x"})
    assert result["ok"] is True
    assert calls[-1]["name"] == "run_command"
    assert calls[-1]["user_id"] == "96c148d0-763d-4100-b35f-8157491a2cbb"


def test_embedding_defaults_to_auto_following_vector_file(monkeypatch) -> None:
    monkeypatch.delenv("TOOL_SEARCH_EMBEDDING", raising=False)
    from app.services import tool_search

    # 默认 auto：与离线向量文件存在性一致（文件缺失/损坏 ⇒ False ⇒ 回退纯 BM25）。
    assert is_tool_search_embedding_enabled() is tool_search.EMBEDDING_FILE.exists()


def test_two_stage_default_on_and_compact_card(monkeypatch) -> None:
    from app.routers import agents
    from app.services.tool_search import (
        ToolSearchHit,
        is_tool_search_two_stage_enabled,
    )

    monkeypatch.delenv("TOOL_SEARCH_TWO_STAGE", raising=False)
    assert is_tool_search_two_stage_enabled() is True
    monkeypatch.setenv("TOOL_SEARCH_TWO_STAGE", "off")
    assert is_tool_search_two_stage_enabled() is False

    hit = ToolSearchHit(
        name="read_file",
        description="读取文件",
        input_schema={"type": "object", "properties": {"path": {"type": "string"}}},
        score=0.91,
    )
    compact = agents._compact_search_hit(hit)
    assert compact["name"] == "read_file"
    assert compact["schema_loaded"] is False
    assert "input_schema" not in compact

    second = ToolSearchHit(
        name="write_file",
        description="写文件",
        input_schema={"type": "object", "properties": {"path": {"type": "string"}}},
        score=0.72,
    )
    cards = agents._search_tool_cards([hit, second], True)
    assert cards[0]["schema_loaded"] is True
    assert cards[0]["input_schema"]["type"] == "object"
    assert cards[1]["schema_loaded"] is False
    assert "input_schema" not in cards[1]


def test_hybrid_uses_vectors_when_query_vector_available() -> None:
    tools = _tools()
    embeddings = {tool.name: [0.0, 1.0] for tool in tools}
    embeddings["edu_list_arrears"] = [1.0, 0.0]
    index = ToolSearchIndex(tools, embeddings=embeddings, embed_query=lambda _: [1.0, 0.0])
    hits = index.search("zzzz", 1)
    assert hits[0].name == "edu_list_arrears"


def test_hybrid_falls_back_to_bm25_when_query_vector_missing() -> None:
    tools = _tools()
    embeddings = {tool.name: [1.0, 0.0] for tool in tools}
    index = ToolSearchIndex(tools, embeddings=embeddings, embed_query=lambda _: None)
    hits = index.search("欠费", 1)
    assert hits[0].name == "edu_list_arrears"


@pytest.mark.asyncio
async def test_plan_tools_splits_multi_intent(monkeypatch) -> None:
    from unittest.mock import AsyncMock

    from app.routers import agents

    monkeypatch.setattr(agents, "_build_supertool_pool", AsyncMock(return_value=None))
    monkeypatch.setenv("TOOL_SEARCH_ENABLED", "on")
    tools = await agents._build_loop_v2_tools(None, 0, "", "")
    plan = next(tool for tool in tools if tool.name == "plan_tools")
    result = await plan.executor(
        {"query": "查三年级二班还有哪些学员欠费，然后给欠费家长发催缴通知", "per_query": 3}
    )
    assert result["ok"] is True
    assert len(result["subqueries"]) >= 2
    names = {item["name"] for item in result["tools"]}
    assert "edu_list_arrears" in names
    assert "edu_send_fee_reminder_batch" in names


@pytest.mark.asyncio
async def test_feature_flag_off_keeps_full_tool_face(monkeypatch) -> None:
    from unittest.mock import AsyncMock

    from app.routers import agents

    monkeypatch.setattr(agents, "_build_supertool_pool", AsyncMock(return_value=None))
    # 显式 off 才走全量直给；默认 auto 由下一条用例钉住。
    monkeypatch.setenv("TOOL_SEARCH_ENABLED", "off")
    tools = await agents._build_loop_v2_tools(None, 0, "", "")
    names = {tool.name for tool in tools}
    assert "edu_list_arrears" in names
    assert "run_tool_plan" in names
    assert len(tools) > 100


@pytest.mark.asyncio
async def test_default_auto_shrinks_large_tool_face(monkeypatch) -> None:
    """默认 auto：159 枚工具面自动切检索装载，不依赖任何环境变量。"""
    from unittest.mock import AsyncMock

    from app.routers import agents

    monkeypatch.setattr(agents, "_build_supertool_pool", AsyncMock(return_value=None))
    monkeypatch.delenv("TOOL_SEARCH_ENABLED", raising=False)
    tools = await agents._build_loop_v2_tools(None, 0, "", "")
    names = {tool.name for tool in tools}
    assert "tool_search" in names
    assert "edu_list_arrears" not in names
    assert len(tools) < 60


@pytest.mark.asyncio
async def test_feature_flag_shrinks_tool_face(monkeypatch) -> None:
    from unittest.mock import AsyncMock

    from app.routers import agents

    monkeypatch.setattr(agents, "_build_supertool_pool", AsyncMock(return_value=None))
    monkeypatch.setenv("TOOL_SEARCH_ENABLED", "on")
    tools = await agents._build_loop_v2_tools(None, 0, "", "")
    names = {tool.name for tool in tools}
    assert "tool_search" in names
    assert "plan_tools" in names
    assert "invoke_tool" in names
    assert "write_file" not in names  # role=0 不暴露 admin-only
    assert "read_file" in names
    assert "edu_list_arrears" not in names  # 长尾走检索
    assert len(tools) < 40


@pytest.mark.asyncio
async def test_role0_hides_admin_only_tools_admin_keeps_them(monkeypatch) -> None:
    from unittest.mock import AsyncMock

    from app.routers import agents

    monkeypatch.setattr(agents, "_build_supertool_pool", AsyncMock(return_value=None))
    monkeypatch.setenv("TOOL_SEARCH_ENABLED", "on")

    role0 = {tool.name for tool in await agents._build_loop_v2_tools(None, 0, "", "")}
    role1 = {tool.name for tool in await agents._build_loop_v2_tools(None, 1, "", "")}

    assert "run_command" not in role0
    assert "write_file" not in role0
    assert "run_command" in role1
    assert "write_file" in role1
    assert "read_file" in role0


def test_filter_drops_invalid_parameters_schema() -> None:
    from unittest.mock import AsyncMock

    from app.routers import agents
    from app.services.agent_loop_v2 import ToolDefinition

    good = ToolDefinition(
        name="read_file",
        description="读取文件",
        parameters={"type": "object", "properties": {"path": {"type": "string"}}},
        executor=AsyncMock(),
    )
    bad = ToolDefinition(
        name="bad_api_tool",
        description="坏 schema",
        parameters={
            "type": "object",
            "properties": {
                "body": {
                    "type": "object",
                    "properties": {"refreshToken": "string"},
                }
            },
        },
        executor=AsyncMock(),
    )

    filtered = agents._filter_admin_only_tool_defs([good, bad], 0)
    assert [tool.name for tool in filtered] == ["read_file"]


def test_validate_tool_arguments_returns_retryable_structured_error() -> None:
    from app.routers import agents

    schema = {
        "type": "object",
        "properties": {
            "path": {"type": "string"},
            "start_line": {"type": "integer"},
        },
        "required": ["path"],
        "additionalProperties": False,
    }

    assert agents._validate_tool_arguments(schema, {"path": "README.md"}) is None
    missing = agents._validate_tool_arguments(schema, {"start_line": 1})
    assert missing is not None
    assert missing["errorCode"] == "INVALID_ARGUMENTS"
    assert missing["retryable"] is True
    assert missing["path"] == "$"
    assert "path" in missing["error"]
    wrong_type = agents._validate_tool_arguments(
        schema, {"path": "README.md", "start_line": "one"}
    )
    assert wrong_type is not None
    assert wrong_type["path"] == "$.start_line"
    assert wrong_type["got"] == "one"


def test_filter_hides_deprecated_search_web_alias() -> None:
    from unittest.mock import AsyncMock

    from app.routers import agents
    from app.services.agent_loop_v2 import ToolDefinition

    web_search = ToolDefinition(
        name="web_search",
        description="网页搜索",
        parameters={"type": "object", "properties": {"query": {"type": "string"}}},
        executor=AsyncMock(),
    )
    search_web = ToolDefinition(
        name="search_web",
        description="旧版网页搜索",
        parameters={"type": "object", "properties": {"query": {"type": "string"}}},
        executor=AsyncMock(),
    )

    filtered = agents._filter_admin_only_tool_defs([web_search, search_web], 0)
    assert [tool.name for tool in filtered] == ["web_search"]


def test_lexicon_covers_colloquial_read_chart_and_write_verbs() -> None:
    from app.services.tool_search import query_signals, signal_boost

    # "读" 单字曾缺档:README 查询应被认出是读意图,且落在 code 域。
    sig = query_signals("读一下仓库根目录的 README 文件")
    assert sig[1] is True and "code" in sig[0]

    # "海报" 曾不在词典:视觉类词应给 image 动作信号。
    sig = query_signals("生成一张产品海报")
    assert "media_meta" in sig[0] and "image" in sig[4]

    # 回归:柱状图必须给 chart 信号,且图表工具压过图片工具(宽泛的"画一张"曾把它压下去)。
    sig = query_signals("帮我画一张柱状图")
    assert "chart" in sig[4] and "image" not in sig[4]
    assert signal_boost("帮我画一张柱状图", "generate_chart", sig) > signal_boost(
        "帮我画一张柱状图", "image_generation", sig
    )

    # "改" 单字曾缺档:改写类查询应被认出是写意图。
    sig = query_signals("把这段代码里的变量名改掉")
    assert sig[2] is True and "code" in sig[0]

    # calc/compute 曾不在写族:计算类查询应被认出是写意图。
    sig = query_signals("算一下我的个税专项附加扣除")
    assert sig[2] is True


def test_tool_examples_cover_visual_schedule_edu_and_automation() -> None:
    from app.services import tool_search

    examples = tool_search._load_json("tool-examples.json")
    assert isinstance(examples, dict)
    for name in (
        "image_generation",
        "schedule_task",
        "edu_list_tuition_fees",
        "create_automation",
    ):
        assert examples.get(name), f"{name} 缺少口语示例"
    assert any("海报" in item for item in examples["image_generation"])
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
