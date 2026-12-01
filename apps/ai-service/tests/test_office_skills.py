# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
"""Office 九个高层工具契约测试(2026-12-01 立)。

覆盖:
- 注册幂等与 _TOOLS/_TOOL_HANDLERS 双射
- 九个入口都登记进运行时盲区豁免;只读/写分类与计划模式边界
- xlsx 写入/读取/公式/金额格式/覆盖保护/更新追加
- excel_aggregate 分组、筛选、多聚合与未知列报错
- docx 标题/段落/表格可被 python-docx 回读
- pptx 页数/图片/备注可被 python-pptx 回读
- chart_create 输出 PNG 可被 Pillow 打开
- pdf_read 真实抽取文本
- 路径越界、敏感文件、错误扩展名被拒
- 技能 allowed-tools 只含只读工具
"""

from __future__ import annotations

import csv
import shutil
import uuid
from pathlib import Path

import pytest

from app.services import agent_loop_v2 as loop
from app.services import mcp_server
from app.services import office_skills as office
from app.services import skills as skills_mod
from app.services.plan_mode import _WRITE_OR_EXEC_TOOLS, READONLY_TOOLS

SERVICE_ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(autouse=True)
def _clean_registry():
    mcp_server.unregister_external_tools(office.OFFICE_ALL_TOOLS)
    yield
    mcp_server.unregister_external_tools(office.OFFICE_ALL_TOOLS)


@pytest.fixture
def office_dir() -> Path:
    base = SERVICE_ROOT / ".tmp" / f"office-test-{uuid.uuid4().hex}"
    base.mkdir(parents=True, exist_ok=True)
    try:
        yield base
    finally:
        shutil.rmtree(base, ignore_errors=True)


def test_setup_registers_nine_tools_and_is_idempotent():
    assert office.setup_office_skill_tools() == 9
    assert office.setup_office_skill_tools() == 0
    names = {t.name for t in mcp_server._TOOLS}
    assert set(office.OFFICE_ALL_TOOLS) <= names
    assert len(mcp_server._TOOLS) == len(mcp_server._TOOL_HANDLERS)


def test_runtime_blind_spot_and_plan_mode_cover_office():
    missing = set(office.OFFICE_ALL_TOOLS) - set(loop.BRIDGE_ENTRY_RUNTIME_TOOLS)
    assert not missing, f"未登记运行时盲区豁免: {sorted(missing)}"
    assert set(office.OFFICE_READ_TOOLS) <= READONLY_TOOLS
    assert not (set(office.OFFICE_WRITE_TOOLS) & READONLY_TOOLS)
    assert set(office.OFFICE_WRITE_TOOLS) <= _WRITE_OR_EXEC_TOOLS


def test_skill_allowed_tools_are_read_only():
    skill = skills_mod.skill_registry.get("office-suite")
    assert skill is not None, "office-suite 技能未加载"
    assert set(skill.allowed_tools) == set(office.OFFICE_READ_TOOLS)
    assert not (set(skill.allowed_tools) & set(office.OFFICE_WRITE_TOOLS))


@pytest.mark.asyncio
async def test_excel_write_read_roundtrip_with_formula_and_money(office_dir: Path):
    path = office_dir / "roundtrip.xlsx"
    result = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "报名数", "缴费金额", "核对"],
                ["1月", 12, 1200.5, "=B2*100"],
                ["2月", 15, 1500, "=B3*100"],
            ],
            "money_columns": ["C"],
        }
    )
    assert result["ok"] is True, result
    assert result["cells_written"] == 12

    read = await office._excel_read({"path": str(path), "header": True})
    assert read["ok"] is True, read
    sheet = read["sheets"][0]
    assert sheet["headers"] == ["月份", "报名数", "缴费金额", "核对"]
    assert sheet["values"][0] == ["1月", 12, 1200.5, "=B2*100"]
    assert {f["cell"] for f in sheet["formulas"]} == {"D2", "D3"}

    from openpyxl import load_workbook

    wb = load_workbook(path)
    assert wb["Sheet1"]["C2"].number_format == "#,##0.00"
    assert wb["Sheet1"]["D2"].value == "=B2*100"
    wb.close()


@pytest.mark.asyncio
async def test_excel_write_refuses_blind_overwrite_and_allows_explicit(office_dir: Path):
    path = office_dir / "guard.xlsx"
    assert (await office._excel_write({"path": str(path), "rows": [["A"], [1]]}))["ok"] is True
    refused = await office._excel_write({"path": str(path), "rows": [["B"], [2]]})
    assert refused["ok"] is False
    assert refused["errorCode"] == "FILE_EXISTS"
    allowed = await office._excel_write({"path": str(path), "rows": [["B"], [2]], "overwrite": True})
    assert allowed["ok"] is True
    read = await office._excel_read({"path": str(path)})
    assert read["sheets"][0]["headers"] == ["B"]


@pytest.mark.asyncio
async def test_excel_update_appends_rows(office_dir: Path):
    path = office_dir / "update.xlsx"
    assert (await office._excel_write({"path": str(path), "rows": [["月份", "金额"], ["1月", 10]]}))["ok"] is True
    result = await office._excel_write({"path": str(path), "mode": "update", "rows": [["2月", 20]]})
    assert result["ok"] is True, result
    read = await office._excel_read({"path": str(path), "header": True})
    assert read["sheets"][0]["values"] == [["1月", 10], ["2月", 20]]


@pytest.mark.asyncio
async def test_excel_read_csv(office_dir: Path):
    path = office_dir / "simple.csv"
    with path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(["姓名", "金额"])
        writer.writerow(["张三", "10.00"])
    result = await office._excel_read({"path": str(path), "header": True})
    assert result["ok"] is True, result
    assert result["format"] == "csv"
    assert result["sheets"][0]["headers"] == ["姓名", "金额"]
    assert result["sheets"][0]["values"] == [["张三", "10.00"]]


@pytest.mark.asyncio
async def test_excel_aggregate_groups_filters_and_sums(office_dir: Path):
    path = office_dir / "attendance.xlsx"
    rows = [
        ["月份", "班级", "学生", "状态", "课时"],
        ["2026-03", "幼儿园", "甲", "present", 2],
        ["2026-03", "幼儿园", "乙", "absent", 0],
        ["2026-03", "托管班", "丙", "present", 2],
        ["2026-04", "幼儿园", "甲", "present", 2],
        ["2026-04", "幼儿园", "乙", "leave", 0],
        ["2026-04", "托管班", "丙", "absent", 0],
    ]
    assert (await office._excel_write({"path": str(path), "rows": rows}))["ok"] is True
    result = await office._excel_aggregate(
        {
            "path": str(path),
            "group_by": ["月份", "班级"],
            "aggregations": [
                {"column": "课时", "op": "sum", "as": "总课时"},
                {"column": "状态", "op": "count", "as": "记录数"},
                {"column": "学生", "op": "count_distinct", "as": "人数"},
            ],
            "sort_by": "总课时",
            "sort_desc": True,
        }
    )
    assert result["ok"] is True, result
    assert result["scanned_rows"] == 6
    assert result["filtered_rows"] == 6
    assert result["group_count"] == 4
    top = result["rows"][0]
    assert top == {"月份": "2026-03", "班级": "幼儿园", "总课时": 2.0, "记录数": 2, "人数": 2}

    absent = await office._excel_aggregate(
        {
            "path": str(path),
            "filters": {"状态": "absent"},
            "aggregations": [{"column": "学生", "op": "count", "as": "缺勤人数"}],
        }
    )
    assert absent["ok"] is True, absent
    assert absent["filtered_rows"] == 2
    assert absent["rows"] == [{"缺勤人数": 2}]

    detail = await office._excel_aggregate(
        {"path": str(path), "filters": {"状态": "absent"}, "detail": True}
    )
    assert detail["ok"] is True, detail
    assert len(detail["detail_rows"]) == 2
    assert detail["detail_columns"][0] == "月份"
    assert detail["detail_rows"][0][3] == "absent"


@pytest.mark.asyncio
async def test_excel_aggregate_rejects_unknown_column(office_dir: Path):
    path = office_dir / "small.xlsx"
    assert (await office._excel_write({"path": str(path), "rows": [["月份", "金额"], ["1月", 10]]}))["ok"] is True
    result = await office._excel_aggregate({"path": str(path), "group_by": ["不存在的列"]})
    assert result["ok"] is False
    assert result["errorCode"] == "COLUMN_NOT_FOUND"


@pytest.mark.asyncio
async def test_excel_report_builds_detail_and_summary(office_dir: Path):
    source = office_dir / "report-source.xlsx"
    rows = [
        ["月份", "班级", "状态", "金额"],
        ["2026-03", "幼儿园", "present", 100],
        ["2026-03", "幼儿园", "absent", 0],
        ["2026-03", "托管班", "present", 200],
        ["2026-04", "幼儿园", "present", 300],
    ]
    assert (await office._excel_write({"path": str(source), "rows": rows}))["ok"] is True
    out = office_dir / "report.xlsx"
    result = await office._excel_report(
        {
            "source_path": str(source),
            "output_path": str(out),
            "detail": {"sheet_name": "明细"},
            "overview_sum_columns": ["金额"],
            "summaries": [
                {
                    "sheet_name": "按月",
                    "group_by": ["月份"],
                    "aggregations": [
                        {"column": "金额", "op": "sum", "as": "金额合计"},
                        {"column": "状态", "op": "count_where", "equals": "present", "as": "出勤次数"},
                        {"op": "count", "as": "记录数"},
                        {"column": "状态", "op": "ratio", "equals": "present", "as": "出勤率"},
                    ],
                    "money_columns": ["金额合计"],
                    "percent_columns": ["出勤率"],
                },
                {
                    "sheet_name": "按班级",
                    "group_by": ["班级"],
                    "aggregations": [{"column": "金额", "op": "sum", "as": "金额合计"}],
                },
            ],
            "extra_details": [{"sheet_name": "缺勤", "filters": {"状态": "absent"}}],
        }
    )
    assert result["ok"] is True, result
    assert result["detail_rows"] == 4
    from openpyxl import load_workbook

    wb = load_workbook(str(out), data_only=False)
    assert {"总览", "明细", "按月", "按班级", "缺勤"} <= set(wb.sheetnames)
    assert wb["明细"].max_row == 5
    month_sheet = wb["按月"]
    assert month_sheet.max_row == 4
    assert month_sheet["A4"].value == "合计"
    assert str(month_sheet["B4"].value).startswith("=SUM(")
    assert wb["缺勤"].max_row == 2
    wb.close()


@pytest.mark.asyncio
async def test_excel_filter_write_exports_matching_rows(office_dir: Path):
    source = office_dir / "filter-source.xlsx"
    rows = [["月份", "状态", "金额"], ["2026-03", "present", 100], ["2026-03", "absent", 0], ["2026-04", "absent", 0]]
    assert (await office._excel_write({"path": str(source), "rows": rows}))["ok"] is True
    out = office_dir / "absent.xlsx"
    result = await office._excel_filter_write(
        {
            "source_path": str(source),
            "output_path": str(out),
            "filters": {"状态": "absent"},
            "columns": ["月份", "状态", "金额"],
            "money_columns": ["金额"],
        }
    )
    assert result["ok"] is True, result
    assert result["row_count"] == 2
    from openpyxl import load_workbook

    wb = load_workbook(str(out), data_only=True)
    ws = wb.active
    assert ws.max_row == 3
    assert ws["A2"].value == "2026-03"
    wb.close()


@pytest.mark.asyncio
async def test_relative_path_resolves_under_workspace(monkeypatch, office_dir: Path):
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(office_dir))
    result = await office._excel_write(
        {"path": "relative.xlsx", "rows": [["月份", "金额"], ["1月", 10]], "money_columns": [1]}
    )
    assert result["ok"] is True, result
    assert Path(result["file"]) == office_dir / "relative.xlsx"
    read = await office._excel_read({"path": "relative.xlsx", "header": True})
    assert read["ok"] is True, read
    assert read["sheets"][0]["headers"] == ["月份", "金额"]


@pytest.mark.asyncio
async def test_word_create_blocks_and_read_back(office_dir: Path):
    path = office_dir / "contract.docx"
    result = await office._word_create(
        {
            "path": str(path),
            "title": "培训服务合同",
            "blocks": [
                {"type": "heading", "level": 1, "text": "服务内容"},
                {"type": "paragraph", "text": "由甲方提供课程交付与答疑。"},
                {"type": "table", "headers": ["项目", "金额"], "rows": [["课程费", "￥10,000.00"]]},
                {"type": "page_break"},
            ],
        }
    )
    assert result["ok"] is True, result
    from docx import Document

    doc = Document(str(path))
    assert doc.paragraphs[0].text == "培训服务合同"
    assert len(doc.tables) == 1
    assert doc.tables[0].cell(0, 0).text == "项目"
    assert doc.tables[0].cell(1, 0).text == "课程费"


@pytest.mark.asyncio
async def test_chart_and_ppt_real_output(office_dir: Path):
    png = office_dir / "chart.png"
    chart = await office._chart_create(
        {
            "path": str(png),
            "chart_type": "bar",
            "title": "报名趋势",
            "categories": ["1月", "2月", "3月"],
            "series": [{"name": "报名数", "values": [12, 15, 18]}],
        }
    )
    assert chart["ok"] is True, chart
    from PIL import Image

    with Image.open(png) as img:
        assert img.width > 100 and img.height > 100

    pptx = office_dir / "deck.pptx"
    result = await office._ppt_create(
        {
            "path": str(pptx),
            "title": "季度经营复盘",
            "subtitle": "IHUI-AI",
            "slides": [
                {"title": "报名趋势", "bullets": ["1月 12 人", "2月 15 人"], "image_path": str(png), "notes": "数据来自报名表"},
                {"title": "下季动作", "bullets": ["扩渠道", "提转化"], "table": {"headers": ["指标", "目标"], "rows": [["报名", 60]]}},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["slides"] == 3
    from pptx import Presentation

    prs = Presentation(str(pptx))
    assert len(prs.slides) == 3
    assert prs.slides[1].notes_slide.notes_text_frame.text == "数据来自报名表"
    pictures = [s for s in prs.slides[1].shapes if s.shape_type == 13]
    assert pictures, "图表页未插入图片"


@pytest.mark.asyncio
async def test_pdf_read_extracts_text(office_dir: Path):
    pdf = office_dir / "sample.pdf"
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(figsize=(4, 2))
    ax.axis("off")
    ax.text(0.5, 0.5, "Invoice 12345678 Amount 100.00", ha="center", va="center", fontsize=14)
    fig.savefig(str(pdf), bbox_inches="tight")
    plt.close(fig)

    result = await office._pdf_read({"path": str(pdf), "include_tables": False})
    assert result["ok"] is True, result
    assert result["page_count"] == 1
    assert "Invoice 12345678" in result["text"]


@pytest.mark.asyncio
async def test_path_outside_workspace_and_bad_extension_denied(office_dir: Path):
    outside = Path("C:/Windows/win.ini")
    denied = await office._excel_read({"path": str(outside)})
    assert denied["ok"] is False
    assert denied["errorCode"] == "PATH_NOT_ALLOWED"

    bad = office_dir / "not-excel.txt"
    bad.write_text("x", encoding="utf-8")
    result = await office._excel_read({"path": str(bad)})
    assert result["ok"] is False
    assert result["errorCode"] == "BAD_FILE_TYPE"


@pytest.mark.asyncio
async def test_sensitive_file_is_denied(office_dir: Path):
    secret = office_dir / ".env"
    secret.write_text("TOKEN=secret", encoding="utf-8")
    result = await office._excel_read({"path": str(secret)})
    assert result["ok"] is False
    assert result["errorCode"] == "SENSITIVE_FILE_DENIED"
