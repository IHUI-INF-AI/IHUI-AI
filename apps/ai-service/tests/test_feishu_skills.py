# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""飞书七个高层工具契约测试(2026-12-01 立)。

覆盖:
- 注册幂等与 _TOOLS/_TOOL_HANDLERS 双射
- 三个写工具必须判高危(主对话流 + agent loop 两份名单)
- 参数校验:缺 token、range 形态、values 二维数组、page_size 范围
- 只读/写调用的 operation_id 与 params 正确
- 表格写入的 values 必须保持原生二维数组,不能被 str() 成字符串
- 表格 sheet 前缀必须用 sheet_id;标题会转成可行动的 SHEET_ID_REQUIRED
- 多维表格原始记录不能被通用 items 的 doc_id/title 占位覆盖
- SKILL.md 的 allowed-tools 只含只读工具,写工具必须走审批
"""

from __future__ import annotations

import pytest

from app.services import agent_loop_v2 as loop
from app.services import feishu_skills as fs
from app.services import mcp_server
from app.services import skills as skills_mod
from app.services.connectors import catalog, custom_http


@pytest.fixture(autouse=True)
def _clean_registry():
    """每个用例前后移除外部注入的飞书工具，避免污染全局双射。"""
    mcp_server.unregister_external_tools(fs.FEISHU_ALL_TOOLS)
    yield
    mcp_server.unregister_external_tools(fs.FEISHU_ALL_TOOLS)


@pytest.mark.asyncio
async def test_setup_registers_seven_tools_and_is_idempotent():
    assert fs.setup_feishu_skill_tools() == 7
    assert fs.setup_feishu_skill_tools() == 0
    names = {t.name for t in mcp_server._TOOLS}
    assert set(fs.FEISHU_ALL_TOOLS) <= names
    assert len(mcp_server._TOOLS) == len(mcp_server._TOOL_HANDLERS)


def test_three_write_tools_are_high_risk():
    for name in fs.FEISHU_WRITE_TOOLS:
        assert loop._matches_high_risk_name(name), f"{name} 未判高危"
    from app.routers import llm

    for name in fs.FEISHU_WRITE_TOOLS:
        assert llm._TOOL_DANGER_LEVELS.get(name) == "high", f"{name} 主对话流未判高危"


def test_all_feishu_tools_are_runtime_blind_spot_exempt():
    """七个工具都在 lifespan 注入，静态快照看不到；少登记一个就会在运行期被拦。"""
    missing = set(fs.FEISHU_ALL_TOOLS) - set(loop.BRIDGE_ENTRY_RUNTIME_TOOLS)
    assert not missing, f"未登记运行时盲区豁免: {sorted(missing)}"


@pytest.mark.asyncio
async def test_sheet_info_calls_meta_operation(monkeypatch):
    calls = []

    async def fake_read(args):
        calls.append(args)
        return {"ok": True, "status": 200, "data": [{"sheet_id": "0vzeTJ", "title": "Sheet1"}]}

    monkeypatch.setattr(fs, "_call_read_handler", fake_read)
    result = await fs._sheet_info(
        {"spreadsheet_token": "shtcn1", "__tool_name": fs.SHEET_INFO_TOOL}
    )
    assert result["ok"] is True
    assert result["sheetCount"] == 1
    assert result["sheets"][0]["sheet_id"] == "0vzeTJ"
    assert calls[0]["operation_id"] == "feishu_sheet_meta"


@pytest.mark.asyncio
async def test_sheet_title_gets_actionable_sheet_id_error(monkeypatch):
    async def fake_read(args):
        return {
            "ok": True,
            "status": 200,
            "data": {"data": {"code": 90215, "msg": "not found sheetId"}},
        }

    monkeypatch.setattr(fs, "_call_read_handler", fake_read)
    result = await fs._sheet_read(
        {
            "spreadsheet_token": "shtcn1",
            "range": "Sheet1!A1:C10",
            "__tool_name": fs.SHEET_READ_TOOL,
        }
    )
    assert result["ok"] is False
    assert result["errorCode"] == "SHEET_ID_REQUIRED"
    assert "feishu_sheet_info" in result["message"]


@pytest.mark.asyncio
async def test_sheet_read_shapes_values(monkeypatch):
    async def fake_read(args):
        return {
            "ok": True,
            "status": 200,
            "data": {
                "data": {"range": "0vzeTJ!A1:B2", "values": [["姓名", "金额"], ["李明泽", 12.34]]},
                "content": '{"values": []}',
            },
        }

    monkeypatch.setattr(fs, "_call_read_handler", fake_read)
    result = await fs._sheet_read(
        {
            "spreadsheet_token": "shtcn1",
            "range": "0vzeTJ!A1:B2",
            "__tool_name": fs.SHEET_READ_TOOL,
        }
    )
    assert result["ok"] is True
    assert result["values"] == [["姓名", "金额"], ["李明泽", 12.34]]
    assert result["range"] == "0vzeTJ!A1:B2"


@pytest.mark.asyncio
async def test_bitable_prefers_raw_records_over_doc_stub_items(monkeypatch):
    records = [{"record_id": "rec1", "fields": {"文本": "hello"}}]

    async def fake_read(args):
        return {
            "ok": True,
            "status": 200,
            "data": records,
            "items": [{"doc_id": "rec1", "title": "rec1"}],
        }

    monkeypatch.setattr(fs, "_call_read_handler", fake_read)
    result = await fs._bitable_query(
        {"app_token": "bascn1", "table_id": "tbl1", "__tool_name": fs.BITABLE_QUERY_TOOL}
    )
    assert result["ok"] is True
    assert result["items"] == records


@pytest.mark.asyncio
async def test_sheet_write_shapes_updated_counts(monkeypatch):
    async def fake_write(args):
        return {
            "ok": True,
            "status": 200,
            "data": {
                "data": {
                    "code": 0,
                    "data": {
                        "revision": 1,
                        "updatedCells": 4,
                        "updatedColumns": 2,
                        "updatedRows": 2,
                        "updatedRange": "ff8458!A1:B2",
                    },
                }
            },
        }

    monkeypatch.setattr(fs, "_call_write_handler", fake_write)
    result = await fs._sheet_write(
        {
            "spreadsheet_token": "shtcn1",
            "range": "ff8458!A1:B2",
            "values": [["序号", "名称"], ["1", "自测"]],
            "__tool_name": fs.SHEET_WRITE_TOOL,
        }
    )
    assert result["ok"] is True
    assert result["updatedCells"] == 4
    assert result["updatedRange"] == "ff8458!A1:B2"


@pytest.mark.asyncio
async def test_doc_read_requires_token_and_calls_fixed_operation(monkeypatch):
    calls = []

    async def fake_read(args):
        calls.append(args)
        return {"ok": True, "status": 200, "data": {"content": "正文"}, "content": "正文"}

    monkeypatch.setattr(fs, "_call_read_handler", fake_read)
    bad = await fs._doc_read({"__tool_name": fs.DOC_READ_TOOL})
    assert bad["ok"] is False and bad["errorCode"] == "INVALID_INPUT"
    ok = await fs._doc_read({"document_id": "doccn123", "__tool_name": fs.DOC_READ_TOOL})
    assert ok["ok"] is True and ok["content"] == "正文"
    assert calls[0]["connector_key"] == "feishu"
    assert calls[0]["operation_id"] == "feishu_get_doc"
    assert calls[0]["params"] == {"document_id": "doccn123"}


@pytest.mark.asyncio
async def test_sheet_read_rejects_bad_range(monkeypatch):
    async def fake_read(args):
        return {"ok": True, "status": 200, "data": {}}

    monkeypatch.setattr(fs, "_call_read_handler", fake_read)
    bad = await fs._sheet_read(
        {"spreadsheet_token": "shtcn1", "range": "A1:C10", "__tool_name": fs.SHEET_READ_TOOL}
    )
    assert bad["ok"] is False and bad["errorCode"] == "INVALID_RANGE"
    ok = await fs._sheet_read(
        {"spreadsheet_token": "shtcn1", "range": "Sheet1!A1:C10", "__tool_name": fs.SHEET_READ_TOOL}
    )
    assert ok["ok"] is True


@pytest.mark.asyncio
async def test_sheet_write_passes_native_values_and_expects_approval(monkeypatch):
    calls = []

    async def fake_write(args):
        calls.append(args)
        return {"ok": True, "status": 200, "data": {"updated": True}}

    monkeypatch.setattr(fs, "_call_write_handler", fake_write)
    values = [["姓名", "金额"], ["李明泽", 12.34]]
    result = await fs._sheet_write(
        {
            "spreadsheet_token": "shtcn1",
            "range": "Sheet1!A1:B2",
            "values": values,
            "__tool_name": fs.SHEET_WRITE_TOOL,
        }
    )
    assert result["ok"] is True
    assert calls[0]["operation_id"] == "feishu_sheet_write"
    assert calls[0]["params"]["values"] == values
    assert isinstance(calls[0]["params"]["values"], list)


@pytest.mark.asyncio
async def test_sheet_write_rejects_nested_cells(monkeypatch):
    async def fake_write(args):
        raise AssertionError("非法 values 不应进入写链路")

    monkeypatch.setattr(fs, "_call_write_handler", fake_write)
    result = await fs._sheet_write(
        {
            "spreadsheet_token": "shtcn1",
            "range": "Sheet1!A1:B2",
            "values": [[{"bad": 1}, "ok"]],
            "__tool_name": fs.SHEET_WRITE_TOOL,
        }
    )
    assert result["ok"] is False and result["errorCode"] == "INVALID_VALUES"


@pytest.mark.asyncio
async def test_bitable_query_page_size_bounds(monkeypatch):
    async def fake_read(args):
        return {"ok": True, "status": 200, "data": [], "items": []}

    monkeypatch.setattr(fs, "_call_read_handler", fake_read)
    bad = await fs._bitable_query(
        {"app_token": "bascn1", "table_id": "tbl1", "page_size": 501, "__tool_name": fs.BITABLE_QUERY_TOOL}
    )
    assert bad["ok"] is False and bad["errorCode"] == "INVALID_INPUT"
    ok = await fs._bitable_query(
        {"app_token": "bascn1", "table_id": "tbl1", "page_size": 100, "__tool_name": fs.BITABLE_QUERY_TOOL}
    )
    assert ok["ok"] is True


@pytest.mark.asyncio
async def test_message_send_serializes_text_safely(monkeypatch):
    calls = []

    async def fake_write(args):
        calls.append(args)
        return {"ok": True, "status": 200, "data": {"message_id": "om_1"}}

    monkeypatch.setattr(fs, "_call_write_handler", fake_write)
    text = '他说："今天开会"'
    result = await fs._message_send(
        {"chat_id": "oc_1", "text": text, "__tool_name": fs.MESSAGE_SEND_TOOL}
    )
    assert result["ok"] is True
    assert calls[0]["operation_id"] == "feishu_send_text"
    assert calls[0]["params"]["chat_id"] == "oc_1"
    assert calls[0]["params"]["content"] == '{"text": "他说：\\"今天开会\\""}'


def test_fill_template_preserves_native_array_and_scalar():
    params = {"values": [[1, "a"], [2, "b"]], "text": "hello"}
    out = custom_http._fill_template(
        {"valueRange": {"values": "{values}"}, "content": '{"text":"{text}"}'}, params
    )
    assert out["valueRange"]["values"] == [[1, "a"], [2, "b"]]
    assert out["content"] == '{"text":"hello"}'


def test_catalog_has_sheet_and_text_operations():
    ops = {op["id"]: op for op in catalog.default_operations("feishu")}
    assert ops["feishu_sheet_meta"]["capability"] == "list"
    assert ops["feishu_sheet_meta"]["path"].endswith("/sheets/query")
    assert ops["feishu_sheet_read"]["capability"] == "fetch"
    assert ops["feishu_sheet_write"]["capability"] == "action"
    assert ops["feishu_send_text"]["capability"] == "action"
    assert ops["feishu_send_message"]["capability"] == "action"


def test_skill_allowed_tools_are_read_only():
    skill = skills_mod.skill_registry.get("feishu-office")
    assert skill is not None, "feishu-office 技能未加载"
    assert set(skill.allowed_tools) == set(fs.FEISHU_READ_TOOLS)
    assert not (set(skill.allowed_tools) & set(fs.FEISHU_WRITE_TOOLS)), (
        "allowed-tools 是免审批授权，写工具不能放进名单"
    )


def test_readonly_gate_and_surface_priority_cover_feishu():
    """只读四个入口要能进计划/审阅模式；写入口不得混入只读白名单。

    同时确认工具列表面把 `feishu_` 作为优先族，避免 tight 预算档下
    七个入口被通用工具挤到队尾（不是靠数量堆，而是保证高频任务先看得见）。
    """
    from app.services.plan_mode import READONLY_TOOLS
    from app.services.tool_surface_budget import _LEAN_TIERS

    assert set(fs.FEISHU_READ_TOOLS) <= READONLY_TOOLS
    assert not (set(fs.FEISHU_WRITE_TOOLS) & READONLY_TOOLS)
    for tier in _LEAN_TIERS:
        assert "feishu_" in tier.priority_prefixes, f"{tier.name} 未把 feishu_ 设为优先族"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
