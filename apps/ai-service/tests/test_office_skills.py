# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Office 十七个高层工具契约测试(2026-12-01 立,2026-12-25 增原地编辑)。

覆盖:
- 注册幂等与 _TOOLS/_TOOL_HANDLERS 双射
- 十七个入口都登记进运行时盲区豁免;只读/写分类与计划模式边界
- xlsx 写入/读取/公式/金额格式/覆盖保护/更新追加
- excel_aggregate 分组、筛选、多聚合与未知列报错
- xlsx 原地编辑单元格/区域/行列/工作表与失败不落盘
- docx 标题/段落/表格可被 python-docx 回读,word_edit 原地段落/表格编辑
- pptx 页数/图片/备注可被 python-pptx 回读,ppt_read/ppt_edit 原地编辑
- 原地编辑高危判定与审批门
- chart_create 输出 PNG 可被 Pillow 打开
- pdf_read 真实抽取文本
- 路径越界、敏感文件、错误扩展名被拒
- 技能 allowed-tools 只含只读工具
"""

from __future__ import annotations

import csv
import json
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


def test_setup_registers_seventeen_tools_and_is_idempotent():
    assert office.setup_office_skill_tools() == 17
    assert office.setup_office_skill_tools() == 0
    names = {t.name for t in mcp_server._TOOLS}
    handler_names = set(mcp_server._TOOL_HANDLERS)
    assert set(office.OFFICE_ALL_TOOLS) <= names
    # 处理器表另含两枚刻意的内部调度入口(不进 _TOOLS),因此只要求定义面 ⊆ 处理器面。
    assert names <= handler_names


def test_edit_tools_are_high_risk_and_ppt_read_is_readonly():
    from app.routers.llm import _TOOL_DANGER_LEVELS
    from app.services.tool_approval_descriptor import is_mutating_tool

    assert "excel_edit" in loop._DEFAULT_HIGH_RISK_TOOLS
    assert "word_edit" in loop._DEFAULT_HIGH_RISK_TOOLS
    assert "ppt_edit" in loop._DEFAULT_HIGH_RISK_TOOLS
    assert _TOOL_DANGER_LEVELS["excel_edit"] == "high"
    assert _TOOL_DANGER_LEVELS["word_edit"] == "high"
    assert _TOOL_DANGER_LEVELS["ppt_edit"] == "high"
    assert "ppt_read" not in loop._DEFAULT_HIGH_RISK_TOOLS
    assert _TOOL_DANGER_LEVELS.get("ppt_read") in (None, "low")
    assert "ppt_read" in READONLY_TOOLS
    assert is_mutating_tool("ppt_read") is False
    assert is_mutating_tool("excel_edit") is True
    assert is_mutating_tool("word_edit") is True
    assert is_mutating_tool("ppt_edit") is True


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
                {"type": "paragraph", "text": "培训服务合同"},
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
    assert sum(1 for p in doc.paragraphs if p.text == "培训服务合同") == 1
    assert len(doc.tables) == 1
    assert doc.tables[0].cell(0, 0).text == "项目"
    assert doc.tables[0].cell(1, 0).text == "课程费"

    read = await office._word_read({"path": str(path)})
    assert read["ok"] is True, read
    assert read["paragraph_count"] >= 2
    assert read["table_count"] == 1
    assert "服务内容" in read["text"]
    assert read["tables"][0][1][0] == "课程费"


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
    from pathlib import Path as _Path
    import matplotlib.pyplot as _plt
    from matplotlib import font_manager as _font_manager
    from PIL import Image

    assert _plt.rcParams["font.family"] == ["sans-serif"]
    assert _plt.rcParams["font.sans-serif"] == ["HarmonyOS Sans SC"]
    assert "HarmonyOS_Sans_SC_Bold.ttf" in _Path(
        _font_manager.findfont(
            _font_manager.FontProperties(family="HarmonyOS Sans SC", weight="bold")
        )
    ).name
    with Image.open(png) as img:
        assert img.width > 100 and img.height > 100

    # 小切片不能把标签挤到饼图外；9 个类目全部进图例，只给 >=4% 的切片直标。
    pie_png = office_dir / "pie.png"
    pie = await office._chart_create(
        {
            "path": str(pie_png),
            "chart_type": "pie",
            "title": "班型缴费结构",
            "categories": ["幼儿园", "高中补课", "新学期晚托", "四年大语文", "托管班", "暑期托管", "托幼", "其他A", "其他B"],
            "series": [{"name": "缴费金额", "values": [41.3, 23.7, 16.5, 8.4, 4.8, 2.9, 1.4, 0.8, 0.3]}],
        }
    )
    assert pie["ok"] is True, pie
    with Image.open(pie_png) as img:
        assert img.width > 500 and img.height > 300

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

    # 同样接住模型把 slides 发成 JSON 字符串的退化形态。
    string_slides = await office._ppt_create(
        {
            "path": str(office_dir / "string-slides.pptx"),
            "slides": json.dumps([{"title": "一页", "bullets": ["结论"]}], ensure_ascii=False),
        }
    )
    assert string_slides["ok"] is True, string_slides
    assert string_slides["slides"] == 1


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
async def test_ppt_report_builds_charts_and_enforces_page_count(office_dir: Path):
    pptx = office_dir / "review.pptx"
    result = await office._ppt_report(
        {
            "path": str(pptx),
            "title": "季度经营复盘",
            "expected_slides": 4,
            "pages": [
                {"title": "关键指标", "bullets": ["缴费 10.79 万", "出勤 2458 人次"]},
                {
                    "title": "月度趋势",
                    "bullets": ["1月最高", "3月回落", "下季修复"],
                    "chart": {
                        "chart_type": "bar",
                        "title": "月度缴费",
                        "categories": ["1月", "2月", "3月"],
                        "series": [{"name": "缴费金额", "values": [12000, 15000, 9800]}],
                    },
                },
                {"title": "下季动作", "bullets": ["扩渠道", "提转化"]},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["slides"] == 4
    assert result["charts"] and Path(result["charts"][0]).is_file()

    from pptx import Presentation

    prs = Presentation(str(pptx))
    assert len(prs.slides) == 4
    chart_page = prs.slides[2]
    assert [s for s in chart_page.shapes if s.shape_type == 13], "复盘页未插入图表"
    # 工具层把每页结论收口到最多两行，防止模型塞长段落。
    body = next(
        s
        for s in chart_page.shapes
        if getattr(s, "has_text_frame", False) and "1月最高" in s.text_frame.text
    )
    assert len([p for p in body.text_frame.paragraphs if p.text.strip()]) == 2

    mismatch = await office._ppt_report(
        {
            "path": str(office_dir / "bad.pptx"),
            "title": "少页",
            "expected_slides": 12,
            "pages": [{"title": "只有一页", "bullets": ["结论"]}],
        }
    )
    assert mismatch["ok"] is False
    assert mismatch["errorCode"] == "SLIDE_COUNT_MISMATCH"

    # 模型偶尔把 pages 序列化成 JSON 字符串；工具层要接住，不能当成空数组。
    string_form = await office._ppt_report(
        {
            "path": str(office_dir / "string-pages.pptx"),
            "title": "字符串参数",
            "expected_slides": 2,
            "pages": json.dumps([{"title": "一页正文", "bullets": ["结论一", "结论二"]}], ensure_ascii=False) + "}",
        }
    )
    assert string_form["ok"] is True, string_form
    assert string_form["slides"] == 2


def _make_invoice_pdf(path: Path, number: str, amount: str, tax: str, buyer: str) -> None:
    import matplotlib
    from matplotlib import pyplot as plt
    from matplotlib.font_manager import FontProperties

    from app.core.harmony_fonts import harmony_font_path

    matplotlib.use("Agg")
    fp = FontProperties(fname=str(harmony_font_path("regular")))
    fig = plt.figure(figsize=(8.27, 11.69))
    lines = [
        ("吉林增值税电子普通发票", 0.92, 18),
        (f"发票号码：{number}", 0.84, 13),
        ("开票日期：2026年11月05日", 0.78, 13),
        (f"购买方名称：{buyer}", 0.72, 13),
        ("项目：培训服务费", 0.66, 13),
        (f"金额：￥{amount}", 0.60, 13),
        (f"税额：￥{tax}", 0.54, 13),
        (f"价税合计(小写)：￥{float(amount) + float(tax):.2f}", 0.48, 13),
    ]
    for text, y, size in lines:
        fig.text(0.08, y, text, fontproperties=fp, fontsize=size)
    fig.savefig(str(path))
    plt.close(fig)


@pytest.mark.asyncio
async def test_pdf_batch_read_extracts_invoice_hints(office_dir: Path):
    _make_invoice_pdf(office_dir / "invoice-01.pdf", "202612010001", "1000.00", "60.00", "长春甲客户")
    _make_invoice_pdf(office_dir / "invoice-02.pdf", "202612010002", "2000.00", "120.00", "长春乙客户")

    result = await office._pdf_batch_read(
        {"directory": str(office_dir), "pattern": "invoice-*.pdf", "max_chars_per_file": 2000}
    )
    assert result["ok"] is True, result
    assert result["count"] == 2
    first = result["files"][0]
    assert first["invoice_hints"]["发票号码"] == "202612010001"
    assert first["invoice_hints"]["金额"] == "1000.00"
    assert first["invoice_hints"]["税额"] == "60.00"
    assert first["invoice_hints"]["购买方"] == "长春甲客户"
    summary = result["invoice_summary"]
    assert summary["invoice_count"] == 2
    assert summary["amount_total"] == 3000.0
    assert summary["tax_total"] == 180.0
    assert summary["total_total"] == 3180.0


@pytest.mark.asyncio
async def test_excel_edit_roundtrip_cells_ranges_rows_cols_and_sheets(office_dir: Path):
    path = office_dir / "editable.xlsx"
    assert (
        await office._excel_write(
            {
                "path": str(path),
                "rows": [
                    ["月份", "报名数", "缴费金额", "核对"],
                    ["1月", 12, 1200.5, None],
                    ["2月", 15, 1500, "原始"],
                ],
                "money_columns": ["C"],
            }
        )
    )["ok"] is True

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell", "sheet": "Sheet1", "cell": "B2", "value": 20},
                {
                    "op": "set_cell",
                    "sheet": "Sheet1",
                    "cell": "D2",
                    "value": "=C2*100",
                    "number_format": "#,##0.00",
                },
                {"op": "set_range", "sheet": "Sheet1", "range": "A4:C4", "values": [["3月", 18, 1800]]},
                {"op": "insert_rows", "sheet": "Sheet1", "row": 2, "amount": 1},
                {"op": "delete_rows", "sheet": "Sheet1", "row": 2, "amount": 1},
                {"op": "insert_cols", "sheet": "Sheet1", "col": "B", "amount": 1},
                {"op": "delete_cols", "sheet": "Sheet1", "col": 2, "amount": 1},
                {"op": "add_sheet", "name": "临时"},
                {"op": "delete_sheet", "sheet": "临时"},
                {"op": "add_sheet", "name": "汇总"},
                {"op": "set_cell", "sheet": "汇总", "cell": "A1", "value": "合计"},
                {"op": "rename_sheet", "sheet": "汇总", "new_name": "统计"},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 12
    assert result["cells_changed"] == 6
    assert result["sheet_count"] == 2
    assert result["sheet_names"] == ["Sheet1", "统计"]

    from openpyxl import load_workbook

    wb = load_workbook(path, data_only=False)
    ws = wb["Sheet1"]
    assert [ws.cell(row=2, column=c).value for c in range(1, 5)] == ["1月", 20, 1200.5, "=C2*100"]
    assert ws["D2"].number_format == "#,##0.00"
    assert [ws.cell(row=3, column=c).value for c in range(1, 5)] == ["2月", 15, 1500, "原始"]
    assert [ws.cell(row=4, column=c).value for c in range(1, 4)] == ["3月", 18, 1800]
    assert wb["统计"]["A1"].value == "合计"
    wb.close()

    read = await office._excel_read({"path": str(path), "sheet": "Sheet1", "header": True})
    assert read["ok"] is True, read
    sheet = read["sheets"][0]
    assert sheet["values"][0] == ["1月", 20, 1200.5, "=C2*100"]
    assert sheet["values"][2] == ["3月", 18, 1800, None]
    assert {f["cell"] for f in sheet["formulas"]} == {"D2"}


@pytest.mark.asyncio
async def test_excel_edit_atomic_and_validation(office_dir: Path):
    path = office_dir / "atomic.xlsx"
    assert (
        await office._excel_write(
            {"path": str(path), "rows": [["项目", "金额"], ["课程费", 100]]}
        )
    )["ok"] is True
    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell", "sheet": "Sheet1", "cell": "A2", "value": "不应落盘"},
                {"op": "delete_rows", "sheet": "Sheet1", "row": 99},
            ],
        }
    )
    assert failed["ok"] is False
    assert failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    cases = [
        ({"op": "set_cell", "cell": "A0", "value": 1}, "INVALID_INPUT"),
        ({"op": "set_cell", "cell": "A1", "value": {"x": 1}}, "INVALID_INPUT"),
        ({"op": "set_range", "range": "B2:A1", "values": [[1]]}, "INVALID_RANGE"),
        ({"op": "set_range", "range": "A1:B2", "values": [[1]]}, "INVALID_INPUT"),
        ({"op": "set_cell", "sheet": "不存在", "cell": "A1", "value": 1}, "SHEET_NOT_FOUND"),
        ({"op": "add_sheet", "name": "Sheet1"}, "SHEET_EXISTS"),
        ({"op": "add_sheet", "name": "A/B"}, "INVALID_INPUT"),
        ({"op": "insert_rows", "row": 0}, "INVALID_INPUT"),
        ({"op": "insert_rows", "row": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "insert_cols", "col": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "rename_sheet", "sheet": "Sheet1", "new_name": "Sheet1"}, "INVALID_INPUT"),
    ]
    for op, code in cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    # 把工作表改成另一个已存在的表名才报 SHEET_EXISTS。
    assert (
        await office._excel_edit({"path": str(path), "operations": [{"op": "add_sheet", "name": "其他"}]})
    )["ok"] is True
    dup = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "rename_sheet", "sheet": "其他", "new_name": "Sheet1"}]}
    )
    assert dup["ok"] is False and dup["errorCode"] == "SHEET_EXISTS"

    last = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "delete_sheet", "sheet": "其他"}]}
    )
    assert last["ok"] is True
    keep = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "delete_sheet", "sheet": "Sheet1"}]}
    )
    assert keep["ok"] is False and keep["errorCode"] == "INVALID_INPUT"
    assert len((await office._excel_read({"path": str(path)}))["sheets"]) == 1

    empty = await office._excel_edit({"path": str(path), "operations": []})
    assert empty["ok"] is False and empty["errorCode"] == "INVALID_INPUT"
    too_many = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "set_cell", "cell": "A1", "value": 1}] * 201}
    )
    assert too_many["ok"] is False and too_many["errorCode"] == "TOO_MANY_OPERATIONS"
    unknown = await office._excel_edit({"path": str(path), "operations": [{"op": "magic"}]})
    assert unknown["ok"] is False and unknown["errorCode"] == "INVALID_INPUT"

    csv_path = office_dir / "not-editable.csv"
    csv_path.write_text("a,b\n1,2\n", encoding="utf-8")
    wrong_ext = await office._excel_edit(
        {"path": str(csv_path), "operations": [{"op": "set_cell", "cell": "A1", "value": 1}]}
    )
    assert wrong_ext["ok"] is False and wrong_ext["errorCode"] == "BAD_FILE_TYPE"
    missing = await office._excel_edit(
        {"path": str(office_dir / "missing.xlsx"), "operations": [{"op": "set_cell", "cell": "A1", "value": 1}]}
    )
    assert missing["ok"] is False and missing["errorCode"] == "FILE_NOT_FOUND"


@pytest.mark.asyncio
async def test_excel_edit_style_merge_and_dimensions(office_dir: Path):
    path = office_dir / "styled.xlsx"
    assert (
        await office._excel_write({"path": str(path), "rows": [["旧标题", "金额"], ["项目", 100]]})
    )["ok"] is True

    styled = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell", "sheet": "Sheet1", "cell": "A1", "value": "合并标题"},
                {
                    "op": "set_cell_style",
                    "sheet": "Sheet1",
                    "cell": "A1",
                    "bold": True,
                    "font_color": "#FFFFFF",
                    "fill": "#1F4E79",
                    "horizontal": "center",
                    "vertical": "center",
                    "wrap_text": True,
                },
                {"op": "merge_cells", "sheet": "Sheet1", "range": "A1:B1"},
                {"op": "set_column_width", "sheet": "Sheet1", "col": "A", "width": 24},
                {"op": "set_row_height", "sheet": "Sheet1", "row": 1, "height": 30},
            ],
        }
    )
    assert styled["ok"] is True, styled
    assert styled["applied"] == 5

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert ws["A1"].value == "合并标题"
    assert ws["A1"].font.bold is True
    assert ws["A1"].font.color.rgb.endswith("FFFFFF")
    assert ws["A1"].fill.fill_type == "solid"
    assert ws["A1"].fill.fgColor.rgb.endswith("1F4E79")
    assert ws["A1"].alignment.horizontal == "center"
    assert ws["A1"].alignment.vertical == "center"
    assert ws["A1"].alignment.wrap_text is True
    assert "A1:B1" in {str(r) for r in ws.merged_cells.ranges}
    assert ws.column_dimensions["A"].width == 24
    assert ws.row_dimensions[1].height == 30
    wb.close()

    overlap = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "merge_cells", "sheet": "Sheet1", "range": "B1:C1"}]}
    )
    assert overlap["ok"] is False and overlap["errorCode"] == "INVALID_RANGE"

    unmerged = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "unmerge_cells", "sheet": "Sheet1", "range": "A1:B1"}]}
    )
    assert unmerged["ok"] is True, unmerged
    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert not list(ws.merged_cells.ranges)
    assert ws["A1"].value == "合并标题"
    wb.close()

    bad_cases = [
        ({"op": "merge_cells", "range": "A1:A1"}, "INVALID_RANGE"),
        ({"op": "unmerge_cells", "range": "A1:B1"}, "INVALID_RANGE"),
        ({"op": "set_cell_style", "cell": "A1", "font_color": "red"}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "cell": "A1", "horizontal": "magic"}, "INVALID_INPUT"),
        ({"op": "set_column_width", "col": "A", "width": "abc"}, "INVALID_INPUT"),
        ({"op": "set_row_height", "row": 1, "height": 999}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_range_style_border_and_number_format(office_dir: Path):
    path = office_dir / "range-style.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["项目", "金额", "占比"],
                ["课程费", 1000, 0.5],
                ["材料费", 500, 0.25],
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_cell_style",
                    "sheet": "Sheet1",
                    "range": "A1:C1",
                    "bold": True,
                    "font_color": "FFFFFF",
                    "fill": "1F4E79",
                    "horizontal": "center",
                    "vertical": "center",
                    "wrap_text": True,
                    "border": "thin",
                    "border_color": "FFFFFF",
                },
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "C1", "border": "none"},
                {
                    "op": "set_cell_style",
                    "sheet": "Sheet1",
                    "range": "B2:B3",
                    "number_format": "#,##0.00",
                    "border": "thin",
                    "border_color": "BFBFBF",
                },
                {"op": "set_cell_style", "sheet": "Sheet1", "range": "C2:C3", "number_format": "0.00%"},
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "A2", "bold": True, "fill": "FFF2CC"},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 5

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    for coord in ("A1", "B1", "C1"):
        cell = ws[coord]
        assert cell.font.bold is True
        assert cell.font.color.rgb.endswith("FFFFFF")
        assert cell.fill.fill_type == "solid"
        assert cell.fill.fgColor.rgb.endswith("1F4E79")
        assert cell.alignment.horizontal == "center"
        assert cell.alignment.vertical == "center"
        assert cell.alignment.wrap_text is True
    assert ws["A1"].border.left.style == "thin"
    assert ws["A1"].border.left.color.rgb.endswith("FFFFFF")
    assert ws["C1"].border.left is None or ws["C1"].border.left.style is None
    assert ws["C1"].border.top is None or ws["C1"].border.top.style is None
    assert ws["B2"].number_format == "#,##0.00"
    assert ws["B3"].number_format == "#,##0.00"
    assert ws["B2"].border.left.style == "thin"
    assert ws["B2"].border.left.color.rgb.endswith("BFBFBF")
    assert ws["C2"].number_format == "0.00%"
    assert ws["C3"].number_format == "0.00%"
    assert ws["A2"].font.bold is True
    assert ws["A2"].fill.fgColor.rgb.endswith("FFF2CC")
    assert ws["A2"].value == "课程费"
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell_style", "sheet": "Sheet1", "range": "A1:B1", "bold": True},
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "A1", "border": "double"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_cell_style", "cell": "A1", "range": "A1:B1", "bold": True}, "INVALID_INPUT"),
        ({"op": "set_cell_style"}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "cell": "A1"}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "range": "A1", "bold": True}, "INVALID_RANGE"),
        ({"op": "set_cell_style", "range": "A1:XFD100", "bold": True}, "TOO_MANY_CELLS"),
        ({"op": "set_cell_style", "cell": "A1", "border": "double"}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "cell": "A1", "border_color": "FF0000"}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "cell": "A1", "border": "thin", "border_color": "red"}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "cell": "A1", "number_format": ""}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "cell": "A1", "number_format": "x" * 121}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "cell": "A1", "font_color": "red"}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "cell": "A1", "horizontal": "magic"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_freeze_filter_and_sheet_view(office_dir: Path):
    path = office_dir / "view-options.xlsx"
    created = await office._excel_write(
        {"path": str(path), "rows": [["项目", "金额"], ["课程费", 1000], ["材料费", 500]]}
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_freeze_panes", "sheet": "Sheet1", "cell": "B2"},
                {"op": "set_auto_filter", "sheet": "Sheet1", "range": "A1:B3"},
                {"op": "set_sheet_view", "sheet": "Sheet1", "gridlines": False, "zoom": 120},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 3

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert ws.freeze_panes == "B2"
    assert ws.auto_filter.ref == "A1:B3"
    assert ws.sheet_view.showGridLines is False
    assert ws.sheet_view.zoomScale == 120
    wb.close()

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_freeze_panes", "sheet": "Sheet1", "cell": None},
                {"op": "set_auto_filter", "sheet": "Sheet1", "range": None},
                {"op": "set_sheet_view", "sheet": "Sheet1", "gridlines": True, "zoom": 100},
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert ws.freeze_panes is None
    assert ws.auto_filter.ref is None
    assert ws.sheet_view.showGridLines is True
    assert ws.sheet_view.zoomScale == 100
    wb.close()

    unfreezed = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "set_freeze_panes", "sheet": "Sheet1", "cell": "A2"}]}
    )
    assert unfreezed["ok"] is True, unfreezed
    wb = load_workbook(path)
    assert wb["Sheet1"].freeze_panes == "A2"
    wb.close()
    reset = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "set_freeze_panes", "sheet": "Sheet1", "cell": "A1"}]}
    )
    assert reset["ok"] is True, reset
    wb = load_workbook(path)
    assert wb["Sheet1"].freeze_panes is None
    wb.close()

    bad_cases = [
        ({"op": "set_freeze_panes", "sheet": "Sheet1", "cell": "A0"}, "INVALID_INPUT"),
        ({"op": "set_freeze_panes", "sheet": "Sheet1", "cell": "A1:B2"}, "INVALID_INPUT"),
        ({"op": "set_auto_filter", "sheet": "Sheet1", "range": "A1"}, "INVALID_RANGE"),
        ({"op": "set_auto_filter", "sheet": "Sheet1", "range": "A1:B1"}, "INVALID_RANGE"),
        ({"op": "set_auto_filter", "sheet": "Sheet1", "range": "B2:A3"}, "INVALID_RANGE"),
        ({"op": "set_sheet_view", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "set_sheet_view", "sheet": "Sheet1", "gridlines": "no"}, "INVALID_INPUT"),
        ({"op": "set_sheet_view", "sheet": "Sheet1", "zoom": 5}, "INVALID_INPUT"),
        ({"op": "set_sheet_view", "sheet": "Sheet1", "zoom": 401}, "INVALID_INPUT"),
        ({"op": "set_sheet_view", "sheet": "Sheet1", "zoom": True}, "INVALID_INPUT"),
        ({"op": "set_sheet_view", "sheet": "Sheet1", "zoom": "abc"}, "INVALID_INPUT"),
        ({"op": "set_sheet_view", "sheet": "不存在", "gridlines": False}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_clear_range_contents_and_all(office_dir: Path):
    path = office_dir / "clear-range.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["项目", "金额"],
                ["课程费", 1000],
                ["材料费", 500],
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "A2", "bold": True, "fill": "FFF2CC"},
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "B2", "number_format": "#,##0.00"},
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "B3", "border": "thin"},
                {"op": "clear_range", "sheet": "Sheet1", "range": "B2:B3", "mode": "contents"},
                {"op": "clear_range", "sheet": "Sheet1", "range": "A2:A2", "mode": "all"},
                {"op": "merge_cells", "sheet": "Sheet1", "range": "A1:B1"},
                {"op": "clear_range", "sheet": "Sheet1", "range": "A1:B1", "mode": "contents"},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 7
    assert result["cells_changed"] == 5

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert ws["A2"].value is None
    assert not ws["A2"].font.bold
    assert ws["A2"].fill.fill_type is None
    assert ws["B2"].value is None
    assert ws["B2"].number_format == "#,##0.00"
    assert ws["B3"].value is None
    assert ws["B3"].border.left.style == "thin"
    assert ws["A1"].value is None
    assert ws["B1"].value is None
    assert "A1:B1" in {str(r) for r in ws.merged_cells.ranges}
    assert ws["A3"].value == "材料费"
    wb.close()

    bad_cases = [
        ({"op": "clear_range", "range": "A1"}, "INVALID_RANGE"),
        ({"op": "clear_range", "range": "A1:A3", "mode": "format"}, "INVALID_INPUT"),
        ({"op": "clear_range", "range": "A1:XFD100"}, "TOO_MANY_CELLS"),
        ({"op": "clear_range", "sheet": "不存在", "range": "A1:A2"}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_fill_range_and_series(office_dir: Path):
    path = office_dir / "fill.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["项目", "金额", "税后", None, None, None, None],
                ["A", 100, "=B2*0.9", None, None, None, None],
                ["B", 200, None, None, None, None, None],
                ["C", 300, None, None, None, None, None],
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell", "sheet": "Sheet1", "cell": "D1", "value": "=B2*2"},
                {"op": "set_cell", "sheet": "Sheet1", "cell": "D2", "value": "固定"},
                {"op": "set_cell", "sheet": "Sheet1", "cell": "E5", "value": 100},
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "C2", "number_format": "0.00"},
                {"op": "fill_range", "sheet": "Sheet1", "range": "C2:C4", "source": "C2"},
                {"op": "fill_range", "sheet": "Sheet1", "range": "D2:D4", "source": "D2"},
                {"op": "fill_range", "sheet": "Sheet1", "range": "D1:F1", "source": "D1"},
                {"op": "fill_series", "sheet": "Sheet1", "range": "A5:A8", "start": 10, "step": 5},
                {"op": "fill_series", "sheet": "Sheet1", "range": "G2:I2", "start": 2, "step": 0.5},
                {"op": "fill_series", "sheet": "Sheet1", "range": "E5:E7"},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 10

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert ws["C2"].value == "=B2*0.9"
    assert ws["C3"].value == "=B3*0.9"
    assert ws["C4"].value == "=B4*0.9"
    assert ws["C2"].number_format == "0.00"
    assert ws["C3"].number_format == "0.00"
    assert ws["C4"].number_format == "0.00"
    assert [ws[f"D{r}"].value for r in (2, 3, 4)] == ["固定", "固定", "固定"]
    assert ws["D1"].value == "=B2*2"
    assert ws["E1"].value == "=C2*2"
    assert ws["F1"].value == "=D2*2"
    assert [ws[f"A{r}"].value for r in range(5, 9)] == [10, 15, 20, 25]
    assert [ws[c].value for c in ("G2", "H2", "I2")] == [2, 2.5, 3]
    assert [ws[f"E{r}"].value for r in (5, 6, 7)] == [100, 101, 102]
    assert ws["B2"].value == 100
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "fill_range", "sheet": "Sheet1", "range": "C2:C4", "source": "C2"},
                {"op": "fill_series", "sheet": "Sheet1", "range": "G5:G7", "start": "abc"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "fill_range", "sheet": "Sheet1", "range": "A1:B2", "source": "A1"}, "INVALID_RANGE"),
        ({"op": "fill_range", "sheet": "Sheet1", "range": "A1:A1", "source": "A1"}, "INVALID_RANGE"),
        ({"op": "fill_range", "sheet": "Sheet1", "range": "H1:H3", "source": "H1"}, "INVALID_INPUT"),
        ({"op": "fill_range", "sheet": "Sheet1", "range": "H1:H3", "source": "bad"}, "INVALID_INPUT"),
        ({"op": "fill_series", "sheet": "Sheet1", "range": "G5:G7"}, "INVALID_INPUT"),
        ({"op": "fill_series", "sheet": "Sheet1", "range": "G5:G7", "start": "abc"}, "INVALID_INPUT"),
        ({"op": "fill_series", "sheet": "Sheet1", "range": "G5:G7", "start": True}, "INVALID_INPUT"),
        ({"op": "fill_series", "sheet": "Sheet1", "range": "G5:G7", "start": 1, "step": 0}, "INVALID_INPUT"),
        ({"op": "fill_series", "sheet": "Sheet1", "range": "G5:H6", "start": 1}, "INVALID_RANGE"),
        ({"op": "fill_series", "sheet": "Sheet1", "range": "G5:G5", "start": 1}, "INVALID_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_sort_and_remove_duplicates(office_dir: Path):
    path = office_dir / "sort-dedupe.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["姓名", "部门", "金额"],
                ["张三", "销售", 300],
                ["李四", "技术", 100],
                ["王五", "销售", 200],
                ["张三", "销售", 300],
                ["赵六", "技术", None],
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "A2", "fill": "FFF2CC"},
                {
                    "op": "sort_range",
                    "sheet": "Sheet1",
                    "range": "A1:C6",
                    "keys": [{"col": "B", "order": "asc"}, {"col": "C", "order": "desc"}],
                },
                {"op": "remove_duplicates", "sheet": "Sheet1", "range": "A1:C6", "keys": ["姓名"]},
                {"op": "set_range", "sheet": "Sheet1", "range": "E1:F3", "values": [["b", 2], ["a", 1], ["c", 3]]},
                {
                    "op": "sort_range",
                    "sheet": "Sheet1",
                    "range": "E1:F3",
                    "keys": [{"col": "E"}],
                    "header": False,
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 5
    assert result["removed_rows"] == 1

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert [ws.cell(row=1, column=c).value for c in range(1, 4)] == ["姓名", "部门", "金额"]
    assert [ws.cell(row=2, column=c).value for c in range(1, 4)] == ["李四", "技术", 100]
    assert [ws.cell(row=3, column=c).value for c in range(1, 4)] == ["赵六", "技术", None]
    assert [ws.cell(row=4, column=c).value for c in range(1, 4)] == ["张三", "销售", 300]
    assert [ws.cell(row=5, column=c).value for c in range(1, 4)] == ["王五", "销售", 200]
    assert [ws.cell(row=6, column=c).value for c in range(1, 4)] == [None, None, None]
    assert ws["A4"].fill.fill_type == "solid"
    assert ws["A4"].fill.fgColor.rgb.endswith("FFF2CC")
    assert [ws[f"{c}{r}"].value for r in (1, 2, 3) for c in ("E", "F")] == ["a", 1, "b", 2, "c", 3]
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "sort_range", "sheet": "Sheet1", "range": "A1:C6", "keys": [{"col": "C"}]},
                {"op": "remove_duplicates", "sheet": "Sheet1", "range": "A1:C6", "keys": []},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "sort_range", "sheet": "Sheet1", "range": "A1:C6"}, "INVALID_INPUT"),
        ({"op": "sort_range", "sheet": "Sheet1", "range": "A1:C6", "keys": []}, "INVALID_INPUT"),
        ({"op": "sort_range", "sheet": "Sheet1", "range": "A1:C6", "keys": ["C"]}, "INVALID_INPUT"),
        ({"op": "sort_range", "sheet": "Sheet1", "range": "A1:C6", "keys": [{"col": "D"}]}, "INVALID_RANGE"),
        ({"op": "sort_range", "sheet": "Sheet1", "range": "A1:C6", "keys": [{"col": "C", "order": "up"}]}, "INVALID_INPUT"),
        ({"op": "sort_range", "sheet": "Sheet1", "range": "A1:C1", "keys": [{"col": "C"}]}, "INVALID_RANGE"),
        ({"op": "sort_range", "sheet": "Sheet1", "range": "A1:C6", "keys": [{"col": "C"}], "header": "yes"}, "INVALID_INPUT"),
        ({"op": "remove_duplicates", "sheet": "Sheet1", "range": "A1:C6", "keys": []}, "INVALID_INPUT"),
        ({"op": "remove_duplicates", "sheet": "Sheet1", "range": "A1:C6", "keys": ["D"]}, "INVALID_RANGE"),
        ({"op": "remove_duplicates", "sheet": "Sheet1", "range": "A1:C6", "keys": ["?"]}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_find_replace_validation_and_conditional_format(office_dir: Path):
    path = office_dir / "smart-ops.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["名称", "类别", "金额"],
                ["苹果 Pro", "水果", 120],
                ["苹果", "水果", 80],
                ["香蕉", "水果", 250],
                ["牛奶", "乳品", 60],
                ["苹果", "水果", 80],
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "find_replace",
                    "sheet": "Sheet1",
                    "range": "A2:A6",
                    "find": "苹果",
                    "replace": "红苹果",
                    "whole_cell": True,
                },
                {
                    "op": "find_replace",
                    "sheet": "Sheet1",
                    "range": "B2:B6",
                    "find": "水果",
                    "replace": "果蔬",
                },
                {"op": "find_replace", "find": "苹果 pro", "replace": "苹果Pro", "match_case": False},
                {"op": "set_data_validation", "sheet": "Sheet1", "range": "B2:B6", "type": "list", "source": "水果,蔬菜"},
                {
                    "op": "set_data_validation",
                    "sheet": "Sheet1",
                    "range": "C2:C6",
                    "type": "whole",
                    "operator": "between",
                    "formula1": "0",
                    "formula2": "10000",
                    "prompt_title": "金额",
                    "prompt": "请输入 0-10000 的整数",
                    "error_title": "金额不合法",
                    "error": "金额超出范围",
                },
                {
                    "op": "set_conditional_format",
                    "sheet": "Sheet1",
                    "range": "C2:C6",
                    "rule": "cellIs",
                    "operator": "greaterThan",
                    "value1": 100,
                    "fill": "FDE9E7",
                    "font_color": "C0392B",
                    "bold": True,
                },
                {
                    "op": "set_conditional_format",
                    "sheet": "Sheet1",
                    "range": "A2:A6",
                    "rule": "duplicate",
                    "fill": "FFF2CC",
                },
                {
                    "op": "set_conditional_format",
                    "sheet": "Sheet1",
                    "range": "B2:B6",
                    "rule": "textContains",
                    "text": "果蔬",
                    "font_color": "1F4E79",
                },
                {
                    "op": "set_conditional_format",
                    "sheet": "Sheet1",
                    "range": "C2:C6",
                    "rule": "colorScale",
                    "low_color": "F8696B",
                    "mid_color": "FFEB84",
                    "high_color": "63BE7B",
                },
                {
                    "op": "set_conditional_format",
                    "sheet": "Sheet1",
                    "range": "C2:C6",
                    "rule": "dataBar",
                    "color": "638EC6",
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 10
    assert result["replaced"] == 7

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert [ws[f"A{r}"].value for r in range(1, 7)] == ["名称", "苹果Pro", "红苹果", "香蕉", "牛奶", "红苹果"]
    assert [ws[f"B{r}"].value for r in range(1, 7)] == ["类别", "果蔬", "果蔬", "果蔬", "乳品", "果蔬"]

    dvs = ws.data_validations.dataValidation
    list_dv = next(d for d in dvs if d.type == "list")
    assert list_dv.formula1 == '"水果,蔬菜"'
    assert "B2:B6" in str(list_dv.sqref)
    assert list_dv.showDropDown is False
    assert list_dv.allow_blank is True
    whole_dv = next(d for d in dvs if d.type == "whole")
    assert whole_dv.operator == "between"
    assert whole_dv.formula1 == "0" and whole_dv.formula2 == "10000"
    assert whole_dv.promptTitle == "金额"
    assert whole_dv.errorTitle == "金额不合法"
    assert "C2:C6" in str(whole_dv.sqref)

    by_range = {str(cf.sqref): cf.rules for cf in ws.conditional_formatting}
    cell_rule = next(r for r in by_range["C2:C6"] if r.type == "cellIs")
    assert cell_rule.operator == "greaterThan"
    assert cell_rule.formula == ["100"]
    assert cell_rule.dxf.font.b is True
    assert (cell_rule.dxf.font.color.rgb or "").endswith("C0392B")
    assert any(
        (color or "").endswith("FDE9E7")
        for color in (cell_rule.dxf.fill.bgColor.rgb, cell_rule.dxf.fill.fgColor.rgb)
    )
    dup_rule = next(r for r in by_range["A2:A6"] if r.type == "expression")
    assert dup_rule.formula == ["COUNTIF($A$2:$A$6,A2)>1"]
    text_rule = next(r for r in by_range["B2:B6"] if r.type == "expression")
    assert 'SEARCH("果蔬",B2)' in text_rule.formula[0]
    assert any(r.type == "colorScale" for r in by_range["C2:C6"])
    assert any(r.type == "dataBar" for r in by_range["C2:C6"])
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "find_replace", "find": "苹果", "replace": "梨"},
                {"op": "set_data_validation", "sheet": "Sheet1", "range": "B2:B6", "type": "list", "source": []},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "find_replace", "find": ""}, "INVALID_INPUT"),
        ({"op": "find_replace", "find": "x", "range": "A1:A2"}, "INVALID_INPUT"),
        ({"op": "find_replace", "find": "x", "whole_cell": "yes"}, "INVALID_INPUT"),
        ({"op": "find_replace", "find": "x", "replace": 1}, "INVALID_INPUT"),
        ({"op": "set_data_validation", "sheet": "Sheet1", "range": "B2:B6", "type": "bad", "formula1": "1"}, "INVALID_INPUT"),
        ({"op": "set_data_validation", "sheet": "Sheet1", "range": "B2:B6", "type": "list"}, "INVALID_INPUT"),
        ({"op": "set_data_validation", "sheet": "Sheet1", "range": "B2:B6", "type": "list", "source": ["a,b"]}, "INVALID_INPUT"),
        (
            {
                "op": "set_data_validation",
                "sheet": "Sheet1",
                "range": "C2:C6",
                "type": "whole",
                "operator": "between",
                "formula1": "1",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_data_validation",
                "sheet": "Sheet1",
                "range": "C2:C6",
                "type": "whole",
                "operator": "near",
                "formula1": "1",
            },
            "INVALID_INPUT",
        ),
        ({"op": "set_conditional_format", "sheet": "Sheet1", "range": "C2:C6", "rule": "bad", "fill": "FFFFFF"}, "INVALID_INPUT"),
        (
            {"op": "set_conditional_format", "sheet": "Sheet1", "range": "C2:C6", "rule": "cellIs", "fill": "FFFFFF"},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_conditional_format",
                "sheet": "Sheet1",
                "range": "C2:C6",
                "rule": "cellIs",
                "operator": "between",
                "value1": 1,
                "fill": "FFFFFF",
            },
            "INVALID_INPUT",
        ),
        ({"op": "set_conditional_format", "sheet": "Sheet1", "range": "C2:C6", "rule": "duplicate"}, "INVALID_INPUT"),
        ({"op": "set_conditional_format", "sheet": "Sheet1", "range": "B2:B6", "rule": "textContains", "fill": "FFFFFF"}, "INVALID_INPUT"),
        ({"op": "set_conditional_format", "sheet": "Sheet1", "range": "B2:B6", "rule": "formula", "fill": "FFFFFF"}, "INVALID_INPUT"),
        ({"op": "set_conditional_format", "sheet": "Sheet1", "range": "C2:C6", "rule": "dataBar", "color": "xyz"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_hyperlink_and_visibility(office_dir: Path):
    path = office_dir / "links-visibility.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["名称", "链接", "备注"],
                ["A2", "B2", "C2"],
                ["A3", "B3", "C3"],
                ["A4", "B4", "C4"],
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_hyperlink",
                    "sheet": "Sheet1",
                    "cell": "A2",
                    "url": "https://example.com/report",
                    "text": "查看报告",
                },
                {
                    "op": "set_hyperlink",
                    "sheet": "Sheet1",
                    "range": "B2:B3",
                    "url": "mailto:test@example.com",
                    "style": False,
                },
                {"op": "set_visibility", "sheet": "Sheet1", "rows": "3:4", "cols": "B:C", "hidden": True},
                {"op": "set_visibility", "sheet": "Sheet1", "rows": [3], "cols": "B", "hidden": False},
                {"op": "set_hyperlink", "sheet": "Sheet1", "cell": "A2", "url": ""},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 5
    assert result["cells_changed"] == 4

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    unlinked = ws["A2"]
    assert unlinked.hyperlink is None
    assert unlinked.value == "查看报告"
    assert unlinked.font.color.rgb.endswith("0563C1")
    assert unlinked.font.underline == "single"
    assert ws["B2"].hyperlink.target == "mailto:test@example.com"
    assert ws["B2"].value == "B2"
    assert not (ws["B2"].font.color and str(ws["B2"].font.color.rgb).endswith("0563C1"))
    assert ws["B3"].hyperlink.target == "mailto:test@example.com"
    assert ws.row_dimensions[3].hidden in (False, None)
    assert ws.row_dimensions[4].hidden is True
    assert ws.column_dimensions["B"].hidden in (False, None)
    assert ws.column_dimensions["C"].hidden is True
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_visibility", "sheet": "Sheet1", "rows": [2], "hidden": True},
                {"op": "set_hyperlink", "sheet": "Sheet1", "cell": "A2", "url": "javascript:alert(1)"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_hyperlink", "sheet": "Sheet1", "url": "https://example.com"}, "INVALID_INPUT"),
        ({"op": "set_hyperlink", "sheet": "Sheet1", "cell": "A2", "url": "data:text/html,x"}, "INVALID_INPUT"),
        ({"op": "set_hyperlink", "sheet": "Sheet1", "cell": "A2", "url": "https://example.com", "style": "no"}, "INVALID_INPUT"),
        ({"op": "set_hyperlink", "sheet": "Sheet1", "cell": "A2", "url": "x" * 2001}, "INVALID_INPUT"),
        ({"op": "set_visibility", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "set_visibility", "sheet": "Sheet1", "rows": [2], "hidden": "yes"}, "INVALID_INPUT"),
        ({"op": "set_visibility", "sheet": "Sheet1", "rows": "0"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_visibility", "sheet": "Sheet1", "rows": "3:2"}, "INVALID_INPUT"),
        ({"op": "set_visibility", "sheet": "Sheet1", "rows": "abc"}, "INVALID_INPUT"),
        ({"op": "set_visibility", "sheet": "Sheet1", "cols": "?"}, "INVALID_INPUT"),
        ({"op": "set_visibility", "sheet": "Sheet1", "cols": "XFE"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_visibility", "sheet": "Sheet1", "rows": "1:5001"}, "INVALID_INPUT"),
        ({"op": "set_visibility", "sheet": "Sheet1", "rows": [], "cols": []}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_add_native_chart(office_dir: Path):
    path = office_dir / "charts.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "销售额", "成本"],
                ["1月", 120, 80],
                ["2月", 150, 90],
                ["3月", 180, 100],
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "range": "A1:C4",
                    "chart_type": "column",
                    "title": "月度经营",
                    "x_title": "月份",
                    "y_title": "金额",
                    "anchor": "F2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "data_range": "B1:C4",
                    "categories_range": "A2:A4",
                    "chart_type": "line",
                    "anchor": "F20",
                    "legend": False,
                    "width": 18,
                    "height": 10,
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "data_range": "A1:A4",
                    "chart_type": "pie",
                    "title": "占比",
                    "anchor": "N2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "data_range": "B2:B4",
                    "chart_type": "bar",
                    "titles_from_data": False,
                    "anchor": "F40",
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 4
    assert result["charts_added"] == 4

    from openpyxl import load_workbook
    from openpyxl.chart import BarChart, LineChart, PieChart

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    charts = ws._charts
    assert len(charts) == 4
    assert isinstance(charts[0], BarChart) and charts[0].type == "col"
    assert charts[0].title is not None
    assert len(charts[0].series) == 2
    assert "B1" in charts[0].series[0].tx.strRef.f
    assert "C1" in charts[0].series[1].tx.strRef.f
    assert "$A$2:$A$4" in charts[0].series[0].cat.numRef.f
    assert isinstance(charts[1], LineChart)
    assert charts[1].legend is None
    assert charts[1].anchor is not None
    assert isinstance(charts[2], PieChart)
    assert charts[2].title is not None
    assert isinstance(charts[3], BarChart) and charts[3].type == "bar"
    assert len(charts[3].series) == 1
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "column"},
                {"op": "add_chart", "sheet": "Sheet1", "range": "A1:A4", "chart_type": "column"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "waterfall"}, "INVALID_INPUT"),
        ({"op": "add_chart", "sheet": "Sheet1", "chart_type": "column"}, "INVALID_INPUT"),
        ({"op": "add_chart", "sheet": "Sheet1", "range": "A1:A4", "chart_type": "column"}, "INVALID_RANGE"),
        ({"op": "add_chart", "sheet": "Sheet1", "range": "A1:C1", "chart_type": "column"}, "INVALID_RANGE"),
        (
            {"op": "add_chart", "sheet": "Sheet1", "data_range": "B1:C1", "chart_type": "column"},
            "INVALID_RANGE",
        ),
        (
            {
                "op": "add_chart",
                "sheet": "Sheet1",
                "data_range": "B1:C4",
                "categories_range": "A2:A3",
                "chart_type": "line",
            },
            "INVALID_RANGE",
        ),
        (
            {
                "op": "add_chart",
                "sheet": "Sheet1",
                "data_range": "B1:C4",
                "categories_range": "A2:B4",
                "chart_type": "line",
            },
            "INVALID_RANGE",
        ),
        (
            {"op": "add_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "column", "titles_from_data": "yes"},
            "INVALID_INPUT",
        ),
        (
            {"op": "add_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "column", "anchor": "F"},
            "INVALID_INPUT",
        ),
        (
            {"op": "add_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "column", "width": 1},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "add_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "column", "legend": "no"},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_chart",
                "sheet": "Sheet1",
                "source_sheet": "不存在",
                "range": "A1:C4",
                "chart_type": "column",
            },
            "SHEET_NOT_FOUND",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_chart_series_add_delete(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "chart-series.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "销售额", "成本", "利润"],
                ["1月", 120, 80, 40],
                ["2月", 150, 90, 60],
                ["3月", 180, 100, 80],
            ],
        }
    )
    assert created["ok"] is True, created
    base = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "range": "A1:C4",
                    "chart_type": "column",
                    "title": "经营对比",
                    "anchor": "F2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "data_range": "B1:B4",
                    "chart_type": "pie",
                    "anchor": "F20",
                },
            ],
        }
    )
    assert base["ok"] is True, base

    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart_series",
                    "sheet": "Sheet1",
                    "index": 0,
                    "name": "利润",
                    "values_range": "D2:D4",
                },
                {
                    "op": "add_chart_series",
                    "sheet": "Sheet1",
                    "index": 0,
                    "name": "利润副本",
                    "values_range": "'Sheet1'!$D$2:$D$4",
                },
            ],
        }
    )
    assert added["ok"] is True, added
    assert added["chart_series_added"] == 2
    assert added["chart_series_deleted"] == 0

    read = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    column_chart = read["sheets"][0]["charts"][0]
    assert len(column_chart["series"]) == 4
    assert "B1" in column_chart["series"][0]["name_ref"]
    assert "C1" in column_chart["series"][1]["name_ref"]
    assert [series["name"] for series in column_chart["series"][2:]] == ["利润", "利润副本"]
    assert "$D$2:$D$4" in column_chart["series"][2]["values_ref"]
    assert "$D$2:$D$4" in column_chart["series"][3]["values_ref"]
    wb = load_workbook(path)
    assert len(wb["Sheet1"]._charts[0].series) == 4
    assert len(wb["Sheet1"]._charts[1].series) == 1
    wb.close()

    deleted = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "delete_chart_series", "sheet": "Sheet1", "index": 0, "series": 1}
            ],
        }
    )
    assert deleted["ok"] is True, deleted
    assert deleted["chart_series_added"] == 0
    assert deleted["chart_series_deleted"] == 1
    read_after = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    remaining_series = read_after["sheets"][0]["charts"][0]["series"]
    assert len(remaining_series) == 3
    assert "B1" in remaining_series[0]["name_ref"]
    assert [series["name"] for series in remaining_series[1:]] == ["利润", "利润副本"]

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart_series",
                    "sheet": "Sheet1",
                    "index": 0,
                    "name": "临时",
                    "values_range": "D2:D4",
                },
                {
                    "op": "add_chart_series",
                    "sheet": "Sheet1",
                    "index": 0,
                    "name": "错误点数",
                    "values_range": "D2:D3",
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_RANGE"
    assert path.read_bytes() == before
    series_unchanged = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    assert len(series_unchanged["sheets"][0]["charts"][0]["series"]) == 3

    bad_cases = [
        (
            {"op": "add_chart_series", "sheet": "Sheet1", "index": 0, "values_range": "D2"},
            "INVALID_RANGE",
        ),
        (
            {"op": "add_chart_series", "sheet": "Sheet1", "index": 0, "name": "二维", "values_range": "C2:D4"},
            "INVALID_RANGE",
        ),
        (
            {"op": "add_chart_series", "sheet": "Sheet1", "index": 0, "name": "少点", "values_range": "D2:D3"},
            "INVALID_RANGE",
        ),
        (
            {
                "op": "add_chart_series",
                "sheet": "Sheet1",
                "index": 0,
                "name": "跨表",
                "values_range": "'不存在'!D2:D4",
            },
            "SHEET_NOT_FOUND",
        ),
        (
            {"op": "add_chart_series", "sheet": "Sheet1", "index": 0, "name": "x" * 101, "values_range": "D2:D4"},
            "INVALID_INPUT",
        ),
        (
            {"op": "add_chart_series", "sheet": "Sheet1", "index": 1, "name": "饼图追加", "values_range": "D2:D4"},
            "INVALID_INPUT",
        ),
        (
            {"op": "add_chart_series", "sheet": "Sheet1", "index": 9, "name": "越界", "values_range": "D2:D4"},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "add_chart_series", "sheet": "Sheet1", "index": 0, "name": "空范围", "values_range": ""},
            "INVALID_INPUT",
        ),
        (
            {"op": "delete_chart_series", "sheet": "Sheet1", "index": 0, "series": 9},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "delete_chart_series", "sheet": "Sheet1", "index": 0, "series": -1},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "delete_chart_series", "sheet": "Sheet1", "index": 0, "series": True},
            "INVALID_INPUT",
        ),
        (
            {"op": "delete_chart_series", "sheet": "Sheet1", "index": 0, "series": 1.5},
            "INVALID_INPUT",
        ),
        (
            {"op": "delete_chart_series", "sheet": "Sheet1", "index": 0, "series": "one"},
            "INVALID_INPUT",
        ),
        (
            {"op": "delete_chart_series", "sheet": "Sheet1", "index": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "delete_chart_series", "sheet": "Sheet1", "index": 1, "series": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "delete_chart_series", "sheet": "Sheet1", "index": 9, "series": 0},
            "INDEX_OUT_OF_RANGE",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_edit_print_setup(office_dir: Path):
    path = office_dir / "print-setup.xlsx"
    rows = [[f"列{c}" for c in range(1, 5)]] + [[r, f"名称{r}", r * 10, r * 1.5] for r in range(1, 12)]
    created = await office._excel_write({"path": str(path), "rows": rows})
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_print_setup",
                    "sheet": "Sheet1",
                    "paper": "A4",
                    "orientation": "landscape",
                    "scale": 90,
                    "margins": {"left": 0.5, "right": 0.6, "top": 0.8, "bottom": 0.7, "header": 0.3, "footer": 0.35},
                    "print_area": "A1:D12",
                    "print_title_rows": "1:2",
                    "print_title_cols": "A:B",
                    "center_horizontally": True,
                    "center_vertically": False,
                    "gridlines": True,
                    "header_text": "内部资料 R&D",
                    "footer_text": "第 {page} 页 / 共 {pages} 页",
                    "header_align": "left",
                    "footer_align": "right",
                }
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 1

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert ws.page_setup.orientation == "landscape"
    assert ws.page_setup.paperSize == 9
    assert ws.page_setup.scale == 90
    assert ws.sheet_properties.pageSetUpPr.fitToPage in (False, None)
    assert ws.page_margins.left == pytest.approx(0.5, abs=0.01)
    assert ws.page_margins.right == pytest.approx(0.6, abs=0.01)
    assert ws.page_margins.top == pytest.approx(0.8, abs=0.01)
    assert ws.page_margins.bottom == pytest.approx(0.7, abs=0.01)
    assert ws.page_margins.header == pytest.approx(0.3, abs=0.01)
    assert ws.page_margins.footer == pytest.approx(0.35, abs=0.01)
    assert "A1:D12" in str(ws.print_area).replace("$", "")
    assert "1:2" in str(ws.print_title_rows).replace("$", "")
    assert "A:B" in str(ws.print_title_cols).replace("$", "")
    assert ws.print_options.horizontalCentered is True
    assert ws.print_options.verticalCentered is False
    assert ws.print_options.gridLines is True
    assert ws.oddHeader.left.text == "内部资料 R&&D"
    assert ws.oddHeader.center.text in (None, "")
    assert ws.oddHeader.right.text in (None, "")
    assert ws.oddFooter.right.text == "第 &P 页 / 共 &N 页"
    assert ws.oddFooter.center.text in (None, "")
    wb.close()

    second = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_print_setup",
                    "sheet": "Sheet1",
                    "fit_to_width": 1,
                    "fit_to_height": 0,
                    "print_area": "",
                    "print_title_rows": "",
                    "print_title_cols": None,
                    "header_text": "",
                    "margins": {"top": 1.25},
                }
            ],
        }
    )
    assert second["ok"] is True, second
    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert ws.sheet_properties.pageSetUpPr.fitToPage is True
    assert ws.page_setup.fitToWidth == 1
    assert ws.page_setup.fitToHeight == 0
    assert ws.page_setup.scale is None
    assert not ws.print_area or str(ws.print_area) in ("", "None")
    assert not ws.print_title_rows or str(ws.print_title_rows) in ("", "None")
    assert not ws.print_title_cols or str(ws.print_title_cols) in ("", "None")
    assert ws.oddHeader.left.text in (None, "")
    assert ws.page_margins.top == pytest.approx(1.25, abs=0.01)
    assert ws.page_margins.left == pytest.approx(0.5, abs=0.01)
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_print_setup", "sheet": "Sheet1", "paper": "A3"},
                {"op": "set_print_setup", "sheet": "Sheet1", "scale": 90, "fit_to_width": 1},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_print_setup", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "orientation": "diagonal"}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "paper": "A2"}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "scale": 5}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "scale": 401}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "fit_to_width": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "fit_to_height": 101}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "scale": True}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "print_area": "A1"}, "INVALID_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "print_title_rows": "3:1"}, "INVALID_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "print_title_rows": "abc"}, "INVALID_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "print_title_cols": "C:A"}, "INVALID_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "print_title_cols": "1:2"}, "INVALID_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "margins": "wide"}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "margins": {"diagonal": 1}}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "margins": {"left": -0.1}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "margins": {"left": 11}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "gridlines": "yes"}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "header_align": "middle"}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "footer_align": "middle"}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "header_text": "长" * 201}, "INVALID_INPUT"),
        ({"op": "set_print_setup", "sheet": "Sheet1", "footer_text": "长" * 201}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_comments(office_dir: Path):
    path = office_dir / "comments.xlsx"
    created = await office._excel_write(
        {"path": str(path), "rows": [["名称", "金额", "备注"], ["课程", 100, "一年级"], ["资料", 50, "二年级"]]}
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_comment", "sheet": "Sheet1", "cell": "B2", "text": "请核对金额", "author": "李总", "width": 300, "height": 150},
                {"op": "set_comment", "sheet": "Sheet1", "cell": "B3", "text": "第二条批注"},
                {"op": "set_comment", "sheet": "Sheet1", "cell": "B3", "text": "  "},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 3

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    comment = ws["B2"].comment
    assert comment is not None
    assert comment.text == "请核对金额"
    assert comment.author == "李总"
    assert ws["B3"].comment is None
    assert ws["C2"].comment is None
    wb.close()
    import zipfile

    with zipfile.ZipFile(path) as archive:
        vml = archive.read("xl/drawings/commentsDrawing1.vml").decode("utf-8")
    assert "width:300px;height:150px" in vml

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_comment", "sheet": "Sheet1", "cell": "C2", "text": "有效批注"},
                {"op": "set_comment", "sheet": "Sheet1", "cell": "BAD", "text": "无效单元格"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_comment", "sheet": "Sheet1", "text": "缺单元格"}, "INVALID_INPUT"),
        ({"op": "set_comment", "sheet": "Sheet1", "cell": "A1"}, "INVALID_INPUT"),
        ({"op": "set_comment", "sheet": "Sheet1", "cell": "A1", "text": "长" * 1001}, "INVALID_INPUT"),
        ({"op": "set_comment", "sheet": "Sheet1", "cell": "A1", "text": "x", "author": "名" * 51}, "INVALID_INPUT"),
        ({"op": "set_comment", "sheet": "Sheet1", "cell": "A1", "text": "x", "width": 20}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_comment", "sheet": "Sheet1", "cell": "A1", "text": "x", "height": 900}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_comment", "sheet": "Sheet1", "cell": "A1", "text": "x", "width": "abc"}, "INVALID_INPUT"),
        ({"op": "set_comment", "sheet": "Sheet1", "cell": "A1", "text": "x", "width": True}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_protection_and_tab_color(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "protection.xlsx"
    created = await office._excel_write(
        {"path": str(path), "rows": [["名称", "数量", "金额"], ["课程", 2, 100], ["资料", 1, 50]]}
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "B2", "locked": False},
                {"op": "set_cell_style", "sheet": "Sheet1", "cell": "C2", "formula_hidden": True},
                {"op": "set_tab_color", "sheet": "Sheet1", "color": "#1F4E79"},
                {
                    "op": "set_sheet_protection",
                    "sheet": "Sheet1",
                    "protected": True,
                    "password": "1234",
                    "format_cells": True,
                    "auto_filter": True,
                    "select_locked_cells": False,
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 4

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert str(ws.sheet_properties.tabColor.rgb).endswith("1F4E79")
    protection = ws.protection
    assert protection.sheet is True
    assert protection.password and protection.password != "1234"
    # openpyxl 属性为 True 表示该项被禁止；接口入参为“允许的动作”
    assert protection.formatCells is False
    assert protection.autoFilter is False
    assert protection.formatColumns is True
    assert protection.insertRows is True
    assert protection.deleteColumns is True
    assert protection.sort is True
    assert protection.selectLockedCells is True
    assert protection.selectUnlockedCells is False
    assert ws["B2"].protection.locked is False
    assert ws["C2"].protection.hidden is True
    assert ws["A2"].protection.locked is True
    wb.close()

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_tab_color", "sheet": "Sheet1", "color": "none"},
                {"op": "set_sheet_protection", "sheet": "Sheet1", "protected": False},
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert ws.sheet_properties.tabColor is None
    assert ws.protection.sheet is False
    assert not ws.protection.password
    wb.close()

    default_protect = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "set_sheet_protection", "sheet": "Sheet1"}]}
    )
    assert default_protect["ok"] is True, default_protect
    wb = load_workbook(path)
    ws = wb["Sheet1"]
    protection = ws.protection
    assert protection.sheet is True
    assert not protection.password
    assert protection.formatCells is True
    assert protection.autoFilter is True
    assert protection.insertRows is True
    assert protection.deleteRows is True
    assert protection.selectLockedCells is False
    assert protection.selectUnlockedCells is False
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_tab_color", "sheet": "Sheet1", "color": "FF0000"},
                {"op": "set_sheet_protection", "sheet": "Sheet1", "password": 1234},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_tab_color", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "set_tab_color", "sheet": "Sheet1", "color": "red"}, "INVALID_INPUT"),
        ({"op": "set_tab_color", "sheet": "不存在", "color": "1F4E79"}, "SHEET_NOT_FOUND"),
        ({"op": "set_sheet_protection", "sheet": "Sheet1", "protected": "yes"}, "INVALID_INPUT"),
        ({"op": "set_sheet_protection", "sheet": "Sheet1", "password": 1234}, "INVALID_INPUT"),
        ({"op": "set_sheet_protection", "sheet": "Sheet1", "password": "x" * 101}, "INVALID_INPUT"),
        ({"op": "set_sheet_protection", "sheet": "Sheet1", "format_cells": "yes"}, "INVALID_INPUT"),
        ({"op": "set_sheet_protection", "sheet": "Sheet1", "auto_filter": 1}, "INVALID_INPUT"),
        ({"op": "set_sheet_protection", "sheet": "Sheet1", "select_locked_cells": "no"}, "INVALID_INPUT"),
        ({"op": "set_sheet_protection", "sheet": "不存在"}, "SHEET_NOT_FOUND"),
        ({"op": "set_cell_style", "sheet": "Sheet1", "cell": "A1", "locked": "yes"}, "INVALID_INPUT"),
        ({"op": "set_cell_style", "sheet": "Sheet1", "cell": "A1", "formula_hidden": 1}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_edit_page_breaks(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "page-breaks.xlsx"
    created = await office._excel_write(
        {"path": str(path), "rows": [["序号", "名称", "金额"], [1, "课程", 100], [2, "资料", 50]]}
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": [20, 10, "10"], "col_breaks": ["C", 5]}
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 1
    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert [item.id for item in ws.row_breaks.brk] == [10, 20]
    assert [item.id for item in ws.col_breaks.brk] == [3, 5]
    wb.close()

    cleared_rows = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": []}]}
    )
    assert cleared_rows["ok"] is True, cleared_rows
    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert len(ws.row_breaks.brk) == 0
    assert [item.id for item in ws.col_breaks.brk] == [3, 5]
    wb.close()

    replaced = await office._excel_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": [8], "col_breaks": None}],
        }
    )
    assert replaced["ok"] is True, replaced
    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert [item.id for item in ws.row_breaks.brk] == [8]
    assert len(ws.col_breaks.brk) == 0
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": [15]},
                {"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": [0]},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_page_breaks", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": "bad"}, "INVALID_INPUT"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": [0]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": [-1]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": [1048576]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": ["x"]}, "INVALID_INPUT"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": [True]}, "INVALID_INPUT"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": [1.5]}, "INVALID_INPUT"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "row_breaks": list(range(1, 202))}, "INVALID_INPUT"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "col_breaks": "bad"}, "INVALID_INPUT"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "col_breaks": [0]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "col_breaks": ["XFD"]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_breaks", "sheet": "Sheet1", "col_breaks": ["A1"]}, "INVALID_INPUT"),
        ({"op": "set_page_breaks", "sheet": "不存在", "row_breaks": [5]}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_edit_sheet_visibility(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "sheet-visibility.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "sheets": [
                {"name": "明细", "rows": [["项目", "金额"], ["课程", 100]]},
                {"name": "汇总", "rows": [["合计", 100]]},
                {"name": "隐藏页", "rows": [["备注", "内部"]]},
            ],
        }
    )
    assert created["ok"] is True, created

    hidden = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_sheet_visibility", "sheet": "隐藏页", "state": "hidden"},
                {"op": "set_sheet_visibility", "sheet": "汇总", "visible": False},
            ],
        }
    )
    assert hidden["ok"] is True, hidden
    assert hidden["applied"] == 2
    wb = load_workbook(path)
    assert wb["明细"].sheet_state == "visible"
    assert wb["汇总"].sheet_state == "hidden"
    assert wb["隐藏页"].sheet_state == "hidden"
    assert wb.active.title == "明细"
    wb.close()

    denied = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "set_sheet_visibility", "sheet": "明细", "state": "hidden"}]}
    )
    assert denied["ok"] is False and denied["errorCode"] == "INVALID_INPUT"
    wb = load_workbook(path)
    assert wb["明细"].sheet_state == "visible"
    wb.close()

    switched = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_sheet_visibility", "sheet": "汇总", "state": "visible"},
                {"op": "set_sheet_visibility", "sheet": "明细", "state": "hidden"},
                {"op": "set_sheet_visibility", "sheet": "隐藏页", "state": "very_hidden"},
            ],
        }
    )
    assert switched["ok"] is True, switched
    wb = load_workbook(path)
    assert wb["明细"].sheet_state == "hidden"
    assert wb["汇总"].sheet_state == "visible"
    assert wb["隐藏页"].sheet_state == "veryHidden"
    assert wb.active.title == "汇总"
    wb.close()

    restored = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_sheet_visibility", "sheet": "明细", "state": "visible"},
                {"op": "set_sheet_visibility", "sheet": "隐藏页", "visible": True},
            ],
        }
    )
    assert restored["ok"] is True, restored
    wb = load_workbook(path)
    assert wb["明细"].sheet_state == "visible"
    assert wb["隐藏页"].sheet_state == "visible"
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_sheet_visibility", "sheet": "明细", "state": "hidden"},
                {"op": "set_sheet_visibility", "sheet": "不存在", "state": "hidden"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "SHEET_NOT_FOUND"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_sheet_visibility", "sheet": "明细", "state": "gone"}, "INVALID_INPUT"),
        ({"op": "set_sheet_visibility", "sheet": "明细"}, "INVALID_INPUT"),
        ({"op": "set_sheet_visibility", "sheet": "明细", "visible": "yes"}, "INVALID_INPUT"),
        ({"op": "set_sheet_visibility", "sheet": "明细", "visible": 1}, "INVALID_INPUT"),
        ({"op": "set_sheet_visibility", "sheet": "不存在", "state": "hidden"}, "SHEET_NOT_FOUND"),
        ({"op": "set_sheet_visibility", "sheet": 99, "state": "hidden"}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_edit_workbook_protection_and_properties(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "workbook-meta.xlsx"
    created = await office._excel_write({"path": str(path), "rows": [["项目", "金额"], ["课程", 100]]})
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_workbook_protection",
                    "protected": True,
                    "password": "abc123",
                    "lock_structure": True,
                    "lock_windows": False,
                },
                {
                    "op": "set_workbook_properties",
                    "title": "2026 经营报表",
                    "subject": "月报",
                    "creator": "智汇AI",
                    "keywords": "经营,月报",
                    "description": "说明文字",
                    "category": "报表",
                    "language": "zh-CN",
                    "version": "1.2",
                    "last_modified_by": "李总",
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2

    wb = load_workbook(path)
    assert wb.security.lockStructure is True
    assert wb.security.lockWindows is False
    assert wb.security.workbookPassword is not None
    assert wb.security.workbookPassword != "abc123"
    assert wb.properties.title == "2026 经营报表"
    assert wb.properties.subject == "月报"
    assert wb.properties.creator == "智汇AI"
    assert wb.properties.keywords == "经营,月报"
    assert wb.properties.description == "说明文字"
    assert wb.properties.category == "报表"
    assert wb.properties.language == "zh-CN"
    assert wb.properties.version == "1.2"
    assert wb.properties.lastModifiedBy == "李总"
    wb.close()

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_workbook_protection", "protected": False},
                {"op": "set_workbook_properties", "title": "", "keywords": None, "subject": "新主题"},
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    wb = load_workbook(path)
    assert not wb.security.lockStructure
    assert not wb.security.lockWindows
    assert not wb.security.workbookPassword
    assert not (wb.properties.title or "")
    assert not (wb.properties.keywords or "")
    assert wb.properties.subject == "新主题"
    assert wb.properties.creator == "智汇AI"
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_workbook_properties", "title": "临时标题"},
                {"op": "set_workbook_protection", "protected": "yes"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_workbook_protection", "protected": 1}, "INVALID_INPUT"),
        ({"op": "set_workbook_protection", "lock_structure": 1}, "INVALID_INPUT"),
        ({"op": "set_workbook_protection", "lock_windows": "no"}, "INVALID_INPUT"),
        ({"op": "set_workbook_protection", "password": 123456}, "INVALID_INPUT"),
        ({"op": "set_workbook_protection", "password": "x" * 65}, "INVALID_INPUT"),
        ({"op": "set_workbook_properties"}, "INVALID_INPUT"),
        ({"op": "set_workbook_properties", "unknown": "x"}, "INVALID_INPUT"),
        ({"op": "set_workbook_properties", "title": 123}, "INVALID_INPUT"),
        ({"op": "set_workbook_properties", "subject": "x" * 1001}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_edit_images(office_dir: Path):
    import zipfile

    from PIL import Image

    image_path = office_dir / "excel-pic.png"
    Image.new("RGB", (200, 100), (31, 78, 121)).save(image_path)
    text_file = office_dir / "excel-note.txt"
    text_file.write_text("not image", encoding="utf-8")

    path = office_dir / "images.xlsx"
    created = await office._excel_write({"path": str(path), "rows": [["名称", "金额"], ["课程", 100]]})
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "anchor": "F3", "width": 300},
                {"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path)},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2
    assert result["images_added"] == 2

    from openpyxl import load_workbook

    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert len(ws._images) == 2
    first, second = ws._images
    assert first.anchor._from.col == 5 and first.anchor._from.row == 2
    assert second.anchor._from.col == 4 and second.anchor._from.row == 1
    wb.close()
    with zipfile.ZipFile(path) as archive:
        drawing = archive.read("xl/drawings/drawing1.xml").decode("utf-8")
        media = [name for name in archive.namelist() if name.startswith("xl/media/")]
    assert len(media) == 2
    assert 'cx="2857500" cy="1428750"' in drawing
    assert 'cx="1905000" cy="952500"' in drawing

    deleted = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "delete_image", "sheet": "Sheet1", "index": 0}]}
    )
    assert deleted["ok"] is True, deleted
    assert deleted["applied"] == 1
    assert deleted["images_added"] == 0
    wb = load_workbook(path)
    ws = wb["Sheet1"]
    assert len(ws._images) == 1
    assert ws._images[0].anchor._from.col == 4 and ws._images[0].anchor._from.row == 1
    wb.close()

    multi = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_sheet", "name": "图片页"},
                {"op": "add_image", "sheet": "图片页", "image_path": str(image_path), "anchor": "B2", "height": 100},
                {"op": "delete_image", "sheet": "图片页", "index": 0},
            ],
        }
    )
    assert multi["ok"] is True, multi
    assert multi["images_added"] == 1
    wb = load_workbook(path)
    assert len(wb["图片页"]._images) == 0
    assert len(wb["Sheet1"]._images) == 1
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "anchor": "H2", "width": 120},
                {"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "anchor": "BAD"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_image", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(office_dir / "missing.png")}, "FILE_NOT_FOUND"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(text_file)}, "BAD_FILE_TYPE"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "width": 10}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "width": 2001}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "height": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "height": 2000}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "width": "abc"}, "INVALID_INPUT"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "width": 150.5}, "INVALID_INPUT"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "width": True}, "INVALID_INPUT"),
        ({"op": "add_image", "sheet": "Sheet1", "image_path": str(image_path), "anchor": "BAD"}, "INVALID_INPUT"),
        ({"op": "add_image", "sheet": "不存在", "image_path": str(image_path)}, "SHEET_NOT_FOUND"),
        ({"op": "delete_image", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "delete_image", "sheet": "Sheet1", "index": "x"}, "INVALID_INPUT"),
        ({"op": "delete_image", "sheet": "Sheet1", "index": True}, "INVALID_INPUT"),
        ({"op": "delete_image", "sheet": "Sheet1", "index": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_image", "sheet": "Sheet1", "index": 9}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_image", "sheet": "不存在", "index": 0}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_word_read_indexes_and_edit_paragraphs_tables(office_dir: Path):
    path = office_dir / "editable.docx"
    assert (
        await office._word_create(
            {
                "path": str(path),
                "blocks": [
                    {"type": "paragraph", "text": "第一段"},
                    {"type": "heading", "level": 1, "text": "服务内容"},
                    {"type": "paragraph", "text": "第三段"},
                    {"type": "table", "headers": ["项目", "金额"], "rows": [["课程费", "￥10,000.00"]]},
                ],
            }
        )
    )["ok"] is True
    read = await office._word_read({"path": str(path)})
    assert [p["index"] for p in read["paragraphs"]] == list(range(len(read["paragraphs"])))

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "replace_paragraph", "index": 1, "text": "服务范围", "style": "Heading 2"},
                {"op": "insert_paragraph", "index": 1, "text": "新增说明段"},
                {"op": "append_paragraph", "text": "末尾追加段"},
                {"op": "replace_table_cell", "table": 0, "row": 1, "col": 1, "text": "￥12,000.00"},
                {"op": "append_table_row", "table": 0, "values": ["材料费", "￥500.00"]},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 5

    edited = await office._word_read({"path": str(path), "include_tables": True})
    texts = [p["text"] for p in edited["paragraphs"]]
    assert texts == ["第一段", "新增说明段", "服务范围", "第三段", "末尾追加段"]
    styles = {p["text"]: p["style"] for p in edited["paragraphs"]}
    assert styles["服务范围"] == "Heading 2"
    assert edited["tables"][0][1][1] == "￥12,000.00"
    assert edited["tables"][0][2] == ["材料费", "￥500.00"]

    from docx import Document

    doc = Document(str(path))
    assert doc.tables[0].cell(1, 1).text == "￥12,000.00"


@pytest.mark.asyncio
async def test_word_edit_paragraph_style_and_table_structure(office_dir: Path):
    from docx import Document
    from docx.dml.color import RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Pt

    path = office_dir / "style-table.docx"
    assert (
        await office._word_create(
            {
                "path": str(path),
                "blocks": [
                    {"type": "paragraph", "text": "第一段"},
                    {"type": "paragraph", "text": "第二段"},
                    {
                        "type": "table",
                        "headers": ["项目", "金额", "备注"],
                        "rows": [["课程费", "100", "首期"], ["材料费", "50", "尾款"]],
                    },
                ],
            }
        )
    )["ok"] is True

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_paragraph_style",
                    "index": 1,
                    "bold": True,
                    "italic": True,
                    "underline": True,
                    "font_size": 15,
                    "font_color": "C00000",
                    "font_name": "微软雅黑",
                    "align": "center",
                },
                {"op": "set_paragraph_style", "index": 0, "bold": False},
                {"op": "insert_table_row", "table": 0, "row": 1, "values": ["服务费", "30", "新增"]},
                {"op": "delete_table_row", "table": 0, "row": 2},
                {"op": "delete_table_column", "table": 0, "col": 2},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 5

    doc = Document(str(path))
    styled = doc.paragraphs[1]
    assert styled.alignment == WD_ALIGN_PARAGRAPH.CENTER
    styled_run = styled.runs[0]
    assert styled_run.font.bold is True
    assert styled_run.font.italic is True
    assert styled_run.font.underline is True
    assert styled_run.font.size == Pt(15)
    assert styled_run.font.name == "微软雅黑"
    assert styled_run.font.color.rgb == RGBColor(0xC0, 0x00, 0x00)
    first_run = doc.paragraphs[0].runs[0]
    assert first_run.font.bold is False

    read = await office._word_read({"path": str(path), "include_tables": True})
    assert read["tables"][0] == [
        ["项目", "金额"],
        ["服务费", "30"],
        ["材料费", "50"],
    ]
    assert len(doc.tables[0].rows) == 3
    assert len(doc.tables[0].columns) == 2

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "delete_table_row", "table": 0, "row": 1},
                {"op": "delete_table_row", "table": 0, "row": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_paragraph_style", "index": 0}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 99, "bold": True}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_paragraph_style", "index": 0, "bold": "yes"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "italic": 1}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "underline": "no"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "font_size": 4}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "font_size": True}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "font_color": "blue"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "font_name": ""}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "align": "middle"}, "INVALID_INPUT"),
        ({"op": "insert_table_row", "table": 0, "row": 99, "values": ["x", "1"]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "insert_table_row", "table": 0, "row": 1, "values": ["x", "1", "2", "超长"]}, "INVALID_INPUT"),
        ({"op": "delete_table_row", "table": 0, "row": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_table_column", "table": 0, "col": 99}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)

    single = office_dir / "single-row-col.docx"
    doc = Document(str(path))
    table = doc.tables[0]
    # 单行单列边界：分别保留一行/一列时不允许再删除
    while len(table.rows) > 1:
        table._tbl.remove(table.rows[-1]._tr)
    while len(table.columns) > 1:
        from docx.oxml.ns import qn

        table._tbl.tblGrid.remove(table._tbl.tblGrid.findall(qn("w:gridCol"))[-1])
        for row in table.rows:
            row._tr.remove(row._tr.tc_lst[-1])
    doc.save(str(single))
    last_row = await office._word_edit(
        {"path": str(single), "operations": [{"op": "delete_table_row", "table": 0, "row": 0}]}
    )
    assert last_row["ok"] is False and last_row["errorCode"] == "INVALID_INPUT"
    last_col = await office._word_edit(
        {"path": str(single), "operations": [{"op": "delete_table_column", "table": 0, "col": 0}]}
    )
    assert last_col["ok"] is False and last_col["errorCode"] == "INVALID_INPUT"

    merged = office_dir / "merged.docx"
    doc = Document(str(path))
    doc.tables[0].cell(0, 0).merge(doc.tables[0].cell(0, 1))
    doc.save(str(merged))
    merged_deleted = await office._word_edit(
        {"path": str(merged), "operations": [{"op": "delete_table_column", "table": 0, "col": 0}]}
    )
    assert merged_deleted["ok"] is True, merged_deleted


@pytest.mark.asyncio
async def test_word_edit_table_column_and_cell_style(office_dir: Path):
    from docx import Document
    from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml.ns import qn
    from docx.shared import Cm, Pt, RGBColor

    path = office_dir / "table-column-style.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "blocks": [
                {"type": "paragraph", "text": "费用明细"},
                {
                    "type": "table",
                    "headers": ["项目", "金额"],
                    "rows": [["课程费", "100"], ["材料费", "50"]],
                },
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table_column", "table": 0, "col": 1, "values": ["说明", "首期", "尾款"], "width": 3.5},
                {
                    "op": "set_table_cell_style",
                    "table": 0,
                    "row": 0,
                    "col": 0,
                    "bold": True,
                    "italic": True,
                    "font_size": 12,
                    "font_color": "FFFFFF",
                    "font_name": "微软雅黑",
                    "fill": "1F4E79",
                    "align": "center",
                    "vertical_align": "center",
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2

    read = await office._word_read({"path": str(path), "include_tables": True})
    assert read["tables"][0] == [
        ["项目", "说明", "金额"],
        ["课程费", "首期", "100"],
        ["材料费", "尾款", "50"],
    ]
    doc = Document(str(path))
    table = doc.tables[0]
    assert len(table.columns) == 3
    grid_cols = table._tbl.tblGrid.findall(qn("w:gridCol"))
    assert len(grid_cols) == 3
    assert grid_cols[1].get(qn("w:w")) == str(int(Cm(3.5).twips))
    styled_cell = table.cell(0, 0)
    assert styled_cell.paragraphs[0].alignment == WD_ALIGN_PARAGRAPH.CENTER
    assert styled_cell.vertical_alignment == WD_CELL_VERTICAL_ALIGNMENT.CENTER
    shd = styled_cell._tc.tcPr.find(qn("w:shd"))
    assert shd is not None and shd.get(qn("w:fill")) == "1F4E79"
    styled_run = styled_cell.paragraphs[0].runs[0]
    assert styled_run.font.bold is True
    assert styled_run.font.italic is True
    assert styled_run.font.size == Pt(12)
    assert styled_run.font.name == "微软雅黑"
    assert styled_run.font.color.rgb == RGBColor(0xFF, 0xFF, 0xFF)

    appended = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table_column", "table": 0, "col": 3, "values": ["", "补充"]},
                {"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "fill": "none", "bold": False},
            ],
        }
    )
    assert appended["ok"] is True, appended
    read_appended = await office._word_read({"path": str(path), "include_tables": True})
    assert read_appended["tables"][0] == [
        ["项目", "说明", "金额", ""],
        ["课程费", "首期", "100", "补充"],
        ["材料费", "尾款", "50", ""],
    ]
    doc = Document(str(path))
    table = doc.tables[0]
    assert len(table.columns) == 4
    cleared_cell = table.cell(0, 0)
    assert cleared_cell._tc.tcPr.find(qn("w:shd")) is None
    cleared_run = cleared_cell.paragraphs[0].runs[0]
    assert cleared_run.font.bold is False
    assert cleared_run.font.italic is True

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table_column", "table": 0, "col": 0, "values": ["列"]},
                {"op": "add_table_column", "table": 0, "col": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_table_column", "table": 0}, "INVALID_INPUT"),
        ({"op": "add_table_column", "table": 0, "col": "x"}, "INVALID_INPUT"),
        ({"op": "add_table_column", "table": 0, "col": True}, "INVALID_INPUT"),
        ({"op": "add_table_column", "table": 0, "col": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_column", "table": 0, "col": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_column", "table": 0, "col": 0, "values": "bad"}, "INVALID_INPUT"),
        ({"op": "add_table_column", "table": 0, "col": 0, "values": ["1", "2", "3", "4", "5"]}, "INVALID_INPUT"),
        ({"op": "add_table_column", "table": 0, "col": 0, "width": 0.1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_column", "table": 0, "col": 0, "width": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_column", "table": 0, "col": 0, "width": "x"}, "INVALID_INPUT"),
        ({"op": "add_table_column", "table": 0, "col": 0, "width": True}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": True, "col": 0}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": 99, "col": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "bold": "yes"}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "italic": 1}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "font_size": 4}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "font_size": True}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "font_color": "blue"}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "font_name": ""}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "align": "middle"}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "vertical_align": "middle"}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "fill": "blue"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before

    merged = office_dir / "merged-column.docx"
    doc = Document(str(path))
    doc.tables[0].cell(0, 0).merge(doc.tables[0].cell(0, 1))
    doc.save(str(merged))
    merged_added = await office._word_edit(
        {"path": str(merged), "operations": [{"op": "add_table_column", "table": 0, "col": 2}]}
    )
    assert merged_added["ok"] is True, merged_added
    merged_doc = Document(str(merged))
    assert len(merged_doc.tables[0].columns) == 5
    del merged_doc


@pytest.mark.asyncio
async def test_word_edit_table_cell_borders(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "table-borders.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "blocks": [
                {"type": "paragraph", "text": "边框测试"},
                {"type": "table", "headers": ["项目", "金额"], "rows": [["课程", "100"], ["资料", "50"]]},
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_table_cell_style", "table": 0, "row": 0, "col": 0, "fill": "EEF4FA"},
                {
                    "op": "set_table_cell_borders",
                    "table": 0,
                    "row": 0,
                    "col": 0,
                    "borders": {
                        "top": {"style": "single", "size": 1.5, "color": "1F4E79"},
                        "bottom": "none",
                        "right": {"style": "double", "size": 0.75, "color": "C00000"},
                    },
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2

    doc = Document(str(path))
    cell = doc.tables[0].cell(0, 0)
    tc_pr = cell._tc.tcPr
    child_names = [child.tag.split("}")[-1] for child in tc_pr]
    assert child_names.index("tcBorders") < child_names.index("shd")
    borders = tc_pr.find(qn("w:tcBorders"))
    assert [child.tag.split("}")[-1] for child in borders] == ["top", "bottom", "right"]
    top = borders.find(qn("w:top"))
    assert top.get(qn("w:val")) == "single"
    assert top.get(qn("w:sz")) == "12"
    assert top.get(qn("w:color")) == "1F4E79"
    bottom = borders.find(qn("w:bottom"))
    assert bottom.get(qn("w:val")) == "nil"
    assert bottom.get(qn("w:sz")) is None
    right = borders.find(qn("w:right"))
    assert right.get(qn("w:val")) == "double"
    assert right.get(qn("w:sz")) == "6"
    assert right.get(qn("w:color")) == "C00000"
    assert borders.find(qn("w:left")) is None

    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_borders",
                    "table": 0,
                    "row": 0,
                    "col": 0,
                    "borders": {"top": "none", "left": "dashed"},
                }
            ],
        }
    )
    assert updated["ok"] is True, updated
    doc = Document(str(path))
    borders = doc.tables[0].cell(0, 0)._tc.tcPr.find(qn("w:tcBorders"))
    assert [child.tag.split("}")[-1] for child in borders] == ["top", "left", "bottom", "right"]
    assert borders.find(qn("w:top")).get(qn("w:val")) == "nil"
    left = borders.find(qn("w:left"))
    assert left.get(qn("w:val")) == "dashed"
    assert left.get(qn("w:sz")) == "4"
    assert left.get(qn("w:color")) == "000000"
    assert borders.find(qn("w:bottom")).get(qn("w:val")) == "nil"
    assert borders.find(qn("w:right")).get(qn("w:val")) == "double"

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_borders",
                    "table": 0,
                    "row": 1,
                    "col": 1,
                    "borders": {"top": {"style": "thick", "size": 2, "color": "333333"}},
                },
                {"op": "set_table_cell_borders", "table": 0, "row": 99, "col": 0, "borders": {"top": "none"}},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_table_cell_borders", "table": 0, "row": True, "col": 0, "borders": {"top": "none"}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 99, "col": 0, "borders": {"top": "none"}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 99, "borders": {"top": "none"}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": []}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"middle": "single"}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"top": "wavy"}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"top": 123}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"top": {"width": 1}}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"top": {"style": "wave"}}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"top": {"size": 0.1}}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"top": {"size": 7}}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"top": {"size": "x"}}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"top": {"size": True}}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_borders", "table": 0, "row": 0, "col": 0, "borders": {"top": {"color": "red"}}}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_edit_paragraph_named_style(office_dir: Path):
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Pt

    path = office_dir / "named-style.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "blocks": [
                {"type": "paragraph", "text": "标题文字"},
                {"type": "paragraph", "text": "列表项"},
                {"type": "paragraph", "text": "引文段落"},
            ],
        }
    )
    assert created["ok"] is True, created

    styled = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_paragraph_style", "index": 0, "style": "Title", "align": "center", "bold": True},
                {"op": "set_paragraph_style", "index": 1, "style": "List Bullet", "font_size": 12},
                {"op": "set_paragraph_style", "index": 2, "style": "Quote"},
            ],
        }
    )
    assert styled["ok"] is True, styled
    assert styled["applied"] == 3

    doc = Document(str(path))
    assert doc.paragraphs[0].style.name == "Title"
    assert doc.paragraphs[0].alignment == WD_ALIGN_PARAGRAPH.CENTER
    assert doc.paragraphs[0].runs[0].font.bold is True
    assert doc.paragraphs[1].style.name == "List Bullet"
    assert doc.paragraphs[1].runs[0].font.size == Pt(12)
    assert doc.paragraphs[2].style.name == "Quote"

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_paragraph_style", "index": 0, "style": "Heading 1"},
                {"op": "set_paragraph_style", "index": 1, "style": "不存在的样式"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_paragraph_style", "index": 0, "style": "不存在的样式"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "style": ""}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "style": 123}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 99, "style": "Title"}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_edit_paragraph_format(office_dir: Path):
    from docx import Document
    from docx.shared import Pt

    path = office_dir / "paragraph-format.docx"
    created = await office._word_create(
        {"path": str(path), "blocks": [{"type": "paragraph", "text": "第一段"}, {"type": "paragraph", "text": "第二段"}]}
    )
    assert created["ok"] is True, created

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_paragraph_style",
                    "index": 0,
                    "line_spacing": 1.5,
                    "space_before": 12,
                    "space_after": 6,
                    "first_line_indent": 21,
                    "left_indent": 6,
                    "keep_with_next": True,
                    "page_break_before": True,
                },
                {"op": "set_paragraph_style", "index": 1, "space_after": 0, "first_line_indent": 0},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2

    doc = Document(str(path))
    fmt = doc.paragraphs[0].paragraph_format
    assert fmt.line_spacing == pytest.approx(1.5)
    assert fmt.space_before == Pt(12)
    assert fmt.space_after == Pt(6)
    assert fmt.first_line_indent == Pt(21)
    assert fmt.left_indent == Pt(6)
    assert fmt.keep_with_next is True
    assert fmt.page_break_before is True
    cleared = doc.paragraphs[1].paragraph_format
    assert cleared.space_after == Pt(0)
    assert cleared.first_line_indent == Pt(0)

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_paragraph_style", "index": 0, "line_spacing": 0.2}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_paragraph_style", "index": 0, "line_spacing": 6}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_paragraph_style", "index": 0, "line_spacing": "abc"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "line_spacing": True}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "space_before": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_paragraph_style", "index": 0, "space_after": 201}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_paragraph_style", "index": 0, "first_line_indent": "x"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "left_indent": True}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "keep_with_next": "yes"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_style", "index": 0, "page_break_before": 1}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_edit_add_image(office_dir: Path):
    from docx import Document
    from docx.dml.color import RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Pt
    from PIL import Image

    image_path = office_dir / "word-pic.png"
    Image.new("RGB", (320, 180), (31, 78, 121)).save(image_path)
    big_path = office_dir / "word-big.png"
    Image.new("RGB", (2000, 1000), (46, 125, 50)).save(big_path)
    text_file = office_dir / "word-note.txt"
    text_file.write_text("not image", encoding="utf-8")

    path = office_dir / "word-images.docx"
    created = await office._word_create(
        {"path": str(path), "blocks": [{"type": "paragraph", "text": "第一段"}, {"type": "paragraph", "text": "第二段"}]}
    )
    assert created["ok"] is True, created

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_image",
                    "image_path": str(image_path),
                    "width": 6,
                    "align": "center",
                    "caption": "图 1 示意",
                },
                {"op": "add_image", "image_path": str(image_path), "height": 3, "align": "right"},
                {"op": "add_image", "image_path": str(image_path), "index": 1, "width": 5, "align": "left"},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 3
    assert result["images_added"] == 3
    assert result["image_count"] == 3

    doc = Document(str(path))
    assert len(doc.inline_shapes) == 3
    expected_sizes = [(5.0, 2.8125), (6.0, 3.375), (16 / 3, 3.0)]
    for shape, (expected_w, expected_h) in zip(doc.inline_shapes, expected_sizes):
        assert shape.width / 360000 == pytest.approx(expected_w, abs=0.02)
        assert shape.height / 360000 == pytest.approx(expected_h, abs=0.02)
    assert len(doc.paragraphs) == 6
    assert "w:drawing" in doc.paragraphs[1]._p.xml
    assert doc.paragraphs[1].alignment == WD_ALIGN_PARAGRAPH.LEFT
    assert doc.paragraphs[2].text == "第二段"
    assert "w:drawing" in doc.paragraphs[3]._p.xml
    assert doc.paragraphs[3].alignment == WD_ALIGN_PARAGRAPH.CENTER
    caption = doc.paragraphs[4]
    assert caption.text == "图 1 示意"
    assert caption.alignment == WD_ALIGN_PARAGRAPH.CENTER
    if any(style.name == "Caption" for style in doc.styles):
        assert caption.style.name == "Caption"
    caption_run = caption.runs[0]
    assert caption_run.font.italic is True
    assert caption_run.font.size == Pt(9)
    assert caption_run.font.color.rgb == RGBColor(0x66, 0x66, 0x66)
    assert "w:drawing" in doc.paragraphs[5]._p.xml
    assert doc.paragraphs[5].alignment == WD_ALIGN_PARAGRAPH.RIGHT

    read = await office._word_read({"path": str(path)})
    assert read["image_count"] == 3
    assert [item["width_cm"] for item in read["images"]] == [
        pytest.approx(5.0, abs=0.02),
        pytest.approx(6.0, abs=0.02),
        pytest.approx(16 / 3, abs=0.02),
    ]

    default_sized = await office._word_edit(
        {"path": str(path), "operations": [{"op": "add_image", "image_path": str(big_path)}]}
    )
    assert default_sized["ok"] is True, default_sized
    assert default_sized["images_added"] == 1
    read = await office._word_read({"path": str(path)})
    assert read["image_count"] == 4
    last_image = read["images"][-1]
    section = doc.sections[0]
    usable_cm = (section.page_width - section.left_margin - section.right_margin) / 360000
    assert last_image["width_cm"] <= usable_cm + 0.02
    assert last_image["width_cm"] >= min(15.0, usable_cm - 0.02)
    assert last_image["height_cm"] / last_image["width_cm"] == pytest.approx(0.5, abs=0.02)

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_image", "image_path": str(image_path), "width": 4},
                {"op": "add_image", "image_path": str(image_path), "width": 0.1},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_image"}, "INVALID_INPUT"),
        ({"op": "add_image", "image_path": str(office_dir / "missing.png")}, "FILE_NOT_FOUND"),
        ({"op": "add_image", "image_path": str(text_file)}, "BAD_FILE_TYPE"),
        ({"op": "add_image", "image_path": str(image_path), "width": 0.2}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_image", "image_path": str(image_path), "width": 31}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_image", "image_path": str(image_path), "width": "abc"}, "INVALID_INPUT"),
        ({"op": "add_image", "image_path": str(image_path), "width": True}, "INVALID_INPUT"),
        ({"op": "add_image", "image_path": str(image_path), "height": 0.1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_image", "image_path": str(image_path), "align": "justify"}, "INVALID_INPUT"),
        ({"op": "add_image", "image_path": str(image_path), "caption": "图" * 201}, "INVALID_INPUT"),
        ({"op": "add_image", "image_path": str(image_path), "index": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_image", "image_path": str(image_path), "index": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_image", "image_path": str(image_path), "index": "x"}, "INVALID_INPUT"),
        ({"op": "add_image", "image_path": str(image_path), "index": True}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_edit_replace_text_and_add_table(office_dir: Path):
    path = office_dir / "replace-add-table.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "blocks": [
                {"type": "paragraph", "text": "甲方：旧公司，旧公司负责服务。"},
                {"type": "paragraph", "text": "其他内容"},
                {"type": "table", "headers": ["名称", "旧状态"], "rows": [["旧公司", "旧状态"]]},
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "replace_text", "find": "旧公司", "replace": "新公司", "scope": "all"},
                {"op": "replace_text", "find": "旧状态", "replace": "新状态", "scope": "tables"},
                {"op": "replace_text", "find": "其他内容", "replace": "其他内容已改", "scope": "body"},
                {
                    "op": "add_table",
                    "headers": ["项目", "金额"],
                    "rows": [["课程费", "1000"], ["材料费", "500"]],
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 4
    assert result["replaced_texts"] == 6
    assert result["table_count"] == 2

    read = await office._word_read({"path": str(path), "include_tables": True})
    texts = [p["text"] for p in read["paragraphs"]]
    assert texts == ["甲方：新公司，新公司负责服务。", "其他内容已改"]
    assert read["tables"][0] == [["名称", "新状态"], ["新公司", "新状态"]]
    assert read["tables"][1] == [
        ["项目", "金额"],
        ["课程费", "1000"],
        ["材料费", "500"],
    ]

    from docx import Document

    doc = Document(str(path))
    assert doc.tables[0].style.name == "Table Grid"
    new_table = doc.tables[1]
    assert new_table.style.name == "Table Grid"
    header_run = new_table.cell(0, 0).paragraphs[0].runs[0]
    assert header_run.font.bold is True
    assert header_run.font.name == "HarmonyOS Sans SC"

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table", "headers": ["不应落盘"], "rows": [["x"]]},
                {"op": "replace_text", "find": ""},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "replace_text"}, "INVALID_INPUT"),
        ({"op": "replace_text", "find": "x", "scope": "headers"}, "INVALID_INPUT"),
        ({"op": "add_table"}, "INVALID_INPUT"),
        ({"op": "add_table", "headers": "项目,金额"}, "INVALID_INPUT"),
        ({"op": "add_table", "rows": [["正常"], "坏行"]}, "INVALID_INPUT"),
        ({"op": "add_table", "headers": [f"列{i}" for i in range(51)]}, "INVALID_INPUT"),
        ({"op": "add_table", "rows": [[str(i)] for i in range(501)]}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_word_edit_page_setup(office_dir: Path):
    path = office_dir / "page-setup.docx"
    created = await office._word_create(
        {"path": str(path), "title": "页面设置测试", "blocks": [{"type": "paragraph", "text": "正文内容"}]}
    )
    assert created["ok"] is True, created

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_page_setup",
                    "paper": "A4",
                    "orientation": "landscape",
                    "margins": {"top": 1.5, "bottom": 1.8, "left": 2.0, "right": 2.2},
                    "header_distance": 1.0,
                    "footer_distance": 1.2,
                    "header_text": "内部资料",
                    "footer_text": "第 {page} 页 / 共 {pages} 页",
                    "page_number": True,
                    "page_number_align": "right",
                }
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 1
    assert result["page_setups"] == 1

    from docx import Document

    doc = Document(str(path))
    section = doc.sections[0]
    assert section.orientation == 1
    assert section.page_width.cm == pytest.approx(29.7, abs=0.05)
    assert section.page_height.cm == pytest.approx(21.0, abs=0.05)
    assert section.top_margin.cm == pytest.approx(1.5, abs=0.02)
    assert section.bottom_margin.cm == pytest.approx(1.8, abs=0.02)
    assert section.left_margin.cm == pytest.approx(2.0, abs=0.02)
    assert section.right_margin.cm == pytest.approx(2.2, abs=0.02)
    assert section.header_distance.cm == pytest.approx(1.0, abs=0.02)
    assert section.footer_distance.cm == pytest.approx(1.2, abs=0.02)
    assert section.header.paragraphs[0].text == "内部资料"
    footer_xml = section.footer._element.xml
    assert "PAGE" in footer_xml and "NUMPAGES" in footer_xml
    assert "fldSimple" in footer_xml
    footer_text = section.footer.paragraphs[0].text
    assert "第" in footer_text and "页 / 共" in footer_text
    assert section.footer.paragraphs[0].alignment == 2
    del doc

    second = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_page_setup", "paper": "Letter", "orientation": "portrait", "margin_left": 2.5}
            ],
        }
    )
    assert second["ok"] is True, second
    doc = Document(str(path))
    section = doc.sections[0]
    assert section.orientation == 0
    assert section.page_width.cm == pytest.approx(21.59, abs=0.05)
    assert section.page_height.cm == pytest.approx(27.94, abs=0.05)
    assert section.left_margin.cm == pytest.approx(2.5, abs=0.02)
    assert section.top_margin.cm == pytest.approx(1.5, abs=0.02)
    del doc

    third = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_page_setup", "footer_text": "机密", "page_number": True}],
        }
    )
    assert third["ok"] is True, third
    doc = Document(str(path))
    section = doc.sections[0]
    assert "机密" in section.footer.paragraphs[0].text
    assert "PAGE" in section.footer._element.xml
    assert "NUMPAGES" not in section.footer._element.xml
    assert section.footer.paragraphs[0].alignment == 1
    del doc

    two_path = office_dir / "two-sections.docx"
    two_doc = Document()
    two_doc.add_paragraph("第一节")
    two_doc.add_section()
    two_doc.add_paragraph("第二节")
    two_doc.save(str(two_path))
    del two_doc
    scoped = await office._word_edit(
        {
            "path": str(two_path),
            "operations": [{"op": "set_page_setup", "section": 2, "orientation": "landscape"}],
        }
    )
    assert scoped["ok"] is True, scoped
    assert scoped["page_setups"] == 1
    two_doc = Document(str(two_path))
    assert two_doc.sections[0].orientation == 0
    assert two_doc.sections[1].orientation == 1
    del two_doc

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_page_setup", "margin_top": 3},
                {"op": "set_page_setup", "orientation": "sideways"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_page_setup"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "orientation": "sideways"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "paper": "A2"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "margins": {"top": -1}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_setup", "margins": {"top": 16}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_setup", "margins": "wide"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "margins": {"diagonal": 1}}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "margin_top": "abc"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "header_distance": 20}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_setup", "page_number": "yes"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "page_number": True, "page_number_align": "middle"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "section": 0, "margin_top": 1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_setup", "section": 2, "margin_top": 1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_setup", "header_text": "长" * 501}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_word_read_sections_page_setup_metadata(office_dir: Path):
    path = office_dir / "read-page-setup.docx"
    created = await office._word_create(
        {"path": str(path), "title": "页面设置读取", "blocks": [{"type": "paragraph", "text": "正文内容"}]}
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["ok"] is True, initial
    assert initial["section_count"] == 1
    assert len(initial["sections"]) == 1
    first_section = initial["sections"][0]
    assert first_section["section"] == 1
    assert first_section["orientation"] == "portrait"
    assert first_section["header_text"] == ""
    assert first_section["footer_text"] == ""
    assert isinstance(first_section["margins"]["top"], float)

    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_page_setup",
                    "paper": "A4",
                    "orientation": "landscape",
                    "margins": {"top": 1.5, "bottom": 1.8, "left": 2.0, "right": 2.2},
                    "header_distance": 1.0,
                    "footer_distance": 1.2,
                    "header_text": "内部资料",
                    "footer_text": "第 {page} 页 / 共 {pages} 页",
                    "page_number": True,
                    "page_number_align": "right",
                }
            ],
        }
    )
    assert updated["ok"] is True, updated
    read_after = await office._word_read({"path": str(path)})
    section_info = read_after["sections"][0]
    assert section_info["paper"] == "A4"
    assert section_info["orientation"] == "landscape"
    assert section_info["page_width_cm"] == 29.7
    assert section_info["page_height_cm"] == 21.0
    assert section_info["margins"] == {"top": 1.5, "bottom": 1.8, "left": 2.0, "right": 2.2}
    assert section_info["header_distance_cm"] == 1.0
    assert section_info["footer_distance_cm"] == 1.2
    assert section_info["header_text"] == "内部资料"
    assert section_info["footer_text"] == "第 {page} 页 / 共 {pages} 页"
    assert isinstance(section_info["header_linked_to_previous"], bool)
    assert isinstance(section_info["footer_linked_to_previous"], bool)

    second = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_page_setup", "paper": "Letter", "orientation": "portrait", "margin_left": 2.5}],
        }
    )
    assert second["ok"] is True, second
    read_second = await office._word_read({"path": str(path)})
    section_second = read_second["sections"][0]
    assert section_second["paper"] == "Letter"
    assert section_second["orientation"] == "portrait"
    assert section_second["page_width_cm"] == 21.59
    assert section_second["page_height_cm"] == 27.94
    assert section_second["margins"]["left"] == 2.5
    assert section_second["margins"]["top"] == 1.5
    assert section_second["footer_text"] == "第 {page} 页 / 共 {pages} 页"

    two_path = office_dir / "read-two-sections.docx"
    from docx import Document

    two_doc = Document()
    two_doc.add_paragraph("第一节")
    two_doc.add_section()
    two_doc.add_paragraph("第二节")
    two_doc.save(str(two_path))
    del two_doc
    scoped = await office._word_edit(
        {
            "path": str(two_path),
            "operations": [{"op": "set_page_setup", "section": 2, "paper": "B5", "orientation": "landscape"}],
        }
    )
    assert scoped["ok"] is True, scoped
    read_two = await office._word_read({"path": str(two_path)})
    assert read_two["section_count"] == 2
    assert len(read_two["sections"]) == 2
    assert read_two["sections"][0]["section"] == 1
    assert read_two["sections"][0]["orientation"] == "portrait"
    assert read_two["sections"][1]["section"] == 2
    assert read_two["sections"][1]["paper"] == "B5"
    assert read_two["sections"][1]["orientation"] == "landscape"
    assert read_two["sections"][1]["page_width_cm"] == 25.0
    assert read_two["sections"][1]["page_height_cm"] == 17.6
    assert read_two["sections"][1]["header_linked_to_previous"] is True


@pytest.mark.asyncio
async def test_word_read_document_properties_metadata(office_dir: Path):
    path = office_dir / "read-properties.docx"
    created = await office._word_create(
        {"path": str(path), "title": "属性测试", "blocks": [{"type": "paragraph", "text": "正文内容"}]}
    )
    assert created["ok"] is True, created
    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_document_properties",
                    "title": "年度经营报告",
                    "subject": "经营分析",
                    "author": "智汇AI",
                    "keywords": "经营,报告",
                    "description": "内部资料",
                    "category": "报告",
                    "language": "zh-CN",
                    "version": "2.0",
                    "last_modified_by": "李总",
                }
            ],
        }
    )
    assert updated["ok"] is True, updated
    read = await office._word_read({"path": str(path)})
    assert read["ok"] is True, read
    assert read["properties"] == {
        "title": "年度经营报告",
        "subject": "经营分析",
        "author": "智汇AI",
        "keywords": "经营,报告",
        "description": "内部资料",
        "category": "报告",
        "language": "zh-CN",
        "version": "2.0",
        "last_modified_by": "李总",
    }

    cleared = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_document_properties", "title": ""}]}
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._word_read({"path": str(path)})
    assert read_cleared["properties"]["title"] == ""
    assert read_cleared["properties"]["author"] == "智汇AI"
    assert read_cleared["properties"]["description"] == "内部资料"


@pytest.mark.asyncio
async def test_word_edit_is_atomic_on_invalid_operation(office_dir: Path):
    path = office_dir / "atomic.docx"
    assert (
        await office._word_create(
            {"path": str(path), "title": "合同", "blocks": [{"type": "paragraph", "text": "原正文"}]}
        )
    )["ok"] is True
    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "replace_paragraph", "index": 1, "text": "不应落盘"},
                {"op": "delete_paragraph", "index": 99},
            ],
        }
    )
    assert failed["ok"] is False
    assert failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    empty = await office._word_edit({"path": str(path), "operations": []})
    assert empty["ok"] is False and empty["errorCode"] == "INVALID_INPUT"
    bad_op = await office._word_edit({"path": str(path), "operations": [{"op": "replace_paragraph", "index": 0, "text": "x", "style": "NoSuchStyle"}]})
    assert bad_op["ok"] is False and bad_op["errorCode"] == "INVALID_INPUT"
    unknown = await office._word_edit({"path": str(path), "operations": [{"op": "reflow"}]})
    assert unknown["ok"] is False and unknown["errorCode"] == "INVALID_INPUT"

    wrong_ext = office_dir / "note.txt"
    wrong_ext.write_text("x", encoding="utf-8")
    denied = await office._word_edit({"path": str(wrong_ext), "operations": [{"op": "append_paragraph", "text": "x"}]})
    assert denied["ok"] is False and denied["errorCode"] == "BAD_FILE_TYPE"
    missing = await office._word_edit({"path": str(office_dir / "missing.docx"), "operations": [{"op": "append_paragraph", "text": "x"}]})
    assert missing["ok"] is False and missing["errorCode"] == "FILE_NOT_FOUND"


@pytest.mark.asyncio
async def test_ppt_read_and_edit_roundtrip(office_dir: Path):
    path = office_dir / "editable.pptx"
    created = await office._ppt_create(
        {
            "path": str(path),
            "title": "季度复盘",
            "slides": [
                {
                    "title": "报名趋势",
                    "bullets": ["1月 12 人", "2月 15 人"],
                    "table": {"headers": ["指标", "目标"], "rows": [["报名", 60]]},
                    "notes": "原始讲稿",
                },
                {"title": "下季动作", "bullets": ["扩渠道"]},
            ],
        }
    )
    assert created["ok"] is True, created
    read = await office._ppt_read({"path": str(path)})
    assert read["ok"] is True, read
    assert read["slide_count"] == 3
    assert read["truncated"] is False
    slide1 = read["slides"][1]
    text_shapes = [s for s in slide1["shapes"] if s["kind"] == "text"]
    table_shapes = [s for s in slide1["shapes"] if s["kind"] == "table"]
    assert any("报名趋势" in s["text"] for s in text_shapes)
    assert any("1月 12 人" in s["text"] for s in text_shapes)
    assert table_shapes and table_shapes[0]["values"] == [["指标", "目标"], ["报名", "60"]]
    assert slide1["notes"] == "原始讲稿"
    title_shape = next(s for s in text_shapes if "报名趋势" in s["text"])
    body_shape = next(s for s in text_shapes if "1月 12 人" in s["text"])
    table_shape = table_shapes[0]

    edited = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_text", "slide": 1, "shape": title_shape["shape"], "text": "报名趋势（更新）"},
                {"op": "set_shape_text", "slide": 1, "shape": body_shape["shape"], "text": "1月 20 人\n2月 25 人"},
                {"op": "set_table_cell", "slide": 1, "shape": table_shape["shape"], "row": 1, "col": 1, "text": "80"},
                {"op": "set_notes", "slide": 1, "text": "更新后的讲稿"},
                {"op": "move_slide", "slide": 1, "to": 0},
            ],
        }
    )
    assert edited["ok"] is True, edited
    assert edited["applied"] == 5
    assert edited["slide_count"] == 3

    after = await office._ppt_read({"path": str(path)})
    assert [s["notes"] for s in after["slides"]] == ["更新后的讲稿", "", ""]
    first_slide = after["slides"][0]
    first_text = [s for s in first_slide["shapes"] if s["kind"] == "text"]
    assert any(s["text"] == "报名趋势（更新）" for s in first_text)
    body = next(s for s in first_text if "1月 20 人" in s["text"])
    assert body["text"].splitlines() == ["• 1月 20 人", "• 2月 25 人"]
    table = next(s for s in first_slide["shapes"] if s["kind"] == "table")
    assert table["values"][1][1] == "80"

    deleted = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "delete_slide", "slide": 2},
                {"op": "delete_slide", "slide": 1},
            ],
        }
    )
    assert deleted["ok"] is True, deleted
    assert deleted["slide_count"] == 1
    last = await office._ppt_edit({"path": str(path), "operations": [{"op": "delete_slide", "slide": 0}]})
    assert last["ok"] is False and last["errorCode"] == "INVALID_INPUT"

    bad_index = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "set_shape_text", "slide": 5, "shape": 0, "text": "x"}]}
    )
    assert bad_index["ok"] is False and bad_index["errorCode"] == "INDEX_OUT_OF_RANGE"
    bad_shape = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "set_shape_text", "slide": 0, "shape": 99, "text": "x"}]}
    )
    assert bad_shape["ok"] is False and bad_shape["errorCode"] == "INDEX_OUT_OF_RANGE"
    bad_op = await office._ppt_edit({"path": str(path), "operations": [{"op": "explode"}]})
    assert bad_op["ok"] is False and bad_op["errorCode"] == "INVALID_INPUT"


@pytest.mark.asyncio
async def test_ppt_edit_add_slide_positions_and_validation(office_dir: Path):
    path = office_dir / "add-slide.pptx"
    created = await office._ppt_create(
        {
            "path": str(path),
            "title": "季度复盘",
            "slides": [{"title": "第一页", "bullets": ["一"]}],
        }
    )
    assert created["ok"] is True, created
    assert created["slides"] == 2

    inserted = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_slide",
                    "title": "新增页",
                    "bullets": ["要点甲", "要点乙"],
                    "notes": "新增备注",
                    "to": 1,
                }
            ],
        }
    )
    assert inserted["ok"] is True, inserted
    assert inserted["applied"] == 1
    assert inserted["slide_count"] == 3

    read = await office._ppt_read({"path": str(path)})
    assert read["slide_count"] == 3
    assert read["slides"][1]["notes"] == "新增备注"
    middle_text = [s["text"] for s in read["slides"][1]["shapes"] if s["kind"] == "text"]
    assert any(text == "新增页" for text in middle_text)
    body = next(text for text in middle_text if "要点甲" in text)
    assert body.splitlines() == ["• 要点甲", "• 要点乙"]
    assert any("第一页" in s.get("text", "") for s in read["slides"][2]["shapes"])

    appended = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [{"op": "add_slide", "title": "末尾页", "bullets": '["单点"]'}],
        }
    )
    assert appended["ok"] is True, appended
    assert appended["slide_count"] == 4
    after = await office._ppt_read({"path": str(path)})
    last_text = [s["text"] for s in after["slides"][3]["shapes"] if s["kind"] == "text"]
    assert any(text == "末尾页" for text in last_text)
    assert any("单点" in text for text in last_text)

    front = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "add_slide", "title": "封面补充", "to": 0}]}
    )
    assert front["ok"] is True, front
    assert front["slide_count"] == 5
    front_read = await office._ppt_read({"path": str(path)})
    assert any("封面补充" in s.get("text", "") for s in front_read["slides"][0]["shapes"])
    assert any("季度复盘" in s.get("text", "") for s in front_read["slides"][1]["shapes"])

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_slide", "title": "不应落盘"},
                {"op": "delete_slide", "slide": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_slide"}, "INVALID_INPUT"),
        ({"op": "add_slide", "title": "x", "to": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_slide", "title": "x", "to": "abc"}, "INVALID_INPUT"),
        ({"op": "add_slide", "title": "x", "to": True}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_ppt_edit_add_textbox_styles_and_validation(office_dir: Path):
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.enum.text import PP_ALIGN
    from pptx.util import Inches, Pt

    path = office_dir / "add-textbox.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "季度复盘", "slides": [{"title": "第一页", "bullets": ["一"]}]}
    )
    assert created["ok"] is True, created

    result = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_textbox",
                    "slide": 1,
                    "text": "补充说明\n第二行",
                    "left": 1,
                    "top": 2,
                    "width": 5,
                    "height": 1.5,
                    "font_size": 16,
                    "bold": True,
                    "font_color": "FF0000",
                    "align": "center",
                }
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 1
    assert result["slide_count"] == 2

    prs = Presentation(str(path))
    slide = prs.slides[1]
    box = list(slide.shapes)[-1]
    assert box.has_text_frame
    assert box.text_frame.text == "补充说明\n第二行"
    assert box.left == Inches(1)
    assert box.top == Inches(2)
    assert box.width == Inches(5)
    assert box.height == Inches(1.5)
    paragraphs = box.text_frame.paragraphs
    assert len(paragraphs) == 2
    for paragraph in paragraphs:
        assert paragraph.alignment == PP_ALIGN.CENTER
        run = paragraph.runs[0]
        assert run.font.name == "HarmonyOS Sans SC"
        assert run.font.size == Pt(16)
        assert run.font.bold is True
        assert run.font.color.rgb == RGBColor(0xFF, 0x00, 0x00)

    read = await office._ppt_read({"path": str(path)})
    assert any(s.get("text") == "补充说明\n第二行" for s in read["slides"][1]["shapes"])

    default_box = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "add_textbox", "slide": 0, "text": "默认样式"}]}
    )
    assert default_box["ok"] is True, default_box
    prs = Presentation(str(path))
    shape = list(prs.slides[0].shapes)[-1]
    assert shape.has_text_frame and shape.text_frame.text == "默认样式"
    assert 0 <= shape.left and 0 <= shape.top
    assert shape.left + shape.width <= prs.slide_width + 20000
    assert shape.top + shape.height <= prs.slide_height + 20000
    run = shape.text_frame.paragraphs[0].runs[0]
    assert run.font.bold is False
    assert run.font.size == Pt(18)

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_textbox", "slide": 0, "text": "不应落盘"},
                {"op": "delete_slide", "slide": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_textbox", "slide": 0}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 99, "text": "x"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "width": 0}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "height": -1}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "left": 13.2}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "left": 10, "width": 5}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "font_size": 5}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "font_size": True}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "font_color": "red"}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "align": "justify"}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "bold": "yes"}, "INVALID_INPUT"),
        ({"op": "add_textbox", "slide": 0, "text": "x", "left": True}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_ppt_edit_delete_shape_and_validation(office_dir: Path):
    path = office_dir / "delete-shape.pptx"
    created = await office._ppt_create(
        {
            "path": str(path),
            "title": "季度复盘",
            "slides": [{"title": "第一页", "bullets": ["要点一", "要点二"]}],
        }
    )
    assert created["ok"] is True, created
    before_read = await office._ppt_read({"path": str(path)})
    content_shapes = before_read["slides"][1]["shapes"]
    body_shape = next(s for s in content_shapes if s.get("kind") == "text" and "要点一" in s.get("text", ""))
    body_index = body_shape["shape"]
    before_count = len(content_shapes)

    result = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "delete_shape", "slide": 1, "shape": body_index}]}
    )
    assert result["ok"] is True, result
    assert result["applied"] == 1
    after_read = await office._ppt_read({"path": str(path)})
    after_shapes = after_read["slides"][1]["shapes"]
    assert len(after_shapes) == before_count - 1
    assert not any("要点一" in s.get("text", "") for s in after_shapes)
    assert any("第一页" in s.get("text", "") for s in after_shapes)

    raw_before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "delete_shape", "slide": 1, "shape": 0},
                {"op": "delete_shape", "slide": 1, "shape": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == raw_before

    bad_cases = [
        ({"op": "delete_shape", "slide": 1}, "INVALID_INPUT"),
        ({"op": "delete_shape", "shape": 0}, "INVALID_INPUT"),
        ({"op": "delete_shape", "slide": 99, "shape": 0}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_ppt_edit_shape_style(office_dir: Path):
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.enum.dml import MSO_FILL
    from pptx.enum.text import MSO_ANCHOR, PP_ALIGN

    path = office_dir / "shape-style.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "样式演示", "slides": [{"title": "第一页", "bullets": ["要点一"]}]}
    )
    assert created["ok"] is True, created
    read = await office._ppt_read({"path": str(path)})
    base_count = len(read["slides"][0]["shapes"])
    assert base_count >= 2

    result = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_textbox", "slide": 0, "text": "重点结论\n第二行", "left": 1, "top": 4, "width": 6, "height": 1.5},
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count,
                    "fill": "#1F4E79",
                    "line_color": "#FFFFFF",
                    "line_width": 1.5,
                    "font_color": "#FFFFFF",
                    "font_size": 24,
                    "bold": True,
                    "italic": True,
                    "align": "center",
                    "vertical_align": "middle",
                },
                {"op": "add_textbox", "slide": 0, "text": "清除样式示例", "left": 1, "top": 2, "width": 4, "height": 1},
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count + 1,
                    "fill": "FDE9E7",
                    "line_color": "C0392B",
                    "line_width": 2,
                },
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count + 1,
                    "fill": "none",
                    "line_color": "NONE",
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 5

    prs = Presentation(str(path))
    styled = list(prs.slides[0].shapes)[base_count]
    assert styled.fill.type == MSO_FILL.SOLID
    assert styled.fill.fore_color.rgb == RGBColor(0x1F, 0x4E, 0x79)
    assert styled.line.color.rgb == RGBColor(0xFF, 0xFF, 0xFF)
    assert styled.line.width.pt == pytest.approx(1.5, abs=0.05)
    assert styled.text_frame.vertical_anchor == MSO_ANCHOR.MIDDLE
    paragraphs = styled.text_frame.paragraphs
    assert len(paragraphs) == 2
    for paragraph in paragraphs:
        assert paragraph.alignment == PP_ALIGN.CENTER
        run = paragraph.runs[0]
        assert run.font.color.rgb == RGBColor(0xFF, 0xFF, 0xFF)
        assert run.font.size.pt == pytest.approx(24, abs=0.1)
        assert run.font.bold is True
        assert run.font.italic is True

    cleared = list(prs.slides[0].shapes)[base_count + 1]
    assert cleared.fill.type == MSO_FILL.BACKGROUND
    assert cleared.line.fill.type == MSO_FILL.BACKGROUND

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count,
                    "font_color": "000000",
                },
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count,
                    "font_color": "红色",
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    non_text_target = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table", "slide": 0, "headers": ["项目"], "rows": [["课程"]]},
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count + 2,
                    "fill": "1F4E79",
                },
            ],
        }
    )
    assert non_text_target["ok"] is False and non_text_target["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_shape_style", "slide": 0, "shape": base_count}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "fill": "red"}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "line_color": "#12345"}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "line_width": 0}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "line_width": 25}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "line_width": "abc"}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "line_width": True}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "font_color": "GGGGGG"}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "font_size": 7}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "font_size": 97}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "font_size": "abc"}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "font_size": True}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "bold": "yes"}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "italic": 1}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "align": "justify"}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": base_count, "vertical_align": "center"}, "INVALID_INPUT"),
        ({"op": "set_shape_style", "slide": 0, "shape": 99, "fill": "1F4E79"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_shape_style", "slide": 99, "shape": 0, "fill": "1F4E79"}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_ppt_set_shape_style_advanced_effects(office_dir: Path):
    from pptx import Presentation
    from pptx.oxml.ns import qn

    path = office_dir / "shape-advanced-style.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "高级样式", "slides": [{"title": "第一页", "bullets": ["要点"]}]}
    )
    assert created["ok"] is True, created
    base_count = len((await office._ppt_read({"path": str(path)}))["slides"][0]["shapes"])

    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_textbox",
                    "slide": 0,
                    "text": "透明卡片\n第二行",
                    "left": 1,
                    "top": 2,
                    "width": 5,
                    "height": 1.5,
                },
                {
                    "op": "add_textbox",
                    "slide": 0,
                    "text": "无填充样式",
                    "left": 1,
                    "top": 4,
                    "width": 4,
                    "height": 1,
                },
            ],
        }
    )
    assert added["ok"] is True, added

    styled = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count,
                    "fill": "1F4E79",
                    "line_color": "FFFFFF",
                    "line_width": 1.5,
                    "fill_transparency": 30,
                    "line_transparency": 20,
                    "shadow": True,
                    "line_spacing": 1.5,
                    "space_before": 6,
                    "space_after": 4,
                }
            ],
        }
    )
    assert styled["ok"] is True, styled

    prs = Presentation(str(path))
    shape = list(prs.slides[0].shapes)[base_count]
    sp_pr = shape._element.spPr
    fill_color = sp_pr.find(qn("a:solidFill")).find(qn("a:srgbClr"))
    assert fill_color.get("val") == "1F4E79"
    assert fill_color.find(qn("a:alpha")) is not None
    assert fill_color.find(qn("a:alpha")).get("val") == "70000"
    line_color = sp_pr.find(qn("a:ln")).find(qn("a:solidFill")).find(qn("a:srgbClr"))
    assert line_color.get("val") == "FFFFFF"
    assert line_color.find(qn("a:alpha")).get("val") == "80000"
    effect_lst = sp_pr.find(qn("a:effectLst"))
    assert effect_lst is not None
    shadows = effect_lst.findall(qn("a:outerShdw"))
    assert len(shadows) == 1
    shadow = shadows[0]
    assert shadow.get("blurRad") == "38100"
    assert shadow.get("dist") == "25400"
    assert shadow.get("dir") == "2700000"
    shadow_color = shadow.find(qn("a:srgbClr"))
    assert shadow_color.get("val") == "000000"
    assert shadow_color.find(qn("a:alpha")).get("val") == "35000"
    for paragraph in shape.text_frame.paragraphs:
        assert paragraph.line_spacing == pytest.approx(1.5, abs=0.01)
        assert paragraph.space_before.pt == pytest.approx(6, abs=0.05)
        assert paragraph.space_after.pt == pytest.approx(4, abs=0.05)

    adjusted = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count,
                    "fill_transparency": 0,
                    "line_transparency": 100,
                    "shadow": True,
                }
            ],
        }
    )
    assert adjusted["ok"] is True, adjusted
    prs = Presentation(str(path))
    shape = list(prs.slides[0].shapes)[base_count]
    sp_pr = shape._element.spPr
    fill_color = sp_pr.find(qn("a:solidFill")).find(qn("a:srgbClr"))
    assert fill_color.find(qn("a:alpha")) is None
    line_color = sp_pr.find(qn("a:ln")).find(qn("a:solidFill")).find(qn("a:srgbClr"))
    assert line_color.find(qn("a:alpha")).get("val") == "0"
    assert len(sp_pr.find(qn("a:effectLst")).findall(qn("a:outerShdw"))) == 1

    cleared_shadow = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "set_shape_style", "slide": 0, "shape": base_count, "shadow": False}]}
    )
    assert cleared_shadow["ok"] is True, cleared_shadow
    prs = Presentation(str(path))
    shape = list(prs.slides[0].shapes)[base_count]
    effect_lst = shape._element.spPr.find(qn("a:effectLst"))
    assert effect_lst is None or not effect_lst.findall(qn("a:outerShdw"))

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_style", "slide": 0, "shape": base_count, "shadow": True},
                {"op": "set_shape_style", "slide": 0, "shape": base_count, "fill_transparency": 120},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "fill_transparency": -1},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "fill_transparency": 101},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "fill_transparency": "abc"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "fill_transparency": True},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "line_transparency": -1},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "line_transparency": 101},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "line_transparency": "abc"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "line_transparency": False},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "shadow": "yes"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "shadow": 1},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "line_spacing": 0.2},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "line_spacing": 6},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "line_spacing": "abc"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "line_spacing": True},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "space_before": -1},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "space_before": 201},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "space_before": "abc"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "space_before": True},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "space_after": -1},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "space_after": 201},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "fill": "none", "fill_transparency": 20},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "line_color": "none", "line_transparency": 20},
        {"op": "set_shape_style", "slide": 0, "shape": base_count + 1, "fill_transparency": 50},
    ]
    for op in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == "INVALID_INPUT", (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_set_shape_style_bullets(office_dir: Path):
    from pptx import Presentation
    from pptx.oxml.ns import qn

    path = office_dir / "shape-bullets.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "项目符号", "slides": [{"title": "第一页", "bullets": ["要点"]}]}
    )
    assert created["ok"] is True, created
    base_count = len((await office._ppt_read({"path": str(path)}))["slides"][0]["shapes"])
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_textbox",
                    "slide": 0,
                    "text": "项目一\n项目二",
                    "left": 1,
                    "top": 2,
                    "width": 5,
                    "height": 1.5,
                }
            ],
        }
    )
    assert added["ok"] is True, added

    bulleted = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count,
                    "bullet": True,
                    "bullet_color": "C00000",
                    "line_spacing": 1.2,
                }
            ],
        }
    )
    assert bulleted["ok"] is True, bulleted
    prs = Presentation(str(path))
    shape = list(prs.slides[0].shapes)[base_count]
    for paragraph in shape.text_frame.paragraphs:
        p_pr = paragraph._p.pPr
        assert p_pr is not None
        bullet_char = p_pr.find(qn("a:buChar"))
        assert bullet_char is not None
        assert bullet_char.get("char") == "•"
        bullet_color = p_pr.find(qn("a:buClr"))
        assert bullet_color is not None
        assert bullet_color.find(qn("a:srgbClr")).get("val") == "C00000"
        assert p_pr.find(qn("a:buFont")) is not None
        assert p_pr.find(qn("a:buNone")) is None
        assert paragraph.line_spacing == pytest.approx(1.2, abs=0.01)

    changed_bullet = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": base_count,
                    "bullet": "→",
                    "bullet_color": "1F4E79",
                }
            ],
        }
    )
    assert changed_bullet["ok"] is True, changed_bullet
    prs = Presentation(str(path))
    shape = list(prs.slides[0].shapes)[base_count]
    for paragraph in shape.text_frame.paragraphs:
        p_pr = paragraph._p.pPr
        assert len(p_pr.findall(qn("a:buChar"))) == 1
        assert p_pr.find(qn("a:buChar")).get("char") == "→"
        assert len(p_pr.findall(qn("a:buClr"))) == 1
        assert p_pr.find(qn("a:buClr")).find(qn("a:srgbClr")).get("val") == "1F4E79"

    cleared_bullet = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_style", "slide": 0, "shape": base_count, "bullet": False}
            ],
        }
    )
    assert cleared_bullet["ok"] is True, cleared_bullet
    prs = Presentation(str(path))
    shape = list(prs.slides[0].shapes)[base_count]
    for paragraph in shape.text_frame.paragraphs:
        p_pr = paragraph._p.pPr
        assert p_pr.find(qn("a:buNone")) is not None
        assert p_pr.find(qn("a:buChar")) is None
        assert p_pr.find(qn("a:buClr")) is None
        assert p_pr.find(qn("a:buFont")) is None

    before = path.read_bytes()
    bad_cases = [
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "bullet": "abc"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "bullet": 1},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "bullet": "→", "bullet_color": "red"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "bullet": "→", "bullet_color": "#12345"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "bullet_color": "C00000"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "bullet": False, "bullet_color": "C00000"},
        {"op": "set_shape_style", "slide": 0, "shape": base_count, "bullet": "none", "bullet_color": "C00000"},
    ]
    for op in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == "INVALID_INPUT", (op, bad)
    assert path.read_bytes() == before

    cleared_none = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_style", "slide": 0, "shape": base_count, "bullet": "none"}
            ],
        }
    )
    assert cleared_none["ok"] is True, cleared_none
    prs = Presentation(str(path))
    shape = list(prs.slides[0].shapes)[base_count]
    for paragraph in shape.text_frame.paragraphs:
        assert paragraph._p.pPr.find(qn("a:buNone")) is not None


@pytest.mark.asyncio
async def test_ppt_edit_slide_background(office_dir: Path):
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.enum.dml import MSO_FILL

    path = office_dir / "slide-background.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "背景演示", "slides": [{"title": "第一页", "bullets": ["一"]}, {"title": "第二页", "bullets": ["二"]}]}
    )
    assert created["ok"] is True, created

    result = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_slide_background", "slide": 0, "color": "#1F4E79"},
                {"op": "set_slide_background", "slide": 2, "color": "FDE9E7"},
                {"op": "set_slide_background", "slide": 2, "color": "none"},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 3

    prs = Presentation(str(path))
    assert len(prs.slides) == 3
    first_bg = prs.slides[0].background.fill
    assert first_bg.type == MSO_FILL.SOLID
    assert first_bg.fore_color.rgb == RGBColor(0x1F, 0x4E, 0x79)
    assert prs.slides[1].background.fill.type == MSO_FILL.BACKGROUND
    assert prs.slides[2].background.fill.type == MSO_FILL.BACKGROUND

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_slide_background", "slide": 0, "color": "FF0000"},
                {"op": "set_slide_background", "slide": 0, "color": "红色"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_slide_background", "slide": 0}, "INVALID_INPUT"),
        ({"op": "set_slide_background", "slide": 0, "color": "blue"}, "INVALID_INPUT"),
        ({"op": "set_slide_background", "slide": 0, "color": "#12345"}, "INVALID_INPUT"),
        ({"op": "set_slide_background", "slide": 99, "color": "1F4E79"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_slide_background", "slide": "x", "color": "1F4E79"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_ppt_edit_duplicate_slide(office_dir: Path):
    from PIL import Image
    from pptx import Presentation
    from pptx.enum.dml import MSO_FILL
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    image_path = office_dir / "dup-pic.png"
    Image.new("RGB", (240, 120), (46, 125, 50)).save(image_path)
    path = office_dir / "duplicate-slide.pptx"
    created = await office._ppt_create(
        {
            "path": str(path),
            "title": "演示",
            "slides": [{"title": "第一页", "bullets": ["要点A"]}, {"title": "第二页", "bullets": ["要点B"]}],
        }
    )
    assert created["ok"] is True, created

    decorated = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_textbox", "slide": 1, "text": "可复制文本", "left": 1, "top": 5, "width": 5, "height": 1},
                {"op": "add_image", "slide": 1, "image_path": str(image_path), "left": 7, "top": 5, "width": 2},
                {"op": "set_notes", "slide": 1, "text": "原页备注"},
                {"op": "set_slide_background", "slide": 1, "color": "F7F9FC"},
            ],
        }
    )
    assert decorated["ok"] is True, decorated
    read_before = await office._ppt_read({"path": str(path)})
    source_texts = [item.get("text") for item in read_before["slides"][1]["shapes"]]
    assert "可复制文本" in source_texts

    result = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "duplicate_slide", "slide": 1}]}
    )
    assert result["ok"] is True, result
    assert result["applied"] == 1
    assert result["slide_count"] == 4

    prs = Presentation(str(path))
    assert len(prs.slides) == 4
    source_slide = prs.slides[1]
    duplicate_slide = prs.slides[2]
    assert len(duplicate_slide.shapes) == len(source_slide.shapes)
    for source_shape, duplicate_shape in zip(source_slide.shapes, duplicate_slide.shapes):
        assert source_shape._element is not duplicate_shape._element
    source_pics = [s for s in source_slide.shapes if s.shape_type == MSO_SHAPE_TYPE.PICTURE]
    duplicate_pics = [s for s in duplicate_slide.shapes if s.shape_type == MSO_SHAPE_TYPE.PICTURE]
    assert len(source_pics) == 1 and len(duplicate_pics) == 1
    assert duplicate_pics[0].image.blob == source_pics[0].image.blob
    assert duplicate_slide.background.fill.type == MSO_FILL.SOLID
    assert duplicate_slide.background.fill.fore_color.rgb == source_slide.background.fill.fore_color.rgb
    assert duplicate_slide.notes_slide.notes_text_frame.text == "原页备注"

    read_after = await office._ppt_read({"path": str(path)})
    assert read_after["slides"][2]["notes"] == "原页备注"
    assert [item.get("text") for item in read_after["slides"][2]["shapes"]] == source_texts

    duplicate_shapes = read_after["slides"][2]["shapes"]
    textbox_index = next(i for i, item in enumerate(duplicate_shapes) if item.get("text") == "可复制文本")
    modified = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_text", "slide": 2, "shape": textbox_index, "text": "复制后修改"}
            ],
        }
    )
    assert modified["ok"] is True, modified
    read_modified = await office._ppt_read({"path": str(path)})
    assert any(item.get("text") == "复制后修改" for item in read_modified["slides"][2]["shapes"])
    assert not any(item.get("text") == "复制后修改" for item in read_modified["slides"][1]["shapes"])
    assert any(item.get("text") == "可复制文本" for item in read_modified["slides"][1]["shapes"])

    positioned = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "duplicate_slide", "slide": 3, "to": 0}]}
    )
    assert positioned["ok"] is True, positioned
    assert positioned["slide_count"] == 5
    read_positioned = await office._ppt_read({"path": str(path)})
    assert any(item.get("text") == "第二页" for item in read_positioned["slides"][0]["shapes"])
    assert any(item.get("text") == "第二页" for item in read_positioned["slides"][4]["shapes"])

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "duplicate_slide", "slide": 0},
                {"op": "duplicate_slide", "slide": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "duplicate_slide"}, "INVALID_INPUT"),
        ({"op": "duplicate_slide", "slide": "x"}, "INVALID_INPUT"),
        ({"op": "duplicate_slide", "slide": True}, "INVALID_INPUT"),
        ({"op": "duplicate_slide", "slide": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "duplicate_slide", "slide": 0, "to": "x"}, "INVALID_INPUT"),
        ({"op": "duplicate_slide", "slide": 0, "to": True}, "INVALID_INPUT"),
        ({"op": "duplicate_slide", "slide": 0, "to": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "duplicate_slide", "slide": 0, "to": 99}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_edit_add_shape_and_position(office_dir: Path):
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.enum.dml import MSO_FILL
    from pptx.enum.shapes import MSO_SHAPE_TYPE
    from pptx.enum.text import PP_ALIGN
    from pptx.util import Inches, Pt

    path = office_dir / "shapes.pptx"
    created = await office._ppt_create({"path": str(path), "title": "形状演示", "slides": [{"title": "第一页"}]})
    assert created["ok"] is True, created

    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_shape",
                    "slide": 1,
                    "shape_type": "rounded_rect",
                    "text": "关键节点\n第二行",
                    "left": 1.2,
                    "top": 4.5,
                    "width": 3.2,
                    "height": 1.4,
                    "fill": "E8F1FB",
                    "line_color": "2E75B6",
                    "line_width": 1.5,
                    "font_color": "1F4E79",
                    "font_size": 18,
                    "bold": True,
                    "align": "center",
                },
                {
                    "op": "add_shape",
                    "slide": 1,
                    "shape_type": "oval",
                    "fill": "none",
                    "line_color": "D9534F",
                    "left": 6,
                    "top": 1,
                    "width": 2,
                    "height": 2,
                },
            ],
        }
    )
    assert added["ok"] is True, added
    assert added["applied"] == 2
    assert added["slide_count"] == 2

    read = await office._ppt_read({"path": str(path)})
    shape_items = read["slides"][1]["shapes"]
    text_shape_index = next(item["shape"] for item in shape_items if "关键节点" in (item.get("text") or ""))
    oval_shape_index = next(
        item["shape"]
        for item in shape_items
        if item["shape"] > text_shape_index and item.get("kind") == "text" and not item.get("text")
    )
    prs = Presentation(str(path))
    slide = prs.slides[1]
    text_shape = slide.shapes[text_shape_index]
    assert text_shape.shape_type == MSO_SHAPE_TYPE.AUTO_SHAPE
    assert text_shape.fill.type == MSO_FILL.SOLID
    assert text_shape.fill.fore_color.rgb == RGBColor(0xE8, 0xF1, 0xFB)
    assert text_shape.line.color.rgb == RGBColor(0x2E, 0x75, 0xB6)
    assert text_shape.line.width == Pt(1.5)
    assert text_shape.text_frame.paragraphs[0].alignment == PP_ALIGN.CENTER
    assert len(text_shape.text_frame.paragraphs) == 2
    text_run = text_shape.text_frame.paragraphs[0].runs[0]
    assert text_run.text == "关键节点"
    assert text_run.font.size == Pt(18)
    assert text_run.font.bold is True
    assert text_run.font.color.rgb == RGBColor(0x1F, 0x4E, 0x79)
    oval_shape = slide.shapes[oval_shape_index]
    assert oval_shape.fill.type == MSO_FILL.BACKGROUND
    assert oval_shape.line.color.rgb == RGBColor(0xD9, 0x53, 0x4F)

    moved = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_position",
                    "slide": 1,
                    "shape": text_shape_index,
                    "left": 2.2,
                    "top": 3.1,
                    "width": 4,
                    "height": 1.8,
                }
            ],
        }
    )
    assert moved["ok"] is True, moved
    prs = Presentation(str(path))
    moved_shape = prs.slides[1].shapes[text_shape_index]
    assert moved_shape.left == Inches(2.2)
    assert moved_shape.top == Inches(3.1)
    assert moved_shape.width == Inches(4)
    assert moved_shape.height == Inches(1.8)
    assert moved_shape.text_frame.text.startswith("关键节点")

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_position", "slide": 1, "shape": text_shape_index, "left": 1},
                {"op": "set_shape_position", "slide": 1, "shape": 99, "left": 1},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_shape", "slide": 1, "shape_type": "unknown"}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 99, "shape_type": "rect"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "left": True}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "left": 150}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "width": 0.01}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "width": "x"}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "fill": "blue"}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "line_color": "zzz"}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "font_color": "bad"}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "line_width": -1}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "line_width": True}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "font_size": 4}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "font_size": True}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "bold": "yes"}, "INVALID_INPUT"),
        ({"op": "add_shape", "slide": 1, "shape_type": "rect", "align": "middle"}, "INVALID_INPUT"),
        ({"op": "set_shape_position", "slide": 1, "shape": text_shape_index}, "INVALID_INPUT"),
        ({"op": "set_shape_position", "slide": 1, "shape": text_shape_index, "left": True}, "INVALID_INPUT"),
        ({"op": "set_shape_position", "slide": 1, "shape": text_shape_index, "width": 0.01}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_shape_position", "slide": 1, "shape": text_shape_index, "left": 150}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_shape_position", "slide": 1, "shape": text_shape_index, "height": "x"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_edit_table_cell_margins(office_dir: Path):
    from pptx import Presentation
    from pptx.util import Inches

    path = office_dir / "table-margins.pptx"
    created = await office._ppt_create({"path": str(path), "title": "单元格内边距", "slides": [{"title": "内容"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_table",
                    "slide": 1,
                    "headers": ["项目", "金额"],
                    "rows": [["课程", 100]],
                    "left": 0.6,
                    "top": 2.0,
                    "width": 8.0,
                    "height": 1.2,
                }
            ],
        }
    )
    assert added["ok"] is True, added
    read = await office._ppt_read({"path": str(path)})
    table_shape = next(item["shape"] for item in read["slides"][1]["shapes"] if item.get("kind") == "table")

    result = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_margins",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 0,
                    "col": 0,
                    "margins": {"left": 0.12, "right": 0.12, "top": 0.06, "bottom": 0.06},
                },
                {
                    "op": "set_table_cell_margins",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 1,
                    "col": 1,
                    "margins": {"top": 0},
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2

    prs = Presentation(str(path))
    table = next(shape for shape in prs.slides[1].shapes if shape.has_table).table
    header_cell = table.cell(0, 0)
    assert header_cell.margin_left == Inches(0.12)
    assert header_cell.margin_right == Inches(0.12)
    assert header_cell.margin_top == Inches(0.06)
    assert header_cell.margin_bottom == Inches(0.06)
    body_cell = table.cell(1, 1)
    assert body_cell.margin_top == 0
    assert body_cell.text == "100"

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_margins",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 1,
                    "col": 0,
                    "margins": {"left": 0.2},
                },
                {
                    "op": "set_table_cell_margins",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 0,
                    "col": 99,
                    "margins": {"left": 0.2},
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_table_cell_margins", "slide": 1, "shape": 0, "row": 0, "col": 0, "margins": {"left": 1}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "slide": 99, "shape": table_shape, "row": 0, "col": 0, "margins": {"left": 1}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": True, "col": 0, "margins": {"left": 1}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "col": 0, "margins": {"left": 1}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 99, "col": 0, "margins": {"left": 1}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 0, "col": 99, "margins": {"left": 1}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 0, "col": 0}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "margins": {}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "margins": []}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "margins": {"middle": 1}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "margins": {"left": True}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "margins": {"left": "x"}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "margins": {"left": -0.1}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_margins", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "margins": {"left": 3.1}}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_edit_table_cell_style_and_dimensions(office_dir: Path):
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.enum.dml import MSO_FILL
    from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
    from pptx.util import Inches, Pt

    path = office_dir / "table-style.pptx"
    created = await office._ppt_create({"path": str(path), "title": "表格样式", "slides": [{"title": "内容"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_table",
                    "slide": 1,
                    "headers": ["项目", "金额"],
                    "rows": [["课程", 100], ["资料", 50]],
                    "left": 0.6,
                    "top": 2.0,
                    "width": 8.0,
                    "height": 1.5,
                }
            ],
        }
    )
    assert added["ok"] is True, added
    read = await office._ppt_read({"path": str(path)})
    table_shape = next(item["shape"] for item in read["slides"][1]["shapes"] if item.get("kind") == "table")

    styled = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_style",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 0,
                    "col": 0,
                    "fill": "1F2937",
                    "font_color": "FFFFFF",
                    "font_size": 16,
                    "bold": True,
                    "italic": True,
                    "align": "center",
                    "vertical_align": "middle",
                },
                {
                    "op": "set_table_cell_style",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 1,
                    "col": 1,
                    "fill": "FEF3C7",
                    "font_color": "92400E",
                    "font_size": 12,
                    "bold": False,
                    "align": "right",
                    "vertical_align": "bottom",
                },
                {"op": "set_table_row_height", "slide": 1, "shape": table_shape, "row": 1, "height": 0.6},
                {"op": "set_table_column_width", "slide": 1, "shape": table_shape, "col": 0, "width": 2.5},
            ],
        }
    )
    assert styled["ok"] is True, styled
    assert styled["applied"] == 4

    prs = Presentation(str(path))
    table = next(shape for shape in prs.slides[1].shapes if shape.has_table).table
    header_cell = table.cell(0, 0)
    assert header_cell.fill.type == MSO_FILL.SOLID
    assert header_cell.fill.fore_color.rgb == RGBColor(0x1F, 0x29, 0x37)
    assert header_cell.vertical_anchor == MSO_ANCHOR.MIDDLE
    assert header_cell.text_frame.paragraphs[0].alignment == PP_ALIGN.CENTER
    header_run = header_cell.text_frame.paragraphs[0].runs[0]
    assert header_run.font.bold is True
    assert header_run.font.italic is True
    assert header_run.font.size == Pt(16)
    assert header_run.font.color.rgb == RGBColor(0xFF, 0xFF, 0xFF)
    body_cell = table.cell(1, 1)
    assert body_cell.fill.type == MSO_FILL.SOLID
    assert body_cell.fill.fore_color.rgb == RGBColor(0xFE, 0xF3, 0xC7)
    assert body_cell.vertical_anchor == MSO_ANCHOR.BOTTOM
    assert body_cell.text_frame.paragraphs[0].alignment == PP_ALIGN.RIGHT
    body_run = body_cell.text_frame.paragraphs[0].runs[0]
    assert body_run.font.bold is False
    assert body_run.font.size == Pt(12)
    assert body_run.font.color.rgb == RGBColor(0x92, 0x40, 0x0E)
    assert table.rows[1].height == Inches(0.6)
    assert table.columns[0].width == Inches(2.5)

    cleared = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_style",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 0,
                    "col": 1,
                    "fill": "none",
                    "bold": False,
                }
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    prs = Presentation(str(path))
    table = next(shape for shape in prs.slides[1].shapes if shape.has_table).table
    cleared_cell = table.cell(0, 1)
    assert cleared_cell.fill.type == MSO_FILL.BACKGROUND
    assert cleared_cell.text_frame.paragraphs[0].runs[0].font.bold is False

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_style",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 1,
                    "col": 0,
                    "bold": True,
                },
                {"op": "set_table_row_height", "slide": 1, "shape": table_shape, "row": 99, "height": 0.5},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_table_cell_style", "slide": 1, "shape": 0, "row": 0, "col": 0, "bold": True}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 99, "shape": table_shape, "row": 0, "col": 0, "bold": True}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": True, "col": 0, "bold": True}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": "x", "bold": True}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 99, "col": 0, "bold": True}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 99, "bold": True}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "bold": "yes"}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "italic": 1}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "font_size": 4}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "font_size": True}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "font_size": "x"}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "font_color": "bad"}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "fill": "blue"}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "align": "middle"}, "INVALID_INPUT"),
        ({"op": "set_table_cell_style", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "vertical_align": "center"}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "slide": 1, "shape": 0, "row": 0, "height": 0.5}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "slide": 1, "shape": table_shape, "height": 0.5}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "slide": 1, "shape": table_shape, "row": True, "height": 0.5}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "slide": 1, "shape": table_shape, "row": 0, "height": 0.01}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_row_height", "slide": 1, "shape": table_shape, "row": 0, "height": 11}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_row_height", "slide": 1, "shape": table_shape, "row": 0, "height": "x"}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "slide": 1, "shape": table_shape, "row": 0, "height": True}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "slide": 1, "shape": table_shape, "row": 99, "height": 0.5}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_column_width", "slide": 1, "shape": 0, "col": 0, "width": 2}, "INVALID_INPUT"),
        ({"op": "set_table_column_width", "slide": 1, "shape": table_shape, "width": 2}, "INVALID_INPUT"),
        ({"op": "set_table_column_width", "slide": 1, "shape": table_shape, "col": True, "width": 2}, "INVALID_INPUT"),
        ({"op": "set_table_column_width", "slide": 1, "shape": table_shape, "col": 0, "width": 0.01}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_column_width", "slide": 1, "shape": table_shape, "col": 0, "width": 31}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_column_width", "slide": 1, "shape": table_shape, "col": 0, "width": "x"}, "INVALID_INPUT"),
        ({"op": "set_table_column_width", "slide": 1, "shape": table_shape, "col": 99, "width": 2}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_edit_table_structure(office_dir: Path):
    from pptx import Presentation
    from pptx.util import Inches

    path = office_dir / "table-structure.pptx"
    created = await office._ppt_create({"path": str(path), "title": "表格结构", "slides": [{"title": "内容"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_table",
                    "slide": 1,
                    "headers": ["项目", "金额"],
                    "rows": [["课程", 100], ["资料", 50]],
                    "left": 0.6,
                    "top": 2.0,
                    "width": 8.0,
                    "height": 1.5,
                }
            ],
        }
    )
    assert added["ok"] is True, added
    read = await office._ppt_read({"path": str(path)})
    table_item = next(item for item in read["slides"][1]["shapes"] if item.get("kind") == "table")
    table_shape = table_item["shape"]

    result = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_table_row",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 1,
                    "values": ["服务费", 30],
                    "height": 0.5,
                },
                {"op": "add_table_row", "slide": 1, "shape": table_shape, "values": ["尾项", 5]},
                {
                    "op": "add_table_column",
                    "slide": 1,
                    "shape": table_shape,
                    "col": 1,
                    "values": ["说明", "服务说明", "课程说明", "资料说明", "尾项说明"],
                    "width": 2.0,
                },
                {"op": "delete_table_row", "slide": 1, "shape": table_shape, "row": 3},
                {
                    "op": "add_table_column",
                    "slide": 1,
                    "shape": table_shape,
                    "col": 3,
                    "values": ["序号", "1", "2", "3"],
                    "width": 1.2,
                },
                {"op": "delete_table_column", "slide": 1, "shape": table_shape, "col": 0},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 6
    assert result["slide_count"] == 2

    read_after = await office._ppt_read({"path": str(path)})
    table_after = next(item for item in read_after["slides"][1]["shapes"] if item.get("kind") == "table")
    assert table_after["rows"] == 4 and table_after["cols"] == 3
    assert table_after["values"] == [
        ["说明", "金额", "序号"],
        ["服务说明", "30", "1"],
        ["课程说明", "100", "2"],
        ["尾项说明", "5", "3"],
    ]
    prs = Presentation(str(path))
    table = next(shape for shape in prs.slides[1].shapes if shape.has_table).table
    assert len(table.rows) == 4 and len(table.columns) == 3
    assert table.rows[1].height == Inches(0.5)
    assert table.columns[0].width == Inches(2.0)
    assert table.columns[2].width == Inches(1.2)

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table_row", "slide": 1, "shape": table_shape, "values": ["临时"]},
                {"op": "delete_table_row", "slide": 1, "shape": table_shape, "row": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_table_row", "slide": 1, "shape": 0, "values": ["x"]}, "INVALID_INPUT"),
        ({"op": "add_table_row", "slide": 99, "shape": table_shape, "values": ["x"]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_row", "slide": 1, "shape": table_shape, "row": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_row", "slide": 1, "shape": table_shape, "row": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_row", "slide": 1, "shape": table_shape, "row": True}, "INVALID_INPUT"),
        ({"op": "add_table_row", "slide": 1, "shape": table_shape, "row": "x"}, "INVALID_INPUT"),
        ({"op": "add_table_row", "slide": 1, "shape": table_shape, "values": "bad"}, "INVALID_INPUT"),
        ({"op": "add_table_row", "slide": 1, "shape": table_shape, "values": ["1", "2", "3", "4"]}, "INVALID_INPUT"),
        ({"op": "add_table_row", "slide": 1, "shape": table_shape, "values": ["x"], "height": 0.01}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_row", "slide": 1, "shape": table_shape, "values": ["x"], "height": "x"}, "INVALID_INPUT"),
        ({"op": "add_table_row", "slide": 1, "shape": table_shape, "values": ["x"], "height": True}, "INVALID_INPUT"),
        ({"op": "delete_table_row", "slide": 1, "shape": table_shape}, "INVALID_INPUT"),
        ({"op": "delete_table_row", "slide": 1, "shape": table_shape, "row": True}, "INVALID_INPUT"),
        ({"op": "delete_table_row", "slide": 1, "shape": table_shape, "row": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_column", "slide": 1, "shape": table_shape, "col": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_column", "slide": 1, "shape": table_shape, "col": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_column", "slide": 1, "shape": table_shape, "col": True}, "INVALID_INPUT"),
        ({"op": "add_table_column", "slide": 1, "shape": table_shape, "col": "x"}, "INVALID_INPUT"),
        ({"op": "add_table_column", "slide": 1, "shape": table_shape, "col": 0, "values": "bad"}, "INVALID_INPUT"),
        ({"op": "add_table_column", "slide": 1, "shape": table_shape, "col": 0, "values": ["1", "2", "3", "4", "5"]}, "INVALID_INPUT"),
        ({"op": "add_table_column", "slide": 1, "shape": table_shape, "col": 0, "width": 0.01}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_column", "slide": 1, "shape": table_shape, "col": 0, "width": "x"}, "INVALID_INPUT"),
        ({"op": "add_table_column", "slide": 1, "shape": table_shape, "col": 0, "width": True}, "INVALID_INPUT"),
        ({"op": "delete_table_column", "slide": 1, "shape": table_shape}, "INVALID_INPUT"),
        ({"op": "delete_table_column", "slide": 1, "shape": table_shape, "col": True}, "INVALID_INPUT"),
        ({"op": "delete_table_column", "slide": 1, "shape": table_shape, "col": 99}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before

    merged = office_dir / "merged-table.pptx"
    prs = Presentation(str(path))
    merged_table_shape = next(shape for shape in prs.slides[1].shapes if shape.has_table)
    merged_table = merged_table_shape.table
    merged_table.cell(0, 0).merge(merged_table.cell(0, 1))
    prs.save(str(merged))
    merged_added = await office._ppt_edit(
        {
            "path": str(merged),
            "operations": [{"op": "add_table_row", "slide": 1, "shape": table_shape, "values": ["x"]}],
        }
    )
    assert merged_added["ok"] is True, merged_added
    merged_prs = Presentation(str(merged))
    merged_table_after = next(shape.table for shape in merged_prs.slides[1].shapes if shape.has_table)
    assert len(merged_table_after.rows) == 5
    del merged_prs

    single = office_dir / "single-table.pptx"
    assert (
        await office._ppt_create({"path": str(single), "title": "单格", "slides": [{"title": "内容"}]})
    )["ok"] is True
    assert (
        await office._ppt_edit(
            {
                "path": str(single),
                "operations": [
                    {"op": "add_table", "slide": 1, "rows": [["只有"]], "left": 1, "top": 2, "width": 4, "height": 0.6}
                ],
            }
        )
    )["ok"] is True
    single_read = await office._ppt_read({"path": str(single)})
    single_shape = next(
        item["shape"] for item in single_read["slides"][1]["shapes"] if item.get("kind") == "table"
    )
    single_before = single.read_bytes()
    for op in (
        {"op": "delete_table_row", "slide": 1, "shape": single_shape, "row": 0},
        {"op": "delete_table_column", "slide": 1, "shape": single_shape, "col": 0},
    ):
        denied = await office._ppt_edit({"path": str(single), "operations": [op]})
        assert denied["ok"] is False and denied["errorCode"] == "INVALID_INPUT", denied
    assert single.read_bytes() == single_before


@pytest.mark.asyncio
async def test_ppt_edit_add_table_and_image(office_dir: Path):
    from PIL import Image

    image_path = office_dir / "pic.png"
    Image.new("RGB", (320, 180), (31, 78, 121)).save(image_path)
    text_file = office_dir / "note.txt"
    text_file.write_text("not image", encoding="utf-8")

    path = office_dir / "table-image.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "测试演示", "slides": [{"title": "原页", "bullets": ["要点一", "要点二"]}]}
    )
    assert created["ok"] is True, created

    result = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_table",
                    "slide": 0,
                    "headers": ["项目", "金额"],
                    "rows": [["课程", 100], ["资料", 50]],
                    "left": 0.6,
                    "top": 4.0,
                    "width": 8.0,
                    "height": 1.4,
                },
                {"op": "add_table", "slide": 0, "rows": [["只有正文", "1"]], "left": 0.6, "top": 2.5, "width": 4, "height": 0.5},
                {
                    "op": "add_image",
                    "slide": 0,
                    "image_path": str(image_path),
                    "left": 9.0,
                    "top": 4.0,
                    "width": 3.0,
                    "alt": "图表示意",
                },
                {"op": "add_image", "slide": 0, "image_path": str(image_path)},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 4

    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    prs = Presentation(str(path))
    slide = prs.slides[0]
    tables = [shape for shape in slide.shapes if shape.has_table]
    assert len(tables) == 2
    table = tables[0].table
    assert len(table.rows) == 3 and len(table.columns) == 2
    assert [cell.text for cell in table.rows[0].cells] == ["项目", "金额"]
    assert [cell.text for cell in table.rows[1].cells] == ["课程", "100"]
    assert [cell.text for cell in table.rows[2].cells] == ["资料", "50"]
    header_run = table.cell(0, 0).text_frame.paragraphs[0].runs[0]
    assert header_run.font.bold is True
    assert str(header_run.font.color.rgb) == "FFFFFF"
    assert str(table.cell(0, 0).fill.fore_color.rgb) == "1F2937"
    body_table = tables[1].table
    assert len(body_table.rows) == 1
    assert [cell.text for cell in body_table.rows[0].cells] == ["只有正文", "1"]

    pictures = [shape for shape in slide.shapes if shape.shape_type == MSO_SHAPE_TYPE.PICTURE]
    assert len(pictures) == 2
    placed = pictures[0]
    assert placed.width / 914400 == pytest.approx(3.0, abs=0.03)
    assert placed.height / 914400 == pytest.approx(1.6875, abs=0.03)
    assert placed._element.nvPicPr.cNvPr.get("descr") == "图表示意"
    centered = pictures[1]
    slide_w = prs.slide_width / 914400
    slide_h = prs.slide_height / 914400
    assert centered.width <= prs.slide_width and centered.height <= prs.slide_height
    assert centered.left / 914400 == pytest.approx((slide_w - centered.width / 914400) / 2, abs=0.05)
    assert centered.top / 914400 == pytest.approx((slide_h - centered.height / 914400) / 2, abs=0.05)

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table", "slide": 0, "headers": ["A"], "rows": [["1"]]},
                {"op": "add_image", "slide": 0, "image_path": str(image_path), "left": 12, "width": 3},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_table", "slide": 0}, "INVALID_INPUT"),
        ({"op": "add_table", "slide": 0, "rows": "bad"}, "INVALID_INPUT"),
        ({"op": "add_table", "slide": 0, "rows": ["bad"]}, "INVALID_INPUT"),
        ({"op": "add_table", "slide": 0, "headers": [{"a": 1}]}, "INVALID_INPUT"),
        ({"op": "add_table", "slide": 0, "headers": ["1"] * 13}, "INVALID_INPUT"),
        ({"op": "add_table", "slide": 0, "rows": [["1"]] * 31}, "INVALID_INPUT"),
        ({"op": "add_table", "slide": 0, "headers": ["A"], "width": -1}, "INVALID_INPUT"),
        ({"op": "add_table", "slide": 0, "headers": ["A"], "left": 13}, "INVALID_INPUT"),
        ({"op": "add_image", "slide": 0}, "INVALID_INPUT"),
        ({"op": "add_image", "slide": 0, "image_path": str(office_dir / "missing.png")}, "FILE_NOT_FOUND"),
        ({"op": "add_image", "slide": 0, "image_path": str(text_file)}, "BAD_FILE_TYPE"),
        ({"op": "add_image", "slide": 0, "image_path": str(image_path), "width": -1}, "INVALID_INPUT"),
        ({"op": "add_image", "slide": 0, "image_path": str(image_path), "height": 0}, "INVALID_INPUT"),
        ({"op": "add_image", "slide": 0, "image_path": str(image_path), "left": 12, "width": 3}, "INVALID_INPUT"),
        ({"op": "add_image", "slide": 0, "image_path": str(image_path), "left": -1}, "INVALID_INPUT"),
        ({"op": "add_table", "slide": 99, "headers": ["A"]}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)


@pytest.mark.asyncio
async def test_excel_edit_named_range_and_grouping(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "named-range-outline.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "sheets": [
                {"name": "销售 明细", "rows": [["项目", "金额"], ["课程", 100], ["资料", 50], ["服务", 30]]},
                {"name": "汇总", "rows": [["合计", 180]]},
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_named_range", "name": "销售数据", "sheet": "销售 明细", "range": "A1:B4"},
                {"op": "set_named_range", "name": "汇总金额", "sheet": "汇总", "range": "B1:B1"},
                {"op": "group_rows", "sheet": "销售 明细", "rows": "2:3", "level": 1},
                {"op": "group_cols", "sheet": "销售 明细", "cols": ["B", "D"], "collapsed": True},
                {"op": "ungroup_cols", "sheet": "销售 明细", "cols": "B"},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 5
    wb = load_workbook(path)
    assert "销售数据" in wb.defined_names and "汇总金额" in wb.defined_names
    assert wb.defined_names["销售数据"].attr_text == "'销售 明细'!$A$1:$B$4"
    assert wb.defined_names["汇总金额"].attr_text == "'汇总'!$B$1:$B$1"
    ws = wb["销售 明细"]
    assert ws.row_dimensions[2].outlineLevel == 1
    assert ws.row_dimensions[3].outlineLevel == 1
    assert ws.row_dimensions[2].hidden is False
    assert ws.column_dimensions["B"].outline_level == 0
    assert ws.column_dimensions["D"].outline_level == 1
    assert ws.column_dimensions["D"].hidden is True
    wb.close()

    updated = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_named_range", "name": "销售数据", "sheet": "销售 明细", "range": "A1:A2"},
                {"op": "delete_named_range", "name": "汇总金额"},
                {"op": "ungroup_rows", "sheet": "销售 明细", "rows": "2:3"},
            ],
        }
    )
    assert updated["ok"] is True, updated
    wb = load_workbook(path)
    assert wb.defined_names["销售数据"].attr_text == "'销售 明细'!$A$1:$A$2"
    assert "汇总金额" not in wb.defined_names
    assert wb["销售 明细"].row_dimensions[2].outlineLevel == 0
    assert wb["销售 明细"].row_dimensions[3].outlineLevel == 0
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_named_range", "name": "临时区", "range": "A1:B2"},
                {"op": "delete_named_range", "name": "不存在区域"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_named_range", "name": "A1", "range": "A1:B2"}, "INVALID_INPUT"),
        ({"op": "set_named_range", "name": "含 空格", "range": "A1:B2"}, "INVALID_INPUT"),
        ({"op": "set_named_range", "name": "1开头", "range": "A1:B2"}, "INVALID_INPUT"),
        ({"op": "set_named_range", "name": "", "range": "A1:B2"}, "INVALID_INPUT"),
        ({"op": "set_named_range", "name": "TRUE", "range": "A1:B2"}, "INVALID_INPUT"),
        ({"op": "set_named_range", "name": "销售数据2", "range": "bad"}, "INVALID_RANGE"),
        ({"op": "set_named_range", "name": "销售数据2", "range": "A1:B2", "sheet": "不存在"}, "SHEET_NOT_FOUND"),
        ({"op": "delete_named_range"}, "INVALID_INPUT"),
        ({"op": "group_rows", "sheet": "汇总"}, "INVALID_INPUT"),
        ({"op": "group_rows", "sheet": "汇总", "rows": "3:2"}, "INVALID_INPUT"),
        ({"op": "group_rows", "sheet": "汇总", "rows": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "group_rows", "sheet": "汇总", "rows": "2:3", "level": 0}, "INVALID_INPUT"),
        ({"op": "group_rows", "sheet": "汇总", "rows": "2:3", "level": 8}, "INVALID_INPUT"),
        ({"op": "group_rows", "sheet": "汇总", "rows": "2:3", "level": True}, "INVALID_INPUT"),
        ({"op": "group_rows", "sheet": "汇总", "rows": "2:3", "collapsed": "yes"}, "INVALID_INPUT"),
        ({"op": "group_cols", "sheet": "销售 明细", "cols": "1:2"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_edit_page_break_and_document_properties(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "page-break-meta.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "blocks": [{"type": "paragraph", "text": "第一段"}, {"type": "paragraph", "text": "第二段"}],
        }
    )
    assert created["ok"] is True, created

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "insert_page_break", "index": 1},
                {"op": "insert_page_break"},
                {
                    "op": "set_document_properties",
                    "title": "年度报告",
                    "subject": "经营复盘",
                    "author": "智汇AI",
                    "keywords": "年度,复盘",
                    "description": "自动生成",
                    "category": "报告",
                    "language": "zh-CN",
                    "version": "2.0",
                    "last_modified_by": "李总",
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 3

    def has_page_break(paragraph) -> bool:
        return any(br.get(qn("w:type")) == "page" for br in paragraph._p.iter(qn("w:br")))

    doc = Document(str(path))
    paragraphs = doc.paragraphs
    assert [paragraph.text for paragraph in paragraphs] == ["第一段", "", "第二段", ""]
    assert not has_page_break(paragraphs[0])
    assert has_page_break(paragraphs[1])
    assert not has_page_break(paragraphs[2])
    assert has_page_break(paragraphs[3])
    props = doc.core_properties
    assert props.title == "年度报告"
    assert props.subject == "经营复盘"
    assert props.author == "智汇AI"
    assert props.keywords == "年度,复盘"
    assert props.comments == "自动生成"
    assert props.category == "报告"
    assert props.language == "zh-CN"
    assert props.version == "2.0"
    assert props.last_modified_by == "李总"

    cleared = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_document_properties", "title": None, "subject": ""}]}
    )
    assert cleared["ok"] is True, cleared
    doc = Document(str(path))
    assert doc.core_properties.title == ""
    assert doc.core_properties.subject == ""
    assert doc.core_properties.author == "智汇AI"

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "insert_page_break"},
                {"op": "set_document_properties", "title": 123},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "insert_page_break", "index": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "insert_page_break", "index": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "insert_page_break", "index": True}, "INVALID_INPUT"),
        ({"op": "insert_page_break", "index": "x"}, "INVALID_INPUT"),
        ({"op": "set_document_properties"}, "INVALID_INPUT"),
        ({"op": "set_document_properties", "author": {"a": 1}}, "INVALID_INPUT"),
        ({"op": "set_document_properties", "description": "长" * 1001}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_edit_shape_rotation_and_order(office_dir: Path):
    from pptx import Presentation

    path = office_dir / "shape-rotation-order.pptx"
    created = await office._ppt_create({"path": str(path), "title": "顺序演示", "slides": [{"title": "第一页"}]})
    assert created["ok"] is True, created

    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_shape", "slide": 1, "shape_type": "rect", "text": "第一", "left": 1, "top": 2, "width": 2, "height": 1},
                {"op": "add_shape", "slide": 1, "shape_type": "rect", "text": "第二", "left": 4, "top": 2, "width": 2, "height": 1},
                {"op": "add_shape", "slide": 1, "shape_type": "rect", "text": "第三", "left": 7, "top": 2, "width": 2, "height": 1},
            ],
        }
    )
    assert added["ok"] is True, added
    read = await office._ppt_read({"path": str(path)})
    text_to_index = {
        item.get("text"): item["shape"]
        for item in read["slides"][1]["shapes"]
        if item.get("text") in {"第一", "第二", "第三"}
    }
    assert set(text_to_index) == {"第一", "第二", "第三"}
    labels = {"第一", "第二", "第三"}

    def text_order() -> list[str]:
        prs = Presentation(str(path))
        return [
            shape.text_frame.text
            for shape in prs.slides[1].shapes
            if getattr(shape, "has_text_frame", False) and shape.text_frame.text in labels
        ]

    assert text_order() == ["第一", "第二", "第三"]
    rotated = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_shape_rotation", "slide": 1, "shape": text_to_index["第二"], "rotation": 45}],
        }
    )
    assert rotated["ok"] is True, rotated
    assert rotated["applied"] == 1
    prs = Presentation(str(path))
    assert prs.slides[1].shapes[text_to_index["第二"]].rotation == pytest.approx(45.0)
    assert text_order() == ["第一", "第二", "第三"]

    front = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_shape_order", "slide": 1, "shape": text_to_index["第一"], "position": "front"}],
        }
    )
    assert front["ok"] is True, front
    assert text_order() == ["第二", "第三", "第一"]
    read_after = await office._ppt_read({"path": str(path)})
    moved_index = next(
        item["shape"]
        for item in read_after["slides"][1]["shapes"]
        if item.get("text") == "第一"
    )
    assert moved_index == len(read_after["slides"][1]["shapes"]) - 1

    back = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_shape_order", "slide": 1, "shape": moved_index, "position": "back"}],
        }
    )
    assert back["ok"] is True, back
    assert text_order() == ["第一", "第二", "第三"]

    # 旋转按 360 度归一，并确认叠放顺序调整可在相邻位置间精确交换。
    read_current = await office._ppt_read({"path": str(path)})
    indices = {item.get("text"): item["shape"] for item in read_current["slides"][1]["shapes"] if item.get("text") in labels}
    normalized = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_shape_rotation", "slide": 1, "shape": indices["第二"], "rotation": -90}],
        }
    )
    assert normalized["ok"] is True, normalized
    prs = Presentation(str(path))
    assert prs.slides[1].shapes[indices["第二"]].rotation == pytest.approx(270.0)
    forward = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_shape_order", "slide": 1, "shape": indices["第二"], "position": "forward"}],
        }
    )
    assert forward["ok"] is True, forward
    assert text_order() == ["第一", "第三", "第二"]
    backward = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_shape_order", "slide": 1, "shape": len(read_current["slides"][1]["shapes"]) - 1, "position": "backward"}],
        }
    )
    assert backward["ok"] is True, backward
    assert text_order() == ["第一", "第二", "第三"]

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_rotation", "slide": 1, "shape": indices["第一"], "rotation": 10},
                {"op": "set_shape_order", "slide": 1, "shape": indices["第一"], "position": "sideways"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_shape_rotation", "slide": 1, "shape": indices["第一"]}, "INVALID_INPUT"),
        ({"op": "set_shape_rotation", "slide": 1, "shape": indices["第一"], "rotation": True}, "INVALID_INPUT"),
        ({"op": "set_shape_rotation", "slide": 1, "shape": indices["第一"], "rotation": "x"}, "INVALID_INPUT"),
        ({"op": "set_shape_rotation", "slide": 1, "shape": indices["第一"], "rotation": 361}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_shape_rotation", "slide": 1, "shape": indices["第一"], "rotation": -361}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_shape_rotation", "slide": 1, "shape": 99, "rotation": 10}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_shape_rotation", "slide": 99, "shape": indices["第一"], "rotation": 10}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_shape_order", "slide": 1, "shape": indices["第一"]}, "INVALID_INPUT"),
        ({"op": "set_shape_order", "slide": 1, "shape": indices["第一"], "position": "sideways"}, "INVALID_INPUT"),
        ({"op": "set_shape_order", "slide": 1, "shape": 99, "position": "front"}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_edit_copy_and_move_sheet(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "copy-move-sheet.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "sheets": [
                {"name": "明细", "rows": [["项目", "金额"], ["课程", 100]]},
                {"name": "汇总", "rows": [["合计", 100]]},
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "copy_sheet", "sheet": "明细", "new_name": "明细副本"},
                {"op": "move_sheet", "sheet": "明细副本", "to": 0},
                {"op": "copy_sheet", "sheet": "汇总"},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 3
    wb = load_workbook(path)
    assert wb.sheetnames == ["明细副本", "明细", "汇总", "汇总 副本"]
    assert wb["明细副本"]["A2"].value == "课程"
    assert wb["汇总 副本"]["A1"].value == "合计"
    wb.close()

    changed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_cell", "sheet": "明细副本", "cell": "A2", "value": "副本已改"}],
        }
    )
    assert changed["ok"] is True, changed
    wb = load_workbook(path)
    assert wb["明细副本"]["A2"].value == "副本已改"
    assert wb["明细"]["A2"].value == "课程"
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "copy_sheet", "sheet": "汇总", "new_name": "临时副本"},
                {"op": "move_sheet", "sheet": "汇总", "to": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "copy_sheet", "sheet": "汇总", "new_name": "明细"}, "SHEET_EXISTS"),
        ({"op": "copy_sheet", "sheet": "汇总", "new_name": "含/斜杠"}, "INVALID_INPUT"),
        ({"op": "copy_sheet", "sheet": "汇总", "new_name": ""}, "INVALID_INPUT"),
        ({"op": "copy_sheet", "sheet": "不存在", "new_name": "副本"}, "SHEET_NOT_FOUND"),
        ({"op": "move_sheet", "sheet": "汇总"}, "INVALID_INPUT"),
        ({"op": "move_sheet", "sheet": "汇总", "to": True}, "INVALID_INPUT"),
        ({"op": "move_sheet", "sheet": "汇总", "to": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "move_sheet", "sheet": "汇总", "to": 4}, "INDEX_OUT_OF_RANGE"),
        ({"op": "move_sheet", "sheet": "不存在", "to": 0}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_edit_delete_table(office_dir: Path):
    from docx import Document

    path = office_dir / "delete-table.docx"
    created = await office._word_create(
        {"path": str(path), "blocks": [{"type": "paragraph", "text": "表格说明"}]}
    )
    assert created["ok"] is True, created
    added = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table", "headers": ["项目", "金额"], "rows": [["课程", "100"]]},
                {"op": "add_table", "headers": ["名称", "数量"], "rows": [["资料", "2"]]},
            ],
        }
    )
    assert added["ok"] is True, added
    doc = Document(str(path))
    assert len(doc.tables) == 2
    doc = None

    deleted = await office._word_edit({"path": str(path), "operations": [{"op": "delete_table", "table": 0}]})
    assert deleted["ok"] is True, deleted
    assert deleted["applied"] == 1
    assert deleted["table_count"] == 1
    doc = Document(str(path))
    assert len(doc.tables) == 1
    assert doc.tables[0].cell(0, 0).text == "名称"
    assert doc.tables[0].cell(1, 0).text == "资料"
    assert doc.paragraphs[0].text == "表格说明"
    doc = None

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table", "headers": ["临时"], "rows": [["一"]]},
                {"op": "delete_table", "table": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "delete_table"}, "INVALID_INPUT"),
        ({"op": "delete_table", "table": True}, "INVALID_INPUT"),
        ({"op": "delete_table", "table": "x"}, "INVALID_INPUT"),
        ({"op": "delete_table", "table": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_table", "table": 1}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_edit_set_slide_hidden(office_dir: Path):
    from pptx import Presentation

    path = office_dir / "slide-hidden.pptx"
    created = await office._ppt_create(
        {
            "path": str(path),
            "title": "隐藏页演示",
            "slides": [{"title": "第一页"}, {"title": "第二页"}],
        }
    )
    assert created["ok"] is True, created

    result = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "set_slide_hidden", "slide": 1}]}
    )
    assert result["ok"] is True, result
    assert result["applied"] == 1
    read = await office._ppt_read({"path": str(path)})
    assert read["slides"][0]["hidden"] is False
    assert read["slides"][1]["hidden"] is True
    prs = Presentation(str(path))
    assert prs.slides[1]._element.get("show") == "0"

    restored = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "set_slide_hidden", "slide": 1, "hidden": False}]}
    )
    assert restored["ok"] is True, restored
    read = await office._ppt_read({"path": str(path)})
    assert read["slides"][1]["hidden"] is False
    prs = Presentation(str(path))
    assert prs.slides[1]._element.get("show") is None

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_slide_hidden", "slide": 0, "hidden": True},
                {"op": "set_slide_hidden", "slide": 99, "hidden": True},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_slide_hidden", "slide": 0, "hidden": "yes"}, "INVALID_INPUT"),
        ({"op": "set_slide_hidden", "slide": 0, "hidden": 1}, "INVALID_INPUT"),
        ({"op": "set_slide_hidden", "slide": -1, "hidden": True}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_slide_hidden", "slide": 3, "hidden": True}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_slide_hidden", "slide": "x", "hidden": True}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_edit_cell_rich_text(office_dir: Path):
    from openpyxl import load_workbook
    from openpyxl.cell.rich_text import CellRichText

    path = office_dir / "cell-rich-text.xlsx"
    created = await office._excel_write(
        {"path": str(path), "rows": [["标题", "备注"], ["原值", "x"]]}
    )
    assert created["ok"] is True, created

    result = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_cell_rich_text",
                    "sheet": "Sheet1",
                    "cell": "A1",
                    "runs": [
                        {"text": "重点", "bold": True, "color": "1F4E79", "font_size": 12, "font_name": "微软雅黑"},
                        {"text": "说明", "italic": True, "underline": True, "strike": True, "color": "C0392B"},
                        {"text": "普通"},
                    ],
                },
                {"op": "set_cell", "sheet": "Sheet1", "cell": "B2", "value": "后续修改"},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2
    assert result["cells_changed"] == 2
    wb = load_workbook(path, rich_text=True)
    value = wb["Sheet1"]["A1"].value
    assert isinstance(value, CellRichText)
    assert str(value) == "重点说明普通"
    blocks = list(value)
    assert len(blocks) == 3
    assert blocks[0].text == "重点"
    assert blocks[0].font.b is True
    assert str(blocks[0].font.color.rgb) == "FF1F4E79"
    assert blocks[0].font.sz == 12
    assert blocks[0].font.rFont == "微软雅黑"
    assert blocks[1].text == "说明"
    assert blocks[1].font.i is True
    assert blocks[1].font.u == "single"
    assert blocks[1].font.strike is True
    assert str(blocks[1].font.color.rgb) == "FFC0392B"
    assert blocks[2].text == "普通"
    assert not blocks[2].font.b
    assert wb["Sheet1"]["B2"].value == "后续修改"
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "C3", "runs": [{"text": "临时"}]},
                {
                    "op": "set_cell_rich_text",
                    "sheet": "Sheet1",
                    "cell": "C4",
                    "runs": [{"text": "坏颜色", "color": "XYZ"}],
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1"}, "INVALID_INPUT"),
        ({"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": []}, "INVALID_INPUT"),
        ({"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": "x"}, "INVALID_INPUT"),
        ({"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": ["x"]}, "INVALID_INPUT"),
        ({"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": [{"text": 1}]}, "INVALID_INPUT"),
        ({"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": [{"text": ""}]}, "INVALID_INPUT"),
        (
            {"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": [{"text": "x", "size": 12}]},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": [{"text": "x", "bold": "yes"}]},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": [{"text": "x", "color": "ZZZZZZ"}]},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": [{"text": "x", "font_name": ""}]},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": [{"text": "x", "font_size": 5}]},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_cell_rich_text", "sheet": "Sheet1", "cell": "A1", "runs": [{"text": "x", "font_size": True}]},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_cell_rich_text",
                "sheet": "Sheet1",
                "cell": "A1",
                "runs": [{"text": "x"}] * 65,
            },
            "INVALID_INPUT",
        ),
        ({"op": "set_cell_rich_text", "sheet": "Sheet1", "runs": [{"text": "x"}]}, "INVALID_INPUT"),
        ({"op": "set_cell_rich_text", "sheet": "不存在", "cell": "A1", "runs": [{"text": "x"}]}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_edit_add_hyperlink(office_dir: Path):
    from docx import Document

    path = office_dir / "hyperlink.docx"
    created = await office._word_create(
        {"path": str(path), "blocks": [{"type": "paragraph", "text": "访问官网"}]}
    )
    assert created["ok"] is True, created

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_hyperlink",
                    "index": 0,
                    "url": "https://example.com/path?a=1",
                    "text": "官网链接",
                },
                {
                    "op": "add_hyperlink",
                    "url": "mailto:service@example.com",
                    "text": "联系我们",
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2
    doc = Document(str(path))
    paragraphs = doc.paragraphs
    assert paragraphs[0].text == "访问官网官网链接"
    first_link = paragraphs[0].hyperlinks[0]
    assert first_link.address == "https://example.com/path?a=1"
    assert first_link.text == "官网链接"
    assert paragraphs[-1].text == "联系我们"
    last_link = paragraphs[-1].hyperlinks[0]
    assert last_link.address == "mailto:service@example.com"
    assert last_link.text == "联系我们"
    first_xml = paragraphs[0]._p.xml
    assert "0563C1" in first_xml and 'w:u w:val="single"' in first_xml

    read = await office._word_read({"path": str(path)})
    assert read["ok"] is True
    assert "官网链接" in (read.get("text") or "")

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_hyperlink", "url": "https://example.com/new", "text": "新链接"},
                {"op": "add_hyperlink", "index": 99, "url": "https://example.com/bad", "text": "坏位置"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "add_hyperlink", "text": "缺少链接"}, "INVALID_INPUT"),
        ({"op": "add_hyperlink", "url": "javascript:alert(1)"}, "INVALID_INPUT"),
        ({"op": "add_hyperlink", "url": "ftp://example.com/a"}, "INVALID_INPUT"),
        ({"op": "add_hyperlink", "url": "https://"}, "INVALID_INPUT"),
        ({"op": "add_hyperlink", "url": "https://example.com/a b"}, "INVALID_INPUT"),
        ({"op": "add_hyperlink", "url": "mailto:not-an-email"}, "INVALID_INPUT"),
        ({"op": "add_hyperlink", "url": "https://example.com", "text": "   "}, "INVALID_INPUT"),
        ({"op": "add_hyperlink", "url": "https://example.com", "text": "长" * 501}, "INVALID_INPUT"),
        ({"op": "add_hyperlink", "url": "https://example.com", "index": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_hyperlink", "url": "https://example.com", "index": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_hyperlink", "url": "https://example.com", "index": True}, "INVALID_INPUT"),
        ({"op": "add_hyperlink", "url": "https://example.com", "index": "x"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_edit_merge_table_cells(office_dir: Path):
    from pptx import Presentation

    path = office_dir / "merge-table.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "合并单元格", "slides": [{"title": "数据页"}]}
    )
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_table",
                    "slide": 1,
                    "headers": ["项目", "金额", "备注"],
                    "rows": [["课程", 100, "线上"], ["资料", 50, "配套"]],
                    "left": 0.6,
                    "top": 3.0,
                    "width": 8.0,
                    "height": 1.8,
                }
            ],
        }
    )
    assert added["ok"] is True, added
    read = await office._ppt_read({"path": str(path)})
    slide_shapes = read["slides"][1]["shapes"]
    table_shape = next(item["shape"] for item in slide_shapes if item.get("kind") == "table")
    text_shape = next(item["shape"] for item in slide_shapes if item.get("kind") == "text")

    merged = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "merge_table_cells",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 1,
                    "col": 0,
                    "row_span": 2,
                    "col_span": 2,
                }
            ],
        }
    )
    assert merged["ok"] is True, merged
    assert merged["applied"] == 1
    prs = Presentation(str(path))
    table = next(shape for shape in prs.slides[1].shapes if shape.has_table).table
    origin = table.cell(1, 0)
    assert origin.is_merge_origin is True
    assert origin.span_height == 2 and origin.span_width == 2
    assert "课程" in origin.text and "资料" in origin.text
    for r, c in ((1, 1), (2, 0), (2, 1)):
        assert table.cell(r, c).is_spanned is True
    assert table.cell(0, 0).text == "项目"
    assert table.cell(0, 2).text == "备注"

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "merge_table_cells",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 0,
                    "col": 2,
                    "row_span": 2,
                    "col_span": 1,
                },
                {
                    "op": "merge_table_cells",
                    "slide": 99,
                    "shape": table_shape,
                    "row": 0,
                    "col": 0,
                    "row_span": 2,
                    "col_span": 1,
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 1, "col": 1, "row_span": 2},
            "INVALID_INPUT",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 1, "col": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": -1, "col": 0, "row_span": 2},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 99, "col": 0, "row_span": 2},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 0, "col": 99, "col_span": 2},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 2, "col": 2, "row_span": 2},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "row_span": True},
            "INVALID_INPUT",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "col_span": "x"},
            "INVALID_INPUT",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "row_span": 0},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "row_span": 101},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": text_shape, "row": 0, "col": 0, "row_span": 2},
            "INVALID_INPUT",
        ),
        (
            {"op": "merge_table_cells", "slide": 1, "shape": 99, "row": 0, "col": 0, "row_span": 2},
            "INDEX_OUT_OF_RANGE",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_edit_slide_transition(office_dir: Path):
    from pptx import Presentation
    from pptx.oxml.ns import qn

    path = office_dir / "slide-transition.pptx"
    created = await office._ppt_create(
        {
            "path": str(path),
            "title": "切换动画",
            "slides": [{"title": "第一页"}, {"title": "第二页"}],
        }
    )
    assert created["ok"] is True, created

    result = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_slide_transition", "slide": 1, "effect": "fade"},
                {
                    "op": "set_slide_transition",
                    "slide": 2,
                    "effect": "push",
                    "direction": "right",
                    "speed": "fast",
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2
    prs = Presentation(str(path))
    first_slide_element = prs.slides[1]._element
    transitions = first_slide_element.findall(qn("p:transition"))
    assert len(transitions) == 1
    first_transition = transitions[0]
    assert first_transition.get("spd") == "med"
    assert [child.tag for child in list(first_transition)] == [qn("p:fade")]
    children = list(first_slide_element)
    tags = [child.tag for child in children]
    clr_map_index = tags.index(qn("p:clrMapOvr")) if qn("p:clrMapOvr") in tags else tags.index(qn("p:cSld"))
    assert tags.index(qn("p:transition")) == clr_map_index + 1

    second_transition = prs.slides[2]._element.find(qn("p:transition"))
    assert second_transition is not None
    assert second_transition.get("spd") == "fast"
    push = second_transition.find(qn("p:push"))
    assert push is not None and push.get("dir") == "r"

    updated = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_slide_transition",
                    "slide": 1,
                    "effect": "wipe",
                    "direction": "up",
                    "speed": "slow",
                }
            ],
        }
    )
    assert updated["ok"] is True, updated
    prs = Presentation(str(path))
    slide_element = prs.slides[1]._element
    assert len(slide_element.findall(qn("p:transition"))) == 1
    transition = slide_element.find(qn("p:transition"))
    assert transition.get("spd") == "slow"
    wipe = transition.find(qn("p:wipe"))
    assert wipe is not None and wipe.get("dir") == "u"

    cleared = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "set_slide_transition", "slide": 1, "effect": "none"}]}
    )
    assert cleared["ok"] is True, cleared
    prs = Presentation(str(path))
    assert prs.slides[1]._element.find(qn("p:transition")) is None
    assert prs.slides[2]._element.find(qn("p:transition")) is not None

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_slide_transition", "slide": 0, "effect": "fade"},
                {"op": "set_slide_transition", "slide": 99, "effect": "fade"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_slide_transition", "slide": 0}, "INVALID_INPUT"),
        ({"op": "set_slide_transition", "slide": 0, "effect": "spin"}, "INVALID_INPUT"),
        ({"op": "set_slide_transition", "slide": 0, "effect": "fade", "speed": "slowest"}, "INVALID_INPUT"),
        (
            {"op": "set_slide_transition", "slide": 0, "effect": "push", "direction": "diagonal"},
            "INVALID_INPUT",
        ),
        ({"op": "set_slide_transition", "slide": 99, "effect": "fade"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_slide_transition", "slide": "x", "effect": "fade"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_edit_table_dimensions_and_alignment(office_dir: Path):
    from docx import Document
    from docx.enum.table import WD_ROW_HEIGHT_RULE, WD_TABLE_ALIGNMENT
    from docx.shared import Cm

    path = office_dir / "table-dimensions.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "blocks": [
                {"type": "paragraph", "text": "表格尺寸测试"},
                {"type": "table", "headers": ["项目", "金额", "备注"], "rows": [["课程", "100", "首期"], ["资料", "50", "尾款"]]},
            ],
        }
    )
    assert created["ok"] is True, created
    table_index = 0

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_table_column_width", "table": table_index, "col": 1, "width": 4.5},
                {"op": "set_table_row_height", "table": table_index, "row": 0, "height": 1.2, "rule": "exact"},
                {"op": "set_table_row_height", "table": table_index, "row": 1, "height": 0.8},
                {"op": "set_table_alignment", "table": table_index, "align": "center", "autofit": False},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 4
    document = Document(str(path))
    table = document.tables[table_index]
    assert abs(table.columns[1].width.cm - 4.5) < 0.02
    for row in table.rows:
        assert abs(row.cells[1].width.cm - 4.5) < 0.02
    assert abs(table.rows[0].height.cm - 1.2) < 0.02
    assert table.rows[0].height_rule == WD_ROW_HEIGHT_RULE.EXACTLY
    assert abs(table.rows[1].height.cm - 0.8) < 0.02
    assert table.rows[1].height_rule == WD_ROW_HEIGHT_RULE.AT_LEAST
    assert table.alignment == WD_TABLE_ALIGNMENT.CENTER
    assert table.autofit is False

    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_table_alignment", "table": table_index, "align": "right"},
                {"op": "set_table_column_width", "table": table_index, "col": 2, "width": 6},
                {"op": "set_table_row_height", "table": table_index, "row": 2, "height": 2.0, "rule": "exact"},
            ],
        }
    )
    assert updated["ok"] is True, updated
    document = Document(str(path))
    table = document.tables[table_index]
    assert table.alignment == WD_TABLE_ALIGNMENT.RIGHT
    assert table.autofit is False
    assert abs(table.columns[2].width.cm - 6.0) < 0.02
    assert abs(table.rows[2].height.cm - 2.0) < 0.02
    assert table.rows[2].height_rule == WD_ROW_HEIGHT_RULE.EXACTLY

    cleared = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_table_alignment", "table": table_index, "autofit": True}]}
    )
    assert cleared["ok"] is True, cleared
    document = Document(str(path))
    assert document.tables[table_index].autofit is True

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_table_column_width", "table": table_index, "col": 0, "width": 3.0},
                {"op": "set_table_column_width", "table": table_index, "col": 99, "width": 3.0},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_table_column_width", "table": table_index}, "INVALID_INPUT"),
        ({"op": "set_table_column_width", "table": table_index, "col": "x", "width": 3}, "INVALID_INPUT"),
        ({"op": "set_table_column_width", "table": table_index, "col": True, "width": 3}, "INVALID_INPUT"),
        ({"op": "set_table_column_width", "table": table_index, "col": -1, "width": 3}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_column_width", "table": table_index, "col": 0, "width": 0.2}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_column_width", "table": table_index, "col": 0, "width": 31}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_column_width", "table": table_index, "col": 0, "width": "x"}, "INVALID_INPUT"),
        ({"op": "set_table_column_width", "table": table_index, "col": 0, "width": True}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "table": table_index, "row": "x", "height": 1}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "table": table_index, "row": True, "height": 1}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "table": table_index, "row": 99, "height": 1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_row_height", "table": table_index, "row": 0, "height": 0.1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_row_height", "table": table_index, "row": 0, "height": 31}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_row_height", "table": table_index, "row": 0, "height": "x"}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "table": table_index, "row": 0, "height": True}, "INVALID_INPUT"),
        ({"op": "set_table_row_height", "table": table_index, "row": 0, "height": 1, "rule": "loose"}, "INVALID_INPUT"),
        ({"op": "set_table_alignment", "table": table_index}, "INVALID_INPUT"),
        ({"op": "set_table_alignment", "table": table_index, "align": "justify"}, "INVALID_INPUT"),
        ({"op": "set_table_alignment", "table": table_index, "autofit": "yes"}, "INVALID_INPUT"),
        ({"op": "set_table_alignment", "table": 99, "align": "left"}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_edit_add_chart(office_dir: Path):
    from pptx import Presentation
    from pptx.enum.chart import XL_CHART_TYPE

    path = office_dir / "add-chart.pptx"
    created = await office._ppt_create({"path": str(path), "title": "图表测试", "slides": [{"title": "数据页"}]})
    assert created["ok"] is True, created

    result = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "column",
                    "categories": ["一月", "二月", "三月"],
                    "series": [
                        {"name": "收入", "values": [120, 150, 90]},
                        {"name": "成本", "values": [70, 80, 55]},
                    ],
                    "title": "季度对比",
                    "legend": True,
                    "left": 0.6,
                    "top": 1.5,
                    "width": 8.8,
                    "height": 4.2,
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "pie",
                    "categories": ["A", "B", "C"],
                    "series": [{"name": "占比", "values": [50, 30, 20]}],
                    "legend": False,
                    "left": 0.5,
                    "top": 1.2,
                    "width": 4,
                    "height": 3.5,
                },
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 2
    prs = Presentation(str(path))
    chart_shapes = [shape for shape in prs.slides[1].shapes if shape.has_chart]
    assert len(chart_shapes) == 2
    first_chart = chart_shapes[0].chart
    assert first_chart.chart_type == XL_CHART_TYPE.COLUMN_CLUSTERED
    plot = first_chart.plots[0]
    assert [series.name for series in plot.series] == ["收入", "成本"]
    assert [list(series.values) for series in plot.series] == [[120.0, 150.0, 90.0], [70.0, 80.0, 55.0]]
    assert list(plot.categories) == ["一月", "二月", "三月"]
    assert first_chart.has_title is True
    assert first_chart.chart_title.text_frame.text == "季度对比"
    assert first_chart.has_legend is True
    assert abs(chart_shapes[0].left.inches - 0.6) < 0.02
    assert abs(chart_shapes[0].top.inches - 1.5) < 0.02
    assert abs(chart_shapes[0].width.inches - 8.8) < 0.02
    assert abs(chart_shapes[0].height.inches - 4.2) < 0.02

    second_chart = chart_shapes[1].chart
    assert second_chart.chart_type == XL_CHART_TYPE.PIE
    assert [series.name for series in second_chart.plots[0].series] == ["占比"]
    assert list(second_chart.plots[0].series[0].values) == [50.0, 30.0, 20.0]
    assert second_chart.has_title is False
    assert second_chart.has_legend is False

    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "bar",
                    "categories": ["甲", "乙"],
                    "series": [{"values": [1, 2]}],
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "line",
                    "categories": ["Q1", "Q2", "Q3", "Q4"],
                    "series": [{"name": "销量", "values": [10, 20, 15, 30]}],
                },
            ],
        }
    )
    assert added["ok"] is True, added
    prs = Presentation(str(path))
    chart_shapes = [shape for shape in prs.slides[1].shapes if shape.has_chart]
    assert len(chart_shapes) == 4
    assert chart_shapes[2].chart.chart_type == XL_CHART_TYPE.BAR_CLUSTERED
    assert chart_shapes[2].chart.plots[0].series[0].name == "系列 1"
    assert chart_shapes[3].chart.chart_type == XL_CHART_TYPE.LINE_MARKERS
    slide_width = prs.slide_width / 914400
    slide_height = prs.slide_height / 914400
    default_shape = chart_shapes[2]
    assert abs(default_shape.left.inches - 0.6) < 0.02
    assert abs(default_shape.top.inches - 1.5) < 0.02
    assert abs(default_shape.width.inches - (slide_width - 1.2)) < 0.02
    assert abs(default_shape.height.inches - 4.5) < 0.02
    assert default_shape.left.inches >= 0 and default_shape.top.inches >= 0
    assert default_shape.left.inches + default_shape.width.inches <= slide_width + 0.02
    assert default_shape.top.inches + default_shape.height.inches <= slide_height + 0.02

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "column",
                    "categories": ["一", "二"],
                    "series": [{"name": "A", "values": [1, 2]}],
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "column",
                    "categories": ["一", "二"],
                    "series": [{"name": "A", "values": [1]}],
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    two_series = [
        {"name": "A", "values": [1, 2]},
        {"name": "B", "values": [2, 3]},
    ]
    base_chart = {
        "op": "add_chart",
        "slide": 1,
        "chart_type": "column",
        "categories": ["一", "二"],
        "series": [{"name": "A", "values": [1, 2]}],
    }
    bad_cases = [
        ({**base_chart, "chart_type": None}, "INVALID_INPUT"),
        ({**base_chart, "chart_type": "waterfall"}, "INVALID_INPUT"),
        ({**base_chart, "categories": []}, "INVALID_INPUT"),
        ({**base_chart, "categories": "一二"}, "INVALID_INPUT"),
        ({**base_chart, "categories": ["一", None]}, "INVALID_INPUT"),
        ({**base_chart, "categories": ["一", ["二"]]}, "INVALID_INPUT"),
        ({**base_chart, "categories": [str(i) for i in range(51)], "series": [{"name": "A", "values": [1] * 51}]}, "INVALID_INPUT"),
        ({**base_chart, "series": []}, "INVALID_INPUT"),
        ({**base_chart, "series": "x"}, "INVALID_INPUT"),
        ({**base_chart, "series": [{"name": "A", "values": [1, 2]}] * 11}, "INVALID_INPUT"),
        ({**base_chart, "series": ["x"]}, "INVALID_INPUT"),
        ({**base_chart, "series": [{"name": "A", "values": [1, 2], "extra": 1}]}, "INVALID_INPUT"),
        ({**base_chart, "series": [{"name": "x" * 101, "values": [1, 2]}]}, "INVALID_INPUT"),
        ({**base_chart, "series": [{"name": "", "values": [1, 2]}]}, "INVALID_INPUT"),
        ({**base_chart, "series": [{"name": "A", "values": [1]}]}, "INVALID_INPUT"),
        ({**base_chart, "series": [{"name": "A", "values": [True, 2]}]}, "INVALID_INPUT"),
        ({**base_chart, "series": [{"name": "A", "values": ["1", 2]}]}, "INVALID_INPUT"),
        ({**base_chart, "series": [{"name": "A", "values": [float("nan"), 2]}]}, "INDEX_OUT_OF_RANGE"),
        ({**base_chart, "series": [{"name": "A", "values": [float("inf"), 2]}]}, "INDEX_OUT_OF_RANGE"),
        ({**base_chart, "series": [{"name": "A", "values": [1e13, 2]}]}, "INDEX_OUT_OF_RANGE"),
        ({**base_chart, "title": "标" * 201}, "INVALID_INPUT"),
        ({**base_chart, "legend": "yes"}, "INVALID_INPUT"),
        ({**base_chart, "chart_type": "pie", "series": two_series}, "INVALID_INPUT"),
        ({**base_chart, "left": -1}, "INVALID_INPUT"),
        ({**base_chart, "width": 0}, "INVALID_INPUT"),
        ({**base_chart, "left": 12.5, "width": 2}, "INVALID_INPUT"),
        ({**base_chart, "top": 6.5, "height": 2}, "INVALID_INPUT"),
        ({**base_chart, "left": True}, "INVALID_INPUT"),
        ({**base_chart, "slide": 99}, "INDEX_OUT_OF_RANGE"),
        ({**base_chart, "slide": "x"}, "INVALID_INPUT"),
        ({k: v for k, v in base_chart.items() if k != "chart_type"}, "INVALID_INPUT"),
    ]
    for case_index, (op, code) in enumerate(bad_cases):
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, f"case {case_index} unexpectedly passed: {bad.get('errorCode')}"
        assert bad["errorCode"] == code, f"case {case_index} got {bad.get('errorCode')} expected {code}"
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_edit_table_margins_and_row_properties(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn
    from docx.shared import Cm

    path = office_dir / "table-margins.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "blocks": [
                {"type": "paragraph", "text": "表格边距测试"},
                {"type": "table", "headers": ["项目", "金额", "备注"], "rows": [["课程", "100", "首期"], ["资料", "50", "尾款"]]},
            ],
        }
    )
    assert created["ok"] is True, created

    result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_margins",
                    "table": 0,
                    "row": 0,
                    "col": 0,
                    "margins": {"left": 0.3, "right": 0.2, "top": 0.1, "bottom": 0.15},
                },
                {
                    "op": "set_table_cell_margins",
                    "table": 0,
                    "row": 1,
                    "col": 1,
                    "margins": {"left": 0.4},
                },
                {"op": "set_table_row_properties", "table": 0, "row": 0, "header": True, "cant_split": True},
            ],
        }
    )
    assert result["ok"] is True, result
    assert result["applied"] == 3
    document = Document(str(path))
    table = document.tables[0]
    tc_mar = table.cell(0, 0)._tc.tcPr.find(qn("w:tcMar"))
    assert tc_mar is not None
    assert [child.tag for child in list(tc_mar)] == [
        qn("w:top"),
        qn("w:left"),
        qn("w:bottom"),
        qn("w:right"),
    ]
    expected_twips = {
        "top": int(Cm(0.1).twips),
        "left": int(Cm(0.3).twips),
        "bottom": int(Cm(0.15).twips),
        "right": int(Cm(0.2).twips),
    }
    for side, expected in expected_twips.items():
        edge = tc_mar.find(qn(f"w:{side}"))
        assert edge is not None
        assert int(edge.get(qn("w:w"))) == expected
        assert edge.get(qn("w:type")) == "dxa"
    second_tc_mar = table.cell(1, 1)._tc.tcPr.find(qn("w:tcMar"))
    assert second_tc_mar is not None
    assert [child.tag for child in list(second_tc_mar)] == [qn("w:left")]
    assert int(second_tc_mar.find(qn("w:left")).get(qn("w:w"))) == int(Cm(0.4).twips)
    row_zero_tr_pr = table.rows[0]._tr.trPr
    header_element = row_zero_tr_pr.find(qn("w:tblHeader"))
    cant_split_element = row_zero_tr_pr.find(qn("w:cantSplit"))
    assert header_element is not None and cant_split_element is not None
    assert list(row_zero_tr_pr).index(cant_split_element) < list(row_zero_tr_pr).index(header_element)

    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_margins",
                    "table": 0,
                    "row": 0,
                    "col": 0,
                    "margins": {"left": 0.5},
                },
                {"op": "set_table_row_height", "table": 0, "row": 0, "height": 1.0, "rule": "exact"},
                {"op": "set_table_row_properties", "table": 0, "row": 0, "header": False},
            ],
        }
    )
    assert updated["ok"] is True, updated
    document = Document(str(path))
    table = document.tables[0]
    tc_mar = table.cell(0, 0)._tc.tcPr.find(qn("w:tcMar"))
    assert [child.tag for child in list(tc_mar)] == [
        qn("w:top"),
        qn("w:left"),
        qn("w:bottom"),
        qn("w:right"),
    ]
    assert int(tc_mar.find(qn("w:top")).get(qn("w:w"))) == int(Cm(0.1).twips)
    assert int(tc_mar.find(qn("w:left")).get(qn("w:w"))) == int(Cm(0.5).twips)
    assert int(tc_mar.find(qn("w:bottom")).get(qn("w:w"))) == int(Cm(0.15).twips)
    assert int(tc_mar.find(qn("w:right")).get(qn("w:w"))) == int(Cm(0.2).twips)
    row_zero_tr_pr = table.rows[0]._tr.trPr
    assert row_zero_tr_pr.find(qn("w:tblHeader")) is None
    assert row_zero_tr_pr.find(qn("w:cantSplit")) is not None
    tags = [child.tag for child in list(row_zero_tr_pr)]
    assert tags.index(qn("w:cantSplit")) < tags.index(qn("w:trHeight"))

    toggled = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_table_row_properties", "table": 0, "row": 0, "cant_split": False}]}
    )
    assert toggled["ok"] is True, toggled
    document = Document(str(path))
    row_zero_tr_pr = document.tables[0].rows[0]._tr.trPr
    assert row_zero_tr_pr is None or row_zero_tr_pr.find(qn("w:cantSplit")) is None
    assert row_zero_tr_pr is None or row_zero_tr_pr.find(qn("w:tblHeader")) is None

    before = path.read_bytes()
    failed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0, "margins": {"left": 0.9}},
                {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 99, "margins": {"left": 0.9}},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0, "margins": {}}, "INVALID_INPUT"),
        ({"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0, "margins": []}, "INVALID_INPUT"),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0, "margins": {"diagonal": 1}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0, "margins": {"left": "x"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0, "margins": {"left": True}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0, "margins": {"left": -0.1}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0, "margins": {"left": 5.1}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 0, "margins": {"left": float("nan")}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": True, "col": 0, "margins": {"left": 0.2}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": "x", "margins": {"left": 0.2}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": -1, "col": 0, "margins": {"left": 0.2}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_table_cell_margins", "table": 0, "row": 0, "col": 99, "margins": {"left": 0.2}},
            "INDEX_OUT_OF_RANGE",
        ),
        ({"op": "set_table_row_properties", "table": 0, "row": 0}, "INVALID_INPUT"),
        ({"op": "set_table_row_properties", "table": 0, "row": 0, "header": "yes"}, "INVALID_INPUT"),
        ({"op": "set_table_row_properties", "table": 0, "row": 0, "cant_split": 1}, "INVALID_INPUT"),
        ({"op": "set_table_row_properties", "table": 0, "row": True, "header": True}, "INVALID_INPUT"),
        ({"op": "set_table_row_properties", "table": 0, "row": 99, "header": True}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_chart_management_and_read(office_dir: Path):
    from pptx import Presentation
    from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION

    path = office_dir / "chart-manage.pptx"
    created = await office._ppt_create({"path": str(path), "title": "图表管理", "slides": [{"title": "数据页"}]})
    assert created["ok"] is True, created

    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_textbox", "slide": 1, "text": "图表说明", "left": 0.5, "top": 6.6, "width": 4, "height": 0.5},
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "column",
                    "categories": ["一月", "二月", "三月"],
                    "series": [
                        {"name": "收入", "values": [120, 150, 90]},
                        {"name": "成本", "values": [70, 80, 55]},
                    ],
                    "title": "季度对比",
                    "legend": True,
                    "left": 0.6,
                    "top": 1.5,
                    "width": 6,
                    "height": 4,
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "pie",
                    "categories": ["A", "B", "C"],
                    "series": [{"name": "占比", "values": [50, 30, 20]}],
                    "legend": False,
                    "left": 7,
                    "top": 1.5,
                    "width": 4,
                    "height": 4,
                },
            ],
        }
    )
    assert added["ok"] is True, added
    read = await office._ppt_read({"path": str(path)})
    assert read["ok"] is True, read
    slide_shapes = read["slides"][1]["shapes"]
    chart_items = [item for item in slide_shapes if item.get("kind") == "chart"]
    assert len(chart_items) == 2
    column_item = next(item for item in chart_items if item.get("chart_type") == "column")
    pie_item = next(item for item in chart_items if item.get("chart_type") == "pie")
    text_item = next(item for item in slide_shapes if item.get("kind") == "text")
    column_shape_index = column_item["shape"]
    pie_shape_index = pie_item["shape"]
    text_shape_index = text_item["shape"]
    assert column_item["title"] == "季度对比"
    assert column_item["legend"] is True
    assert column_item["categories"] == ["一月", "二月", "三月"]
    assert column_item["series"] == [
        {"name": "收入", "values": [120.0, 150.0, 90.0], "color": "", "point_colors": []},
        {"name": "成本", "values": [70.0, 80.0, 55.0], "color": "", "point_colors": []},
    ]
    assert pie_item["title"] == ""
    assert pie_item["legend"] is False
    assert pie_item["categories"] == ["A", "B", "C"]
    assert pie_item["series"] == [{"name": "占比", "values": [50.0, 30.0, 20.0], "color": "", "point_colors": []}]

    updated = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_data",
                    "slide": 1,
                    "shape": column_shape_index,
                    "categories": ["Q1", "Q2", "Q3", "Q4"],
                    "series": [
                        {"name": "营收", "values": [10, 20, 30, 40]},
                        {"name": "利润", "values": [2, 4, 6, 8]},
                    ],
                },
                {"op": "set_chart_title", "slide": 1, "shape": column_shape_index, "title": "更新后的标题"},
                {
                    "op": "set_chart_legend",
                    "slide": 1,
                    "shape": column_shape_index,
                    "legend": True,
                    "position": "bottom",
                },
            ],
        }
    )
    assert updated["ok"] is True, updated
    assert updated["applied"] == 3
    prs = Presentation(str(path))
    chart_shapes = [shape for shape in prs.slides[1].shapes if shape.has_chart]
    column_chart = next(
        shape.chart for shape in chart_shapes if shape.chart.chart_type == XL_CHART_TYPE.COLUMN_CLUSTERED
    )
    plot = column_chart.plots[0]
    assert list(plot.categories) == ["Q1", "Q2", "Q3", "Q4"]
    assert [series.name for series in plot.series] == ["营收", "利润"]
    assert [list(series.values) for series in plot.series] == [
        [10.0, 20.0, 30.0, 40.0],
        [2.0, 4.0, 6.0, 8.0],
    ]
    assert column_chart.has_title is True
    assert column_chart.chart_title.text_frame.text == "更新后的标题"
    assert column_chart.has_legend is True
    assert column_chart.legend.position == XL_LEGEND_POSITION.BOTTOM

    read_updated = await office._ppt_read({"path": str(path)})
    assert read_updated["ok"] is True
    updated_column = next(
        item for item in read_updated["slides"][1]["shapes"] if item.get("kind") == "chart" and item.get("chart_type") == "column"
    )
    assert updated_column["title"] == "更新后的标题"
    assert updated_column["legend"] is True
    assert updated_column["categories"] == ["Q1", "Q2", "Q3", "Q4"]
    assert updated_column["series"] == [
        {"name": "营收", "values": [10.0, 20.0, 30.0, 40.0], "color": "", "point_colors": []},
        {"name": "利润", "values": [2.0, 4.0, 6.0, 8.0], "color": "", "point_colors": []},
    ]

    cleared = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_title", "slide": 1, "shape": column_shape_index, "title": ""},
                {"op": "set_chart_legend", "slide": 1, "shape": column_shape_index, "legend": False},
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    prs = Presentation(str(path))
    column_chart = next(
        shape.chart
        for shape in prs.slides[1].shapes
        if shape.has_chart and shape.chart.chart_type == XL_CHART_TYPE.COLUMN_CLUSTERED
    )
    assert column_chart.has_title is False
    assert column_chart.has_legend is False

    pie_updated = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_data",
                    "slide": 1,
                    "shape": pie_shape_index,
                    "categories": ["X", "Y"],
                    "series": [{"name": "份额", "values": [70, 30]}],
                },
                {"op": "set_chart_title", "slide": 1, "shape": pie_shape_index, "title": "份额分布"},
                {"op": "set_chart_legend", "slide": 1, "shape": pie_shape_index, "legend": True, "position": "right"},
            ],
        }
    )
    assert pie_updated["ok"] is True, pie_updated
    read_pie = await office._ppt_read({"path": str(path)})
    pie_read_item = next(
        item for item in read_pie["slides"][1]["shapes"] if item.get("kind") == "chart" and item.get("chart_type") == "pie"
    )
    assert pie_read_item["title"] == "份额分布"
    assert pie_read_item["legend"] is True
    assert pie_read_item["categories"] == ["X", "Y"]
    assert pie_read_item["series"] == [{"name": "份额", "values": [70.0, 30.0], "color": "", "point_colors": []}]

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_data",
                    "slide": 1,
                    "shape": column_shape_index,
                    "categories": ["A", "B"],
                    "series": [{"name": "N", "values": [1, 2]}],
                },
                {
                    "op": "set_chart_data",
                    "slide": 1,
                    "shape": pie_shape_index,
                    "categories": ["A", "B"],
                    "series": [
                        {"name": "N", "values": [1, 2]},
                        {"name": "M", "values": [3, 4]},
                    ],
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    valid_data = {
        "op": "set_chart_data",
        "slide": 1,
        "shape": column_shape_index,
        "categories": ["A", "B"],
        "series": [{"name": "N", "values": [1, 2]}],
    }
    bad_cases = [
        ({**valid_data, "categories": []}, "INVALID_INPUT"),
        ({**valid_data, "categories": ["A"]}, "INVALID_INPUT"),
        ({**valid_data, "series": []}, "INVALID_INPUT"),
        ({**valid_data, "series": [{"name": "N", "values": [True, 2]}]}, "INVALID_INPUT"),
        ({**valid_data, "shape": 99}, "INDEX_OUT_OF_RANGE"),
        ({**valid_data, "shape": "x"}, "INVALID_INPUT"),
        ({**valid_data, "shape": text_shape_index}, "INVALID_INPUT"),
        ({"op": "set_chart_title", "slide": 1, "shape": column_shape_index}, "INVALID_INPUT"),
        ({"op": "set_chart_title", "slide": 1, "shape": column_shape_index, "title": "题" * 201}, "INVALID_INPUT"),
        ({"op": "set_chart_title", "slide": 1, "shape": text_shape_index, "title": "x"}, "INVALID_INPUT"),
        ({"op": "set_chart_title", "slide": 99, "shape": column_shape_index, "title": "x"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_legend", "slide": 1, "shape": column_shape_index}, "INVALID_INPUT"),
        ({"op": "set_chart_legend", "slide": 1, "shape": column_shape_index, "legend": "yes"}, "INVALID_INPUT"),
        (
            {"op": "set_chart_legend", "slide": 1, "shape": column_shape_index, "legend": True, "position": "diagonal"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_legend", "slide": 1, "shape": column_shape_index, "legend": False, "position": "bottom"},
            "INVALID_INPUT",
        ),
        ({"op": "set_chart_legend", "slide": 1, "shape": text_shape_index, "legend": True}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before

    deleted = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "delete_shape", "slide": 1, "shape": pie_shape_index}]}
    )
    assert deleted["ok"] is True, deleted
    read_deleted = await office._ppt_read({"path": str(path)})
    remaining_charts = [
        item for item in read_deleted["slides"][1]["shapes"] if item.get("kind") == "chart"
    ]
    assert len(remaining_charts) == 1 and remaining_charts[0]["chart_type"] == "column"


@pytest.mark.asyncio
async def test_ppt_chart_axes_and_data_labels(office_dir: Path):
    from pptx import Presentation
    from pptx.enum.chart import XL_CHART_TYPE

    path = office_dir / "chart-axes-labels.pptx"
    created = await office._ppt_create({"path": str(path), "title": "图表坐标轴", "slides": [{"title": "数据页"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "column",
                    "categories": ["一月", "二月"],
                    "series": [{"name": "收入", "values": [120, 150]}],
                    "title": "月度收入",
                    "left": 0.6,
                    "top": 1.5,
                    "width": 6,
                    "height": 4,
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "pie",
                    "categories": ["A", "B"],
                    "series": [{"name": "占比", "values": [60, 40]}],
                    "left": 7,
                    "top": 1.5,
                    "width": 4,
                    "height": 4,
                },
                {"op": "add_textbox", "slide": 1, "text": "说明", "left": 0.5, "top": 6.6, "width": 3, "height": 0.5},
            ],
        }
    )
    assert added["ok"] is True, added

    read_initial = await office._ppt_read({"path": str(path)})
    items = [item for item in read_initial["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column = next(item for item in items if item["chart_type"] == "column")
    pie = next(item for item in items if item["chart_type"] == "pie")
    text_shape = next(item for item in read_initial["slides"][1]["shapes"] if item.get("kind") == "text")
    column_shape = column["shape"]
    pie_shape = pie["shape"]
    assert column["x_title"] == "" and column["y_title"] == ""
    assert column["data_labels"]["enabled"] is False
    assert column["data_labels"]["position"] == ""
    assert pie["x_title"] == "" and pie["y_title"] == ""
    assert pie["data_labels"]["enabled"] is False

    updated = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_axis_titles",
                    "slide": 1,
                    "shape": column_shape,
                    "x_title": "月份",
                    "y_title": "收入（元）",
                },
                {
                    "op": "set_chart_data_labels",
                    "slide": 1,
                    "shape": column_shape,
                    "show": True,
                    "show_value": True,
                    "position": "outside_end",
                },
                {
                    "op": "set_chart_data_labels",
                    "slide": 1,
                    "shape": pie_shape,
                    "show": True,
                    "show_category_name": True,
                    "show_percent": True,
                    "position": "center",
                },
            ],
        }
    )
    assert updated["ok"] is True, updated
    assert updated["applied"] == 3

    read_updated = await office._ppt_read({"path": str(path)})
    updated_items = [item for item in read_updated["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column_updated = next(item for item in updated_items if item["chart_type"] == "column")
    pie_updated = next(item for item in updated_items if item["chart_type"] == "pie")
    assert column_updated["x_title"] == "月份"
    assert column_updated["y_title"] == "收入（元）"
    assert column_updated["data_labels"] == {
        "enabled": True,
        "position": "outside_end",
        "show_value": True,
        "show_series_name": False,
        "show_category_name": False,
        "show_percent": False,
        "show_legend_key": False,
    }
    assert pie_updated["x_title"] == ""
    assert pie_updated["y_title"] == ""
    assert pie_updated["data_labels"] == {
        "enabled": True,
        "position": "center",
        "show_value": False,
        "show_series_name": False,
        "show_category_name": True,
        "show_percent": True,
        "show_legend_key": False,
    }

    cleared = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_axis_titles", "slide": 1, "shape": column_shape, "x_title": "", "y_title": ""},
                {"op": "set_chart_data_labels", "slide": 1, "shape": column_shape, "show": False},
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._ppt_read({"path": str(path)})
    column_cleared = next(
        item
        for item in read_cleared["slides"][1]["shapes"]
        if item.get("kind") == "chart" and item["chart_type"] == "column"
    )
    assert column_cleared["x_title"] == ""
    assert column_cleared["y_title"] == ""
    assert column_cleared["data_labels"]["enabled"] is False
    prs = Presentation(str(path))
    column_chart = next(
        shape.chart
        for shape in prs.slides[1].shapes
        if shape.has_chart and shape.chart.chart_type == XL_CHART_TYPE.COLUMN_CLUSTERED
    )
    assert column_chart.category_axis.has_title is False
    assert column_chart.value_axis.has_title is False
    assert column_chart.plots[0].has_data_labels is False

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_axis_titles", "slide": 1, "shape": column_shape, "x_title": "临时"},
                {"op": "set_chart_axis_titles", "slide": 1, "shape": pie_shape, "x_title": "饼图无轴"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_chart_axis_titles", "slide": 1, "shape": column_shape}, "INVALID_INPUT"),
        (
            {"op": "set_chart_axis_titles", "slide": 1, "shape": column_shape, "x_title": "轴" * 201},
            "INVALID_INPUT",
        ),
        ({"op": "set_chart_axis_titles", "slide": 1, "shape": text_shape["shape"], "x_title": "非图表"}, "INVALID_INPUT"),
        ({"op": "set_chart_data_labels", "slide": 1, "shape": column_shape}, "INVALID_INPUT"),
        ({"op": "set_chart_data_labels", "slide": 1, "shape": column_shape, "show": "yes"}, "INVALID_INPUT"),
        (
            {
                "op": "set_chart_data_labels",
                "slide": 1,
                "shape": column_shape,
                "show": True,
                "show_value": "yes",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_data_labels",
                "slide": 1,
                "shape": column_shape,
                "show": True,
                "position": "diagonal",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_data_labels",
                "slide": 1,
                "shape": column_shape,
                "show": False,
                "position": "center",
            },
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_data_labels", "slide": 1, "shape": text_shape["shape"], "show": True},
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_chart_number_format(office_dir: Path):
    from pptx import Presentation
    from pptx.enum.chart import XL_CHART_TYPE

    path = office_dir / "ppt-chart-number-format.pptx"
    created = await office._ppt_create({"path": str(path), "title": "数字格式", "slides": [{"title": "数据页"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "column",
                    "categories": ["一月", "二月"],
                    "series": [{"name": "达成率", "values": [0.35, 0.42]}],
                    "left": 0.5,
                    "top": 1.2,
                    "width": 4,
                    "height": 3,
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "pie",
                    "categories": ["A", "B"],
                    "series": [{"name": "占比", "values": [0.6, 0.4]}],
                    "left": 5,
                    "top": 1.2,
                    "width": 3,
                    "height": 3,
                },
                {"op": "add_textbox", "slide": 1, "text": "说明", "left": 0.5, "top": 5, "width": 2, "height": 0.5},
            ],
        }
    )
    assert added["ok"] is True, added

    initial = await office._ppt_read({"path": str(path)})
    charts = [item for item in initial["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column = next(item for item in charts if item["chart_type"] == "column")
    pie = next(item for item in charts if item["chart_type"] == "pie")
    text_shape = next(item for item in initial["slides"][1]["shapes"] if item.get("kind") == "text")
    assert column["axis_number_format"] == ""
    assert column["data_labels_number_format"] == ""
    assert pie["axis_number_format"] == ""
    assert pie["data_labels_number_format"] == ""

    labels_on = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_data_labels",
                    "slide": 1,
                    "shape": column["shape"],
                    "show": True,
                    "show_value": True,
                }
            ],
        }
    )
    assert labels_on["ok"] is True, labels_on

    formatted = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_number_format",
                    "slide": 1,
                    "shape": column["shape"],
                    "axis_format": "#,##0.00",
                    "data_labels_format": "0.0%",
                }
            ],
        }
    )
    assert formatted["ok"] is True, formatted
    read_formatted = await office._ppt_read({"path": str(path)})
    column_formatted = next(
        item
        for item in read_formatted["slides"][1]["shapes"]
        if item.get("kind") == "chart" and item["chart_type"] == "column"
    )
    assert column_formatted["axis_number_format"] == "#,##0.00"
    assert column_formatted["data_labels_number_format"] == "0.0%"
    prs = Presentation(str(path))
    chart = next(
        shape.chart
        for shape in prs.slides[1].shapes
        if shape.has_chart and shape.chart.chart_type == XL_CHART_TYPE.COLUMN_CLUSTERED
    )
    assert chart.value_axis.tick_labels.number_format == "#,##0.00"
    assert chart.value_axis.tick_labels.number_format_is_linked is False
    assert chart.plots[0].data_labels.number_format == "0.0%"
    assert chart.plots[0].data_labels.number_format_is_linked is False

    cleared = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_number_format",
                    "slide": 1,
                    "shape": column["shape"],
                    "axis_format": "general",
                    "data_labels_format": "",
                }
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._ppt_read({"path": str(path)})
    column_cleared = next(
        item
        for item in read_cleared["slides"][1]["shapes"]
        if item.get("kind") == "chart" and item["chart_type"] == "column"
    )
    assert column_cleared["axis_number_format"] == ""
    assert column_cleared["data_labels_number_format"] == ""

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_number_format",
                    "slide": 1,
                    "shape": column["shape"],
                    "axis_format": "0.00",
                },
                {
                    "op": "set_chart_number_format",
                    "slide": 1,
                    "shape": pie["shape"],
                    "data_labels_format": "0.0%",
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        (
            {
                "op": "set_chart_number_format",
                "slide": 1,
                "shape": pie["shape"],
                "axis_format": "0.0%",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "slide": 1,
                "shape": pie["shape"],
                "data_labels_format": "0.0%",
            },
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_number_format", "slide": 1, "shape": column["shape"]},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "slide": 1,
                "shape": column["shape"],
                "axis_format": "#,##0",
                "extra": 1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "slide": 1,
                "shape": column["shape"],
                "axis_format": 123,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "slide": 1,
                "shape": column["shape"],
                "axis_format": "0" * 129,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "slide": 1,
                "shape": column["shape"],
                "axis_format": "0\n0",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "slide": 1,
                "shape": text_shape["shape"],
                "axis_format": "0.0%",
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_chart_value_axis(office_dir: Path):
    from pptx import Presentation
    from pptx.enum.chart import XL_CHART_TYPE

    path = office_dir / "ppt-chart-value-axis.pptx"
    created = await office._ppt_create({"path": str(path), "title": "坐标轴刻度", "slides": [{"title": "数据页"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "column",
                    "categories": ["一月", "二月"],
                    "series": [{"name": "收入", "values": [120, 150]}],
                    "left": 0.5,
                    "top": 1.2,
                    "width": 4,
                    "height": 3,
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "pie",
                    "categories": ["A", "B"],
                    "series": [{"name": "占比", "values": [60, 40]}],
                    "left": 5,
                    "top": 1.2,
                    "width": 3,
                    "height": 3,
                },
                {"op": "add_textbox", "slide": 1, "text": "说明", "left": 0.5, "top": 5, "width": 2, "height": 0.5},
            ],
        }
    )
    assert added["ok"] is True, added

    initial = await office._ppt_read({"path": str(path)})
    charts = [item for item in initial["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column = next(item for item in charts if item["chart_type"] == "column")
    pie = next(item for item in charts if item["chart_type"] == "pie")
    text_shape = next(item for item in initial["slides"][1]["shapes"] if item.get("kind") == "text")
    assert column["value_axis"] == {
        "min": None,
        "max": None,
        "major_unit": None,
        "gridlines": True,
    }
    assert pie["value_axis"] == {
        "min": None,
        "max": None,
        "major_unit": None,
        "gridlines": False,
    }

    configured = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_value_axis",
                    "slide": 1,
                    "shape": column["shape"],
                    "min": 0,
                    "max": 100,
                    "major_unit": 20,
                    "gridlines": False,
                }
            ],
        }
    )
    assert configured["ok"] is True, configured
    read_configured = await office._ppt_read({"path": str(path)})
    column_configured = next(
        item
        for item in read_configured["slides"][1]["shapes"]
        if item.get("kind") == "chart" and item["chart_type"] == "column"
    )
    assert column_configured["value_axis"] == {
        "min": 0.0,
        "max": 100.0,
        "major_unit": 20.0,
        "gridlines": False,
    }
    prs = Presentation(str(path))
    chart = next(
        shape.chart
        for shape in prs.slides[1].shapes
        if shape.has_chart and shape.chart.chart_type == XL_CHART_TYPE.COLUMN_CLUSTERED
    )
    assert chart.value_axis.minimum_scale == 0
    assert chart.value_axis.maximum_scale == 100
    assert chart.value_axis.major_unit == 20
    assert chart.value_axis.has_major_gridlines is False

    cleared = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_value_axis",
                    "slide": 1,
                    "shape": column["shape"],
                    "min": "auto",
                    "max": None,
                    "major_unit": "",
                    "gridlines": True,
                }
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._ppt_read({"path": str(path)})
    column_cleared = next(
        item
        for item in read_cleared["slides"][1]["shapes"]
        if item.get("kind") == "chart" and item["chart_type"] == "column"
    )
    assert column_cleared["value_axis"] == {
        "min": None,
        "max": None,
        "major_unit": None,
        "gridlines": True,
    }

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_value_axis",
                    "slide": 1,
                    "shape": column["shape"],
                    "min": 0,
                },
                {
                    "op": "set_chart_value_axis",
                    "slide": 1,
                    "shape": column["shape"],
                    "min": 10,
                    "max": 5,
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        (
            {
                "op": "set_chart_value_axis",
                "slide": 1,
                "shape": pie["shape"],
                "min": 0,
            },
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_value_axis", "slide": 1, "shape": column["shape"]},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "slide": 1,
                "shape": column["shape"],
                "min": 0,
                "extra": 1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "slide": 1,
                "shape": column["shape"],
                "min": 10,
                "max": 10,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "slide": 1,
                "shape": column["shape"],
                "major_unit": 0,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "slide": 1,
                "shape": column["shape"],
                "min": "abc",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "slide": 1,
                "shape": column["shape"],
                "min": True,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "slide": 1,
                "shape": column["shape"],
                "gridlines": "yes",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "slide": 1,
                "shape": text_shape["shape"],
                "min": 0,
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_chart_point_color(office_dir: Path):
    from pptx import Presentation
    from pptx.enum.chart import XL_CHART_TYPE

    path = office_dir / "chart-point-color.pptx"
    created = await office._ppt_create({"path": str(path), "title": "单点配色", "slides": [{"title": "数据页"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "column",
                    "categories": ["一月", "二月", "三月"],
                    "series": [
                        {"name": "收入", "values": [120, 150, 90]},
                        {"name": "成本", "values": [70, 80, 55]},
                    ],
                    "left": 0.4,
                    "top": 1.2,
                    "width": 4,
                    "height": 2.8,
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "pie",
                    "categories": ["A", "B", "C"],
                    "series": [{"name": "占比", "values": [50, 30, 20]}],
                    "left": 4.8,
                    "top": 1.2,
                    "width": 3,
                    "height": 2.8,
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "line",
                    "categories": ["一月", "二月"],
                    "series": [{"name": "趋势", "values": [2, 4]}],
                    "left": 0.4,
                    "top": 4.4,
                    "width": 4,
                    "height": 2.5,
                },
                {"op": "add_textbox", "slide": 1, "text": "说明", "left": 6, "top": 5.2, "width": 2, "height": 0.5},
            ],
        }
    )
    assert added["ok"] is True, added

    read_initial = await office._ppt_read({"path": str(path)})
    charts = [item for item in read_initial["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column = next(item for item in charts if item["chart_type"] == "column")
    pie = next(item for item in charts if item["chart_type"] == "pie")
    line = next(item for item in charts if item["chart_type"] == "line")
    text_shape = next(item for item in read_initial["slides"][1]["shapes"] if item.get("kind") == "text")
    assert all(item["point_colors"] == [] for item in column["series"])
    assert pie["series"][0]["point_colors"] == []
    assert line["series"][0]["point_colors"] == []

    colored = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_point_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 0,
                    "point": 0,
                    "color": "#ff0000",
                },
                {
                    "op": "set_chart_point_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 0,
                    "point": 2,
                    "color": "0000ff",
                },
                {
                    "op": "set_chart_point_color",
                    "slide": 1,
                    "shape": pie["shape"],
                    "series": 0,
                    "point": 1,
                    "color": "00ff00",
                },
            ],
        }
    )
    assert colored["ok"] is True, colored
    assert colored["applied"] == 3

    read_colored = await office._ppt_read({"path": str(path)})
    colored_charts = [item for item in read_colored["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column_colored = next(item for item in colored_charts if item["chart_type"] == "column")
    pie_colored = next(item for item in colored_charts if item["chart_type"] == "pie")
    assert column_colored["series"][0]["point_colors"] == ["FF0000", "", "0000FF"]
    assert column_colored["series"][1]["point_colors"] == []
    assert pie_colored["series"][0]["point_colors"] == ["", "00FF00", ""]

    prs = Presentation(str(path))
    column_chart = next(
        shape.chart
        for shape in prs.slides[1].shapes
        if shape.has_chart and shape.chart.chart_type == XL_CHART_TYPE.COLUMN_CLUSTERED
    )
    column_series = column_chart.plots[0].series[0]
    assert str(column_series.points[0].format.fill.fore_color.rgb) == "FF0000"
    assert str(column_series.points[2].format.fill.fore_color.rgb) == "0000FF"
    pie_chart = next(
        shape.chart
        for shape in prs.slides[1].shapes
        if shape.has_chart and shape.chart.chart_type == XL_CHART_TYPE.PIE
    )
    assert str(pie_chart.plots[0].series[0].points[1].format.fill.fore_color.rgb) == "00FF00"

    cleared = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_point_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 0,
                    "point": 0,
                    "color": "none",
                },
                {
                    "op": "set_chart_point_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 0,
                    "point": 2,
                    "color": "",
                },
                {
                    "op": "set_chart_point_color",
                    "slide": 1,
                    "shape": pie["shape"],
                    "series": 0,
                    "point": 1,
                    "color": "none",
                },
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._ppt_read({"path": str(path)})
    cleared_charts = [item for item in read_cleared["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column_cleared = next(item for item in cleared_charts if item["chart_type"] == "column")
    pie_cleared = next(item for item in cleared_charts if item["chart_type"] == "pie")
    assert column_cleared["series"][0]["point_colors"] == []
    assert pie_cleared["series"][0]["point_colors"] == []

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_point_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 0,
                    "point": 0,
                    "color": "ABCDEF",
                },
                {
                    "op": "set_chart_point_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 0,
                    "point": 9,
                    "color": "FFFFFF",
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        (
            {
                "op": "set_chart_point_color",
                "slide": 1,
                "shape": line["shape"],
                "series": 0,
                "point": 0,
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "slide": 1,
                "shape": column["shape"],
                "series": 0,
                "point": 0,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "slide": 1,
                "shape": column["shape"],
                "series": True,
                "point": 0,
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "slide": 1,
                "shape": column["shape"],
                "series": 0,
                "point": "0",
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "slide": 1,
                "shape": column["shape"],
                "series": 0,
                "point": -1,
                "color": "FF0000",
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_chart_point_color",
                "slide": 1,
                "shape": column["shape"],
                "series": 2,
                "point": 0,
                "color": "FF0000",
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_chart_point_color",
                "slide": 1,
                "shape": column["shape"],
                "series": 0,
                "point": 0,
                "color": "GG0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "slide": 1,
                "shape": text_shape["shape"],
                "series": 0,
                "point": 0,
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_chart_series_color(office_dir: Path):
    from pptx import Presentation
    from pptx.enum.chart import XL_CHART_TYPE

    path = office_dir / "chart-series-color.pptx"
    created = await office._ppt_create({"path": str(path), "title": "系列配色", "slides": [{"title": "数据页"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "column",
                    "categories": ["一月", "二月"],
                    "series": [
                        {"name": "收入", "values": [120, 150]},
                        {"name": "成本", "values": [70, 80]},
                    ],
                    "left": 0.4,
                    "top": 1.2,
                    "width": 3,
                    "height": 2.6,
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "line",
                    "categories": ["一月", "二月"],
                    "series": [
                        {"name": "注册", "values": [10, 20]},
                        {"name": "付费", "values": [3, 8]},
                    ],
                    "left": 3.6,
                    "top": 1.2,
                    "width": 3,
                    "height": 2.6,
                },
                {
                    "op": "add_chart",
                    "slide": 1,
                    "chart_type": "pie",
                    "categories": ["A", "B"],
                    "series": [{"name": "占比", "values": [60, 40]}],
                    "left": 6.8,
                    "top": 1.2,
                    "width": 2.8,
                    "height": 2.6,
                },
                {"op": "add_textbox", "slide": 1, "text": "说明", "left": 0.5, "top": 5.2, "width": 3, "height": 0.5},
            ],
        }
    )
    assert added["ok"] is True, added

    read_initial = await office._ppt_read({"path": str(path)})
    initial_charts = [item for item in read_initial["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column = next(item for item in initial_charts if item["chart_type"] == "column")
    line = next(item for item in initial_charts if item["chart_type"] == "line")
    pie = next(item for item in initial_charts if item["chart_type"] == "pie")
    text_shape = next(item for item in read_initial["slides"][1]["shapes"] if item.get("kind") == "text")
    assert [s["color"] for s in column["series"]] == ["", ""]
    assert [s["color"] for s in line["series"]] == ["", ""]
    assert pie["series"][0]["color"] == ""

    colored = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_series_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 0,
                    "color": "#ff0000",
                },
                {
                    "op": "set_chart_series_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 1,
                    "color": "00ff00",
                },
                {
                    "op": "set_chart_series_color",
                    "slide": 1,
                    "shape": line["shape"],
                    "series": 0,
                    "color": "0000FF",
                },
                {
                    "op": "set_chart_series_color",
                    "slide": 1,
                    "shape": pie["shape"],
                    "series": 0,
                    "color": "123456",
                },
            ],
        }
    )
    assert colored["ok"] is True, colored
    assert colored["applied"] == 4

    read_colored = await office._ppt_read({"path": str(path)})
    colored_charts = [item for item in read_colored["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column_colored = next(item for item in colored_charts if item["chart_type"] == "column")
    line_colored = next(item for item in colored_charts if item["chart_type"] == "line")
    pie_colored = next(item for item in colored_charts if item["chart_type"] == "pie")
    assert [s["color"] for s in column_colored["series"]] == ["FF0000", "00FF00"]
    assert line_colored["series"][0]["color"] == "0000FF"
    assert line_colored["series"][1]["color"] == ""
    assert pie_colored["series"][0]["color"] == "123456"

    prs = Presentation(str(path))
    column_chart = next(
        shape.chart
        for shape in prs.slides[1].shapes
        if shape.has_chart and shape.chart.chart_type == XL_CHART_TYPE.COLUMN_CLUSTERED
    )
    column_series = list(column_chart.plots[0].series)
    assert str(column_series[0].format.fill.fore_color.rgb) == "FF0000"
    assert str(column_series[1].format.fill.fore_color.rgb) == "00FF00"
    line_chart = next(
        shape.chart
        for shape in prs.slides[1].shapes
        if shape.has_chart and str(shape.chart.chart_type).startswith("LINE")
    )
    assert str(line_chart.plots[0].series[0].format.line.color.rgb) == "0000FF"

    cleared = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_series_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 0,
                    "color": "none",
                },
                {
                    "op": "set_chart_series_color",
                    "slide": 1,
                    "shape": line["shape"],
                    "series": 0,
                    "color": "",
                },
                {
                    "op": "set_chart_series_color",
                    "slide": 1,
                    "shape": pie["shape"],
                    "series": 0,
                    "color": "none",
                },
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._ppt_read({"path": str(path)})
    cleared_charts = [item for item in read_cleared["slides"][1]["shapes"] if item.get("kind") == "chart"]
    column_cleared = next(item for item in cleared_charts if item["chart_type"] == "column")
    line_cleared = next(item for item in cleared_charts if item["chart_type"] == "line")
    pie_cleared = next(item for item in cleared_charts if item["chart_type"] == "pie")
    assert column_cleared["series"][0]["color"] == ""
    assert column_cleared["series"][1]["color"] == "00FF00"
    assert line_cleared["series"][0]["color"] == ""
    assert pie_cleared["series"][0]["color"] == ""

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_series_color",
                    "slide": 1,
                    "shape": column["shape"],
                    "series": 0,
                    "color": "ABCDEF",
                },
                {
                    "op": "set_chart_series_color",
                    "slide": 1,
                    "shape": line["shape"],
                    "series": 9,
                    "color": "FFFFFF",
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        (
            {"op": "set_chart_series_color", "slide": 1, "shape": column["shape"], "series": 0},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_series_color",
                "slide": 1,
                "shape": column["shape"],
                "series": True,
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_series_color",
                "slide": 1,
                "shape": column["shape"],
                "series": "0",
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_series_color",
                "slide": 1,
                "shape": column["shape"],
                "series": -1,
                "color": "FF0000",
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_chart_series_color",
                "slide": 1,
                "shape": column["shape"],
                "series": 2,
                "color": "FF0000",
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_chart_series_color",
                "slide": 1,
                "shape": column["shape"],
                "series": 0,
                "color": "red",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_series_color",
                "slide": 1,
                "shape": column["shape"],
                "series": 0,
                "color": "12345",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_series_color",
                "slide": 1,
                "shape": text_shape["shape"],
                "series": 0,
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_read_shape_geometry_metadata(office_dir: Path):
    path = office_dir / "shape-geometry.pptx"
    created = await office._ppt_create({"path": str(path), "title": "形状位置", "slides": [{"title": "画布"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_textbox", "slide": 1, "text": "标注文本", "left": 1.2, "top": 2.3, "width": 4.5, "height": 0.8},
                {
                    "op": "add_shape",
                    "slide": 1,
                    "shape_type": "rounded_rect",
                    "text": "流程节点",
                    "left": 2.0,
                    "top": 3.0,
                    "width": 2.5,
                    "height": 1.5,
                },
            ],
        }
    )
    assert added["ok"] is True, added
    read = await office._ppt_read({"path": str(path)})
    shapes = read["slides"][1]["shapes"]
    text_shape = next(item for item in shapes if item.get("text") == "标注文本")
    assert text_shape["left"] == 1.2
    assert text_shape["top"] == 2.3
    assert text_shape["width"] == 4.5
    assert text_shape["height"] == 0.8
    assert text_shape["rotation"] == 0.0
    rect_shape = next(item for item in shapes if item.get("text") == "流程节点")
    assert rect_shape["left"] == 2.0
    assert rect_shape["top"] == 3.0
    assert rect_shape["width"] == 2.5
    assert rect_shape["height"] == 1.5

    rotated = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_position",
                    "slide": 1,
                    "shape": rect_shape["shape"],
                    "left": 2.5,
                    "top": 3.5,
                    "width": 3.0,
                    "height": 1.2,
                },
                {"op": "set_shape_rotation", "slide": 1, "shape": rect_shape["shape"], "rotation": 30},
            ],
        }
    )
    assert rotated["ok"] is True, rotated
    read_updated = await office._ppt_read({"path": str(path)})
    updated_rect = next(
        item
        for item in read_updated["slides"][1]["shapes"]
        if item.get("text") == "流程节点"
    )
    assert updated_rect["left"] == 2.5
    assert updated_rect["top"] == 3.5
    assert updated_rect["width"] == 3.0
    assert updated_rect["height"] == 1.2
    assert updated_rect["rotation"] == 30.0


@pytest.mark.asyncio
async def test_ppt_slide_size_read_and_edit(office_dir: Path):
    path = office_dir / "slide-size.pptx"
    created = await office._ppt_create({"path": str(path), "title": "尺寸测试", "slides": [{"title": "第一页"}]})
    assert created["ok"] is True, created
    initial = await office._ppt_read({"path": str(path)})
    assert initial["slide_width_in"] == 13.33
    assert initial["slide_height_in"] == 7.5
    assert initial["slide_size_preset"] == "16:9"

    to_standard = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "set_slide_size", "preset": "4:3"}]}
    )
    assert to_standard["ok"] is True, to_standard
    assert to_standard["applied"] == 1
    read_standard = await office._ppt_read({"path": str(path)})
    assert read_standard["slide_width_in"] == 10.0
    assert read_standard["slide_height_in"] == 7.5
    assert read_standard["slide_size_preset"] == "4:3"

    custom = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_slide_size", "width": 12, "height": 8}],
        }
    )
    assert custom["ok"] is True, custom
    read_custom = await office._ppt_read({"path": str(path)})
    assert read_custom["slide_width_in"] == 12.0
    assert read_custom["slide_height_in"] == 8.0
    assert read_custom["slide_size_preset"] == "custom"

    height_only = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "set_slide_size", "height": 9}]}
    )
    assert height_only["ok"] is True, height_only
    read_height_only = await office._ppt_read({"path": str(path)})
    assert read_height_only["slide_width_in"] == 12.0
    assert read_height_only["slide_height_in"] == 9.0
    assert read_height_only["slide_size_preset"] == "4:3"

    before = path.read_bytes()
    failed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_slide_size", "preset": "16:9"},
                {"op": "set_slide_size", "preset": "21:9"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_slide_size"}, "INVALID_INPUT"),
        ({"op": "set_slide_size", "preset": "21:9"}, "INVALID_INPUT"),
        ({"op": "set_slide_size", "preset": "16:9", "width": 10}, "INVALID_INPUT"),
        ({"op": "set_slide_size", "width": "wide"}, "INVALID_INPUT"),
        ({"op": "set_slide_size", "width": True}, "INVALID_INPUT"),
        ({"op": "set_slide_size", "width": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_slide_size", "height": 61}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_tables_create_style_delete_and_read(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "excel-tables.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [["名称", "金额", "状态"], ["课程", 100, "完成"], ["资料", 50, "待办"]],
        }
    )
    assert written["ok"] is True, written

    created = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "create_table",
                    "sheet": "Sheet1",
                    "range": "A1:C3",
                    "name": "SalesTable",
                    "style": "TableStyleMedium9",
                    "show_row_stripes": True,
                    "show_column_stripes": False,
                    "show_first_column": True,
                    "show_last_column": False,
                },
                {
                    "op": "set_range",
                    "sheet": "Sheet1",
                    "range": "E1:F2",
                    "values": [["代码", "值"], ["A", 1]],
                },
                {"op": "create_table", "sheet": "Sheet1", "range": "E1:F2", "style": "none"},
                {"op": "set_range", "sheet": "Sheet1", "range": "H1:I2", "values": [["编号", "名称"], [1, "甲"]]},
                {"op": "set_range", "sheet": "Sheet1", "range": "J1:K2", "values": [["同名", "同名"], ["a", "b"]]},
                {"op": "set_range", "sheet": "Sheet1", "range": "M1:N2", "values": [["合并", None], ["x", "y"]]},
                {"op": "merge_cells", "sheet": "Sheet1", "range": "M1:N1"},
                {"op": "set_range", "sheet": "Sheet1", "range": "O1:P2", "values": [["列一", "列二"], [1, 2]]},
            ],
        }
    )
    assert created["ok"] is True, created
    assert created["applied"] == 8
    wb = load_workbook(str(path))
    ws = wb["Sheet1"]
    assert set(ws.tables.keys()) == {"SalesTable", "Table1"}
    sales_table = ws.tables["SalesTable"]
    assert sales_table.ref == "A1:C3"
    assert sales_table.tableStyleInfo.name == "TableStyleMedium9"
    assert sales_table.tableStyleInfo.showRowStripes is True
    assert sales_table.tableStyleInfo.showColumnStripes is False
    assert sales_table.tableStyleInfo.showFirstColumn is True
    assert sales_table.tableStyleInfo.showLastColumn is False
    assert ws.tables["Table1"].ref == "E1:F2"
    assert ws.tables["Table1"].tableStyleInfo is None
    wb.close()

    read = await office._excel_read({"path": str(path)})
    assert read["ok"] is True, read
    tables = read["sheets"][0]["tables"]
    assert [table["name"] for table in tables] == ["SalesTable", "Table1"]
    sales_read = tables[0]
    assert sales_read["range"] == "A1:C3"
    assert sales_read["style"] == "TableStyleMedium9"
    assert sales_read["show_row_stripes"] is True
    assert sales_read["show_column_stripes"] is False
    assert sales_read["show_first_column"] is True
    assert sales_read["show_last_column"] is False
    assert sales_read["header_row_count"] == 1
    assert sales_read["totals_row_count"] == 0
    assert tables[1]["style"] == ""
    assert tables[1]["show_row_stripes"] is False

    read_no_formulas = await office._excel_read({"path": str(path), "include_formulas": False})
    assert read_no_formulas["ok"] is True
    assert [table["name"] for table in read_no_formulas["sheets"][0]["tables"]] == ["SalesTable", "Table1"]
    assert read_no_formulas["sheets"][0]["tables"][0]["style"] == "TableStyleMedium9"

    styled = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_style",
                    "sheet": "Sheet1",
                    "name": "SalesTable",
                    "style": "TableStyleDark11",
                    "show_row_stripes": False,
                    "show_last_column": True,
                },
                {
                    "op": "set_table_style",
                    "name": "Table1",
                    "style": "TableStyleLight1",
                    "show_column_stripes": True,
                },
            ],
        }
    )
    assert styled["ok"] is True, styled
    wb = load_workbook(str(path))
    ws = wb["Sheet1"]
    sales_style = ws.tables["SalesTable"].tableStyleInfo
    assert sales_style.name == "TableStyleDark11"
    assert sales_style.showRowStripes is False
    assert sales_style.showLastColumn is True
    assert sales_style.showFirstColumn is True
    assert sales_style.showColumnStripes is False
    first_style = ws.tables["Table1"].tableStyleInfo
    assert first_style.name == "TableStyleLight1"
    assert first_style.showColumnStripes is True
    assert first_style.showRowStripes is False
    wb.close()

    flags_only = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_table_style", "name": "SalesTable", "show_column_stripes": True},
            ],
        }
    )
    assert flags_only["ok"] is True, flags_only
    wb = load_workbook(str(path))
    sales_style = wb["Sheet1"].tables["SalesTable"].tableStyleInfo
    assert sales_style.name == "TableStyleDark11"
    assert sales_style.showColumnStripes is True
    assert sales_style.showRowStripes is False
    wb.close()

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_table_style", "name": "Table1", "style": "none"}],
        }
    )
    assert cleared["ok"] is True, cleared
    wb = load_workbook(str(path))
    assert wb["Sheet1"].tables["Table1"].tableStyleInfo is None
    wb.close()

    deleted = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "delete_table", "sheet": "Sheet1", "name": "Table1"}]}
    )
    assert deleted["ok"] is True, deleted
    read_after_delete = await office._excel_read({"path": str(path)})
    assert [table["name"] for table in read_after_delete["sheets"][0]["tables"]] == ["SalesTable"]

    default_named = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "create_table", "sheet": "Sheet1", "range": "H1:I2"},
            ],
        }
    )
    assert default_named["ok"] is True, default_named
    wb = load_workbook(str(path))
    assert "Table1" in wb["Sheet1"].tables
    assert "Table2" not in wb["Sheet1"].tables
    wb.close()

    second_default = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "delete_table", "name": "SalesTable"},
                {"op": "create_table", "sheet": "Sheet1", "range": "A1:C3"},
            ],
        }
    )
    assert second_default["ok"] is True, second_default
    wb = load_workbook(str(path))
    assert set(wb["Sheet1"].tables.keys()) == {"Table1", "Table2"}
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_table_style", "name": "Table1", "style": "TableStyleLight2"},
                {"op": "create_table", "sheet": "Sheet1", "range": "B2:D4", "name": "OverlapTable"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "TABLE_EXISTS"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "create_table", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "A1:C1"}, "INVALID_INPUT"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "C3:A1"}, "INVALID_RANGE"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "bad"}, "INVALID_RANGE"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "G5:I6"}, "INVALID_RANGE"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "J1:K2"}, "INVALID_RANGE"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "M1:N2"}, "INVALID_RANGE"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "B2:D4", "name": "Overlap2"}, "TABLE_EXISTS"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "A1:C3", "name": "table1"}, "TABLE_EXISTS"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "O1:P2", "name": "1bad"}, "INVALID_INPUT"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "O1:P2", "name": "A1"}, "INVALID_INPUT"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "O1:P2", "name": "bad name"}, "INVALID_INPUT"),
        ({"op": "create_table", "sheet": "Sheet1", "range": "O1:P2", "name": "x" * 65}, "INVALID_INPUT"),
        (
            {"op": "create_table", "sheet": "Sheet1", "range": "O1:P2", "style": "TableStyleSuper1"},
            "INVALID_INPUT",
        ),
        (
            {"op": "create_table", "sheet": "Sheet1", "range": "O1:P2", "show_row_stripes": "yes"},
            "INVALID_INPUT",
        ),
        ({"op": "delete_table", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "delete_table", "name": "NoSuchTable"}, "TABLE_NOT_FOUND"),
        ({"op": "delete_table", "sheet": "Sheet1", "name": "NoSuchTable"}, "TABLE_NOT_FOUND"),
        ({"op": "set_table_style", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "set_table_style", "name": "NoSuchTable", "style": "TableStyleLight1"}, "TABLE_NOT_FOUND"),
        ({"op": "set_table_style", "name": "Table1"}, "INVALID_INPUT"),
        ({"op": "set_table_style", "name": "Table1", "style": "TableStyleSuper1"}, "INVALID_INPUT"),
        (
            {"op": "set_table_style", "name": "Table1", "style": "none", "show_row_stripes": True},
            "INVALID_INPUT",
        ),
        ({"op": "set_table_style", "name": "Table1", "show_row_stripes": "yes"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_chart_management_and_read(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "excel-chart-manage.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [["月份", "收入", "成本"], ["一月", 120, 70], ["二月", 150, 80]],
        }
    )
    assert written["ok"] is True, written

    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_range", "sheet": "Sheet1", "range": "A5:B7", "values": [["品类", "占比"], ["课程", 60], ["资料", 40]]},
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "column",
                    "range": "A1:C3",
                    "title": "季度对比",
                    "legend": True,
                    "anchor": "E2",
                    "width": 15,
                    "height": 9,
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "pie",
                    "range": "A5:B7",
                    "title": "品类构成",
                    "legend": False,
                    "anchor": "E20",
                    "width": 8,
                    "height": 8,
                },
            ],
        }
    )
    assert added["ok"] is True, added
    assert added["applied"] == 3

    read = await office._excel_read({"path": str(path)})
    assert read["ok"] is True, read
    charts = read["sheets"][0]["charts"]
    assert len(charts) == 2
    first_chart = charts[0]
    assert first_chart["index"] == 0
    assert first_chart["chart_type"] == "column"
    assert first_chart["title"] == "季度对比"
    assert first_chart["legend"] is True
    assert first_chart["legend_position"] == "r"
    assert first_chart["anchor"] == "E2"
    assert first_chart["width_cm"] == 15.0
    assert first_chart["height_cm"] == 9.0
    assert len(first_chart["series"]) == 2
    assert "B1" in first_chart["series"][0]["name_ref"]
    assert "$B$2" in first_chart["series"][0]["values_ref"]
    assert "$B$3" in first_chart["series"][0]["values_ref"]
    assert "$A$2" in first_chart["series"][0]["categories_ref"]
    assert "$A$3" in first_chart["series"][0]["categories_ref"]
    assert "C1" in first_chart["series"][1]["name_ref"]
    second_chart = charts[1]
    assert second_chart["index"] == 1
    assert second_chart["chart_type"] == "pie"
    assert second_chart["title"] == "品类构成"
    assert second_chart["legend"] is False
    assert second_chart["legend_position"] == ""
    assert second_chart["anchor"] == "E20"
    assert len(second_chart["series"]) == 1
    assert "B5" in second_chart["series"][0]["name_ref"]

    read_no_formulas = await office._excel_read({"path": str(path), "include_formulas": False})
    assert read_no_formulas["ok"] is True
    assert [chart["chart_type"] for chart in read_no_formulas["sheets"][0]["charts"]] == ["column", "pie"]

    updated = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_title", "sheet": "Sheet1", "index": 0, "title": "更新后的标题"},
                {"op": "set_chart_legend", "sheet": "Sheet1", "index": 0, "legend": True, "position": "bottom"},
                {"op": "set_chart_legend", "sheet": "Sheet1", "index": 1, "legend": True, "position": "corner"},
            ],
        }
    )
    assert updated["ok"] is True, updated
    assert updated["applied"] == 3
    wb = load_workbook(str(path))
    ws = wb["Sheet1"]
    assert len(ws._charts) == 2
    assert ws._charts[0].legend.legendPos == "b"
    assert ws._charts[1].legend.legendPos == "tr"
    wb.close()
    read_updated = await office._excel_read({"path": str(path)})
    updated_charts = read_updated["sheets"][0]["charts"]
    assert updated_charts[0]["title"] == "更新后的标题"
    assert updated_charts[0]["legend"] is True
    assert updated_charts[0]["legend_position"] == "b"
    assert updated_charts[1]["legend"] is True
    assert updated_charts[1]["legend_position"] == "tr"

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_title", "sheet": "Sheet1", "index": 0, "title": ""},
                {"op": "set_chart_legend", "sheet": "Sheet1", "index": 0, "legend": False},
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    wb = load_workbook(str(path))
    ws = wb["Sheet1"]
    assert ws._charts[0].title is None
    assert ws._charts[0].legend is None
    wb.close()
    read_cleared = await office._excel_read({"path": str(path)})
    assert read_cleared["sheets"][0]["charts"][0]["title"] == ""
    assert read_cleared["sheets"][0]["charts"][0]["legend"] is False
    assert read_cleared["sheets"][0]["charts"][0]["legend_position"] == ""

    legend_restored = await office._excel_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_chart_legend", "sheet": "Sheet1", "index": 0, "legend": True}],
        }
    )
    assert legend_restored["ok"] is True, legend_restored
    read_restored = await office._excel_read({"path": str(path)})
    assert read_restored["sheets"][0]["charts"][0]["legend"] is True
    assert read_restored["sheets"][0]["charts"][0]["legend_position"] == "r"

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_title", "sheet": "Sheet1", "index": 0, "title": "临时标题"},
                {"op": "delete_chart", "sheet": "Sheet1", "index": 99},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "delete_chart", "sheet": "Sheet1"}, "INVALID_INPUT"),
        ({"op": "delete_chart", "sheet": "Sheet1", "index": "x"}, "INVALID_INPUT"),
        ({"op": "delete_chart", "sheet": "Sheet1", "index": True}, "INVALID_INPUT"),
        ({"op": "delete_chart", "sheet": "Sheet1", "index": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_chart", "sheet": "Sheet1", "index": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_chart", "sheet": "Missing", "index": 0}, "SHEET_NOT_FOUND"),
        ({"op": "set_chart_title", "sheet": "Sheet1", "index": 0}, "INVALID_INPUT"),
        ({"op": "set_chart_title", "sheet": "Sheet1", "index": 0, "title": "题" * 201}, "INVALID_INPUT"),
        ({"op": "set_chart_title", "sheet": "Sheet1", "index": 99, "title": "标题"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_legend", "sheet": "Sheet1", "index": 0}, "INVALID_INPUT"),
        ({"op": "set_chart_legend", "sheet": "Sheet1", "index": 0, "legend": "yes"}, "INVALID_INPUT"),
        (
            {"op": "set_chart_legend", "sheet": "Sheet1", "index": 0, "legend": True, "position": "diagonal"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_legend", "sheet": "Sheet1", "index": 0, "legend": False, "position": "bottom"},
            "INVALID_INPUT",
        ),
        ({"op": "set_chart_legend", "sheet": "Sheet1", "index": 99, "legend": True}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_legend", "sheet": "Missing", "index": 0, "legend": True}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before

    deleted = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "delete_chart", "sheet": "Sheet1", "index": 1}]}
    )
    assert deleted["ok"] is True, deleted
    read_after_delete = await office._excel_read({"path": str(path)})
    assert len(read_after_delete["sheets"][0]["charts"]) == 1
    assert read_after_delete["sheets"][0]["charts"][0]["chart_type"] == "column"
    assert read_after_delete["sheets"][0]["charts"][0]["anchor"] == "E2"

    deleted_last = await office._excel_edit(
        {"path": str(path), "operations": [{"op": "delete_chart", "sheet": "Sheet1", "index": 0}]}
    )
    assert deleted_last["ok"] is True, deleted_last
    read_empty = await office._excel_read({"path": str(path)})
    assert read_empty["sheets"][0]["charts"] == []
    wb = load_workbook(str(path))
    assert len(wb["Sheet1"]._charts) == 0
    wb.close()


@pytest.mark.asyncio
async def test_excel_chart_series_color(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "excel-chart-series-color.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [["月份", "收入", "成本"], ["一月", 120, 70], ["二月", 150, 80]],
        }
    )
    assert written["ok"] is True, written
    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "column",
                    "range": "A1:C3",
                    "anchor": "E2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "line",
                    "range": "A1:C3",
                    "anchor": "E20",
                },
            ],
        }
    )
    assert added["ok"] is True, added
    initial = await office._excel_read({"path": str(path)})
    initial_charts = initial["sheets"][0]["charts"]
    assert [series["color"] for series in initial_charts[0]["series"]] == ["", ""]
    assert [series["color"] for series in initial_charts[1]["series"]] == ["", ""]

    colored = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": 0, "color": "ff0000"},
                {"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": 1, "color": "#00aa00"},
                {"op": "set_chart_series_color", "sheet": "Sheet1", "index": 1, "series": 0, "color": "0000ff"},
                {"op": "set_chart_series_color", "sheet": "Sheet1", "index": 1, "series": 1, "color": "123456"},
            ],
        }
    )
    assert colored["ok"] is True, colored
    assert colored["applied"] == 4
    read_colored = await office._excel_read({"path": str(path)})
    colored_charts = read_colored["sheets"][0]["charts"]
    assert [series["color"] for series in colored_charts[0]["series"]] == ["FF0000", "00AA00"]
    assert [series["color"] for series in colored_charts[1]["series"]] == ["0000FF", "123456"]

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_series_color",
                    "sheet": "Sheet1",
                    "index": 0,
                    "series": 0,
                    "color": "none",
                },
                {
                    "op": "set_chart_series_color",
                    "sheet": "Sheet1",
                    "index": 1,
                    "series": 1,
                    "color": "",
                },
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._excel_read({"path": str(path)})
    cleared_charts = read_cleared["sheets"][0]["charts"]
    assert [series["color"] for series in cleared_charts[0]["series"]] == ["", "00AA00"]
    assert [series["color"] for series in cleared_charts[1]["series"]] == ["0000FF", ""]
    wb = load_workbook(str(path))
    charts = wb["Sheet1"]._charts
    assert charts[0].series[0].graphicalProperties.solidFill is None
    assert charts[1].series[1].graphicalProperties.line.solidFill is None
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": 0, "color": "111111"},
                {"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": 99, "color": "222222"},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "color": "FF0000"}, "INVALID_INPUT"),
        ({"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": True, "color": "FF0000"}, "INVALID_INPUT"),
        ({"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": "x", "color": "FF0000"}, "INVALID_INPUT"),
        ({"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": -1, "color": "FF0000"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": 2, "color": "FF0000"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": 0}, "INVALID_INPUT"),
        ({"op": "set_chart_series_color", "sheet": "Sheet1", "index": 0, "series": 0, "color": "red"}, "INVALID_INPUT"),
        ({"op": "set_chart_series_color", "sheet": "Sheet1", "index": 99, "series": 0, "color": "FF0000"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_series_color", "sheet": "Missing", "index": 0, "series": 0, "color": "FF0000"}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_chart_point_color(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "excel-chart-point-color.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "收入", "成本"],
                ["一月", 120, 70],
                ["二月", 150, 80],
                ["三月", 90, 60],
            ],
        }
    )
    assert written["ok"] is True, written
    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "column",
                    "range": "A1:C4",
                    "anchor": "E2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "pie",
                    "range": "A1:B4",
                    "anchor": "E20",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "line",
                    "range": "A1:C4",
                    "anchor": "E38",
                },
            ],
        }
    )
    assert added["ok"] is True, added

    initial = await office._excel_read({"path": str(path)})
    charts = initial["sheets"][0]["charts"]
    column = next(item for item in charts if item["chart_type"] == "column")
    pie = next(item for item in charts if item["chart_type"] == "pie")
    line = next(item for item in charts if item["chart_type"] == "line")
    assert [s["point_colors"] for s in column["series"]] == [[], []]
    assert pie["series"][0]["point_colors"] == []
    assert line["series"][0]["point_colors"] == []

    colored = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_point_color",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "series": 0,
                    "point": 0,
                    "color": "#ff0000",
                },
                {
                    "op": "set_chart_point_color",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "series": 0,
                    "point": 2,
                    "color": "0000ff",
                },
                {
                    "op": "set_chart_point_color",
                    "sheet": "Sheet1",
                    "index": pie["index"],
                    "series": 0,
                    "point": 1,
                    "color": "00ff00",
                },
            ],
        }
    )
    assert colored["ok"] is True, colored
    assert colored["applied"] == 3

    read_colored = await office._excel_read({"path": str(path)})
    colored_charts = read_colored["sheets"][0]["charts"]
    column_colored = next(item for item in colored_charts if item["chart_type"] == "column")
    pie_colored = next(item for item in colored_charts if item["chart_type"] == "pie")
    assert column_colored["series"][0]["point_colors"] == ["FF0000", "", "0000FF"]
    assert column_colored["series"][1]["point_colors"] == []
    assert pie_colored["series"][0]["point_colors"] == ["", "00FF00", ""]

    wb = load_workbook(str(path))
    chart_objs = wb["Sheet1"]._charts
    column_series = chart_objs[column["index"]].series[0]
    column_points = {dp.idx: dp for dp in column_series.dPt}
    assert column_points[0].spPr.solidFill.srgbClr == "FF0000"
    assert column_points[2].spPr.solidFill.srgbClr == "0000FF"
    pie_series = chart_objs[pie["index"]].series[0]
    pie_points = {dp.idx: dp for dp in pie_series.dPt}
    assert pie_points[1].spPr.solidFill.srgbClr == "00FF00"
    wb.close()

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_point_color",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "series": 0,
                    "point": 0,
                    "color": "none",
                },
                {
                    "op": "set_chart_point_color",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "series": 0,
                    "point": 2,
                    "color": "",
                },
                {
                    "op": "set_chart_point_color",
                    "sheet": "Sheet1",
                    "index": pie["index"],
                    "series": 0,
                    "point": 1,
                    "color": "none",
                },
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._excel_read({"path": str(path)})
    cleared_charts = read_cleared["sheets"][0]["charts"]
    column_cleared = next(item for item in cleared_charts if item["chart_type"] == "column")
    pie_cleared = next(item for item in cleared_charts if item["chart_type"] == "pie")
    assert column_cleared["series"][0]["point_colors"] == []
    assert pie_cleared["series"][0]["point_colors"] == []

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_point_color",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "series": 0,
                    "point": 0,
                    "color": "ABCDEF",
                },
                {
                    "op": "set_chart_point_color",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "series": 0,
                    "point": 9,
                    "color": "FFFFFF",
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        (
            {
                "op": "set_chart_point_color",
                "sheet": "Sheet1",
                "index": line["index"],
                "series": 0,
                "point": 0,
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "sheet": "Sheet1",
                "index": column["index"],
                "series": 0,
                "point": 0,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "sheet": "Sheet1",
                "index": column["index"],
                "series": True,
                "point": 0,
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "sheet": "Sheet1",
                "index": column["index"],
                "series": 0,
                "point": "0",
                "color": "FF0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "sheet": "Sheet1",
                "index": column["index"],
                "series": 0,
                "point": -1,
                "color": "FF0000",
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_chart_point_color",
                "sheet": "Sheet1",
                "index": column["index"],
                "series": 2,
                "point": 0,
                "color": "FF0000",
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_chart_point_color",
                "sheet": "Sheet1",
                "index": column["index"],
                "series": 0,
                "point": 0,
                "color": "GG0000",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_point_color",
                "sheet": "Sheet1",
                "index": 99,
                "series": 0,
                "point": 0,
                "color": "FF0000",
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_chart_point_color",
                "sheet": "Missing",
                "index": 0,
                "series": 0,
                "point": 0,
                "color": "FF0000",
            },
            "SHEET_NOT_FOUND",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_chart_number_format(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "excel-chart-number-format.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "收入"],
                ["一月", 0.35],
                ["二月", 0.42],
                ["三月", 0.28],
            ],
        }
    )
    assert written["ok"] is True, written
    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "column",
                    "range": "A1:B4",
                    "anchor": "E2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "pie",
                    "range": "A1:B4",
                    "anchor": "E20",
                },
            ],
        }
    )
    assert added["ok"] is True, added

    initial = await office._excel_read({"path": str(path)})
    charts = initial["sheets"][0]["charts"]
    column = next(item for item in charts if item["chart_type"] == "column")
    pie = next(item for item in charts if item["chart_type"] == "pie")
    assert column["axis_number_format"] == ""
    assert column["data_labels_number_format"] == ""
    assert pie["axis_number_format"] == ""
    assert pie["data_labels_number_format"] == ""

    labels_on = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_data_labels",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "show": True,
                    "show_value": True,
                }
            ],
        }
    )
    assert labels_on["ok"] is True, labels_on

    formatted = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_number_format",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "axis_format": "#,##0.00",
                    "data_labels_format": "0.0%",
                }
            ],
        }
    )
    assert formatted["ok"] is True, formatted
    read_formatted = await office._excel_read({"path": str(path)})
    column_formatted = next(
        item for item in read_formatted["sheets"][0]["charts"] if item["chart_type"] == "column"
    )
    assert column_formatted["axis_number_format"] == "#,##0.00"
    assert column_formatted["data_labels_number_format"] == "0.0%"
    wb = load_workbook(str(path))
    chart_obj = wb["Sheet1"]._charts[column["index"]]
    assert chart_obj.y_axis.numFmt.formatCode == "#,##0.00"
    assert chart_obj.dLbls.numFmt == "0.0%"
    assert chart_obj.dLbls.showVal is True
    wb.close()

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_number_format",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "axis_format": "general",
                    "data_labels_format": "",
                }
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._excel_read({"path": str(path)})
    column_cleared = next(
        item for item in read_cleared["sheets"][0]["charts"] if item["chart_type"] == "column"
    )
    assert column_cleared["axis_number_format"] == ""
    assert column_cleared["data_labels_number_format"] == ""

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_number_format",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "axis_format": "0.00",
                },
                {
                    "op": "set_chart_number_format",
                    "sheet": "Sheet1",
                    "index": pie["index"],
                    "data_labels_format": "0.0%",
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        (
            {
                "op": "set_chart_number_format",
                "sheet": "Sheet1",
                "index": pie["index"],
                "axis_format": "0.0%",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "sheet": "Sheet1",
                "index": pie["index"],
                "data_labels_format": "0.0%",
            },
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_number_format", "sheet": "Sheet1", "index": column["index"]},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "sheet": "Sheet1",
                "index": column["index"],
                "axis_format": "#,##0",
                "extra": 1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "sheet": "Sheet1",
                "index": column["index"],
                "axis_format": 123,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "sheet": "Sheet1",
                "index": column["index"],
                "axis_format": "0" * 129,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "sheet": "Sheet1",
                "index": column["index"],
                "axis_format": "0\n0",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_number_format",
                "sheet": "Sheet1",
                "index": 99,
                "axis_format": "0.0%",
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_chart_number_format",
                "sheet": "Missing",
                "index": 0,
                "axis_format": "0.0%",
            },
            "SHEET_NOT_FOUND",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_chart_value_axis(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "excel-chart-value-axis.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "收入", "成本"],
                ["一月", 120, 70],
                ["二月", 150, 80],
                ["三月", 90, 60],
            ],
        }
    )
    assert written["ok"] is True, written
    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "column",
                    "range": "A1:C4",
                    "anchor": "E2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "pie",
                    "range": "A1:B4",
                    "anchor": "E20",
                },
            ],
        }
    )
    assert added["ok"] is True, added

    initial = await office._excel_read({"path": str(path)})
    charts = initial["sheets"][0]["charts"]
    column = next(item for item in charts if item["chart_type"] == "column")
    pie = next(item for item in charts if item["chart_type"] == "pie")
    assert column["value_axis"] == {
        "min": None,
        "max": None,
        "major_unit": None,
        "gridlines": True,
    }
    assert pie["value_axis"] == {
        "min": None,
        "max": None,
        "major_unit": None,
        "gridlines": False,
    }

    configured = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_value_axis",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "min": 0,
                    "max": 200,
                    "major_unit": 50,
                    "gridlines": False,
                }
            ],
        }
    )
    assert configured["ok"] is True, configured
    read_configured = await office._excel_read({"path": str(path)})
    column_configured = next(
        item for item in read_configured["sheets"][0]["charts"] if item["chart_type"] == "column"
    )
    assert column_configured["value_axis"] == {
        "min": 0.0,
        "max": 200.0,
        "major_unit": 50.0,
        "gridlines": False,
    }
    wb = load_workbook(str(path))
    axis = wb["Sheet1"]._charts[column["index"]].y_axis
    assert axis.scaling.min == 0
    assert axis.scaling.max == 200
    assert axis.majorUnit == 50
    assert axis.majorGridlines is None
    wb.close()

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_value_axis",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "min": "auto",
                    "max": None,
                    "major_unit": "",
                    "gridlines": True,
                }
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._excel_read({"path": str(path)})
    column_cleared = next(
        item for item in read_cleared["sheets"][0]["charts"] if item["chart_type"] == "column"
    )
    assert column_cleared["value_axis"] == {
        "min": None,
        "max": None,
        "major_unit": None,
        "gridlines": True,
    }

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_value_axis",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "min": 0,
                },
                {
                    "op": "set_chart_value_axis",
                    "sheet": "Sheet1",
                    "index": column["index"],
                    "min": 10,
                    "max": 5,
                },
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before

    bad_cases = [
        (
            {
                "op": "set_chart_value_axis",
                "sheet": "Sheet1",
                "index": pie["index"],
                "min": 0,
            },
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_value_axis", "sheet": "Sheet1", "index": column["index"]},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "sheet": "Sheet1",
                "index": column["index"],
                "min": 0,
                "extra": 1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "sheet": "Sheet1",
                "index": column["index"],
                "min": 10,
                "max": 10,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "sheet": "Sheet1",
                "index": column["index"],
                "major_unit": 0,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "sheet": "Sheet1",
                "index": column["index"],
                "min": "abc",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "sheet": "Sheet1",
                "index": column["index"],
                "min": True,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "sheet": "Sheet1",
                "index": column["index"],
                "gridlines": "yes",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "sheet": "Sheet1",
                "index": 99,
                "min": 0,
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_chart_value_axis",
                "sheet": "Missing",
                "index": 0,
                "min": 0,
            },
            "SHEET_NOT_FOUND",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_chart_position_axes_and_data_labels(office_dir: Path):
    from openpyxl import load_workbook

    path = office_dir / "excel-chart-position-labels.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [["月份", "收入"], ["一月", 120], ["二月", 150]],
        }
    )
    assert written["ok"] is True, written

    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "column",
                    "range": "A1:B3",
                    "title": "月度收入",
                    "anchor": "E2",
                    "width": 15,
                    "height": 9,
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "pie",
                    "range": "A1:B3",
                    "title": "收入构成",
                    "anchor": "E20",
                    "width": 8,
                    "height": 8,
                },
            ],
        }
    )
    assert added["ok"] is True, added
    assert added["applied"] == 2

    initial = await office._excel_read({"path": str(path)})
    initial_charts = initial["sheets"][0]["charts"]
    assert initial_charts[0]["x_title"] == ""
    assert initial_charts[0]["y_title"] == ""
    assert initial_charts[0]["data_labels"]["enabled"] is False
    assert initial_charts[0]["data_labels"]["position"] == ""
    assert initial_charts[1]["data_labels"]["enabled"] is False

    updated = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_axis_titles", "sheet": "Sheet1", "index": 0, "x_title": "月份", "y_title": "收入（元）"},
                {
                    "op": "set_chart_data_labels",
                    "sheet": "Sheet1",
                    "index": 0,
                    "show": True,
                    "show_value": True,
                    "position": "outside_end",
                },
                {"op": "set_chart_position", "sheet": "Sheet1", "index": 0, "anchor": "B10", "width": 18, "height": 11},
                {
                    "op": "set_chart_data_labels",
                    "sheet": "Sheet1",
                    "index": 1,
                    "show": True,
                    "show_category_name": True,
                    "show_percent": True,
                    "position": "center",
                },
                {"op": "set_chart_position", "sheet": "Sheet1", "index": 1, "anchor": "H2"},
            ],
        }
    )
    assert updated["ok"] is True, updated
    assert updated["applied"] == 5

    read_updated = await office._excel_read({"path": str(path)})
    charts = read_updated["sheets"][0]["charts"]
    first = charts[0]
    assert first["anchor"] == "B10"
    assert first["width_cm"] == 18.0
    assert first["height_cm"] == 11.0
    assert first["x_title"] == "月份"
    assert first["y_title"] == "收入（元）"
    assert first["data_labels"]["enabled"] is True
    assert first["data_labels"]["show_value"] is True
    assert first["data_labels"]["show_category_name"] is False
    assert first["data_labels"]["position"] == "outEnd"
    second = charts[1]
    assert second["anchor"] == "H2"
    assert second["width_cm"] == 8.0
    assert second["height_cm"] == 8.0
    assert second["data_labels"]["enabled"] is True
    assert second["data_labels"]["show_category_name"] is True
    assert second["data_labels"]["show_percent"] is True
    assert second["data_labels"]["show_value"] is False
    assert second["data_labels"]["position"] == "ctr"

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_axis_titles", "sheet": "Sheet1", "index": 0, "x_title": "", "y_title": ""},
                {"op": "set_chart_data_labels", "sheet": "Sheet1", "index": 0, "show": False},
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._excel_read({"path": str(path)})
    first_cleared = read_cleared["sheets"][0]["charts"][0]
    assert first_cleared["x_title"] == ""
    assert first_cleared["y_title"] == ""
    assert first_cleared["data_labels"]["enabled"] is False
    wb = load_workbook(str(path))
    assert wb["Sheet1"]._charts[0].dLbls is None
    wb.close()

    before = path.read_bytes()
    failed = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_position", "sheet": "Sheet1", "index": 0, "anchor": "C3"},
                {"op": "set_chart_position", "sheet": "Sheet1", "index": 99, "width": 10},
            ],
        }
    )
    assert failed["ok"] is False and failed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before

    bad_cases = [
        ({"op": "set_chart_position", "sheet": "Sheet1", "index": 0}, "INVALID_INPUT"),
        ({"op": "set_chart_position", "sheet": "Sheet1", "index": 0, "width": True}, "INVALID_INPUT"),
        ({"op": "set_chart_position", "sheet": "Sheet1", "index": 0, "width": "wide"}, "INVALID_INPUT"),
        ({"op": "set_chart_position", "sheet": "Sheet1", "index": 0, "width": 1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_position", "sheet": "Sheet1", "index": 0, "height": 61}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_position", "sheet": "Sheet1", "index": 0, "anchor": "bad"}, "INVALID_INPUT"),
        ({"op": "set_chart_position", "sheet": "Sheet1", "index": 0, "anchor": ""}, "INVALID_INPUT"),
        ({"op": "set_chart_axis_titles", "sheet": "Sheet1", "index": 0}, "INVALID_INPUT"),
        ({"op": "set_chart_axis_titles", "sheet": "Sheet1", "index": 0, "x_title": "轴" * 201}, "INVALID_INPUT"),
        ({"op": "set_chart_axis_titles", "sheet": "Sheet1", "index": 1, "x_title": "饼图无轴"}, "INVALID_INPUT"),
        ({"op": "set_chart_axis_titles", "sheet": "Sheet1", "index": 99, "x_title": "越界"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_data_labels", "sheet": "Sheet1", "index": 0}, "INVALID_INPUT"),
        ({"op": "set_chart_data_labels", "sheet": "Sheet1", "index": 0, "show": "yes"}, "INVALID_INPUT"),
        (
            {"op": "set_chart_data_labels", "sheet": "Sheet1", "index": 0, "show": True, "show_value": "yes"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_data_labels", "sheet": "Sheet1", "index": 0, "show": True, "position": "diagonal"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_data_labels", "sheet": "Sheet1", "index": 0, "show": False, "position": "center"},
            "INVALID_INPUT",
        ),
        ({"op": "set_chart_data_labels", "sheet": "Sheet1", "index": 99, "show": True}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_picture_crop_read_and_edit(office_dir: Path):
    from PIL import Image
    from pptx import Presentation
    from pptx.util import Inches

    image_path = office_dir / "crop-source.png"
    Image.new("RGB", (320, 180), (31, 78, 121)).save(image_path)
    path = office_dir / "picture-crop.pptx"
    prs = Presentation()
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide.shapes.add_picture(str(image_path), Inches(1), Inches(1), Inches(3))
    textbox = slide.shapes.add_textbox(Inches(5), Inches(1), Inches(2), Inches(0.6))
    textbox.text_frame.text = "非图片"
    prs.save(str(path))
    del prs

    read_initial = await office._ppt_read({"path": str(path)})
    assert read_initial["ok"] is True, read_initial
    picture_initial = read_initial["slides"][0]["shapes"][0]
    assert picture_initial["kind"] == "picture"
    assert picture_initial["crop"] == {"left": 0.0, "right": 0.0, "top": 0.0, "bottom": 0.0}
    assert picture_initial["image_width_px"] == 320
    assert picture_initial["image_height_px"] == 180
    assert picture_initial["image_format"] == "png"

    cropped = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_picture_crop",
                    "slide": 0,
                    "shape": 0,
                    "crop": {"left": 10, "right": 5, "top": 2, "bottom": 3},
                }
            ],
        }
    )
    assert cropped["ok"] is True, cropped
    assert cropped["applied"] == 1
    read_after = await office._ppt_read({"path": str(path)})
    assert read_after["slides"][0]["shapes"][0]["crop"] == {
        "left": 10.0,
        "right": 5.0,
        "top": 2.0,
        "bottom": 3.0,
    }
    reloaded = Presentation(str(path))
    raw_picture = reloaded.slides[0].shapes[0]
    assert float(raw_picture.crop_left) == pytest.approx(0.10, abs=1e-6)
    assert float(raw_picture.crop_right) == pytest.approx(0.05, abs=1e-6)
    assert float(raw_picture.crop_top) == pytest.approx(0.02, abs=1e-6)
    assert float(raw_picture.crop_bottom) == pytest.approx(0.03, abs=1e-6)
    del reloaded

    partial = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {"left": 20}}],
        }
    )
    assert partial["ok"] is True, partial
    read_partial = await office._ppt_read({"path": str(path)})
    assert read_partial["slides"][0]["shapes"][0]["crop"] == {
        "left": 20.0,
        "right": 5.0,
        "top": 2.0,
        "bottom": 3.0,
    }

    reset = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_picture_crop",
                    "slide": 0,
                    "shape": 0,
                    "crop": {"left": 0, "right": 0, "top": 0, "bottom": 0},
                }
            ],
        }
    )
    assert reset["ok"] is True, reset
    read_reset = await office._ppt_read({"path": str(path)})
    assert read_reset["slides"][0]["shapes"][0]["crop"] == {
        "left": 0.0,
        "right": 0.0,
        "top": 0.0,
        "bottom": 0.0,
    }

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_picture_crop", "slide": 0, "shape": 0}, "INVALID_INPUT"),
        ({"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": "left"}, "INVALID_INPUT"),
        ({"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": []}, "INVALID_INPUT"),
        ({"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {}}, "INVALID_INPUT"),
        (
            {"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {"center": 10}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {"left": True}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {"left": "abc"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {"left": -1}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {"right": 100}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {"left": 95, "right": 10}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {"top": 60, "bottom": 40}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_picture_crop", "slide": 0, "shape": 1, "crop": {"left": 10}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_picture_crop", "slide": 0, "shape": 0, "crop": {"left": 10}, "left": 20},
            "INVALID_INPUT",
        ),
        ({"op": "set_picture_crop", "slide": 1, "shape": 0, "crop": {"left": 10}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_picture_crop", "slide": 0, "shape": 2, "crop": {"left": 10}}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_even_page_header_footer(office_dir: Path):
    from docx import Document

    path = office_dir / "even-page-header-footer.docx"
    created = await office._word_create(
        {"path": str(path), "title": "奇偶页页眉页脚", "blocks": [{"type": "paragraph", "text": "正文内容"}]}
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["odd_and_even_pages"] is False
    assert initial["sections"][0]["even_page_header_text"] == ""
    assert initial["sections"][0]["even_page_footer_text"] == ""

    auto_enabled = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_page_setup",
                    "even_page_header_text": "偶数页页眉",
                    "even_page_footer_text": "偶数页页脚 {page}",
                }
            ],
        }
    )
    assert auto_enabled["ok"] is True, auto_enabled
    after = await office._word_read({"path": str(path)})
    assert after["odd_and_even_pages"] is True
    assert after["sections"][0]["even_page_header_text"] == "偶数页页眉"
    assert after["sections"][0]["even_page_footer_text"] == "偶数页页脚 {page}"
    raw_doc = Document(str(path))
    assert raw_doc.settings.odd_and_even_pages_header_footer is True
    assert raw_doc.sections[0].even_page_header.paragraphs[0].text == "偶数页页眉"
    assert "PAGE" in raw_doc.sections[0].even_page_footer._element.xml
    del raw_doc

    partial = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_page_setup", "even_page_footer_text": "新偶数页脚"}]}
    )
    assert partial["ok"] is True, partial
    after_partial = await office._word_read({"path": str(path)})
    assert after_partial["odd_and_even_pages"] is True
    assert after_partial["sections"][0]["even_page_header_text"] == "偶数页页眉"
    assert after_partial["sections"][0]["even_page_footer_text"] == "新偶数页脚"

    disabled = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_page_setup", "odd_and_even_pages": False}]}
    )
    assert disabled["ok"] is True, disabled
    after_disabled = await office._word_read({"path": str(path)})
    assert after_disabled["odd_and_even_pages"] is False
    assert after_disabled["sections"][0]["even_page_header_text"] == ""
    assert after_disabled["sections"][0]["even_page_footer_text"] == ""

    reenabled = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_page_setup", "odd_and_even_pages": True}]}
    )
    assert reenabled["ok"] is True, reenabled
    after_reenabled = await office._word_read({"path": str(path)})
    assert after_reenabled["odd_and_even_pages"] is True
    assert after_reenabled["sections"][0]["even_page_header_text"] == "偶数页页眉"
    assert after_reenabled["sections"][0]["even_page_footer_text"] == "新偶数页脚"

    two_path = office_dir / "even-page-two-sections.docx"
    two_doc = Document()
    two_doc.add_paragraph("第一节")
    two_doc.add_section()
    two_doc.add_paragraph("第二节")
    two_doc.save(str(two_path))
    del two_doc
    scoped = await office._word_edit(
        {
            "path": str(two_path),
            "operations": [
                {"op": "set_page_setup", "section": 1, "even_page_header_text": "第一节偶数页眉"},
                {"op": "set_page_setup", "section": 2, "even_page_header_text": "第二节偶数页眉"},
            ],
        }
    )
    assert scoped["ok"] is True, scoped
    read_two = await office._word_read({"path": str(two_path)})
    assert read_two["odd_and_even_pages"] is True
    assert read_two["sections"][0]["even_page_header_text"] == "第一节偶数页眉"
    assert read_two["sections"][1]["even_page_header_text"] == "第二节偶数页眉"
    raw_doc = Document(str(two_path))
    assert raw_doc.sections[0].even_page_header.paragraphs[0].text == "第一节偶数页眉"
    assert raw_doc.sections[1].even_page_header.paragraphs[0].text == "第二节偶数页眉"
    assert raw_doc.sections[1].even_page_header.is_linked_to_previous is False
    del raw_doc

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_page_setup", "odd_and_even_pages": "yes"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "even_page_header_text": "长" * 501}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "even_page_footer_text": "长" * 501}, "INVALID_INPUT"),
        (
            {"op": "set_page_setup", "odd_and_even_pages": False, "even_page_header_text": "冲突"},
            "INVALID_INPUT",
        ),
        ({"op": "set_page_setup", "even_page_header_text": "偶数页", "section": 2}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_shape_hyperlink_set_read_clear(office_dir: Path):
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.util import Inches

    path = office_dir / "shape-hyperlink.pptx"
    prs = Presentation()
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1), Inches(1), Inches(2), Inches(1))
    textbox = slide.shapes.add_textbox(Inches(1), Inches(3), Inches(3), Inches(1))
    paragraph = textbox.text_frame.paragraphs[0]
    paragraph.add_run().text = "访问官网"
    link_run = paragraph.add_run()
    link_run.text = "文档"
    link_run.hyperlink.address = "https://example.com/docs"
    prs.save(str(path))
    del prs

    initial = await office._ppt_read({"path": str(path)})
    assert initial["ok"] is True, initial
    assert "hyperlink" not in initial["slides"][0]["shapes"][0]
    assert initial["slides"][0]["shapes"][1]["text_hyperlinks"] == [
        {"text": "文档", "url": "https://example.com/docs"}
    ]

    set_link = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_hyperlink", "slide": 0, "shape": 0, "url": "https://example.com/guide"}
            ],
        }
    )
    assert set_link["ok"] is True, set_link
    after = await office._ppt_read({"path": str(path)})
    assert after["slides"][0]["shapes"][0]["hyperlink"] == "https://example.com/guide"
    raw_prs = Presentation(str(path))
    assert raw_prs.slides[0].shapes[0].click_action.hyperlink.address == "https://example.com/guide"
    del raw_prs

    mail = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_hyperlink", "slide": 0, "shape": 1, "url": "mailto:service@example.com"}
            ],
        }
    )
    assert mail["ok"] is True, mail
    after_mail = await office._ppt_read({"path": str(path)})
    assert after_mail["slides"][0]["shapes"][1]["hyperlink"] == "mailto:service@example.com"

    cleared = await office._ppt_edit(
        {"path": str(path), "operations": [{"op": "set_shape_hyperlink", "slide": 0, "shape": 0, "url": ""}]}
    )
    assert cleared["ok"] is True, cleared
    after_clear = await office._ppt_read({"path": str(path)})
    assert "hyperlink" not in after_clear["slides"][0]["shapes"][0]

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_shape_hyperlink", "slide": 0, "shape": 0, "url": 123}, "INVALID_INPUT"),
        ({"op": "set_shape_hyperlink", "slide": 0, "shape": 0, "url": "javascript:alert(1)"}, "INVALID_INPUT"),
        ({"op": "set_shape_hyperlink", "slide": 0, "shape": 0, "url": "https://"}, "INVALID_INPUT"),
        ({"op": "set_shape_hyperlink", "slide": 0, "shape": 0, "url": "mailto:invalid"}, "INVALID_INPUT"),
        ({"op": "set_shape_hyperlink", "slide": 0, "shape": 0, "url": "https://example.com/" + "a" * 2000}, "INVALID_INPUT"),
        ({"op": "set_shape_hyperlink", "slide": 3, "shape": 0, "url": "https://example.com"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_shape_hyperlink", "slide": 0, "shape": 5, "url": "https://example.com"}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    mixed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_hyperlink", "slide": 0, "shape": 0, "url": "https://example.com/ok"},
                {"op": "set_shape_hyperlink", "slide": 0, "shape": 0, "url": "ftp://example.com"},
            ],
        }
    )
    assert mixed["ok"] is False
    assert mixed["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_replace_picture_image(office_dir: Path):
    from PIL import Image
    from pptx import Presentation
    from pptx.util import Inches

    red_path = office_dir / "replace-red.png"
    blue_path = office_dir / "replace-blue.png"
    Image.new("RGB", (320, 180), (200, 30, 30)).save(red_path)
    Image.new("RGB", (640, 480), (30, 70, 200)).save(blue_path)
    blue_bytes = blue_path.read_bytes()
    path = office_dir / "replace-picture.pptx"
    prs = Presentation()
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    picture = slide.shapes.add_picture(str(red_path), Inches(1), Inches(1), Inches(3))
    picture._element.nvPicPr.cNvPr.set("descr", "旧图说明")
    textbox = slide.shapes.add_textbox(Inches(5), Inches(1), Inches(2), Inches(0.6))
    textbox.text_frame.text = "非图片"
    prs.save(str(path))
    del prs
    cropped = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_picture_crop",
                    "slide": 0,
                    "shape": 0,
                    "crop": {"left": 10, "right": 5, "top": 2, "bottom": 3},
                }
            ],
        }
    )
    assert cropped["ok"] is True, cropped
    initial = await office._ppt_read({"path": str(path)})
    before_shape = initial["slides"][0]["shapes"][0]
    assert before_shape["image_width_px"] == 320
    assert before_shape["image_height_px"] == 180
    assert before_shape["crop"] == {"left": 10.0, "right": 5.0, "top": 2.0, "bottom": 3.0}

    replaced = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "replace_picture_image", "slide": 0, "shape": 0, "image_path": str(blue_path)}
            ],
        }
    )
    assert replaced["ok"] is True, replaced
    after = await office._ppt_read({"path": str(path)})
    after_shape = after["slides"][0]["shapes"][0]
    assert after_shape["kind"] == "picture"
    assert after_shape["image_width_px"] == 640
    assert after_shape["image_height_px"] == 480
    assert after_shape["crop"] == {"left": 10.0, "right": 5.0, "top": 2.0, "bottom": 3.0}
    for key in ("left", "top", "width", "height"):
        assert after_shape[key] == pytest.approx(before_shape[key], abs=1e-4), key
    assert len(after["slides"][0]["shapes"]) == 2
    raw_prs = Presentation(str(path))
    raw_picture = raw_prs.slides[0].shapes[0]
    assert raw_picture.image.blob == blue_bytes
    assert raw_picture._element.nvPicPr.cNvPr.get("descr") == "旧图说明"
    del raw_prs

    broken_image = office_dir / "broken-replace.png"
    broken_image.write_bytes(b"not-an-image")
    before_bytes = path.read_bytes()
    bad_cases = [
        ({"op": "replace_picture_image", "slide": 0, "shape": 0}, "INVALID_INPUT"),
        ({"op": "replace_picture_image", "slide": 0, "shape": 1, "image_path": str(blue_path)}, "INVALID_INPUT"),
        ({"op": "replace_picture_image", "slide": 0, "shape": 0, "image_path": str(office_dir / "missing.png")}, "FILE_NOT_FOUND"),
        ({"op": "replace_picture_image", "slide": 0, "shape": 0, "image_path": str(broken_image)}, "READ_FAILED"),
        ({"op": "replace_picture_image", "slide": 5, "shape": 0, "image_path": str(blue_path)}, "INDEX_OUT_OF_RANGE"),
        ({"op": "replace_picture_image", "slide": 0, "shape": 9, "image_path": str(blue_path)}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    mixed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "replace_picture_image", "slide": 0, "shape": 0, "image_path": str(red_path)},
                {"op": "replace_picture_image", "slide": 0, "shape": 0, "image_path": str(office_dir / "missing.png")},
            ],
        }
    )
    assert mixed["ok"] is False
    assert mixed["errorCode"] == "FILE_NOT_FOUND"
    assert path.read_bytes() == before_bytes


@pytest.mark.asyncio
async def test_word_comments_add_read_delete(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "comments.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "批注测试",
            "blocks": [
                {"type": "paragraph", "text": "第一段正文"},
                {"type": "paragraph", "text": "第二段需要审阅"},
            ],
        }
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["comment_count"] == 0
    assert initial["comments"] == []

    added = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_comment",
                    "index": 2,
                    "text": "请核对第二段金额\n第二行补充",
                    "author": "审阅人",
                    "initials": "审",
                }
            ],
        }
    )
    assert added["ok"] is True, added
    assert added["comments_added"] == 1
    assert added["comment_count"] == 1
    after = await office._word_read({"path": str(path)})
    assert after["comment_count"] == 1
    first_comment = after["comments"][0]
    assert first_comment["id"] == 0
    assert first_comment["author"] == "审阅人"
    assert first_comment["initials"] == "审"
    assert first_comment["text"] == "请核对第二段金额\n第二行补充"
    assert first_comment["anchor_text"] == "第二段需要审阅"
    assert first_comment["date"]
    raw_doc = Document(str(path))
    body_xml = raw_doc.element.body.xml
    assert 'w:commentRangeStart w:id="0"' in body_xml
    assert 'w:commentRangeEnd w:id="0"' in body_xml
    assert 'w:commentReference w:id="0"' in body_xml
    del raw_doc

    added_second = await office._word_edit(
        {"path": str(path), "operations": [{"op": "add_comment", "index": 1, "text": "第一段批注"}]}
    )
    assert added_second["ok"] is True, added_second
    assert added_second["comments_added"] == 1
    assert added_second["comment_count"] == 2
    read_two = await office._word_read({"path": str(path)})
    second_comment = read_two["comments"][1]
    assert second_comment["id"] == 1
    assert second_comment["author"] == "AI助手"
    assert second_comment["initials"] == "AI"
    assert second_comment["anchor_text"] == "第一段正文"

    deleted = await office._word_edit(
        {"path": str(path), "operations": [{"op": "delete_comment", "comment": 0}]}
    )
    assert deleted["ok"] is True, deleted
    assert deleted["comments_deleted"] == 1
    assert deleted["comment_count"] == 1
    after_delete = await office._word_read({"path": str(path)})
    assert [c["id"] for c in after_delete["comments"]] == [1]
    raw_doc = Document(str(path))
    body_xml = raw_doc.element.body.xml
    assert 'w:commentRangeStart w:id="0"' not in body_xml
    assert 'w:commentReference w:id="0"' not in body_xml
    assert 'w:commentRangeStart w:id="1"' in body_xml
    del raw_doc

    before = path.read_bytes()
    bad_cases = [
        ({"op": "add_comment", "index": 0}, "INVALID_INPUT"),
        ({"op": "add_comment", "index": 9, "text": "越界"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_comment", "index": 0, "text": "长" * 2001}, "INVALID_INPUT"),
        ({"op": "add_comment", "index": 0, "text": "批注", "author": "长" * 51}, "INVALID_INPUT"),
        ({"op": "add_comment", "index": 0, "text": "批注", "initials": "长" * 11}, "INVALID_INPUT"),
        ({"op": "add_comment", "index": True, "text": "批注"}, "INVALID_INPUT"),
        ({"op": "add_comment", "index": 1.5, "text": "批注"}, "INVALID_INPUT"),
        ({"op": "delete_comment"}, "INVALID_INPUT"),
        ({"op": "delete_comment", "comment": "abc"}, "INVALID_INPUT"),
        ({"op": "delete_comment", "comment": 99}, "COMMENT_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    # 批量中后一项失败时整批回滚，不落盘
    mixed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_comment", "index": 0, "text": "不应写入"},
                {"op": "delete_comment", "comment": 99},
            ],
        }
    )
    assert mixed["ok"] is False
    assert mixed["errorCode"] == "COMMENT_NOT_FOUND"
    assert path.read_bytes() == before

    deleted_rest = await office._word_edit(
        {"path": str(path), "operations": [{"op": "delete_comment", "comment": 1}]}
    )
    assert deleted_rest["ok"] is True, deleted_rest
    assert deleted_rest["comment_count"] == 0
    final = await office._word_read({"path": str(path)})
    assert final["comment_count"] == 0
    assert final["comments"] == []


@pytest.mark.asyncio
async def test_word_paragraph_shading(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "paragraph-shading.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "段落底纹",
            "blocks": [{"type": "paragraph", "text": "第一段正文"}, {"type": "paragraph", "text": "第二段正文"}],
        }
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert "shading" not in initial["paragraphs"][1]

    shaded = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_paragraph_shading", "index": 1, "fill": "FFF2CC"}]}
    )
    assert shaded["ok"] is True, shaded
    assert shaded["paragraph_shadings"] == 1
    after = await office._word_read({"path": str(path)})
    assert after["paragraphs"][1]["shading"] == "FFF2CC"
    assert "shading" not in after["paragraphs"][2]
    raw_doc = Document(str(path))
    p_pr = raw_doc.paragraphs[1]._p.pPr
    shading_el = p_pr.find(qn("w:shd"))
    assert shading_el is not None
    assert shading_el.get(qn("w:val")) == "clear"
    assert shading_el.get(qn("w:fill")) == "FFF2CC"
    del raw_doc

    changed = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_paragraph_shading", "index": 1, "fill": "#d9e2f3"}]}
    )
    assert changed["ok"] is True, changed
    after_change = await office._word_read({"path": str(path)})
    assert after_change["paragraphs"][1]["shading"] == "D9E2F3"
    raw_doc = Document(str(path))
    assert len(raw_doc.paragraphs[1]._p.pPr.findall(qn("w:shd"))) == 1
    del raw_doc

    second = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_paragraph_shading", "index": 2, "fill": "DEEAF6"}]}
    )
    assert second["ok"] is True, second
    after_second = await office._word_read({"path": str(path)})
    assert after_second["paragraphs"][1]["shading"] == "D9E2F3"
    assert after_second["paragraphs"][2]["shading"] == "DEEAF6"

    cleared = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_paragraph_shading", "index": 1, "fill": "none"}]}
    )
    assert cleared["ok"] is True, cleared
    after_clear = await office._word_read({"path": str(path)})
    assert "shading" not in after_clear["paragraphs"][1]
    assert after_clear["paragraphs"][2]["shading"] == "DEEAF6"
    raw_doc = Document(str(path))
    assert raw_doc.paragraphs[1]._p.pPr.find(qn("w:shd")) is None
    del raw_doc

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_paragraph_shading", "fill": "FFF2CC"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_shading", "index": True, "fill": "FFF2CC"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_shading", "index": 0.5, "fill": "FFF2CC"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_shading", "index": 99, "fill": "FFF2CC"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_paragraph_shading", "index": 1}, "INVALID_INPUT"),
        ({"op": "set_paragraph_shading", "index": 1, "fill": "red"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_shading", "index": 1, "fill": "12345"}, "INVALID_INPUT"),
        ({"op": "set_paragraph_shading", "index": 1, "fill": "GGGGGG"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    mixed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_paragraph_shading", "index": 1, "fill": "E2EFDA"},
                {"op": "set_paragraph_shading", "index": 99, "fill": "E2EFDA"},
            ],
        }
    )
    assert mixed["ok"] is False
    assert mixed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before
    unchanged = await office._word_read({"path": str(path)})
    assert "shading" not in unchanged["paragraphs"][1]


@pytest.mark.asyncio
async def test_word_paragraph_borders(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "paragraph-borders.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "段落边框",
            "blocks": [{"type": "paragraph", "text": "第一段正文"}, {"type": "paragraph", "text": "第二段正文"}],
        }
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert "borders" not in initial["paragraphs"][1]

    styled = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_paragraph_border",
                    "index": 1,
                    "borders": {
                        "top": "dashed",
                        "bottom": {"style": "single", "size": 1.5, "color": "#1F4E79", "space": 2},
                        "left": "none",
                    },
                },
                {"op": "set_paragraph_shading", "index": 1, "fill": "FFF2CC"},
            ],
        }
    )
    assert styled["ok"] is True, styled
    assert styled["paragraph_borders"] == 1
    after = await office._word_read({"path": str(path)})
    assert after["paragraphs"][1]["borders"] == {
        "top": {"style": "dashed", "size": 0.5, "color": "000000", "space": 1},
        "bottom": {"style": "single", "size": 1.5, "color": "1F4E79", "space": 2},
    }
    assert after["paragraphs"][1]["shading"] == "FFF2CC"
    assert "borders" not in after["paragraphs"][2]
    raw_doc = Document(str(path))
    p_pr = raw_doc.paragraphs[1]._p.pPr
    children = [child.tag for child in list(p_pr)]
    assert children.index(qn("w:pBdr")) < children.index(qn("w:shd"))
    p_bdr = p_pr.find(qn("w:pBdr"))
    assert p_bdr.find(qn("w:left")) is None
    top_border = p_bdr.find(qn("w:top"))
    assert top_border.get(qn("w:val")) == "dashed"
    assert top_border.get(qn("w:sz")) == "4"
    assert top_border.get(qn("w:space")) == "1"
    bottom_border = p_bdr.find(qn("w:bottom"))
    assert bottom_border.get(qn("w:val")) == "single"
    assert bottom_border.get(qn("w:sz")) == "12"
    assert bottom_border.get(qn("w:space")) == "2"
    assert bottom_border.get(qn("w:color")) == "1F4E79"
    del raw_doc

    changed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_paragraph_border",
                    "index": 1,
                    "borders": {
                        "bottom": {"style": "double", "size": 2, "color": "C00000", "space": 0},
                        "top": "none",
                        "right": {"style": "thick", "size": 1.5, "color": "00B050"},
                    },
                }
            ],
        }
    )
    assert changed["ok"] is True, changed
    after_change = await office._word_read({"path": str(path)})
    assert after_change["paragraphs"][1]["borders"] == {
        "bottom": {"style": "double", "size": 2.0, "color": "C00000", "space": 0},
        "right": {"style": "thick", "size": 1.5, "color": "00B050", "space": 1},
    }
    raw_doc = Document(str(path))
    p_bdr = raw_doc.paragraphs[1]._p.pPr.find(qn("w:pBdr"))
    assert p_bdr.find(qn("w:top")) is None
    assert p_bdr.find(qn("w:bottom")).get(qn("w:sz")) == "16"
    assert p_bdr.find(qn("w:bottom")).get(qn("w:space")) == "0"
    assert p_bdr.find(qn("w:right")).get(qn("w:val")) == "thick"
    del raw_doc

    cleared = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_paragraph_border",
                    "index": 1,
                    "borders": {"bottom": "none", "right": {"style": "none"}},
                }
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    after_clear = await office._word_read({"path": str(path)})
    assert "borders" not in after_clear["paragraphs"][1]
    assert after_clear["paragraphs"][1]["shading"] == "FFF2CC"
    raw_doc = Document(str(path))
    assert raw_doc.paragraphs[1]._p.pPr.find(qn("w:pBdr")) is None
    del raw_doc

    noop_clear = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_paragraph_border", "index": 2, "borders": {"left": "none"}}],
        }
    )
    assert noop_clear["ok"] is True, noop_clear
    assert "borders" not in (await office._word_read({"path": str(path)}))["paragraphs"][2]

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_paragraph_border", "borders": {"top": "single"}}, "INVALID_INPUT"),
        ({"op": "set_paragraph_border", "index": True, "borders": {"top": "single"}}, "INVALID_INPUT"),
        ({"op": "set_paragraph_border", "index": 0.5, "borders": {"top": "single"}}, "INVALID_INPUT"),
        ({"op": "set_paragraph_border", "index": 1}, "INVALID_INPUT"),
        ({"op": "set_paragraph_border", "index": 1, "borders": {}}, "INVALID_INPUT"),
        ({"op": "set_paragraph_border", "index": 1, "borders": ["top"]}, "INVALID_INPUT"),
        ({"op": "set_paragraph_border", "index": 1, "borders": {"inside": "single"}}, "INVALID_INPUT"),
        ({"op": "set_paragraph_border", "index": 1, "borders": {"top": "wavy"}}, "INVALID_INPUT"),
        ({"op": "set_paragraph_border", "index": 1, "borders": {"top": 1}}, "INVALID_INPUT"),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "width": 1}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "size": 0.1}}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "size": 7}}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "size": "abc"}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "size": True}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "color": "GGGGGG"}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "space": -1}}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "space": 32}}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "space": 1.5}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "space": "abc"}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_paragraph_border", "index": 1, "borders": {"top": {"style": "single", "space": False}}},
            "INVALID_INPUT",
        ),
        ({"op": "set_paragraph_border", "index": 99, "borders": {"top": "single"}}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    mixed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_paragraph_border", "index": 1, "borders": {"top": "single"}},
                {"op": "set_paragraph_border", "index": 99, "borders": {"top": "single"}},
            ],
        }
    )
    assert mixed["ok"] is False
    assert mixed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before
    assert "borders" not in (await office._word_read({"path": str(path)}))["paragraphs"][1]


@pytest.mark.asyncio
async def test_word_page_border_and_background(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "page-border-background.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "页面样式",
            "blocks": [{"type": "paragraph", "text": "第一段正文"}, {"type": "paragraph", "text": "第二段正文"}],
        }
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["page_background"] == ""
    assert "page_borders" not in initial["sections"][0]

    applied = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "insert_section_break", "start_type": "next_page"},
                {
                    "op": "set_page_border",
                    "section": 1,
                    "offset_from": "page",
                    "borders": {
                        "top": {"style": "double", "size": 1.5, "color": "#1F4E79"},
                        "bottom": {"style": "single", "size": 1, "color": "000000", "space": 4},
                    },
                },
                {"op": "set_page_border", "section": 2, "borders": {"left": "dashed", "right": "none"}},
                {"op": "set_page_background", "color": "#eaf1fb"},
            ],
        }
    )
    assert applied["ok"] is True, applied
    assert applied["page_borders"] == 2
    assert applied["page_backgrounds"] == 1

    after = await office._word_read({"path": str(path)})
    assert after["section_count"] == 2
    assert after["page_background"] == "EAF1FB"
    assert after["sections"][0]["page_borders"] == {
        "top": {"style": "double", "size": 1.5, "color": "1F4E79", "space": 1},
        "bottom": {"style": "single", "size": 1.0, "color": "000000", "space": 4},
    }
    assert after["sections"][0]["page_border_offset_from"] == "page"
    assert after["sections"][1]["page_borders"] == {
        "left": {"style": "dashed", "size": 0.5, "color": "000000", "space": 1},
    }
    raw_doc = Document(str(path))
    first_borders = raw_doc.sections[0]._sectPr.find(qn("w:pgBorders"))
    assert first_borders.get(qn("w:offsetFrom")) == "page"
    assert first_borders.find(qn("w:top")).get(qn("w:val")) == "double"
    assert first_borders.find(qn("w:top")).get(qn("w:sz")) == "12"
    assert first_borders.find(qn("w:bottom")).get(qn("w:space")) == "4"
    second_borders = raw_doc.sections[1]._sectPr.find(qn("w:pgBorders"))
    assert second_borders.find(qn("w:left")).get(qn("w:val")) == "dashed"
    assert second_borders.find(qn("w:right")) is None
    background_el = raw_doc.element.find(qn("w:background"))
    assert background_el is not None
    assert background_el.get(qn("w:color")) == "EAF1FB"
    assert raw_doc.settings.element.find(qn("w:displayBackgroundShape")) is not None
    del raw_doc

    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_page_border",
                    "section": 1,
                    "offset_from": "text",
                    "borders": {
                        "top": "none",
                        "left": {"style": "single", "size": 1, "color": "C00000"},
                    },
                },
                {"op": "set_page_background", "color": "FFF2CC"},
            ],
        }
    )
    assert updated["ok"] is True, updated
    after_update = await office._word_read({"path": str(path)})
    assert after_update["page_background"] == "FFF2CC"
    assert after_update["sections"][0]["page_borders"] == {
        "bottom": {"style": "single", "size": 1.0, "color": "000000", "space": 4},
        "left": {"style": "single", "size": 1.0, "color": "C00000", "space": 1},
    }
    assert after_update["sections"][0]["page_border_offset_from"] == "text"
    assert after_update["sections"][1]["page_borders"] == {
        "left": {"style": "dashed", "size": 0.5, "color": "000000", "space": 1},
    }

    all_sections = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_page_border", "borders": {"bottom": "single"}}],
        }
    )
    assert all_sections["ok"] is True, all_sections
    after_all = await office._word_read({"path": str(path)})
    for section_info in after_all["sections"]:
        assert section_info["page_borders"]["bottom"] == {
            "style": "single",
            "size": 0.5,
            "color": "000000",
            "space": 1,
        }

    cleared_bg = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_page_background", "color": "none"}]}
    )
    assert cleared_bg["ok"] is True, cleared_bg
    after_clear_bg = await office._word_read({"path": str(path)})
    assert after_clear_bg["page_background"] == ""
    assert after_clear_bg["section_count"] == 2
    raw_doc = Document(str(path))
    assert raw_doc.element.find(qn("w:background")) is None
    assert raw_doc.settings.element.find(qn("w:displayBackgroundShape")) is None
    del raw_doc

    cleared_border = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_page_border",
                    "section": 1,
                    "borders": {"bottom": "none", "left": {"style": "none"}},
                }
            ],
        }
    )
    assert cleared_border["ok"] is True, cleared_border
    after_clear_border = await office._word_read({"path": str(path)})
    assert "page_borders" not in after_clear_border["sections"][0]
    assert "page_borders" in after_clear_border["sections"][1]

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_page_border", "borders": {}}, "INVALID_INPUT"),
        ({"op": "set_page_border", "borders": {"top": "single"}, "section": True}, "INVALID_INPUT"),
        ({"op": "set_page_border", "borders": {"top": "single"}, "section": 0.5}, "INVALID_INPUT"),
        ({"op": "set_page_border", "borders": {"top": "single"}, "section": "one"}, "INVALID_INPUT"),
        ({"op": "set_page_border", "borders": {"top": "single"}, "section": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_border", "borders": {"top": "single"}, "section": 3}, "INDEX_OUT_OF_RANGE"),
        (
            {"op": "set_page_border", "borders": {"top": "single"}, "offset_from": "diagonal"},
            "INVALID_INPUT",
        ),
        ({"op": "set_page_background"}, "INVALID_INPUT"),
        ({"op": "set_page_background", "color": "red"}, "INVALID_INPUT"),
        ({"op": "set_page_background", "color": "12345"}, "INVALID_INPUT"),
        ({"op": "set_page_background", "color": True}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    mixed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_page_background", "color": "000000"},
                {"op": "set_page_border", "section": 3, "borders": {"top": "single"}},
            ],
        }
    )
    assert mixed["ok"] is False
    assert mixed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_hyperlink_read_delete(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "word-hyperlink.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "超链接测试",
            "blocks": [{"type": "paragraph", "text": "正文段落"}],
        }
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["hyperlink_count"] == 0
    assert initial["hyperlinks"] == []

    added = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_hyperlink",
                    "index": 1,
                    "url": "https://example.com/doc",
                    "text": "官网入口",
                },
                {
                    "op": "add_hyperlink",
                    "url": "mailto:service@example.com",
                    "text": "联系邮箱",
                },
            ],
        }
    )
    assert added["ok"] is True, added
    after = await office._word_read({"path": str(path)})
    assert after["hyperlink_count"] == 2
    assert after["hyperlinks"][0] == {
        "index": 0,
        "text": "官网入口",
        "url": "https://example.com/doc",
        "paragraph_index": 1,
    }
    assert after["hyperlinks"][1] == {
        "index": 1,
        "text": "联系邮箱",
        "url": "mailto:service@example.com",
        "paragraph_index": 2,
    }
    assert after["paragraphs"][1]["text"] == "正文段落官网入口"
    assert after["paragraphs"][2]["text"] == "联系邮箱"
    assert after["paragraph_count"] == 3

    deleted_first = await office._word_edit(
        {"path": str(path), "operations": [{"op": "delete_hyperlink", "index": 0}]}
    )
    assert deleted_first["ok"] is True, deleted_first
    assert deleted_first["hyperlinks_deleted"] == 1
    assert deleted_first["hyperlink_count"] == 1
    read_one = await office._word_read({"path": str(path)})
    assert read_one["hyperlink_count"] == 1
    assert read_one["hyperlinks"][0]["index"] == 0
    assert read_one["hyperlinks"][0]["text"] == "联系邮箱"
    assert read_one["hyperlinks"][0]["url"] == "mailto:service@example.com"
    assert read_one["hyperlinks"][0]["paragraph_index"] == 2
    assert read_one["paragraphs"][1]["text"] == "正文段落官网入口"
    raw_doc = Document(str(path))
    body_hyperlinks = list(raw_doc.element.body.iter(qn("w:hyperlink")))
    assert len(body_hyperlinks) == 1
    assert "mailto:service@example.com" not in raw_doc.element.body.xml
    del raw_doc

    before = path.read_bytes()
    bad_cases = [
        ({"op": "delete_hyperlink"}, "INVALID_INPUT"),
        ({"op": "delete_hyperlink", "index": True}, "INVALID_INPUT"),
        ({"op": "delete_hyperlink", "index": 0.5}, "INVALID_INPUT"),
        ({"op": "delete_hyperlink", "index": "abc"}, "INVALID_INPUT"),
        ({"op": "delete_hyperlink", "index": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_hyperlink", "index": 2}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    mixed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "delete_hyperlink", "index": 0},
                {"op": "delete_hyperlink", "index": 1},
            ],
        }
    )
    assert mixed["ok"] is False
    assert mixed["errorCode"] == "INDEX_OUT_OF_RANGE"
    assert path.read_bytes() == before
    still_one = await office._word_read({"path": str(path)})
    assert still_one["hyperlink_count"] == 1

    deleted_last = await office._word_edit(
        {"path": str(path), "operations": [{"op": "delete_hyperlink", "index": 0}]}
    )
    assert deleted_last["ok"] is True, deleted_last
    assert deleted_last["hyperlink_count"] == 0
    final = await office._word_read({"path": str(path)})
    assert final["hyperlink_count"] == 0
    assert final["hyperlinks"] == []
    assert final["paragraphs"][2]["text"] == "联系邮箱"
    raw_doc = Document(str(path))
    assert list(raw_doc.element.body.iter(qn("w:hyperlink"))) == []
    del raw_doc


@pytest.mark.asyncio
async def test_word_update_comment(office_dir: Path):
    path = office_dir / "update-comment.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "批注修改",
            "blocks": [{"type": "paragraph", "text": "第二段需要审阅"}],
        }
    )
    assert created["ok"] is True, created
    added = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_comment",
                    "index": 1,
                    "text": "原批注",
                    "author": "初稿人",
                    "initials": "初",
                }
            ],
        }
    )
    assert added["ok"] is True, added

    updated_all = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "update_comment",
                    "comment": 0,
                    "text": "新批注第一行\n新批注第二行",
                    "author": "终审人",
                    "initials": "终",
                }
            ],
        }
    )
    assert updated_all["ok"] is True, updated_all
    assert updated_all["comments_updated"] == 1
    after = await office._word_read({"path": str(path)})
    comment = after["comments"][0]
    assert comment["text"] == "新批注第一行\n新批注第二行"
    assert comment["author"] == "终审人"
    assert comment["initials"] == "终"
    assert comment["anchor_text"] == "第二段需要审阅"

    text_only = await office._word_edit(
        {"path": str(path), "operations": [{"op": "update_comment", "comment": 0, "text": "单行新批注"}]}
    )
    assert text_only["ok"] is True, text_only
    after_text = await office._word_read({"path": str(path)})
    assert after_text["comments"][0]["text"] == "单行新批注"
    assert after_text["comments"][0]["author"] == "终审人"
    assert after_text["comments"][0]["initials"] == "终"
    assert after_text["comments"][0]["anchor_text"] == "第二段需要审阅"

    author_only = await office._word_edit(
        {"path": str(path), "operations": [{"op": "update_comment", "comment": 0, "author": "复核人"}]}
    )
    assert author_only["ok"] is True, author_only
    after_author = await office._word_read({"path": str(path)})
    assert after_author["comments"][0]["text"] == "单行新批注"
    assert after_author["comments"][0]["author"] == "复核人"
    assert after_author["comments"][0]["initials"] == "终"

    initials_only = await office._word_edit(
        {"path": str(path), "operations": [{"op": "update_comment", "comment": 0, "initials": "复"}]}
    )
    assert initials_only["ok"] is True, initials_only
    after_initials = await office._word_read({"path": str(path)})
    assert after_initials["comments"][0]["author"] == "复核人"
    assert after_initials["comments"][0]["initials"] == "复"
    assert after_initials["comments"][0]["text"] == "单行新批注"

    before = path.read_bytes()
    bad_cases = [
        ({"op": "update_comment", "text": "缺编号"}, "INVALID_INPUT"),
        ({"op": "update_comment", "comment": True, "text": "布尔编号"}, "INVALID_INPUT"),
        ({"op": "update_comment", "comment": "abc", "text": "非数字"}, "INVALID_INPUT"),
        ({"op": "update_comment", "comment": 99, "text": "不存在"}, "COMMENT_NOT_FOUND"),
        ({"op": "update_comment", "comment": 0}, "INVALID_INPUT"),
        ({"op": "update_comment", "comment": 0, "text": "   "}, "INVALID_INPUT"),
        ({"op": "update_comment", "comment": 0, "text": "长" * 2001}, "INVALID_INPUT"),
        ({"op": "update_comment", "comment": 0, "author": "长" * 51}, "INVALID_INPUT"),
        ({"op": "update_comment", "comment": 0, "initials": "长" * 11}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    mixed = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "update_comment", "comment": 0, "text": "整批回滚测试"},
                {"op": "update_comment", "comment": 99, "text": "不存在"},
            ],
        }
    )
    assert mixed["ok"] is False
    assert mixed["errorCode"] == "COMMENT_NOT_FOUND"
    assert path.read_bytes() == before
    unchanged = await office._word_read({"path": str(path)})
    assert unchanged["comments"][0]["text"] == "单行新批注"


@pytest.mark.asyncio
async def test_word_first_page_header_footer(office_dir: Path):
    from docx import Document

    path = office_dir / "first-page-header-footer.docx"
    created = await office._word_create(
        {"path": str(path), "title": "首页页眉页脚", "blocks": [{"type": "paragraph", "text": "正文内容"}]}
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["sections"][0]["different_first_page"] is False
    assert initial["sections"][0]["first_page_header_text"] == ""
    assert initial["sections"][0]["first_page_footer_text"] == ""

    auto_enabled = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_page_setup",
                    "first_page_header_text": "首页页眉",
                    "first_page_footer_text": "首页页脚 {page}",
                }
            ],
        }
    )
    assert auto_enabled["ok"] is True, auto_enabled
    after = await office._word_read({"path": str(path)})
    assert after["sections"][0]["different_first_page"] is True
    assert after["sections"][0]["first_page_header_text"] == "首页页眉"
    assert after["sections"][0]["first_page_footer_text"] == "首页页脚 {page}"
    raw_doc = Document(str(path))
    raw_section = raw_doc.sections[0]
    assert raw_section.different_first_page_header_footer is True
    assert raw_section.first_page_header.paragraphs[0].text == "首页页眉"
    assert "PAGE" in raw_section.first_page_footer._element.xml
    del raw_doc

    disabled = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_page_setup", "different_first_page": False}]}
    )
    assert disabled["ok"] is True, disabled
    after_disabled = await office._word_read({"path": str(path)})
    assert after_disabled["sections"][0]["different_first_page"] is False
    assert after_disabled["sections"][0]["first_page_header_text"] == ""
    assert after_disabled["sections"][0]["first_page_footer_text"] == ""

    reenabled = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_page_setup", "different_first_page": True}]}
    )
    assert reenabled["ok"] is True, reenabled
    after_reenabled = await office._word_read({"path": str(path)})
    assert after_reenabled["sections"][0]["different_first_page"] is True
    assert after_reenabled["sections"][0]["first_page_header_text"] == "首页页眉"
    assert after_reenabled["sections"][0]["first_page_footer_text"] == "首页页脚 {page}"

    cleared_header = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_page_setup", "first_page_header_text": ""}]}
    )
    assert cleared_header["ok"] is True, cleared_header
    after_clear = await office._word_read({"path": str(path)})
    assert after_clear["sections"][0]["different_first_page"] is True
    assert after_clear["sections"][0]["first_page_header_text"] == ""
    assert after_clear["sections"][0]["first_page_footer_text"] == "首页页脚 {page}"

    two_path = office_dir / "first-page-two-sections.docx"
    two_doc = Document()
    two_doc.add_paragraph("第一节")
    two_doc.add_section()
    two_doc.add_paragraph("第二节")
    two_doc.save(str(two_path))
    del two_doc
    scoped = await office._word_edit(
        {
            "path": str(two_path),
            "operations": [
                {"op": "set_page_setup", "section": 1, "header_text": "第一节页眉", "footer_text": "第一节页脚"},
                {"op": "set_page_setup", "section": 2, "header_text": "第二节页眉", "footer_text": "第二节页脚"},
                {
                    "op": "set_page_setup",
                    "section": 2,
                    "first_page_header_text": "第二节首页页眉",
                    "first_page_footer_text": "第二节首页页脚",
                },
            ],
        }
    )
    assert scoped["ok"] is True, scoped
    read_two = await office._word_read({"path": str(two_path)})
    assert read_two["sections"][0]["header_text"] == "第一节页眉"
    assert read_two["sections"][0]["footer_text"] == "第一节页脚"
    assert read_two["sections"][0]["different_first_page"] is False
    assert read_two["sections"][0]["first_page_header_text"] == ""
    assert read_two["sections"][1]["header_text"] == "第二节页眉"
    assert read_two["sections"][1]["footer_text"] == "第二节页脚"
    assert read_two["sections"][1]["header_linked_to_previous"] is False
    assert read_two["sections"][1]["footer_linked_to_previous"] is False
    assert read_two["sections"][1]["different_first_page"] is True
    assert read_two["sections"][1]["first_page_header_text"] == "第二节首页页眉"
    assert read_two["sections"][1]["first_page_footer_text"] == "第二节首页页脚"

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_page_setup", "different_first_page": "yes"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "first_page_header_text": "长" * 501}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "first_page_footer_text": "长" * 501}, "INVALID_INPUT"),
        (
            {"op": "set_page_setup", "different_first_page": False, "first_page_header_text": "冲突"},
            "INVALID_INPUT",
        ),
        ({"op": "set_page_setup", "first_page_header_text": "首页", "section": 2}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_inline_image_size_crop_delete(office_dir: Path):
    from PIL import Image
    from docx import Document
    from docx.shared import Cm

    image_a = office_dir / "word-image-a.png"
    image_b = office_dir / "word-image-b.png"
    Image.new("RGB", (320, 180), (31, 78, 121)).save(image_a)
    Image.new("RGB", (200, 300), (192, 80, 77)).save(image_b)
    path = office_dir / "word-image-edit.docx"
    doc = Document()
    doc.add_paragraph("图片一")
    doc.add_picture(str(image_a), width=Cm(6))
    doc.add_paragraph("图片二")
    doc.add_picture(str(image_b), height=Cm(5))
    doc.save(str(path))
    del doc

    initial = await office._word_read({"path": str(path)})
    assert initial["ok"] is True, initial
    assert initial["image_count"] == 2
    assert len(initial["images"]) == 2
    assert initial["images"][0]["width_cm"] == pytest.approx(6.0, abs=0.02)
    assert initial["images"][0]["height_cm"] == pytest.approx(3.38, abs=0.02)
    assert initial["images"][0]["crop"] == {"left": 0.0, "right": 0.0, "top": 0.0, "bottom": 0.0}
    assert initial["images"][1]["width_cm"] == pytest.approx(3.33, abs=0.02)
    assert initial["images"][1]["height_cm"] == pytest.approx(5.0, abs=0.02)

    edited = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_image_size", "index": 0, "width": 8},
                {"op": "set_image_size", "index": 1, "height": 6},
                {
                    "op": "set_image_crop",
                    "index": 0,
                    "crop": {"left": 10, "right": 5, "top": 2, "bottom": 3},
                },
            ],
        }
    )
    assert edited["ok"] is True, edited
    assert edited["images_resized"] == 2
    assert edited["images_cropped"] == 1
    after = await office._word_read({"path": str(path)})
    assert after["images"][0]["width_cm"] == pytest.approx(8.0, abs=0.02)
    assert after["images"][0]["height_cm"] == pytest.approx(4.5, abs=0.02)
    assert after["images"][0]["crop"] == {"left": 10.0, "right": 5.0, "top": 2.0, "bottom": 3.0}
    assert after["images"][1]["width_cm"] == pytest.approx(4.0, abs=0.02)
    assert after["images"][1]["height_cm"] == pytest.approx(6.0, abs=0.02)
    assert after["images"][1]["crop"] == {"left": 0.0, "right": 0.0, "top": 0.0, "bottom": 0.0}
    reloaded = Document(str(path))
    src_rect = reloaded.inline_shapes[0]._inline.xpath(".//a:srcRect")[0]
    assert src_rect.attrib == {"l": "10000", "r": "5000", "t": "2000", "b": "3000"}
    blip_fill_children = [
        child.tag.split("}")[-1] for child in reloaded.inline_shapes[0]._inline.xpath(".//a:blip")[0].getparent()
    ]
    assert blip_fill_children.index("blip") < blip_fill_children.index("srcRect")
    del reloaded

    partial = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_image_crop", "index": 0, "crop": {"right": 15}}],
        }
    )
    assert partial["ok"] is True, partial
    after_partial = await office._word_read({"path": str(path)})
    assert after_partial["images"][0]["crop"] == {"left": 10.0, "right": 15.0, "top": 2.0, "bottom": 3.0}

    both_size = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_image_size", "index": 1, "width": 3, "height": 2}],
        }
    )
    assert both_size["ok"] is True, both_size
    after_both = await office._word_read({"path": str(path)})
    assert after_both["images"][1]["width_cm"] == pytest.approx(3.0, abs=0.02)
    assert after_both["images"][1]["height_cm"] == pytest.approx(2.0, abs=0.02)

    reset = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_image_crop",
                    "index": 0,
                    "crop": {"left": 0, "right": 0, "top": 0, "bottom": 0},
                }
            ],
        }
    )
    assert reset["ok"] is True, reset
    after_reset = await office._word_read({"path": str(path)})
    assert after_reset["images"][0]["crop"] == {"left": 0.0, "right": 0.0, "top": 0.0, "bottom": 0.0}
    reloaded = Document(str(path))
    assert reloaded.inline_shapes[0]._inline.xpath(".//a:srcRect") == []
    del reloaded

    before = path.read_bytes()
    bad_cases = [
        ({"op": "delete_image"}, "INVALID_INPUT"),
        ({"op": "delete_image", "index": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_image", "index": 2}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_image", "index": True}, "INVALID_INPUT"),
        ({"op": "delete_image", "index": 0, "name": "x"}, "INVALID_INPUT"),
        ({"op": "set_image_size", "index": 0}, "INVALID_INPUT"),
        ({"op": "set_image_size", "index": 0, "width": 0.4}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_image_size", "index": 0, "height": 31}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_image_size", "index": 0, "width": True}, "INVALID_INPUT"),
        ({"op": "set_image_size", "index": 0, "width": "abc"}, "INVALID_INPUT"),
        ({"op": "set_image_size", "index": 2, "width": 5}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_image_size", "index": 0, "width": 5, "align": "center"}, "INVALID_INPUT"),
        ({"op": "set_image_crop", "index": 0}, "INVALID_INPUT"),
        ({"op": "set_image_crop", "index": 0, "crop": "left"}, "INVALID_INPUT"),
        ({"op": "set_image_crop", "index": 0, "crop": {}}, "INVALID_INPUT"),
        ({"op": "set_image_crop", "index": 0, "crop": {"center": 10}}, "INVALID_INPUT"),
        ({"op": "set_image_crop", "index": 0, "crop": {"left": True}}, "INVALID_INPUT"),
        ({"op": "set_image_crop", "index": 0, "crop": {"left": "abc"}}, "INVALID_INPUT"),
        ({"op": "set_image_crop", "index": 0, "crop": {"left": -1}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_image_crop", "index": 0, "crop": {"right": 100}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_image_crop", "index": 0, "crop": {"left": 95, "right": 10}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_image_crop", "index": 0, "crop": {"top": 60, "bottom": 40}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_image_crop", "index": 2, "crop": {"left": 10}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_image_crop", "index": 0, "crop": {"left": 10}, "left": 20}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before

    deleted_second = await office._word_edit(
        {"path": str(path), "operations": [{"op": "delete_image", "index": 1}]}
    )
    assert deleted_second["ok"] is True, deleted_second
    assert deleted_second["images_deleted"] == 1
    after_delete = await office._word_read({"path": str(path)})
    assert after_delete["image_count"] == 1
    assert after_delete["images"][0]["width_cm"] == pytest.approx(8.0, abs=0.02)
    assert after_delete["images"][0]["height_cm"] == pytest.approx(4.5, abs=0.02)

    deleted_last = await office._word_edit(
        {"path": str(path), "operations": [{"op": "delete_image", "index": 0}]}
    )
    assert deleted_last["ok"] is True, deleted_last
    assert deleted_last["image_count"] == 0
    missing = await office._word_edit(
        {"path": str(path), "operations": [{"op": "delete_image", "index": 0}]}
    )
    assert missing["ok"] is False
    assert missing["errorCode"] == "INDEX_OUT_OF_RANGE"


@pytest.mark.asyncio
async def test_word_page_number_format_and_start(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "page-number-format.docx"
    created = await office._word_create(
        {"path": str(path), "title": "页码格式", "blocks": [{"type": "paragraph", "text": "正文内容"}]}
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["sections"][0]["page_number_format"] == "decimal"
    assert initial["sections"][0]["page_number_start"] is None

    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_page_setup",
                    "footer_text": "第 {page} 页",
                    "page_number_format": "lower_roman",
                    "page_number_start": 3,
                },
                {"op": "set_section_columns", "columns": 2, "spacing_cm": 1.2, "separator": True},
            ],
        }
    )
    assert updated["ok"] is True, updated
    assert updated["page_setups"] == 1
    after = await office._word_read({"path": str(path)})
    assert after["sections"][0]["page_number_format"] == "lower_roman"
    assert after["sections"][0]["page_number_start"] == 3
    assert after["sections"][0]["footer_text"] == "第 {page} 页"
    doc = Document(str(path))
    sect_pr = doc.sections[0]._sectPr
    pg_num = sect_pr.find(qn("w:pgNumType"))
    assert pg_num is not None
    assert pg_num.get(qn("w:fmt")) == "lowerRoman"
    assert pg_num.get(qn("w:start")) == "3"
    child_tags = [child.tag.split("}")[-1] for child in sect_pr]
    assert child_tags.index("pgNumType") < child_tags.index("cols")
    del doc

    partial_start = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_page_setup", "page_number_start": "auto"}]}
    )
    assert partial_start["ok"] is True, partial_start
    after_start = await office._word_read({"path": str(path)})
    assert after_start["sections"][0]["page_number_format"] == "lower_roman"
    assert after_start["sections"][0]["page_number_start"] is None
    doc = Document(str(path))
    pg_num = doc.sections[0]._sectPr.find(qn("w:pgNumType"))
    assert pg_num is not None and pg_num.get(qn("w:start")) is None and pg_num.get(qn("w:fmt")) == "lowerRoman"
    del doc

    partial_format = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_page_setup", "page_number_format": "upper_letter"}]}
    )
    assert partial_format["ok"] is True, partial_format
    after_format = await office._word_read({"path": str(path)})
    assert after_format["sections"][0]["page_number_format"] == "upper_letter"
    assert after_format["sections"][0]["page_number_start"] is None

    reset = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_page_setup", "page_number_format": "auto", "page_number_start": None}],
        }
    )
    assert reset["ok"] is True, reset
    after_reset = await office._word_read({"path": str(path)})
    assert after_reset["sections"][0]["page_number_format"] == "decimal"
    assert after_reset["sections"][0]["page_number_start"] is None
    doc = Document(str(path))
    assert doc.sections[0]._sectPr.find(qn("w:pgNumType")) is None
    del doc

    two_path = office_dir / "page-number-two-sections.docx"
    two_doc = Document()
    two_doc.add_paragraph("第一节")
    two_doc.add_section()
    two_doc.add_paragraph("第二节")
    two_doc.save(str(two_path))
    del two_doc
    scoped = await office._word_edit(
        {
            "path": str(two_path),
            "operations": [
                {
                    "op": "set_page_setup",
                    "section": 2,
                    "page_number_format": "lower_letter",
                    "page_number_start": 5,
                }
            ],
        }
    )
    assert scoped["ok"] is True, scoped
    read_two = await office._word_read({"path": str(two_path)})
    assert read_two["sections"][0]["page_number_format"] == "decimal"
    assert read_two["sections"][0]["page_number_start"] is None
    assert read_two["sections"][1]["page_number_format"] == "lower_letter"
    assert read_two["sections"][1]["page_number_start"] == 5

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_page_setup", "page_number_format": "roman"}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "page_number_format": 1}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "page_number_start": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_setup", "page_number_start": 10000}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_page_setup", "page_number_start": True}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "page_number_start": 1.5}, "INVALID_INPUT"),
        ({"op": "set_page_setup", "page_number_start": "abc"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_section_columns_read_and_edit(office_dir: Path):
    path = office_dir / "section-columns.docx"
    created = await office._word_create(
        {"path": str(path), "title": "分栏排版", "blocks": [{"type": "paragraph", "text": "正文内容"}]}
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["ok"] is True, initial
    assert initial["sections"][0]["text_columns"] == {
        "count": 1,
        "spacing_cm": 1.27,
        "separator": False,
    }

    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_section_columns", "columns": 2, "spacing_cm": 1.5, "separator": True}],
        }
    )
    assert updated["ok"] is True, updated
    assert updated["section_columns"] == 1
    after = await office._word_read({"path": str(path)})
    assert after["sections"][0]["text_columns"] == {"count": 2, "spacing_cm": 1.5, "separator": True}

    spacing_only = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_section_columns", "spacing_cm": 0.8}]}
    )
    assert spacing_only["ok"] is True, spacing_only
    after_spacing = await office._word_read({"path": str(path)})
    assert after_spacing["sections"][0]["text_columns"] == {"count": 2, "spacing_cm": 0.8, "separator": True}

    reset = await office._word_edit({"path": str(path), "operations": [{"op": "set_section_columns", "columns": 1}]})
    assert reset["ok"] is True, reset
    after_reset = await office._word_read({"path": str(path)})
    assert after_reset["sections"][0]["text_columns"] == {"count": 1, "spacing_cm": 0.8, "separator": False}

    from docx import Document
    from docx.oxml.ns import qn

    two_path = office_dir / "section-columns-two.docx"
    two_doc = Document()
    two_doc.add_paragraph("第一节")
    two_doc.add_section()
    two_doc.add_paragraph("第二节")
    two_doc.save(str(two_path))
    del two_doc
    scoped = await office._word_edit(
        {
            "path": str(two_path),
            "operations": [
                {"op": "set_section_columns", "section": 2, "columns": 3, "spacing_cm": 0.6, "separator": True}
            ],
        }
    )
    assert scoped["ok"] is True, scoped
    read_two = await office._word_read({"path": str(two_path)})
    assert read_two["sections"][0]["text_columns"]["count"] == 1
    assert read_two["sections"][1]["text_columns"] == {"count": 3, "spacing_cm": 0.6, "separator": True}

    all_sections = await office._word_edit(
        {"path": str(two_path), "operations": [{"op": "set_section_columns", "columns": 2, "separator": False}]}
    )
    assert all_sections["ok"] is True, all_sections
    assert all_sections["section_columns"] == 2
    read_all = await office._word_read({"path": str(two_path)})
    assert read_all["sections"][0]["text_columns"] == {"count": 2, "spacing_cm": 1.27, "separator": False}
    assert read_all["sections"][1]["text_columns"] == {"count": 2, "spacing_cm": 0.6, "separator": False}

    missing_path = office_dir / "section-columns-missing-node.docx"
    missing_doc = Document()
    missing_doc.add_paragraph("无分栏节点")
    missing_sect = missing_doc.sections[0]._sectPr
    missing_cols = missing_sect.find(qn("w:cols"))
    assert missing_cols is not None
    missing_sect.remove(missing_cols)
    missing_doc.save(str(missing_path))
    del missing_doc
    missing_before = await office._word_read({"path": str(missing_path)})
    assert missing_before["sections"][0]["text_columns"] == {"count": 1, "spacing_cm": 1.27, "separator": False}
    inserted = await office._word_edit(
        {
            "path": str(missing_path),
            "operations": [{"op": "set_section_columns", "columns": 2, "spacing_cm": 1.27, "separator": True}],
        }
    )
    assert inserted["ok"] is True, inserted
    missing_after = await office._word_read({"path": str(missing_path)})
    assert missing_after["sections"][0]["text_columns"] == {"count": 2, "spacing_cm": 1.27, "separator": True}

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_section_columns"}, "INVALID_INPUT"),
        ({"op": "set_section_columns", "columns": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_section_columns", "columns": 7}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_section_columns", "columns": 1.5}, "INVALID_INPUT"),
        ({"op": "set_section_columns", "columns": True}, "INVALID_INPUT"),
        ({"op": "set_section_columns", "columns": "two"}, "INVALID_INPUT"),
        ({"op": "set_section_columns", "spacing_cm": -0.1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_section_columns", "spacing_cm": 10.1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_section_columns", "spacing_cm": True}, "INVALID_INPUT"),
        ({"op": "set_section_columns", "separator": "yes"}, "INVALID_INPUT"),
        ({"op": "set_section_columns", "columns": 2, "section": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_section_columns", "columns": 2, "section": 2}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_section_columns", "columns": 2, "num": 2}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_insert_section_break_and_columns(office_dir: Path):
    from docx import Document

    path = office_dir / "section-break.docx"
    doc = Document()
    doc.add_paragraph("第一段")
    doc.add_paragraph("第二段")
    doc.add_paragraph("第三段")
    doc.save(str(path))
    del doc

    initial = await office._word_read({"path": str(path)})
    assert initial["ok"] is True, initial
    assert initial["paragraph_count"] == 3
    assert initial["section_count"] == 1
    assert initial["sections"][0]["start_type"] == "next_page"
    assert initial["sections"][0]["text_columns"]["count"] == 1

    appended = await office._word_edit(
        {"path": str(path), "operations": [{"op": "insert_section_break"}]}
    )
    assert appended["ok"] is True, appended
    assert appended["section_breaks_added"] == 1
    after_append = await office._word_read({"path": str(path)})
    assert after_append["paragraph_count"] == 3
    assert after_append["text"] == "第一段\n第二段\n第三段"
    assert after_append["section_count"] == 2
    assert [item["start_type"] for item in after_append["sections"]] == ["next_page", "next_page"]

    styled = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_section_columns", "section": 2, "columns": 2, "separator": True}],
        }
    )
    assert styled["ok"] is True, styled
    after_styled = await office._word_read({"path": str(path)})
    assert after_styled["sections"][0]["text_columns"]["count"] == 1
    assert after_styled["sections"][1]["text_columns"] == {"count": 2, "spacing_cm": 1.27, "separator": True}

    inserted = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "insert_section_break", "index": 1, "start_type": "continuous"},
                {"op": "set_section_columns", "section": 2, "columns": 2, "spacing_cm": 0.75, "separator": True},
            ],
        }
    )
    assert inserted["ok"] is True, inserted
    assert inserted["section_breaks_added"] == 1
    assert inserted["section_columns"] == 1
    after_insert = await office._word_read({"path": str(path)})
    assert after_insert["paragraph_count"] == 3
    assert after_insert["text"] == "第一段\n第二段\n第三段"
    assert after_insert["section_count"] == 3
    assert [item["start_type"] for item in after_insert["sections"]] == ["next_page", "continuous", "next_page"]
    assert after_insert["sections"][0]["text_columns"]["count"] == 1
    assert after_insert["sections"][1]["text_columns"] == {"count": 2, "spacing_cm": 0.75, "separator": True}
    assert after_insert["sections"][2]["text_columns"] == {"count": 2, "spacing_cm": 1.27, "separator": True}

    odd = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "insert_section_break", "start_type": "odd_page"}],
        }
    )
    assert odd["ok"] is True, odd
    after_odd = await office._word_read({"path": str(path)})
    assert after_odd["section_count"] == 4
    assert after_odd["sections"][3]["start_type"] == "odd_page"

    before = path.read_bytes()
    bad_cases = [
        ({"op": "insert_section_break", "index": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "insert_section_break", "index": 3}, "INDEX_OUT_OF_RANGE"),
        ({"op": "insert_section_break", "index": 1.5}, "INVALID_INPUT"),
        ({"op": "insert_section_break", "index": True}, "INVALID_INPUT"),
        ({"op": "insert_section_break", "index": "one"}, "INVALID_INPUT"),
        ({"op": "insert_section_break", "start_type": "new_column"}, "INVALID_INPUT"),
        ({"op": "insert_section_break", "start_type": 2}, "INVALID_INPUT"),
        ({"op": "insert_section_break", "type": "next_page"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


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
async def test_word_comment_reply_resolve_thread(office_dir: Path):
    import zipfile

    from docx import Document

    path = office_dir / "comment-thread.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "批注线程",
            "blocks": [
                {"type": "paragraph", "text": "第一段正文"},
                {"type": "paragraph", "text": "第二段需要确认预算"},
            ],
        }
    )
    assert created["ok"] is True, created
    added = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_comment", "index": 2, "text": "请核对预算", "author": "张经理", "initials": "张"}
            ],
        }
    )
    assert added["ok"] is True, added
    replied = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "reply_comment", "comment": 0, "text": "已按最新口径核对", "author": "李财务", "initials": "李"},
                {"op": "reply_comment", "comment": 0, "text": "附上凭证编号 A-102"},
            ],
        }
    )
    assert replied["ok"] is True, replied
    assert replied["comments_replied"] == 2
    assert replied["comments_resolved"] == 0
    assert replied["comment_count"] == 3
    with zipfile.ZipFile(path) as archive:
        assert "word/commentsExtended.xml" in archive.namelist()
        ext_xml = archive.read("word/commentsExtended.xml").decode("utf-8")
        assert "paraIdParent" in ext_xml
    read = await office._word_read({"path": str(path)})
    comments = read["comments"]
    assert len(comments) == 3
    root_comment = comments[0]
    assert root_comment["id"] == 0
    assert root_comment["parent_id"] is None
    assert root_comment["thread_id"] == 0
    assert root_comment["resolved"] is False
    assert root_comment["anchor_text"] == "第二段需要确认预算"
    replies = comments[1:]
    assert [item["text"] for item in replies] == ["已按最新口径核对", "附上凭证编号 A-102"]
    assert [item["author"] for item in replies] == ["李财务", "AI助手"]
    assert all(item["parent_id"] == 0 for item in replies)
    assert all(item["thread_id"] == 0 for item in replies)
    assert all(item["resolved"] is False for item in replies)
    assert all(item["anchor_text"] == "" for item in replies)

    resolved = await office._word_edit(
        {"path": str(path), "operations": [{"op": "resolve_comment", "comment": 0}]}
    )
    assert resolved["ok"] is True, resolved
    assert resolved["comments_resolved"] == 1
    read_resolved = await office._word_read({"path": str(path)})
    assert all(item["resolved"] is True for item in read_resolved["comments"])
    reopened = await office._word_edit(
        {"path": str(path), "operations": [{"op": "resolve_comment", "comment": 1, "resolved": False}]}
    )
    assert reopened["ok"] is True, reopened
    read_reopened = await office._word_read({"path": str(path)})
    assert all(item["resolved"] is False for item in read_reopened["comments"])

    deleted_reply = await office._word_edit(
        {"path": str(path), "operations": [{"op": "delete_comment", "comment": 1}]}
    )
    assert deleted_reply["ok"] is True, deleted_reply
    assert deleted_reply["comments_deleted"] == 1
    assert deleted_reply["comment_count"] == 2
    deleted_root = await office._word_edit(
        {"path": str(path), "operations": [{"op": "delete_comment", "comment": 0}]}
    )
    assert deleted_root["ok"] is True, deleted_root
    assert deleted_root["comments_deleted"] == 2
    assert deleted_root["comment_count"] == 0
    final_read = await office._word_read({"path": str(path)})
    assert final_read["comments"] == []
    raw_doc = Document(str(path))
    assert "w:commentRangeStart" not in raw_doc.element.body.xml
    del raw_doc

    before = path.read_bytes()
    bad_cases = [
        ({"op": "reply_comment", "comment": 0, "text": "不存在"}, "COMMENT_NOT_FOUND"),
        ({"op": "reply_comment", "comment": "x", "text": "类型错"}, "INVALID_INPUT"),
        ({"op": "reply_comment", "comment": True, "text": "类型错"}, "INVALID_INPUT"),
        ({"op": "reply_comment", "comment": 0, "text": ""}, "INVALID_INPUT"),
        ({"op": "reply_comment", "comment": 0, "text": "长" * 2001}, "INVALID_INPUT"),
        ({"op": "reply_comment", "comment": 0, "text": "回复", "author": "长" * 51}, "INVALID_INPUT"),
        ({"op": "reply_comment", "comment": 0, "text": "回复", "initials": "长" * 11}, "INVALID_INPUT"),
        ({"op": "resolve_comment", "comment": 0}, "COMMENT_NOT_FOUND"),
        ({"op": "resolve_comment", "comment": "x"}, "INVALID_INPUT"),
        ({"op": "resolve_comment", "comment": False}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_watermark_set_modify_clear(office_dir: Path):
    import zipfile

    path = office_dir / "watermark.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "水印测试",
            "blocks": [
                {"type": "paragraph", "text": "第一段"},
                {"type": "paragraph", "text": "第二段"},
            ],
        }
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["watermarks"] == []

    set_result = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_watermark", "text": "内部机密", "color": "#d9d9d9", "opacity": 35, "rotation": -30, "font_size": 60}
            ],
        }
    )
    assert set_result["ok"] is True, set_result
    assert set_result["watermarks_set"] == 1
    assert set_result["watermark_count"] == 1
    read_one = await office._word_read({"path": str(path)})
    assert read_one["watermarks"] == [
        {"text": "内部机密", "color": "D9D9D9", "opacity": 35, "rotation": -30, "font_size": 60}
    ]
    with zipfile.ZipFile(path) as archive:
        header_names = [name for name in archive.namelist() if name.startswith("word/header")]
        assert header_names
        header_xml = archive.read(header_names[0]).decode("utf-8")
        assert "v:textpath" in header_xml
        assert 'string="内部机密"' in header_xml
        assert "rotation:330" in header_xml
        assert 'opacity="0.35"' in header_xml

    replaced = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_watermark", "text": "草稿"}]}
    )
    assert replaced["ok"] is True, replaced
    assert replaced["watermark_count"] == 1
    read_replaced = await office._word_read({"path": str(path)})
    assert read_replaced["watermarks"] == [
        {"text": "草稿", "color": "C0C0C0", "opacity": 50, "rotation": -45, "font_size": 72}
    ]

    cleared = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_watermark", "text": ""}]}
    )
    assert cleared["ok"] is True, cleared
    assert cleared["watermarks_set"] == 1
    assert cleared["watermark_count"] == 0
    read_clear = await office._word_read({"path": str(path)})
    assert read_clear["watermarks"] == []

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_watermark", "text": "长" * 81}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "color": "red"}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "color": "#12345"}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "opacity": -1}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "opacity": 101}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "opacity": "50"}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "opacity": True}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "rotation": -181}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "rotation": 181}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "rotation": False}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "font_size": 5}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "font_size": 301}, "INVALID_INPUT"),
        ({"op": "set_watermark", "text": "机密", "font_size": "72"}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_track_changes_replace_accept_reject(office_dir: Path):
    import zipfile

    path = office_dir / "tracked.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "合同",
            "blocks": [{"type": "paragraph", "text": "合同金额为一百元，付款周期三十天。"}],
        }
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["revision_count"] == 0
    assert initial["revisions"] == []
    assert initial["track_changes"] is False

    tracked = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "track_replace",
                    "find": "一百元",
                    "replace": "二百元",
                    "author": "审阅人",
                }
            ],
        }
    )
    assert tracked["ok"] is True, tracked
    assert tracked["tracked_replacements"] == 1
    assert tracked["revision_count"] == 2
    read_one = await office._word_read({"path": str(path)})
    revisions = read_one["revisions"]
    assert len(revisions) == 2
    assert revisions[0]["type"] == "delete"
    assert revisions[0]["text"] == "一百元"
    assert revisions[0]["author"] == "审阅人"
    assert revisions[0]["paragraph"] == 1
    assert revisions[0]["date"].endswith("Z")
    assert revisions[1]["type"] == "insert"
    assert revisions[1]["text"] == "二百元"
    assert revisions[1]["author"] == "审阅人"
    assert revisions[1]["paragraph"] == 1
    assert revisions[0]["id"] != revisions[1]["id"]

    accepted = await office._word_edit(
        {"path": str(path), "operations": [{"op": "accept_changes"}]}
    )
    assert accepted["ok"] is True, accepted
    assert accepted["revisions_accepted"] == 2
    assert accepted["revision_count"] == 0
    read_accepted = await office._word_read({"path": str(path)})
    assert read_accepted["revisions"] == []
    assert "合同金额为二百元，付款周期三十天。" in read_accepted["text"]
    assert "一百元" not in read_accepted["text"]

    redo = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "track_replace", "find": "二百元", "replace": "三百元", "author": "复核人"}
            ],
        }
    )
    assert redo["ok"] is True, redo
    rejected = await office._word_edit(
        {"path": str(path), "operations": [{"op": "reject_changes"}]}
    )
    assert rejected["ok"] is True, rejected
    assert rejected["revisions_rejected"] == 2
    assert rejected["revision_count"] == 0
    read_rejected = await office._word_read({"path": str(path)})
    assert read_rejected["revisions"] == []
    assert "合同金额为二百元，付款周期三十天。" in read_rejected["text"]
    assert "三百元" not in read_rejected["text"]

    enabled = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_track_changes", "enabled": True}]}
    )
    assert enabled["ok"] is True, enabled
    assert enabled["track_changes"] is True
    assert enabled["track_changes_updated"] == 1
    assert (await office._word_read({"path": str(path)}))["track_changes"] is True
    with zipfile.ZipFile(path) as archive:
        settings_xml = archive.read("word/settings.xml").decode("utf-8")
        assert "trackChanges" in settings_xml
    disabled = await office._word_edit(
        {"path": str(path), "operations": [{"op": "set_track_changes", "enabled": False}]}
    )
    assert disabled["ok"] is True, disabled
    assert disabled["track_changes"] is False
    assert (await office._word_read({"path": str(path)}))["track_changes"] is False

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_track_changes"}, "INVALID_INPUT"),
        ({"op": "set_track_changes", "enabled": "yes"}, "INVALID_INPUT"),
        ({"op": "set_track_changes", "enabled": 1}, "INVALID_INPUT"),
        ({"op": "track_replace", "find": "", "replace": "x"}, "INVALID_INPUT"),
        ({"op": "track_replace", "find": "不存在", "replace": "x"}, "INVALID_INPUT"),
        ({"op": "track_replace", "find": "合同", "replace": "x", "scope": "headers"}, "INVALID_INPUT"),
        ({"op": "track_replace", "find": "合同", "replace": "x", "author": "长" * 51}, "INVALID_INPUT"),
        ({"op": "compare_document"}, "INVALID_INPUT"),
        ({"op": "compare_document", "compare_path": str(office_dir / "missing.docx")}, "FILE_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_compare_document_marks_revisions(office_dir: Path):
    baseline = office_dir / "compare-baseline.docx"
    revised = office_dir / "compare-revised.docx"
    created_base = await office._word_create(
        {
            "path": str(baseline),
            "title": "",
            "blocks": [
                {"type": "paragraph", "text": "第一段"},
                {"type": "paragraph", "text": "第二段旧内容"},
                {"type": "paragraph", "text": "第三段"},
            ],
        }
    )
    assert created_base["ok"] is True, created_base
    created_revised = await office._word_create(
        {
            "path": str(revised),
            "title": "",
            "blocks": [
                {"type": "paragraph", "text": "第一段"},
                {"type": "paragraph", "text": "第二段新内容"},
                {"type": "paragraph", "text": "第四段"},
            ],
        }
    )
    assert created_revised["ok"] is True, created_revised
    compared = await office._word_edit(
        {
            "path": str(revised),
            "operations": [
                {"op": "compare_document", "compare_path": str(baseline), "author": "比对员"}
            ],
        }
    )
    assert compared["ok"] is True, compared
    assert compared["compare_inserted"] == 2
    assert compared["compare_deleted"] == 2
    assert compared["compare_unchanged"] == 1
    assert compared["revision_count"] == 4
    read_compared = await office._word_read({"path": str(revised)})
    revisions = read_compared["revisions"]
    deletes = [item for item in revisions if item["type"] == "delete"]
    inserts = [item for item in revisions if item["type"] == "insert"]
    assert [item["text"] for item in deletes] == ["第二段旧内容", "第三段"]
    assert [item["text"] for item in inserts] == ["第二段新内容", "第四段"]
    assert all(item["author"] == "比对员" for item in revisions)

    accepted = await office._word_edit(
        {"path": str(revised), "operations": [{"op": "accept_changes"}]}
    )
    assert accepted["ok"] is True, accepted
    assert accepted["revision_count"] == 0
    read_accepted = await office._word_read({"path": str(revised)})
    accepted_texts = [item["text"] for item in read_accepted["paragraphs"]]
    assert accepted_texts == ["第一段", "第二段新内容", "第四段"]

    # 再比较一次，验证拒绝全部修订后回到原稿内容
    compared_again = await office._word_edit(
        {
            "path": str(revised),
            "operations": [
                {"op": "compare_document", "compare_path": str(baseline), "author": "比对员"}
            ],
        }
    )
    assert compared_again["ok"] is True, compared_again
    assert compared_again["compare_inserted"] == 2
    assert compared_again["compare_deleted"] == 2
    rejected = await office._word_edit(
        {"path": str(revised), "operations": [{"op": "reject_changes"}]}
    )
    assert rejected["ok"] is True, rejected
    assert rejected["revision_count"] == 0
    read_rejected = await office._word_read({"path": str(revised)})
    rejected_texts = [item["text"] for item in read_rejected["paragraphs"]]
    assert rejected_texts == ["第一段", "第二段旧内容", "第三段"]


@pytest.mark.asyncio
async def test_word_footnotes_endnotes_add_read_update_delete(office_dir: Path):
    import zipfile

    from docx import Document

    path = office_dir / "notes.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "注释测试",
            "blocks": [
                {"type": "paragraph", "text": "正文第一段"},
                {"type": "paragraph", "text": "正文第二段"},
            ],
        }
    )
    assert created["ok"] is True, created
    initial = await office._word_read({"path": str(path)})
    assert initial["footnotes"] == []
    assert initial["endnotes"] == []
    assert initial["footnote_count"] == 0
    assert initial["endnote_count"] == 0

    added = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_footnote", "index": 2, "text": "脚注内容"},
                {"op": "add_endnote", "index": 1, "text": "尾注说明"},
            ],
        }
    )
    assert added["ok"] is True, added
    assert added["footnotes_added"] == 1
    assert added["endnotes_added"] == 1
    assert added["footnote_count"] == 1
    assert added["endnote_count"] == 1
    read = await office._word_read({"path": str(path)})
    assert read["footnotes"] == [
        {"id": 1, "type": "footnote", "text": "脚注内容", "paragraph": 2, "anchor_text": "正文第二段"}
    ]
    assert read["endnotes"] == [
        {"id": 1, "type": "endnote", "text": "尾注说明", "paragraph": 1, "anchor_text": "正文第一段"}
    ]
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        assert "word/footnotes.xml" in names
        assert "word/endnotes.xml" in names
        document_xml = archive.read("word/document.xml").decode("utf-8")
        assert "w:footnoteReference" in document_xml
        assert "w:endnoteReference" in document_xml
        styles_xml = archive.read("word/styles.xml").decode("utf-8")
        assert "FootnoteText" in styles_xml
        assert "FootnoteReference" in styles_xml
        assert "EndnoteText" in styles_xml
        assert "EndnoteReference" in styles_xml
        settings_xml = archive.read("word/settings.xml").decode("utf-8")
        assert "footnotePr" in settings_xml
        assert "endnotePr" in settings_xml
    # 重新用 python-docx 打开应保持完整
    reopened = Document(str(path))
    assert len(reopened.paragraphs) >= 3
    del reopened

    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "update_footnote", "id": 1, "text": "更新后的脚注"},
                {"op": "update_endnote", "id": 1, "text": "更新后的尾注"},
            ],
        }
    )
    assert updated["ok"] is True, updated
    assert updated["footnotes_updated"] == 1
    assert updated["endnotes_updated"] == 1
    read_updated = await office._word_read({"path": str(path)})
    assert read_updated["footnotes"][0]["text"] == "更新后的脚注"
    assert read_updated["endnotes"][0]["text"] == "更新后的尾注"

    deleted = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "delete_footnote", "id": 1},
                {"op": "delete_endnote", "id": 1},
            ],
        }
    )
    assert deleted["ok"] is True, deleted
    assert deleted["footnotes_deleted"] == 1
    assert deleted["endnotes_deleted"] == 1
    assert deleted["footnote_count"] == 0
    assert deleted["endnote_count"] == 0
    read_deleted = await office._word_read({"path": str(path)})
    assert read_deleted["footnotes"] == []
    assert read_deleted["endnotes"] == []
    raw_doc = Document(str(path))
    assert "w:footnoteReference" not in raw_doc.element.body.xml
    assert "w:endnoteReference" not in raw_doc.element.body.xml
    del raw_doc

    before = path.read_bytes()
    bad_cases = [
        ({"op": "add_footnote"}, "INVALID_INPUT"),
        ({"op": "add_footnote", "index": 0}, "INVALID_INPUT"),
        ({"op": "add_footnote", "index": 9, "text": "越界"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_footnote", "index": 1, "text": ""}, "INVALID_INPUT"),
        ({"op": "add_footnote", "index": 1, "text": "长" * 2001}, "INVALID_INPUT"),
        ({"op": "add_footnote", "index": True, "text": "类型"}, "INVALID_INPUT"),
        ({"op": "add_footnote", "index": 1.5, "text": "类型"}, "INVALID_INPUT"),
        ({"op": "add_endnote", "index": 9, "text": "越界"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "update_footnote", "id": 99, "text": "不存在"}, "NOTE_NOT_FOUND"),
        ({"op": "update_footnote", "id": "x", "text": "类型"}, "INVALID_INPUT"),
        ({"op": "update_footnote", "id": True, "text": "类型"}, "INVALID_INPUT"),
        ({"op": "update_footnote", "id": 1, "text": "  "}, "INVALID_INPUT"),
        ({"op": "delete_footnote", "id": 99}, "NOTE_NOT_FOUND"),
        ({"op": "delete_footnote"}, "INVALID_INPUT"),
        ({"op": "delete_endnote", "id": 1.5}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_chart_secondary_axis(office_dir: Path):
    import zipfile

    path = office_dir / "secondary-axis.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "销售额", "成本"],
                ["1月", 120, 80],
                ["2月", 150, 90],
                ["3月", 180, 100],
            ],
        }
    )
    assert created["ok"] is True, created
    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "range": "A1:C4",
                    "chart_type": "column",
                    "title": "双轴对比",
                    "anchor": "F2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "data_range": "B1:B4",
                    "chart_type": "pie",
                    "anchor": "F20",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "data_range": "B1:B4",
                    "chart_type": "line",
                    "anchor": "F36",
                },
            ],
        }
    )
    assert added["ok"] is True, added
    initial = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    initial_chart = initial["sheets"][0]["charts"][0]
    assert len(initial_chart["series"]) == 2
    assert all(item["secondary_axis"] is False for item in initial_chart["series"])
    assert initial_chart["secondary_axis"]["enabled"] is False
    assert initial_chart["secondary_axis"]["series"] == []

    moved = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [1]}
            ],
        }
    )
    assert moved["ok"] is True, moved
    assert moved["chart_secondary_axis_updated"] == 1
    read_moved = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    moved_chart = read_moved["sheets"][0]["charts"][0]
    assert len(moved_chart["series"]) == 2
    assert [item["secondary_axis"] for item in moved_chart["series"]] == [False, True]
    assert "B1" in moved_chart["series"][0]["name_ref"]
    assert "C1" in moved_chart["series"][1]["name_ref"]
    assert moved_chart["secondary_axis"]["enabled"] is True
    assert moved_chart["secondary_axis"]["series"] == [1]
    assert moved_chart["secondary_axis"]["title"] == ""
    with zipfile.ZipFile(path) as archive:
        chart_name = next(
            name for name in archive.namelist() if name.startswith("xl/charts/chart") and name.endswith(".xml")
        )
        # 找到第一个图表的 XML（F2 锚点对应第一张图表）
        chart_xml = archive.read("xl/charts/chart1.xml").decode("utf-8")
        assert chart_xml.count("<valAx") >= 2
        assert chart_xml.count("<catAx") >= 2
        assert 'axPos val="r"' in chart_xml
        assert '<delete val="1"/>' in chart_xml

    # 更换次坐标轴系列：把销售额换到次坐标轴，成本回到主坐标轴
    switched = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [0]}
            ],
        }
    )
    assert switched["ok"] is True, switched
    read_switched = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    switched_chart = read_switched["sheets"][0]["charts"][0]
    assert len(switched_chart["series"]) == 2
    by_ref = {item["name_ref"]: item for item in switched_chart["series"]}
    sales_series = next(item for item in switched_chart["series"] if "B1" in item["name_ref"])
    cost_series = next(item for item in switched_chart["series"] if "C1" in item["name_ref"])
    assert sales_series["secondary_axis"] is True
    assert cost_series["secondary_axis"] is False
    assert switched_chart["secondary_axis"]["series"] == [1]

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": []}
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    cleared_chart = read_cleared["sheets"][0]["charts"][0]
    assert len(cleared_chart["series"]) == 2
    assert all(item["secondary_axis"] is False for item in cleared_chart["series"])
    assert cleared_chart["secondary_axis"]["enabled"] is False
    with zipfile.ZipFile(path) as archive:
        chart_xml = archive.read("xl/charts/chart1.xml").decode("utf-8")
        assert chart_xml.count("<valAx") == 1
        assert chart_xml.count("<catAx") == 1

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 1, "series": [0]}, "INVALID_INPUT"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [0, 1]}, "INVALID_INPUT"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [0, 0]}, "INVALID_INPUT"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [2]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [-1]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": "1"}, "INVALID_INPUT"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [True]}, "INVALID_INPUT"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [1.5]}, "INVALID_INPUT"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 2, "series": [0]}, "INVALID_INPUT"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 9, "series": [0]}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [1], "extra": 1}, "INVALID_INPUT"),
        ({"op": "set_chart_secondary_axis", "sheet": "不存在", "index": 0, "series": [1]}, "SHEET_NOT_FOUND"),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_pivot_table_create_and_read(office_dir: Path):
    import zipfile

    path = office_dir / "pivot.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["部门", "月份", "金额"],
                ["销售", "1月", 100],
                ["销售", "2月", 150],
                ["技术", "1月", 200],
                ["技术", "2月", 120],
            ],
        }
    )
    assert created["ok"] is True, created
    created_pivot = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "create_pivot_table",
                    "sheet": "Sheet1",
                    "source_range": "A1:C5",
                    "row_fields": ["部门"],
                    "column_fields": ["月份"],
                    "value_fields": [{"column": "金额", "aggregate": "sum"}],
                    "destination": "F2",
                }
            ],
        }
    )
    assert created_pivot["ok"] is True, created_pivot
    assert created_pivot["pivot_tables_created"] == 1
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        assert "xl/pivotTables/pivotTable1.xml" in names
        assert "xl/pivotCache/pivotCacheDefinition1.xml" in names
        assert "xl/pivotCache/pivotCacheRecords1.xml" in names
        pivot_xml = archive.read("xl/pivotTables/pivotTable1.xml").decode("utf-8")
        assert "name=\"数据透视表1\"" in pivot_xml
        assert 'ref="F2:I5"' in pivot_xml
        assert 'axis="axisRow"' in pivot_xml
        assert 'axis="axisCol"' in pivot_xml
        assert "求和项:金额" in pivot_xml

    read_one = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    sheet_one = read_one["sheets"][0]
    assert len(sheet_one["pivot_tables"]) == 1
    pivot_info = sheet_one["pivot_tables"][0]
    assert pivot_info["name"] == "数据透视表1"
    assert pivot_info["location"] == "F2:I5"
    assert pivot_info["source_sheet"] == "Sheet1"
    assert pivot_info["source_range"] == "A1:C5"
    assert pivot_info["row_fields"] == ["部门"]
    assert pivot_info["column_fields"] == ["月份"]
    assert pivot_info["value_fields"] == [
        {"field": "金额", "column": "求和项:金额", "aggregate": "sum"}
    ]
    values = sheet_one["values"]
    assert values[0][5:9] == ["部门\\月份", "1月", "2月", "总计"]
    assert values[1][5:9] == ["销售", 100, 150, 250]
    assert values[2][5:9] == ["技术", 200, 120, 320]
    assert values[3][5:9] == ["总计", 300, 270, 570]

    second_pivot = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "create_pivot_table",
                    "sheet": "Sheet1",
                    "source_range": "A1:C5",
                    "row_fields": ["部门"],
                    "value_fields": [{"column": "金额", "aggregate": "average", "name": "平均金额"}],
                    "destination": "F10",
                    "name": "部门平均",
                }
            ],
        }
    )
    assert second_pivot["ok"] is True, second_pivot
    assert second_pivot["pivot_tables_created"] == 1
    read_two = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    sheet_two = read_two["sheets"][0]
    assert [item["name"] for item in sheet_two["pivot_tables"]] == ["数据透视表1", "部门平均"]
    assert sheet_two["pivot_tables"][1]["row_fields"] == ["部门"]
    assert sheet_two["pivot_tables"][1]["column_fields"] == []
    assert sheet_two["pivot_tables"][1]["value_fields"] == [
        {"field": "金额", "column": "平均金额", "aggregate": "average"}
    ]
    second_values = sheet_two["values"]
    assert second_values[8][5:7] == ["部门", "平均金额"]
    assert second_values[9][5:7] == ["销售", 125]
    assert second_values[10][5:7] == ["技术", 160]
    assert second_values[11][5:7] == ["总计", 142.5]

    # 其它编辑操作后透视表仍然保留
    edited = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_cell", "sheet": "Sheet1", "cell": "C6", "value": "备注"}
            ],
        }
    )
    assert edited["ok"] is True, edited
    after_edit = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    assert [item["name"] for item in after_edit["sheets"][0]["pivot_tables"]] == [
        "数据透视表1",
        "部门平均",
    ]

    before = path.read_bytes()
    bad_cases = [
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门", "月份"],
                "value_fields": [{"column": "金额"}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["不存在"],
                "value_fields": [{"column": "金额"}],
                "destination": "L2",
            },
            "COLUMN_NOT_FOUND",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "column_fields": ["月份", "金额"],
                "value_fields": [{"column": "金额"}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "column_fields": ["部门"],
                "value_fields": [{"column": "金额"}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额"}, {"column": "金额"}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额", "aggregate": "median"}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额", "extra": 1}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "部门"}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额"}],
                "destination": "A2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额"}],
                "destination": "12A",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额"}],
                "destination": "L2",
                "name": "部门平均",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "source_range": "A1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额"}],
                "destination": "L2",
            },
            "INVALID_RANGE",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "source_range": "A1:C1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额"}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额"}],
                "target_sheet": "不存在",
                "destination": "L2",
            },
            "SHEET_NOT_FOUND",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额"}],
                "destination": "L2",
                "extra": 1,
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_table_merge_cells(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "table-merge.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "合并测试",
            "blocks": [
                {
                    "type": "table",
                    "headers": ["项目", "金额", "备注"],
                    "rows": [["A", "100", "x"], ["B", "200", "y"], ["C", "300", "z"]],
                }
            ],
        }
    )
    assert created["ok"] is True, created
    merged = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "merge_table_cells",
                    "table": 0,
                    "row": 0,
                    "col": 1,
                    "row_span": 2,
                    "col_span": 2,
                }
            ],
        }
    )
    assert merged["ok"] is True, merged
    assert merged["table_cells_merged"] == 1
    raw_doc = Document(str(path))
    table = raw_doc.tables[0]
    assert len(table.rows) == 4
    assert len(table.rows[0]._tr.tc_lst) == 2
    assert len(table.rows[1]._tr.tc_lst) == 2
    assert len(table.rows[2]._tr.tc_lst) == 3
    top_left = table.rows[0]._tr.tc_lst[1]
    top_pr = top_left.tcPr
    assert top_pr is not None
    grid_span = top_pr.find(qn("w:gridSpan"))
    assert grid_span is not None and grid_span.get(qn("w:val")) == "2"
    v_merge = top_pr.find(qn("w:vMerge"))
    assert v_merge is not None and v_merge.get(qn("w:val")) == "restart"
    continuation = table.rows[1]._tr.tc_lst[1]
    continuation_pr = continuation.tcPr
    assert continuation_pr is not None
    continuation_span = continuation_pr.find(qn("w:gridSpan"))
    assert continuation_span is not None and continuation_span.get(qn("w:val")) == "2"
    continuation_merge = continuation_pr.find(qn("w:vMerge"))
    assert continuation_merge is not None and continuation_merge.get(qn("w:val")) is None
    merged_text = "".join(node.text or "" for node in top_left.iter(qn("w:t")))
    for piece in ("金额", "备注", "100", "x"):
        assert piece in merged_text
    del raw_doc
    reopen = Document(str(path))
    assert "金额" in reopen.tables[0].cell(0, 1).text
    del reopen
    read_after = await office._word_read({"path": str(path)})
    assert read_after["ok"] is True

    # 单列纵向合并
    horizontal_path = office_dir / "table-merge-horizontal.docx"
    created_h = await office._word_create(
        {
            "path": str(horizontal_path),
            "title": "横向合并",
            "blocks": [
                {
                    "type": "table",
                    "headers": ["甲", "乙", "丙"],
                    "rows": [["1", "2", "3"]],
                }
            ],
        }
    )
    assert created_h["ok"] is True, created_h
    merged_h = await office._word_edit(
        {
            "path": str(horizontal_path),
            "operations": [
                {"op": "merge_table_cells", "table": 0, "row": 0, "col": 0, "col_span": 3}
            ],
        }
    )
    assert merged_h["ok"] is True, merged_h
    raw_h = Document(str(horizontal_path))
    assert len(raw_h.tables[0].rows[0]._tr.tc_lst) == 1
    assert len(raw_h.tables[0].rows[1]._tr.tc_lst) == 3
    row0_text = "".join(node.text or "" for node in raw_h.tables[0].rows[0]._tr.iter(qn("w:t")))
    assert all(piece in row0_text for piece in ("甲", "乙", "丙"))
    del raw_h

    before = path.read_bytes()
    bad_cases = [
        ({"op": "merge_table_cells", "table": 0, "row": 0, "col": 0, "col_span": 2}, "INVALID_INPUT"),
        ({"op": "merge_table_cells", "table": 0, "row": "x", "col": 0, "col_span": 2}, "INVALID_INPUT"),
        ({"op": "merge_table_cells", "table": 0, "row": True, "col": 0, "col_span": 2}, "INVALID_INPUT"),
        ({"op": "merge_table_cells", "table": 0, "row": 2, "col": 0, "col_span": 1}, "INVALID_INPUT"),
        ({"op": "merge_table_cells", "table": 0, "row": 2, "col": 0, "col_span": 0}, "INVALID_INPUT"),
        ({"op": "merge_table_cells", "table": 0, "row": 2, "col": 0, "col_span": -1}, "INVALID_INPUT"),
        ({"op": "merge_table_cells", "table": 0, "row": 2, "col": 2, "col_span": 2}, "INDEX_OUT_OF_RANGE"),
        ({"op": "merge_table_cells", "table": 0, "row": 3, "col": 0, "row_span": 2}, "INDEX_OUT_OF_RANGE"),
        ({"op": "merge_table_cells", "table": 0, "row": -1, "col": 0, "col_span": 2}, "INDEX_OUT_OF_RANGE"),
        ({"op": "merge_table_cells", "table": 0, "row": 0, "col": 0, "col_span": 2}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_insert_table_of_contents(office_dir: Path):
    import zipfile

    from docx import Document

    path = office_dir / "toc.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "目录测试",
            "blocks": [
                {"type": "heading", "text": "第一章 概述", "level": 1},
                {"type": "paragraph", "text": "正文内容"},
                {"type": "heading", "text": "1.1 背景", "level": 2},
            ],
        }
    )
    assert created["ok"] is True, created
    inserted = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "insert_table_of_contents", "levels": 2, "title": "目录", "index": 1}
            ],
        }
    )
    assert inserted["ok"] is True, inserted
    assert inserted["table_of_contents_inserted"] == 1
    assert inserted["table_of_contents_count"] == 1
    read_after = await office._word_read({"path": str(path)})
    assert len(read_after["table_of_contents"]) == 1
    toc_info = read_after["table_of_contents"][0]
    assert toc_info["levels"] == 2
    assert 'TOC \\o "1-2" \\h \\z \\u' in toc_info["instruction"]
    assert toc_info["paragraph"] == 2
    assert [item["text"] for item in read_after["paragraphs"][:4]] == [
        "目录测试",
        "目录",
        "（目录将在打开文档时自动更新）",
        "第一章 概述",
    ]
    with zipfile.ZipFile(path) as archive:
        document_xml = archive.read("word/document.xml").decode("utf-8")
        assert "fldChar" in document_xml
        assert 'TOC \\o "1-2" \\h \\z \\u' in document_xml
        settings_xml = archive.read("word/settings.xml").decode("utf-8")
        assert "updateFields" in settings_xml
        assert 'w:val="true"' in settings_xml
    raw_doc = Document(str(path))
    assert len(raw_doc.paragraphs) >= 5
    del raw_doc

    appended = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "insert_table_of_contents", "levels": 1, "title": ""}
            ],
        }
    )
    assert appended["ok"] is True, appended
    assert appended["table_of_contents_count"] == 2
    read_two = await office._word_read({"path": str(path)})
    assert [item["levels"] for item in read_two["table_of_contents"]] == [2, 1]

    before = path.read_bytes()
    bad_cases = [
        ({"op": "insert_table_of_contents", "levels": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "insert_table_of_contents", "levels": 7}, "INDEX_OUT_OF_RANGE"),
        ({"op": "insert_table_of_contents", "levels": True}, "INVALID_INPUT"),
        ({"op": "insert_table_of_contents", "levels": 1.5}, "INVALID_INPUT"),
        ({"op": "insert_table_of_contents", "levels": "3"}, "INVALID_INPUT"),
        ({"op": "insert_table_of_contents", "title": "长" * 101}, "INVALID_INPUT"),
        ({"op": "insert_table_of_contents", "index": True}, "INVALID_INPUT"),
        ({"op": "insert_table_of_contents", "index": 99}, "INDEX_OUT_OF_RANGE"),
        ({"op": "insert_table_of_contents", "index": -1}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_align_and_distribute_shapes(office_dir: Path):
    path = office_dir / "align-shapes.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "对齐测试", "slides": [{"title": "排版页", "bullets": []}]}
    )
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_textbox", "slide": 0, "text": "A", "left": 1, "top": 1, "width": 2, "height": 1},
                {"op": "add_textbox", "slide": 0, "text": "B", "left": 4, "top": 2.5, "width": 3, "height": 1.2},
                {"op": "add_textbox", "slide": 0, "text": "C", "left": 8, "top": 4, "width": 1.5, "height": 1.5},
            ],
        }
    )
    assert added["ok"] is True, added
    read_one = await office._ppt_read({"path": str(path)})
    slide_one = read_one["slides"][0]
    target_texts = {"A", "B", "C"}
    target_indices = [
        shape["shape"]
        for shape in slide_one["shapes"]
        if shape.get("text") in target_texts
    ]
    assert len(target_indices) == 3

    async def shape_snapshot():
        read_temp = await office._ppt_read({"path": str(path)})
        shapes = read_temp["slides"][0]["shapes"]
        return {shape["shape"]: shape for shape in shapes}

    distributed = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "distribute_shapes", "slide": 0, "shapes": target_indices, "direction": "horizontal"}
            ],
        }
    )
    assert distributed["ok"] is True, distributed
    snapshot = await shape_snapshot()
    ordered = sorted(
        (snapshot[idx] for idx in target_indices), key=lambda item: item["left"]
    )
    gap_first = ordered[1]["left"] - (ordered[0]["left"] + ordered[0]["width"])
    gap_second = ordered[2]["left"] - (ordered[1]["left"] + ordered[1]["width"])
    assert abs(gap_first - gap_second) <= 0.03
    assert abs(ordered[0]["left"] - 1.0) <= 0.02
    assert abs((ordered[-1]["left"] + ordered[-1]["width"]) - 9.5) <= 0.02

    aligned_top = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "align_shapes", "slide": 0, "shapes": target_indices, "align": "top"}
            ],
        }
    )
    assert aligned_top["ok"] is True, aligned_top
    snapshot = await shape_snapshot()
    tops = [snapshot[idx]["top"] for idx in target_indices]
    assert max(tops) - min(tops) <= 0.02

    aligned_right = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "align_shapes",
                    "slide": 0,
                    "shapes": target_indices,
                    "align": "right",
                    "relative_to": "slide",
                }
            ],
        }
    )
    assert aligned_right["ok"] is True, aligned_right
    snapshot = await shape_snapshot()
    slide_width = read_one["slide_width_in"]
    rights = [snapshot[idx]["left"] + snapshot[idx]["width"] for idx in target_indices]
    assert all(abs(right - slide_width) <= 0.02 for right in rights)

    aligned_middle = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "align_shapes",
                    "slide": 0,
                    "shapes": target_indices,
                    "align": "middle",
                    "relative_to": "slide",
                }
            ],
        }
    )
    assert aligned_middle["ok"] is True, aligned_middle
    snapshot = await shape_snapshot()
    slide_height = read_one["slide_height_in"]
    centers = [snapshot[idx]["top"] + snapshot[idx]["height"] / 2 for idx in target_indices]
    assert all(abs(center - slide_height / 2) <= 0.02 for center in centers)

    # 纵向等距分布：重置纵坐标后检查间距一致
    reset = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_shape_position", "slide": 0, "shape": target_indices[0], "top": 1},
                {"op": "set_shape_position", "slide": 0, "shape": target_indices[1], "top": 2.5},
                {"op": "set_shape_position", "slide": 0, "shape": target_indices[2], "top": 4},
            ],
        }
    )
    assert reset["ok"] is True, reset
    vertical = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "distribute_shapes", "slide": 0, "shapes": target_indices, "direction": "vertical"}
            ],
        }
    )
    assert vertical["ok"] is True, vertical
    snapshot = await shape_snapshot()
    ordered_v = sorted((snapshot[idx] for idx in target_indices), key=lambda item: item["top"])
    gap_v1 = ordered_v[1]["top"] - (ordered_v[0]["top"] + ordered_v[0]["height"])
    gap_v2 = ordered_v[2]["top"] - (ordered_v[1]["top"] + ordered_v[1]["height"])
    assert abs(gap_v1 - gap_v2) <= 0.03
    assert abs(ordered_v[0]["top"] - 1.0) <= 0.02
    assert abs((ordered_v[-1]["top"] + ordered_v[-1]["height"]) - 5.5) <= 0.02

    before = path.read_bytes()
    bad_cases = [
        ({"op": "align_shapes", "slide": 0, "shapes": target_indices, "align": "diagonal"}, "INVALID_INPUT"),
        ({"op": "align_shapes", "slide": 0, "shapes": target_indices, "align": "left", "relative_to": "page"}, "INVALID_INPUT"),
        ({"op": "align_shapes", "slide": 0, "shapes": target_indices, "align": "left", "extra": 1}, "INVALID_INPUT"),
        ({"op": "align_shapes", "slide": 0, "shapes": [target_indices[0]], "align": "left"}, "INVALID_INPUT"),
        ({"op": "align_shapes", "slide": 0, "shapes": "2,3,4", "align": "left"}, "INVALID_INPUT"),
        ({"op": "align_shapes", "slide": 0, "shapes": [target_indices[0], target_indices[0]], "align": "left"}, "INVALID_INPUT"),
        ({"op": "align_shapes", "slide": 0, "shapes": [target_indices[0], True], "align": "left"}, "INVALID_INPUT"),
        ({"op": "align_shapes", "slide": 0, "shapes": [target_indices[0], 99], "align": "left"}, "INDEX_OUT_OF_RANGE"),
        ({"op": "distribute_shapes", "slide": 0, "shapes": target_indices[:2], "direction": "horizontal"}, "INVALID_INPUT"),
        ({"op": "distribute_shapes", "slide": 0, "shapes": target_indices, "direction": "diagonal"}, "INVALID_INPUT"),
        ({"op": "distribute_shapes", "slide": 0, "shapes": target_indices, "direction": "horizontal", "extra": 1}, "INVALID_INPUT"),
        ({"op": "align_shapes", "slide": 9, "shapes": target_indices, "align": "left"}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_add_chart_extended_types(office_dir: Path):
    import zipfile

    path = office_dir / "chart-types.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "销售额", "成本"],
                ["1月", 120, 80],
                ["2月", 150, 90],
                ["3月", 180, 100],
            ],
        }
    )
    assert created["ok"] is True, created
    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "area", "title": "面积图", "anchor": "F2"},
                {"op": "add_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "radar", "title": "雷达图", "anchor": "F20"},
                {"op": "add_chart", "sheet": "Sheet1", "data_range": "B1:B4", "categories_range": "A2:A4", "chart_type": "doughnut", "title": "圆环图", "anchor": "F38"},
            ],
        }
    )
    assert added["ok"] is True, added
    read_after = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    charts = read_after["sheets"][0]["charts"]
    assert [chart["chart_type"] for chart in charts] == ["area", "radar", "doughnut"]
    assert [chart["title"] for chart in charts] == ["面积图", "雷达图", "圆环图"]
    assert len(charts[0]["series"]) == 2
    assert len(charts[1]["series"]) == 2
    assert len(charts[2]["series"]) == 1
    with zipfile.ZipFile(path) as archive:
        chart_names = sorted(
            name for name in archive.namelist() if name.startswith("xl/charts/chart") and name.endswith(".xml")
        )
        combined = "".join(archive.read(name).decode("utf-8") for name in chart_names)
        assert "<areaChart" in combined
        assert "<radarChart" in combined
        assert "<doughnutChart" in combined

    before = path.read_bytes()
    bad = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "waterfall", "anchor": "F56"}
            ],
        }
    )
    assert bad["ok"] is False and bad["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_add_chart_extended_types_and_stacked(office_dir: Path):
    path = office_dir / "ppt-chart-types.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "图表类型", "slides": [{"title": "扩展图表", "bullets": []}]}
    )
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "slide": 0,
                    "chart_type": "area",
                    "categories": ["1月", "2月", "3月"],
                    "series": [{"name": "销售额", "values": [10, 20, 30]}, {"name": "成本", "values": [5, 8, 12]}],
                    "title": "面积图",
                    "left": 0.5,
                    "top": 1.2,
                    "width": 4.5,
                    "height": 3,
                },
                {
                    "op": "add_chart",
                    "slide": 0,
                    "chart_type": "radar",
                    "categories": ["速度", "质量", "成本", "服务"],
                    "series": [{"name": "方案A", "values": [4, 5, 3, 4]}],
                    "title": "雷达图",
                    "left": 5.2,
                    "top": 1.2,
                    "width": 4.3,
                    "height": 3,
                },
                {
                    "op": "add_chart",
                    "slide": 0,
                    "chart_type": "doughnut",
                    "categories": ["销售", "技术"],
                    "series": [{"name": "占比", "values": [60, 40]}],
                    "title": "圆环图",
                    "left": 0.5,
                    "top": 4.4,
                    "width": 4.5,
                    "height": 3,
                },
                {
                    "op": "add_chart",
                    "slide": 0,
                    "chart_type": "column_stacked",
                    "categories": ["Q1", "Q2"],
                    "series": [{"name": "线上", "values": [10, 15]}, {"name": "线下", "values": [5, 7]}],
                    "title": "堆积柱形图",
                    "left": 5.2,
                    "top": 4.4,
                    "width": 4.3,
                    "height": 3,
                },
            ],
        }
    )
    assert added["ok"] is True, added
    read_after = await office._ppt_read({"path": str(path)})
    charts = [shape for shape in read_after["slides"][0]["shapes"] if shape.get("kind") == "chart"]
    chart_types = {shape["title"]: shape["chart_type"] for shape in charts}
    assert chart_types["面积图"] == "area"
    assert chart_types["雷达图"] == "radar"
    assert chart_types["圆环图"] == "doughnut"
    assert chart_types["堆积柱形图"] == "column_stacked"
    doughnut_chart = next(shape for shape in charts if shape["title"] == "圆环图")
    assert len(doughnut_chart["series"]) == 1
    assert doughnut_chart["series"][0]["name"] == "占比"
    assert doughnut_chart["series"][0]["values"] == [60, 40]
    area_chart = next(shape for shape in charts if shape["title"] == "面积图")
    assert area_chart["categories"] == ["1月", "2月", "3月"]
    assert len(area_chart["series"]) == 2
    stacked_chart = next(shape for shape in charts if shape["title"] == "堆积柱形图")
    assert stacked_chart["chart_type"] == "column_stacked"
    assert len(stacked_chart["series"]) == 2

    # 修改圆环图数据仍只允许一组系列
    updated = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_data",
                    "slide": 0,
                    "shape": doughnut_chart["shape"],
                    "categories": ["销售", "技术", "行政"],
                    "series": [{"name": "占比", "values": [50, 30, 20]}],
                }
            ],
        }
    )
    assert updated["ok"] is True, updated
    read_updated = await office._ppt_read({"path": str(path)})
    updated_doughnut = next(
        shape for shape in read_updated["slides"][0]["shapes"] if shape.get("title") == "圆环图"
    )
    assert len(updated_doughnut["series"]) == 1
    assert updated_doughnut["series"][0]["name"] == "占比"
    assert updated_doughnut["series"][0]["values"] == [50, 30, 20]

    before = path.read_bytes()
    bad_cases = [
        (
            {
                "op": "add_chart",
                "slide": 0,
                "chart_type": "doughnut",
                "categories": ["A", "B"],
                "series": [{"name": "甲", "values": [1, 2]}, {"name": "乙", "values": [2, 3]}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_data",
                "slide": 0,
                "shape": doughnut_chart["shape"],
                "categories": ["A", "B"],
                "series": [{"name": "甲", "values": [1, 2]}, {"name": "乙", "values": [2, 3]}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_chart",
                "slide": 0,
                "chart_type": "waterfall",
                "categories": ["A", "B"],
                "series": [{"name": "甲", "values": [1, 2]}],
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_header_footer_image_set_replace_clear(office_dir: Path):
    import zipfile

    from docx import Document
    from PIL import Image

    header_png = office_dir / "header-logo.png"
    Image.new("RGB", (240, 80), (31, 78, 121)).save(header_png)
    footer_png = office_dir / "footer-mark.png"
    Image.new("RGB", (120, 120), (46, 125, 50)).save(footer_png)
    path = office_dir / "header-footer-image.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "页眉图片测试",
            "blocks": [{"type": "paragraph", "text": "正文内容"}],
        }
    )
    assert created["ok"] is True, created
    setup = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_page_setup", "header_text": "公司内部资料"}],
        }
    )
    assert setup["ok"] is True, setup
    added = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_header_footer_image",
                    "position": "header",
                    "image_path": str(header_png),
                    "width": 3,
                    "align": "center",
                },
                {
                    "op": "set_header_footer_image",
                    "position": "footer",
                    "image_path": str(footer_png),
                    "width": 2,
                    "height": 1,
                    "align": "right",
                },
            ],
        }
    )
    assert added["ok"] is True, added
    assert added["header_footer_images_set"] == 2
    read_one = await office._word_read({"path": str(path)})
    section_one = read_one["sections"][0]
    assert section_one["header_text"] == "公司内部资料"
    assert section_one["header_image_count"] == 1
    assert section_one["footer_image_count"] == 1
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        media = [name for name in names if name.startswith("word/media/")]
        assert len(media) >= 2
        header_names = [name for name in names if name.startswith("word/header")]
        footer_names = [name for name in names if name.startswith("word/footer")]
        assert any("w:drawing" in archive.read(name).decode("utf-8") for name in header_names)
        assert any("w:drawing" in archive.read(name).decode("utf-8") for name in footer_names)

    replaced = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_header_footer_image",
                    "position": "header",
                    "image_path": str(footer_png),
                    "width": 4,
                    "align": "left",
                }
            ],
        }
    )
    assert replaced["ok"] is True, replaced
    read_replaced = await office._word_read({"path": str(path)})
    section_replaced = read_replaced["sections"][0]
    assert section_replaced["header_text"] == "公司内部资料"
    assert section_replaced["header_image_count"] == 1
    assert section_replaced["footer_image_count"] == 1

    cleared = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_header_footer_image", "position": "header", "clear": True}
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._word_read({"path": str(path)})
    section_cleared = read_cleared["sections"][0]
    assert section_cleared["header_text"] == "公司内部资料"
    assert section_cleared["header_image_count"] == 0
    assert section_cleared["footer_image_count"] == 1
    raw_doc = Document(str(path))
    assert len(raw_doc.sections) == 1
    del raw_doc

    before = path.read_bytes()
    bad_cases = [
        ({"op": "set_header_footer_image", "position": "header"}, "INVALID_INPUT"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(header_png), "clear": "yes"}, "INVALID_INPUT"),
        ({"op": "set_header_footer_image", "position": "body", "image_path": str(header_png)}, "INVALID_INPUT"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(header_png), "align": "justify"}, "INVALID_INPUT"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(header_png), "width": 0.4}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(header_png), "height": 31}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(header_png), "width": True}, "INVALID_INPUT"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(header_png), "section": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(header_png), "section": 3}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(header_png), "section": True}, "INVALID_INPUT"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(office_dir / "missing.png")}, "FILE_NOT_FOUND"),
        ({"op": "set_header_footer_image", "position": "header", "image_path": str(header_png), "extra": 1}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_ppt_set_shape_line_dash(office_dir: Path):
    from pptx import Presentation
    from pptx.enum.dml import MSO_LINE_DASH_STYLE

    path = office_dir / "shape-line-dash.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "线型测试", "slides": [{"title": "虚线边框", "bullets": []}]}
    )
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_textbox",
                    "slide": 0,
                    "text": "虚线框",
                    "left": 1,
                    "top": 1.5,
                    "width": 3,
                    "height": 1,
                }
            ],
        }
    )
    assert added["ok"] is True, added
    read_one = await office._ppt_read({"path": str(path)})
    target_shape = next(
        shape for shape in read_one["slides"][0]["shapes"] if shape.get("text") == "虚线框"
    )["shape"]

    styled = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": target_shape,
                    "line_color": "1F4E79",
                    "line_width": 2,
                    "line_dash": "dash",
                }
            ],
        }
    )
    assert styled["ok"] is True, styled
    prs = Presentation(str(path))
    target = list(prs.slides[0].shapes)[target_shape]
    assert target.line.dash_style == MSO_LINE_DASH_STYLE.DASH
    assert round(float(target.line.width) / 12700, 1) == 2.0
    prs2_dash = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_style",
                    "slide": 0,
                    "shape": target_shape,
                    "line_dash": "dash_dot_dot",
                }
            ],
        }
    )
    assert prs2_dash["ok"] is True, prs2_dash
    prs = Presentation(str(path))
    target = list(prs.slides[0].shapes)[target_shape]
    assert target.line.dash_style == MSO_LINE_DASH_STYLE.DASH_DOT_DOT

    before = path.read_bytes()
    bad_cases = [
        (
            {"op": "set_shape_style", "slide": 0, "shape": target_shape, "line_dash": "zigzag"},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_style",
                "slide": 0,
                "shape": target_shape,
                "line_color": "none",
                "line_dash": "dash",
            },
            "INVALID_INPUT",
        ),
        (
            {"op": "set_shape_style", "slide": 0, "shape": target_shape, "fill": "12345"},
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_word_table_columns_with_merges(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "word-table-columns-merged.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "合并表格增删列",
            "blocks": [
                {
                    "type": "table",
                    "headers": ["A", "B", "C", "D"],
                    "rows": [["1", "2", "3", "4"], ["5", "6", "7", "8"]],
                }
            ],
        }
    )
    assert created["ok"] is True, created
    merged = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "merge_table_cells", "table": 0, "row": 0, "col": 1, "col_span": 2},
                {"op": "merge_table_cells", "table": 0, "row": 1, "col": 3, "row_span": 2},
            ],
        }
    )
    assert merged["ok"] is True, merged
    assert merged["table_cells_merged"] == 2

    before_inside = path.read_bytes()
    inside_insert = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_table_column", "table": 0, "col": 2, "values": ["x", "y", "z"]}
            ],
        }
    )
    assert inside_insert["ok"] is False, inside_insert
    assert inside_insert["errorCode"] == "INVALID_INPUT"
    assert path.read_bytes() == before_inside

    deleted = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "delete_table_column", "table": 0, "col": 2}],
        }
    )
    assert deleted["ok"] is True, deleted
    raw_doc = Document(str(path))
    table = raw_doc.tables[0]
    assert len(table._tbl.tblGrid.findall(qn("w:gridCol"))) == 3
    assert [len(row._tr.tc_lst) for row in table.rows] == [3, 3, 3]
    header_merged_tc = table.rows[0]._tr.tc_lst[1]
    header_tc_pr = header_merged_tc.tcPr
    assert header_tc_pr is not None and header_tc_pr.find(qn("w:gridSpan")) is None
    assert "B" in table.cell(0, 1).text and "C" in table.cell(0, 1).text
    vertical_top = table.rows[1]._tr.tc_lst[2].tcPr
    vertical_bottom = table.rows[2]._tr.tc_lst[2].tcPr
    assert vertical_top is not None and vertical_top.find(qn("w:vMerge")) is not None
    assert vertical_top.find(qn("w:vMerge")).get(qn("w:val")) == "restart"
    assert vertical_bottom is not None and vertical_bottom.find(qn("w:vMerge")) is not None
    assert vertical_bottom.find(qn("w:vMerge")).get(qn("w:val")) is None
    del raw_doc

    added = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_table_column",
                    "table": 0,
                    "col": 1,
                    "values": ["新1", "新2", "新3"],
                    "width": 2.0,
                }
            ],
        }
    )
    assert added["ok"] is True, added
    raw_doc = Document(str(path))
    table = raw_doc.tables[0]
    assert len(table._tbl.tblGrid.findall(qn("w:gridCol"))) == 4
    assert [len(row._tr.tc_lst) for row in table.rows] == [4, 4, 4]
    assert table.cell(0, 1).text == "新1"
    assert table.cell(1, 1).text == "新2"
    assert table.cell(2, 1).text == "新3"
    assert table.cell(0, 2).text and "B" in table.cell(0, 2).text and "C" in table.cell(0, 2).text
    assert table.cell(0, 3).text == "D"
    vertical_top = table.rows[1]._tr.tc_lst[3].tcPr
    vertical_bottom = table.rows[2]._tr.tc_lst[3].tcPr
    assert vertical_top is not None and vertical_top.find(qn("w:vMerge")) is not None
    assert vertical_top.find(qn("w:vMerge")).get(qn("w:val")) == "restart"
    assert vertical_bottom is not None and vertical_bottom.find(qn("w:vMerge")) is not None
    assert vertical_bottom.find(qn("w:vMerge")).get(qn("w:val")) is None
    del raw_doc

    before_bad = path.read_bytes()
    bad_cases = [
        ({"op": "delete_table_column", "table": 0}, "INVALID_INPUT"),
        ({"op": "delete_table_column", "table": 0, "col": True}, "INVALID_INPUT"),
        ({"op": "delete_table_column", "table": 0, "col": "1"}, "INVALID_INPUT"),
        ({"op": "delete_table_column", "table": 0, "col": 4}, "INDEX_OUT_OF_RANGE"),
        ({"op": "delete_table_column", "table": 0, "col": -1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "add_table_column", "table": 0, "col": True}, "INVALID_INPUT"),
        ({"op": "add_table_column", "table": 0, "col": 5}, "INDEX_OUT_OF_RANGE"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad


@pytest.mark.asyncio
async def test_word_split_table_cells(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "word-split-cells.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "拆分合并单元格",
            "blocks": [
                {
                    "type": "table",
                    "headers": ["列1", "列2", "列3"],
                    "rows": [["A1", "B1", "C1"], ["A2", "B2", "C2"], ["A3", "B3", "C3"]],
                }
            ],
        }
    )
    assert created["ok"] is True, created
    merged = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "merge_table_cells", "table": 0, "row": 1, "col": 0, "row_span": 2, "col_span": 2}
            ],
        }
    )
    assert merged["ok"] is True, merged
    raw_doc = Document(str(path))
    raw_rows = [[tc for tc in row._tr.tc_lst] for row in raw_doc.tables[0].rows]
    assert [len(cells) for cells in raw_rows] == [3, 2, 2, 3]
    del raw_doc

    split = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "split_table_cells", "table": 0, "row": 2, "col": 1}],
        }
    )
    assert split["ok"] is True, split
    assert split["table_cells_split"] == 1
    raw_doc = Document(str(path))
    table = raw_doc.tables[0]
    raw_rows = [[tc for tc in row._tr.tc_lst] for row in table.rows]
    assert [len(cells) for cells in raw_rows] == [3, 3, 3, 3]
    for row_cells in raw_rows:
        for cell_tc in row_cells:
            cell_pr = cell_tc.tcPr
            if cell_pr is not None:
                assert cell_pr.find(qn("w:gridSpan")) is None
                assert cell_pr.find(qn("w:vMerge")) is None
    assert "A1" in table.cell(1, 0).text and "B1" in table.cell(1, 0).text
    assert "A2" in table.cell(1, 0).text and "B2" in table.cell(1, 0).text
    assert table.cell(1, 1).text.strip() == ""
    assert table.cell(2, 0).text.strip() == ""
    assert table.cell(2, 1).text.strip() == ""
    assert table.cell(1, 2).text == "C1"
    assert table.cell(2, 2).text == "C2"
    assert table.cell(3, 0).text == "A3"
    assert table.cell(3, 1).text == "B3"
    assert table.cell(3, 2).text == "C3"
    del raw_doc

    vertical_merged = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "merge_table_cells", "table": 0, "row": 1, "col": 1, "row_span": 2, "col_span": 1},
                {"op": "replace_table_cell", "table": 0, "row": 1, "col": 1, "text": "纵向合并"},
            ],
        }
    )
    assert vertical_merged["ok"] is True, vertical_merged
    vertical_split = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "split_table_cells", "table": 0, "row": 2, "col": 1}],
        }
    )
    assert vertical_split["ok"] is True, vertical_split
    raw_doc = Document(str(path))
    table = raw_doc.tables[0]
    assert [len(row._tr.tc_lst) for row in table.rows] == [3, 3, 3, 3]
    assert table.cell(1, 1).text == "纵向合并"
    assert table.cell(2, 1).text.strip() == ""
    for row in table.rows:
        for cell_tc in row._tr.tc_lst:
            cell_pr = cell_tc.tcPr
            if cell_pr is not None:
                assert cell_pr.find(qn("w:gridSpan")) is None
                assert cell_pr.find(qn("w:vMerge")) is None
    del raw_doc

    horizontal_path = office_dir / "word-split-horizontal.docx"
    created_horizontal = await office._word_create(
        {
            "path": str(horizontal_path),
            "title": "横向拆分",
            "blocks": [
                {
                    "type": "table",
                    "headers": ["H1", "H2", "H3"],
                    "rows": [["A1", "B1", "C1"]],
                }
            ],
        }
    )
    assert created_horizontal["ok"] is True, created_horizontal
    merged_horizontal = await office._word_edit(
        {
            "path": str(horizontal_path),
            "operations": [
                {"op": "merge_table_cells", "table": 0, "row": 0, "col": 0, "col_span": 2}
            ],
        }
    )
    assert merged_horizontal["ok"] is True, merged_horizontal
    split_horizontal = await office._word_edit(
        {
            "path": str(horizontal_path),
            "operations": [{"op": "split_table_cells", "table": 0, "row": 0, "col": 1}],
        }
    )
    assert split_horizontal["ok"] is True, split_horizontal
    raw_doc = Document(str(horizontal_path))
    table = raw_doc.tables[0]
    assert all(len(row._tr.tc_lst) == 3 for row in table.rows)
    assert "H1" in table.cell(0, 0).text and "H2" in table.cell(0, 0).text
    assert table.cell(0, 1).text.strip() == ""
    assert table.cell(0, 2).text == "H3"
    del raw_doc

    second_merge = await office._word_edit(
        {
            "path": str(horizontal_path),
            "operations": [
                {"op": "merge_table_cells", "table": 0, "row": 1, "col": 1, "col_span": 2}
            ],
        }
    )
    assert second_merge["ok"] is True, second_merge
    raw_doc = Document(str(horizontal_path))
    table = raw_doc.tables[0]
    assert [len(row._tr.tc_lst) for row in table.rows] == [3, 2]
    assert table.cell(1, 1).text and "B1" in table.cell(1, 1).text and "C1" in table.cell(1, 1).text
    del raw_doc
    overlap_merge = await office._word_edit(
        {
            "path": str(horizontal_path),
            "operations": [
                {"op": "merge_table_cells", "table": 0, "row": 1, "col": 0, "col_span": 2}
            ],
        }
    )
    assert overlap_merge["ok"] is False, overlap_merge
    assert overlap_merge["errorCode"] == "INVALID_INPUT"

    before_bad = path.read_bytes()
    bad_cases = [
        ({"op": "split_table_cells", "table": 0, "row": 0, "col": 1}, "INVALID_INPUT"),
        ({"op": "split_table_cells", "table": 0, "row": 0}, "INVALID_INPUT"),
        ({"op": "split_table_cells", "table": 0, "row": True, "col": 1}, "INVALID_INPUT"),
        ({"op": "split_table_cells", "table": 0, "row": "0", "col": 1}, "INVALID_INPUT"),
        ({"op": "split_table_cells", "table": 0, "row": 9, "col": 1}, "INDEX_OUT_OF_RANGE"),
        ({"op": "split_table_cells", "table": 0, "row": 0, "col": 9}, "INDEX_OUT_OF_RANGE"),
        ({"op": "split_table_cells", "table": 9, "row": 0, "col": 0}, "INDEX_OUT_OF_RANGE"),
        ({"op": "split_table_cells", "row": 0, "col": 0}, "INVALID_INPUT"),
        ({"op": "split_table_cells", "table": 0, "row": 0, "col": 0, "extra": 1}, "INVALID_INPUT"),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad


@pytest.mark.asyncio
async def test_word_set_table_borders(office_dir: Path):
    from docx import Document
    from docx.oxml.ns import qn

    path = office_dir / "word-table-borders.docx"
    created = await office._word_create(
        {
            "path": str(path),
            "title": "表格边框",
            "blocks": [
                {"type": "paragraph", "text": "下表设置整张表格边框："},
                {
                    "type": "table",
                    "headers": ["项目", "金额", "备注"],
                    "rows": [["课程", "100", "线上"], ["资料", "50", "电子版"]],
                },
            ],
        }
    )
    assert created["ok"] is True, created
    initial_read = await office._word_read({"path": str(path), "include_tables": True})
    assert initial_read["table_borders"] == [{}]

    configured = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_borders",
                    "table": 0,
                    "borders": {
                        "top": {"style": "single", "size": 1.5, "color": "1F4E79"},
                        "left": {"style": "thick", "size": 2.25, "color": "#c00000"},
                        "bottom": "none",
                        "inside_horizontal": {"style": "dotted", "size": 0.75, "color": "00AA00"},
                        "inside_vertical": "none",
                    },
                }
            ],
        }
    )
    assert configured["ok"] is True, configured
    assert configured["applied"] == 1
    read_after = await office._word_read({"path": str(path), "include_tables": True})
    borders = read_after["table_borders"][0]
    assert borders["top"] == {"style": "single", "size": 1.5, "color": "1F4E79", "space": 1}
    assert borders["left"] == {"style": "thick", "size": 2.25, "color": "C00000", "space": 1}
    assert borders["bottom"] == {"style": "none"}
    assert borders["inside_horizontal"] == {
        "style": "dotted",
        "size": 0.75,
        "color": "00AA00",
        "space": 1,
    }
    assert borders["inside_vertical"] == {"style": "none"}
    assert "right" not in borders

    raw_doc = Document(str(path))
    tbl_pr = raw_doc.tables[0]._tbl.tblPr
    tbl_borders = tbl_pr.find(qn("w:tblBorders"))
    assert tbl_borders is not None
    assert [child.tag.split("}")[-1] for child in list(tbl_borders)] == [
        "top",
        "left",
        "bottom",
        "insideH",
        "insideV",
    ]
    tbl_pr_children = [child.tag.split("}")[-1] for child in list(tbl_pr)]
    assert tbl_pr_children.index("tblBorders") < tbl_pr_children.index("tblLook")
    del raw_doc

    updated = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_borders",
                    "table": 0,
                    "borders": {
                        "top": {"style": "double", "size": 3, "color": "123456", "space": 0}
                    },
                }
            ],
        }
    )
    assert updated["ok"] is True, updated
    read_updated = await office._word_read({"path": str(path)})
    updated_borders = read_updated["table_borders"][0]
    assert updated_borders["top"] == {"style": "double", "size": 3, "color": "123456", "space": 0}
    assert updated_borders["bottom"] == {"style": "none"}
    assert updated_borders["inside_horizontal"]["style"] == "dotted"
    assert updated_borders["inside_vertical"] == {"style": "none"}
    assert updated_borders["left"]["style"] == "thick"

    cleared_top = await office._word_edit(
        {
            "path": str(path),
            "operations": [{"op": "set_table_borders", "table": 0, "borders": {"top": "none"}}],
        }
    )
    assert cleared_top["ok"] is True, cleared_top
    read_cleared = await office._word_read({"path": str(path)})
    assert read_cleared["table_borders"][0]["top"] == {"style": "none"}
    assert read_cleared["table_borders"][0]["left"]["style"] == "thick"

    before_bad = path.read_bytes()
    bad_cases = [
        ({"op": "set_table_borders", "borders": {"top": "single"}}, "INVALID_INPUT"),
        ({"op": "set_table_borders", "table": 5, "borders": {"top": "single"}}, "INDEX_OUT_OF_RANGE"),
        ({"op": "set_table_borders", "table": 0, "borders": {}}, "INVALID_INPUT"),
        ({"op": "set_table_borders", "table": 0, "borders": []}, "INVALID_INPUT"),
        (
            {"op": "set_table_borders", "table": 0, "borders": {"diagonal": "single"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_borders", "table": 0, "borders": {"top": "wavy"}},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_table_borders",
                "table": 0,
                "borders": {"top": {"style": "single", "extra": 1}},
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_table_borders",
                "table": 0,
                "borders": {"top": {"style": "single", "size": True}},
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_table_borders",
                "table": 0,
                "borders": {"top": {"style": "single", "size": 0.1}},
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_table_borders",
                "table": 0,
                "borders": {"top": {"style": "single", "size": 7}},
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_table_borders",
                "table": 0,
                "borders": {"top": {"style": "single", "color": "red"}},
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_table_borders",
                "table": 0,
                "borders": {"top": {"style": "single", "space": -1}},
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_table_borders",
                "table": 0,
                "borders": {"top": {"style": "single", "space": 32}},
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "set_table_borders",
                "table": 0,
                "borders": {"top": {"style": "single", "space": 1.5}},
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._word_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad


@pytest.mark.asyncio
async def test_excel_pivot_multiple_value_fields(office_dir: Path):
    import zipfile

    path = office_dir / "pivot-multi-values.xlsx"
    created = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["部门", "金额", "成本"],
                ["销售", 100, 50],
                ["销售", 150, 70],
                ["技术", 200, 90],
                ["技术", 120, 30],
            ],
        }
    )
    assert created["ok"] is True, created
    created_pivot = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "create_pivot_table",
                    "sheet": "Sheet1",
                    "source_range": "A1:C5",
                    "row_fields": ["部门"],
                    "value_fields": [
                        {"column": "金额", "aggregate": "sum"},
                        {"column": "成本", "aggregate": "average"},
                        {"column": "金额", "aggregate": "max", "name": "最高金额"},
                    ],
                    "destination": "F2",
                    "name": "部门多指标",
                }
            ],
        }
    )
    assert created_pivot["ok"] is True, created_pivot
    assert created_pivot["pivot_tables_created"] == 1
    read_after = await office._excel_read({"path": str(path), "sheet": "Sheet1"})
    sheet = read_after["sheets"][0]
    assert len(sheet["pivot_tables"]) == 1
    pivot_info = sheet["pivot_tables"][0]
    assert pivot_info["name"] == "部门多指标"
    assert pivot_info["location"] == "F2:I5"
    assert pivot_info["row_fields"] == ["部门"]
    assert pivot_info["column_fields"] == []
    assert pivot_info["value_fields"] == [
        {"field": "金额", "column": "求和项:金额", "aggregate": "sum"},
        {"field": "成本", "column": "平均值项:成本", "aggregate": "average"},
        {"field": "金额", "column": "最高金额", "aggregate": "max"},
    ]
    values = sheet["values"]
    assert values[0][5:9] == ["部门", "求和项:金额", "平均值项:成本", "最高金额"]
    assert values[1][5:9] == ["销售", 250, 60, 150]
    assert values[2][5:9] == ["技术", 320, 60, 200]
    assert values[3][5:9] == ["总计", 570, 60, 200]
    with zipfile.ZipFile(path) as archive:
        pivot_xml = archive.read("xl/pivotTables/pivotTable1.xml").decode("utf-8")
        assert "求和项:金额" in pivot_xml
        assert "平均值项:成本" in pivot_xml
        assert "最高金额" in pivot_xml
        assert pivot_xml.count("<dataField ") == 3

    before_bad = path.read_bytes()
    bad_cases = [
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额"} for _ in range(6)],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "column_fields": ["金额"],
                "value_fields": [{"column": "金额", "aggregate": "sum"}, {"column": "成本", "aggregate": "sum"}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额", "aggregate": "sum"}, {"column": "金额", "aggregate": "sum"}],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [
                    {"column": "金额", "aggregate": "sum", "name": "同名"},
                    {"column": "成本", "aggregate": "sum", "name": "同名"},
                ],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [{"column": "金额", "aggregate": "sum"}, "bad"],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [
                    {"column": "金额", "aggregate": "sum"},
                    {"column": "成本", "aggregate": "sum", "extra": 1},
                ],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "create_pivot_table",
                "sheet": "Sheet1",
                "row_fields": ["部门"],
                "value_fields": [
                    {"column": "金额", "aggregate": "sum"},
                    {"column": "成本", "aggregate": "median"},
                ],
                "destination": "L2",
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad


@pytest.mark.asyncio
async def test_excel_combo_chart_secondary_axis_edit(office_dir: Path):
    path = office_dir / "excel-combo-axis-edit.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "收入", "利润"],
                ["1月", 100, 20],
                ["2月", 120, 30],
                ["3月", 110, 25],
            ],
        }
    )
    assert written["ok"] is True, written
    created = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_combo_chart",
                    "sheet": "Sheet1",
                    "range": "A1:C4",
                    "chart_type": "column",
                    "secondary_chart_type": "line",
                    "secondary_series": [1],
                    "secondary_y_title": "利润",
                    "anchor": "F2",
                }
            ],
        }
    )
    assert created["ok"] is True, created
    initial = await office._excel_read({"path": str(path)})
    initial_chart = initial["sheets"][0]["charts"][0]
    assert initial_chart["chart_type"] == "column"
    assert initial_chart["secondary_axis"]["series"] == [1]
    assert initial_chart["secondary_axis"]["title"] == "利润"
    assert [series["secondary_axis"] for series in initial_chart["series"]] == [False, True]

    moved = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [0]}
            ],
        }
    )
    assert moved["ok"] is True, moved
    assert moved["chart_secondary_axis_updated"] == 1
    after_move = await office._excel_read({"path": str(path)})
    moved_chart = after_move["sheets"][0]["charts"][0]
    assert moved_chart["chart_type"] == "column"
    assert moved_chart["secondary_axis"]["enabled"] is True
    assert moved_chart["secondary_axis"]["series"] == [1]
    assert moved_chart["secondary_axis"]["title"] == "利润"
    assert [series["secondary_axis"] for series in moved_chart["series"]] == [False, True]
    assert "$C$2:$C$4" in moved_chart["series"][0]["values_ref"]
    assert "$B$2:$B$4" in moved_chart["series"][1]["values_ref"]
    import zipfile

    with zipfile.ZipFile(path) as archive:
        chart_xml = archive.read("xl/charts/chart1.xml").decode("utf-8")
        assert "barChart" in chart_xml and "lineChart" in chart_xml

    before_bad = path.read_bytes()
    bad_cases = [
        (
            {"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [0, 1]},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [2]},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": [0, 0]},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": "0"},
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_secondary_axis", "sheet": "Sheet1", "index": 0, "series": []}
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    after_clear = await office._excel_read({"path": str(path)})
    cleared_chart = after_clear["sheets"][0]["charts"][0]
    assert cleared_chart["chart_type"] == "column"
    assert cleared_chart["secondary_axis"]["enabled"] is False
    assert cleared_chart["secondary_axis"]["series"] == []
    assert len(cleared_chart["series"]) == 2
    assert all(series["secondary_axis"] is False for series in cleared_chart["series"])


@pytest.mark.asyncio
async def test_excel_set_table_totals(office_dir: Path):
    from openpyxl import load_workbook
    from openpyxl.worksheet.table import Table

    path = office_dir / "excel-table-totals.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "收入", "成本"],
                ["一月", 120, 70],
                ["二月", 150, 80],
                ["三月", 180, 90],
            ],
        }
    )
    assert written["ok"] is True, written
    created = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "create_table",
                    "sheet": "Sheet1",
                    "range": "A1:C4",
                    "name": "SalesTable",
                    "style": "TableStyleMedium9",
                }
            ],
        }
    )
    assert created["ok"] is True, created
    initial_read = await office._excel_read({"path": str(path)})
    assert initial_read["sheets"][0]["tables"][0]["totals_row_count"] == 0

    enabled = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_totals",
                    "sheet": "Sheet1",
                    "name": "SalesTable",
                    "columns": {"收入": "sum", "成本": "average"},
                    "label": "合计",
                }
            ],
        }
    )
    assert enabled["ok"] is True, enabled
    assert enabled["table_totals_updated"] == 1
    read_enabled = await office._excel_read({"path": str(path)})
    assert read_enabled["sheets"][0]["tables"][0]["totals_row_count"] == 1
    assert read_enabled["sheets"][0]["values"][-1] == [
        "合计",
        "=SUBTOTAL(109,[收入])",
        "=SUBTOTAL(101,[成本])",
    ]
    wb = load_workbook(str(path))
    ws = wb["Sheet1"]
    table = ws.tables["SalesTable"]
    assert table.ref == "A1:C5"
    assert int(table.totalsRowCount) == 1
    assert bool(table.totalsRowShown) is True
    assert table.autoFilter is not None and table.autoFilter.ref == "A1:C4"
    assert ws["A5"].value == "合计"
    assert ws["B5"].value == "=SUBTOTAL(109,[收入])"
    assert ws["C5"].value == "=SUBTOTAL(101,[成本])"
    wb.close()

    updated = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_totals",
                    "sheet": "Sheet1",
                    "name": "SalesTable",
                    "columns": {"收入": "count_numbers", "成本": "min"},
                    "label": "总计",
                }
            ],
        }
    )
    assert updated["ok"] is True, updated
    wb = load_workbook(str(path))
    ws = wb["Sheet1"]
    table = ws.tables["SalesTable"]
    assert table.ref == "A1:C5"
    assert ws["A5"].value == "总计"
    assert ws["B5"].value == "=SUBTOTAL(102,[收入])"
    assert ws["C5"].value == "=SUBTOTAL(105,[成本])"
    wb.close()

    before_bad = path.read_bytes()
    bad_cases = [
        ({"op": "set_table_totals", "columns": {"收入": "sum"}}, "INVALID_INPUT"),
        (
            {"op": "set_table_totals", "name": "MissingTable", "columns": {"收入": "sum"}},
            "TABLE_NOT_FOUND",
        ),
        (
            {"op": "set_table_totals", "name": "SalesTable", "enabled": "yes", "columns": {"收入": "sum"}},
            "INVALID_INPUT",
        ),
        ({"op": "set_table_totals", "name": "SalesTable"}, "INVALID_INPUT"),
        ({"op": "set_table_totals", "name": "SalesTable", "columns": {}}, "INVALID_INPUT"),
        ({"op": "set_table_totals", "name": "SalesTable", "columns": []}, "INVALID_INPUT"),
        (
            {"op": "set_table_totals", "name": "SalesTable", "columns": {"不存在": "sum"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_totals", "name": "SalesTable", "columns": {"收入": "median"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_totals", "name": "SalesTable", "columns": {123: "sum"}},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_table_totals",
                "name": "SalesTable",
                "columns": {"收入": "sum"},
                "label": "合计",
                "label_column": "收入",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_table_totals",
                "name": "SalesTable",
                "columns": {"收入": "sum"},
                "label_column": "不存在",
            },
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_totals", "name": "SalesTable", "columns": {"收入": "sum"}, "extra": 1},
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_table_totals", "sheet": "Sheet1", "name": "SalesTable", "enabled": False}
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    assert cleared["table_totals_updated"] == 1
    read_cleared = await office._excel_read({"path": str(path)})
    assert read_cleared["sheets"][0]["tables"][0]["totals_row_count"] == 0
    assert all(
        not any(
            (isinstance(cell_value, str) and cell_value.startswith("=SUBTOTAL("))
            for cell_value in row
        )
        for row in read_cleared["sheets"][0]["values"]
    )
    wb = load_workbook(str(path))
    ws = wb["Sheet1"]
    table = ws.tables["SalesTable"]
    assert table.ref == "A1:C4"
    assert not table.totalsRowCount
    assert table.autoFilter is not None and table.autoFilter.ref == "A1:C4"
    wb.close()
    cleared_again = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_table_totals", "sheet": "Sheet1", "name": "SalesTable", "enabled": False}
            ],
        }
    )
    assert cleared_again["ok"] is True, cleared_again
    assert cleared_again["table_totals_updated"] == 0

    wb = load_workbook(str(path))
    ws = wb["Sheet1"]
    ws.merge_cells("A5:B5")
    wb.save(str(path))
    wb.close()
    merged_conflict = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_totals",
                    "sheet": "Sheet1",
                    "name": "SalesTable",
                    "columns": {"收入": "sum"},
                }
            ],
        }
    )
    assert merged_conflict["ok"] is False, merged_conflict
    assert merged_conflict["errorCode"] == "INVALID_RANGE"

    wb = load_workbook(str(path))
    ws = wb["Sheet1"]
    ws.unmerge_cells("A5:B5")
    ws["A5"], ws["B5"], ws["C5"] = "月份", "收入", "成本"
    ws["A6"], ws["B6"], ws["C6"] = "四月", 200, 100
    ws["A7"], ws["B7"], ws["C7"] = "五月", 210, 110
    ws.add_table(Table(displayName="OtherTable", ref="A5:C7"))
    wb.save(str(path))
    wb.close()
    table_conflict = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_totals",
                    "sheet": "Sheet1",
                    "name": "SalesTable",
                    "columns": {"收入": "sum"},
                }
            ],
        }
    )
    assert table_conflict["ok"] is False, table_conflict
    assert table_conflict["errorCode"] == "TABLE_EXISTS"


@pytest.mark.asyncio
async def test_excel_create_table_adjacent_and_overlap(office_dir: Path):
    path = office_dir / "excel-table-geometry.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["A列", "B列", "C列", "", "E列", "F列", "G列"],
                ["a1", 1, 2, "", "e1", 3, 4],
                ["a2", 5, 6, "", "e2", 7, 8],
            ],
        }
    )
    assert written["ok"] is True, written
    created = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "create_table", "sheet": "Sheet1", "range": "A1:C3", "name": "LeftTable"},
                {"op": "create_table", "sheet": "Sheet1", "range": "E1:G3", "name": "RightTable"},
            ],
        }
    )
    assert created["ok"] is True, created
    read_after = await office._excel_read({"path": str(path)})
    assert sorted(item["name"] for item in read_after["sheets"][0]["tables"]) == [
        "LeftTable",
        "RightTable",
    ]
    before = path.read_bytes()
    overlap = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "create_table", "sheet": "Sheet1", "range": "B1:D3", "name": "OverlapTable"}
            ],
        }
    )
    assert overlap["ok"] is False, overlap
    assert overlap["errorCode"] == "TABLE_EXISTS"
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_excel_chart_grouping_and_stacked_variants(office_dir: Path):
    path = office_dir / "excel-chart-grouping.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "收入", "成本"],
                ["1月", 100, 60],
                ["2月", 120, 70],
                ["3月", 110, 65],
            ],
        }
    )
    assert written["ok"] is True, written
    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "range": "A1:C4",
                    "chart_type": "column_stacked",
                    "anchor": "F2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "range": "A1:C4",
                    "chart_type": "area_percent",
                    "anchor": "F20",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "range": "A1:C4",
                    "chart_type": "line_stacked",
                    "anchor": "F38",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "range": "A1:B4",
                    "chart_type": "pie",
                    "anchor": "F56",
                },
            ],
        }
    )
    assert added["ok"] is True, added
    initial = await office._excel_read({"path": str(path)})
    charts = initial["sheets"][0]["charts"]
    assert charts[0]["chart_type"] == "column" and charts[0]["grouping"] == "stacked"
    assert charts[1]["chart_type"] == "area" and charts[1]["grouping"] == "percent_stacked"
    assert charts[2]["chart_type"] == "line" and charts[2]["grouping"] == "stacked"

    updated = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_grouping", "sheet": "Sheet1", "index": 0, "grouping": "percent_stacked"},
                {"op": "set_chart_grouping", "sheet": "Sheet1", "index": 1, "grouping": "standard"},
                {"op": "set_chart_grouping", "sheet": "Sheet1", "index": 2, "grouping": "grouped"},
            ],
        }
    )
    assert updated["ok"] is True, updated
    assert updated["chart_grouping_updated"] == 3
    read_after = await office._excel_read({"path": str(path)})
    updated_charts = read_after["sheets"][0]["charts"]
    assert updated_charts[0]["grouping"] == "percent_stacked"
    assert updated_charts[1]["grouping"] == "standard"
    assert updated_charts[2]["chart_type"] == "line" and updated_charts[2]["grouping"] == "standard"

    before_bad = path.read_bytes()
    bad_cases = [
        (
            {"op": "set_chart_grouping", "sheet": "Sheet1", "index": 0, "grouping": "bad"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_grouping", "sheet": "Sheet1", "index": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_grouping", "sheet": "Sheet1", "index": 3, "grouping": "stacked"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_grouping", "sheet": "Sheet1", "index": 9, "grouping": "stacked"},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_chart_grouping", "sheet": "Sheet1", "index": 0, "grouping": "stacked", "extra": 1},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "chart_type": "column_3d",
                "anchor": "M2",
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad


@pytest.mark.asyncio
async def test_excel_add_combo_chart(office_dir: Path):
    import zipfile

    path = office_dir / "excel-combo-chart.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [
                ["月份", "收入", "利润"],
                ["1月", 100, 20],
                ["2月", 120, 30],
                ["3月", 110, 25],
            ],
        }
    )
    assert written["ok"] is True, written
    created = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_combo_chart",
                    "sheet": "Sheet1",
                    "range": "A1:C4",
                    "chart_type": "column",
                    "secondary_chart_type": "line",
                    "secondary_series": [1],
                    "title": "收入与利润",
                    "x_title": "月份",
                    "y_title": "收入",
                    "secondary_y_title": "利润",
                    "anchor": "F2",
                    "width": 16,
                    "height": 10,
                }
            ],
        }
    )
    assert created["ok"] is True, created
    assert created["charts_added"] == 1
    read_after = await office._excel_read({"path": str(path)})
    charts = read_after["sheets"][0]["charts"]
    assert len(charts) == 1
    combo = charts[0]
    assert combo["chart_type"] == "column"
    assert combo["title"] == "收入与利润"
    assert combo["x_title"] == "月份"
    assert combo["y_title"] == "收入"
    assert combo["secondary_axis"]["enabled"] is True
    assert combo["secondary_axis"]["series"] == [1]
    assert combo["secondary_axis"]["title"] == "利润"
    assert [series["secondary_axis"] for series in combo["series"]] == [False, True]
    assert "'Sheet1'!B1" in combo["series"][0]["name_ref"] or "$B$1" in combo["series"][0]["name_ref"]
    assert "$B$2:$B$4" in combo["series"][0]["values_ref"]
    assert "$C$2:$C$4" in combo["series"][1]["values_ref"]
    with zipfile.ZipFile(path) as archive:
        chart_xml_parts = [
            archive.read(name).decode("utf-8")
            for name in archive.namelist()
            if name.startswith("xl/charts/chart") and name.endswith(".xml")
        ]
        combo_xml = "\n".join(chart_xml_parts)
        assert "barChart" in combo_xml
        assert "lineChart" in combo_xml

    created_second = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_combo_chart",
                    "sheet": "Sheet1",
                    "source_sheet": "Sheet1",
                    "data_range": "B1:C4",
                    "categories_range": "A2:A4",
                    "chart_type": "line",
                    "secondary_chart_type": "column",
                    "secondary_series": [0],
                    "anchor": "F25",
                    "legend": False,
                }
            ],
        }
    )
    assert created_second["ok"] is True, created_second
    read_two = await office._excel_read({"path": str(path)})
    combo_second = read_two["sheets"][0]["charts"][1]
    assert combo_second["chart_type"] == "line"
    assert combo_second["secondary_axis"]["enabled"] is True
    assert combo_second["secondary_axis"]["series"] == [1]
    assert [series["secondary_axis"] for series in combo_second["series"]] == [False, True]
    assert "$C$2:$C$4" in combo_second["series"][0]["values_ref"]
    assert "$B$2:$B$4" in combo_second["series"][1]["values_ref"]
    assert combo_second["legend"] is False

    before_bad = path.read_bytes()
    bad_cases = [
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "data_range": "B1:B4",
                "categories_range": "A2:A4",
                "anchor": "M2",
            },
            "INVALID_RANGE",
        ),
        (
            {"op": "add_combo_chart", "sheet": "Sheet1", "range": "A1:C4", "chart_type": "pie"},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "secondary_chart_type": "radar",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "secondary_chart_type": "area",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "chart_type": "column",
                "secondary_chart_type": "column",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "secondary_series": [],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "secondary_series": "1",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "secondary_series": [True],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "secondary_series": ["1"],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "secondary_series": [2],
            },
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "secondary_series": [1, 1],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "secondary_series": [0, 1],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "extra": 1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "title": "x" * 201,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "legend": "yes",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "add_combo_chart",
                "sheet": "Sheet1",
                "range": "A1:C4",
                "width": 1,
            },
            "INDEX_OUT_OF_RANGE",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad


@pytest.mark.asyncio
async def test_excel_chart_error_bars(office_dir: Path):
    path = office_dir / "excel-chart-error-bars.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [["月份", "收入", "成本"], ["一月", 120, 70], ["二月", 150, 80], ["三月", 180, 90]],
        }
    )
    assert written["ok"] is True, written
    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "column",
                    "range": "A1:C4",
                    "anchor": "E2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "pie",
                    "range": "A1:B4",
                    "anchor": "E20",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "bar",
                    "range": "A1:C4",
                    "anchor": "E38",
                },
            ],
        }
    )
    assert added["ok"] is True, added
    configured = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_error_bars",
                    "sheet": "Sheet1",
                    "index": 0,
                    "series": 0,
                    "error_type": "fixed",
                    "value": 5,
                    "direction": "plus",
                    "no_end_cap": True,
                    "color": "#00aa00",
                },
                {
                    "op": "set_chart_error_bars",
                    "sheet": "Sheet1",
                    "index": 0,
                    "series": 1,
                    "error_type": "standard_error",
                },
                {
                    "op": "set_chart_error_bars",
                    "sheet": "Sheet1",
                    "index": 2,
                    "series": 0,
                    "error_type": "standard_deviation",
                },
            ],
        }
    )
    assert configured["ok"] is True, configured
    assert configured["chart_error_bars_updated"] == 3
    read_after = await office._excel_read({"path": str(path)})
    charts = read_after["sheets"][0]["charts"]
    assert charts[0]["series"][0]["error_bars"] == {
        "type": "fixed",
        "value": 5,
        "direction": "plus",
        "axis": "y",
        "no_end_cap": True,
        "color": "00AA00",
    }
    assert charts[0]["series"][1]["error_bars"] == {
        "type": "standard_error",
        "value": None,
        "direction": "both",
        "axis": "y",
        "no_end_cap": False,
        "color": "",
    }
    assert charts[2]["series"][0]["error_bars"]["axis"] == "x"
    assert charts[2]["series"][0]["error_bars"]["value"] == 1

    updated = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_error_bars",
                    "sheet": "Sheet1",
                    "index": 0,
                    "series": 1,
                    "error_type": "percentage",
                    "value": 12.5,
                    "direction": "minus",
                    "no_end_cap": False,
                    "color": "none",
                },
                {
                    "op": "set_chart_error_bars",
                    "sheet": "Sheet1",
                    "index": 0,
                    "series": 0,
                    "error_type": "standard_deviation",
                    "value": 2,
                },
            ],
        }
    )
    assert updated["ok"] is True, updated
    read_updated = await office._excel_read({"path": str(path)})
    updated_series = read_updated["sheets"][0]["charts"][0]["series"]
    assert updated_series[0]["error_bars"]["type"] == "standard_deviation"
    assert updated_series[0]["error_bars"]["value"] == 2
    assert updated_series[0]["error_bars"]["direction"] == "both"
    assert updated_series[0]["error_bars"]["no_end_cap"] is False
    assert updated_series[0]["error_bars"]["color"] == ""
    assert updated_series[1]["error_bars"]["type"] == "percentage"
    assert updated_series[1]["error_bars"]["value"] == 12.5
    assert updated_series[1]["error_bars"]["direction"] == "minus"

    before_bad = path.read_bytes()
    bad_cases = [
        (
            {"op": "set_chart_error_bars", "sheet": "Sheet1", "index": 0, "series": True},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_error_bars", "sheet": "Sheet1", "index": 0, "series": "0"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_error_bars", "sheet": "Sheet1", "index": 0, "series": 2},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_chart_error_bars", "sheet": "Sheet1", "index": 1, "series": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_error_bars", "sheet": "Sheet1", "index": 0, "series": 0, "enabled": 1},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "bad",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "fixed",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "percentage",
                "value": -1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "percentage",
                "value": 101,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "percentage",
                "value": "5",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "fixed",
                "value": True,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "fixed",
                "value": 1000000001,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "standard_deviation",
                "value": 0,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "standard_deviation",
                "value": 101,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "error_type": "standard_error",
                "value": 1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "direction": "left",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_error_bars",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "no_end_cap": "yes",
            },
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_error_bars", "sheet": "Sheet1", "index": 0, "series": 0, "color": "red"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_error_bars", "sheet": "Sheet1", "index": 0, "series": 0, "extra": 1},
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_error_bars", "sheet": "Sheet1", "index": 0, "series": 0, "enabled": False}
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._excel_read({"path": str(path)})
    assert "error_bars" not in read_cleared["sheets"][0]["charts"][0]["series"][0]
    assert read_cleared["sheets"][0]["charts"][0]["series"][1]["error_bars"]["type"] == "percentage"


@pytest.mark.asyncio
async def test_excel_chart_trendline(office_dir: Path):
    path = office_dir / "excel-chart-trendline.xlsx"
    written = await office._excel_write(
        {
            "path": str(path),
            "rows": [["月份", "收入", "成本"], ["一月", 120, 70], ["二月", 150, 80], ["三月", 180, 90]],
        }
    )
    assert written["ok"] is True, written
    added = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "line",
                    "range": "A1:C4",
                    "anchor": "E2",
                },
                {
                    "op": "add_chart",
                    "sheet": "Sheet1",
                    "chart_type": "pie",
                    "range": "A1:B4",
                    "anchor": "E20",
                },
            ],
        }
    )
    assert added["ok"] is True, added
    configured = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_trendline",
                    "sheet": "Sheet1",
                    "index": 0,
                    "series": 0,
                    "trendline_type": "linear",
                    "forward": 2,
                    "backward": 1,
                    "intercept": 0.5,
                    "display_equation": True,
                    "display_r_squared": True,
                    "color": "#c00000",
                },
                {
                    "op": "set_chart_trendline",
                    "sheet": "Sheet1",
                    "index": 0,
                    "series": 1,
                    "trendline_type": "polynomial",
                    "order": 3,
                },
            ],
        }
    )
    assert configured["ok"] is True, configured
    assert configured["chart_trendlines_updated"] == 2
    read_after = await office._excel_read({"path": str(path)})
    line_chart = read_after["sheets"][0]["charts"][0]
    assert line_chart["series"][0]["trendline"] == {
        "type": "linear",
        "order": None,
        "period": None,
        "forward": 2,
        "backward": 1,
        "intercept": 0.5,
        "display_equation": True,
        "display_r_squared": True,
        "color": "C00000",
    }
    assert line_chart["series"][1]["trendline"]["type"] == "polynomial"
    assert line_chart["series"][1]["trendline"]["order"] == 3
    assert line_chart["series"][1]["trendline"]["color"] == ""

    moving_average = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_chart_trendline",
                    "sheet": "Sheet1",
                    "index": 0,
                    "series": 1,
                    "trendline_type": "moving_average",
                    "period": 3,
                }
            ],
        }
    )
    assert moving_average["ok"] is True, moving_average
    read_moving = await office._excel_read({"path": str(path)})
    moving_trend = read_moving["sheets"][0]["charts"][0]["series"][1]["trendline"]
    assert moving_trend["type"] == "moving_average"
    assert moving_trend["period"] == 3
    assert moving_trend["order"] is None

    before_bad = path.read_bytes()
    bad_cases = [
        (
            {"op": "set_chart_trendline", "sheet": "Sheet1", "index": 0, "series": True},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_trendline", "sheet": "Sheet1", "index": 0, "series": "0"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_trendline", "sheet": "Sheet1", "index": 0, "series": 2},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_chart_trendline", "sheet": "Sheet1", "index": 1, "series": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_trendline", "sheet": "Sheet1", "index": 0, "series": 0, "enabled": "yes"},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "bad",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "polynomial",
                "order": 1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "polynomial",
                "order": 7,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "polynomial",
                "order": 3.0,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "polynomial",
                "order": True,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "linear",
                "order": 2,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "moving_average",
                "period": 1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "moving_average",
                "period": 256,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "moving_average",
                "period": "3",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "trendline_type": "linear",
                "period": 3,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "forward": -1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "backward": 1001,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "forward": "2",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "backward": True,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "intercept": "x",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "display_equation": "yes",
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "display_r_squared": 1,
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_chart_trendline",
                "sheet": "Sheet1",
                "index": 0,
                "series": 0,
                "color": "red",
            },
            "INVALID_INPUT",
        ),
        (
            {"op": "set_chart_trendline", "sheet": "Sheet1", "index": 0, "series": 0, "extra": 1},
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._excel_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad

    cleared = await office._excel_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "set_chart_trendline", "sheet": "Sheet1", "index": 0, "series": 0, "enabled": False}
            ],
        }
    )
    assert cleared["ok"] is True, cleared
    read_cleared = await office._excel_read({"path": str(path)})
    assert "trendline" not in read_cleared["sheets"][0]["charts"][0]["series"][0]
    assert read_cleared["sheets"][0]["charts"][0]["series"][1]["trendline"]["type"] == "moving_average"


@pytest.mark.asyncio
async def test_word_replace_text_preserves_run_formatting(office_dir: Path):
    from docx import Document
    from docx.shared import RGBColor

    path = office_dir / "replace-preserve.docx"
    created = await office._word_create(
        {"path": str(path), "title": "格式保留", "blocks": [{"type": "paragraph", "text": "占位"}]}
    )
    assert created["ok"] is True, created
    raw_doc = Document(str(path))
    paragraph = raw_doc.add_paragraph()
    first_run = paragraph.add_run("合同金额为")
    first_run.bold = True
    color_run = paragraph.add_run("一百元")
    color_run.font.color.rgb = RGBColor(0xC0, 0, 0)
    tail_run = paragraph.add_run("，请确认")
    tail_run.italic = True
    cross_paragraph = raw_doc.add_paragraph()
    cross_paragraph.add_run("前缀")
    cross_bold = cross_paragraph.add_run("跨段")
    cross_bold.bold = True
    cross_italic = cross_paragraph.add_run("文字")
    cross_italic.italic = True
    raw_doc.save(str(path))
    del raw_doc

    replaced = await office._word_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "replace_text", "find": "一百元", "replace": "二百元", "scope": "body"},
                {"op": "replace_text", "find": "跨段文字", "replace": "合并替换", "scope": "body"},
            ],
        }
    )
    assert replaced["ok"] is True, replaced
    assert replaced["replaced_texts"] == 2
    read_after = await office._word_read({"path": str(path)})
    assert "合同金额为二百元，请确认" in read_after["text"]
    assert "前缀合并替换" in read_after["text"]
    raw_doc = Document(str(path))
    formatted_paragraph = next(
        paragraph for paragraph in raw_doc.paragraphs if "合同金额为" in paragraph.text
    )
    runs = formatted_paragraph.runs
    assert [run.text for run in runs] == ["合同金额为", "二百元", "，请确认"]
    assert runs[0].bold is True
    assert runs[1].font.color.rgb == RGBColor(0xC0, 0, 0)
    assert runs[1].bold is not True
    assert runs[2].italic is True
    cross_para = next(paragraph for paragraph in raw_doc.paragraphs if "前缀合并替换" in paragraph.text)
    assert [run.text for run in cross_para.runs] == ["前缀", "合并替换"]
    assert cross_para.runs[0].bold is not True
    assert cross_para.runs[1].bold is True
    del raw_doc


@pytest.mark.asyncio
async def test_ppt_split_table_cells(office_dir: Path):
    from pptx import Presentation

    path = office_dir / "ppt-split-cells.pptx"
    created = await office._ppt_create({"path": str(path), "title": "拆分合并", "slides": [{"title": "内容"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_table",
                    "slide": 1,
                    "headers": ["列1", "列2", "列3"],
                    "rows": [["1", "2", "3"], ["4", "5", "6"]],
                    "left": 0.6,
                    "top": 2.0,
                    "width": 8.0,
                    "height": 1.5,
                },
                {
                    "op": "add_textbox",
                    "slide": 1,
                    "text": "说明",
                    "left": 0.6,
                    "top": 4.5,
                    "width": 3.0,
                    "height": 0.8,
                },
            ],
        }
    )
    assert added["ok"] is True, added
    read_initial = await office._ppt_read({"path": str(path)})
    shapes = read_initial["slides"][1]["shapes"]
    table_shape = next(item["shape"] for item in shapes if item.get("kind") == "table")
    textbox_shape = next(item["shape"] for item in shapes if item.get("kind") == "text")
    merged = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "merge_table_cells",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 0,
                    "col": 0,
                    "row_span": 2,
                    "col_span": 2,
                }
            ],
        }
    )
    assert merged["ok"] is True, merged
    openpyxl_check = Presentation(str(path))
    table = next(shape.table for shape in openpyxl_check.slides[1].shapes if shape.has_table)
    assert table.cell(0, 0).is_merge_origin is True
    assert table.cell(1, 1).is_spanned is True
    del openpyxl_check

    split = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "split_table_cells", "slide": 1, "shape": table_shape, "row": 1, "col": 1}
            ],
        }
    )
    assert split["ok"] is True, split
    read_after = await office._ppt_read({"path": str(path)})
    table_item = next(
        item for item in read_after["slides"][1]["shapes"] if item.get("kind") == "table"
    )
    assert table_item["rows"] == 3 and table_item["cols"] == 3
    values = table_item["values"]
    assert "列1" in values[0][0] and "1" in values[0][0] and "2" in values[0][0]
    assert values[0][1] == ""
    assert values[1][0] == ""
    assert values[1][1] == ""
    assert values[0][2] == "列3"
    assert values[1][2] == "3"
    assert values[2] == ["4", "5", "6"]
    prs = Presentation(str(path))
    table = next(shape.table for shape in prs.slides[1].shapes if shape.has_table)
    for r in range(3):
        for c in range(3):
            cell = table.cell(r, c)
            assert cell.is_merge_origin is False
            assert cell.is_spanned is False
            for attr_name in ("rowSpan", "gridSpan", "hMerge", "vMerge"):
                assert attr_name not in cell._tc.attrib
    del prs

    before_bad = path.read_bytes()
    bad_cases = [
        (
            {"op": "split_table_cells", "slide": 1, "shape": table_shape, "row": 1, "col": 2},
            "INVALID_INPUT",
        ),
        (
            {"op": "split_table_cells", "slide": 1, "shape": table_shape, "row": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "split_table_cells", "slide": 1, "shape": table_shape, "row": True, "col": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "split_table_cells", "slide": 1, "shape": table_shape, "row": "0", "col": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "split_table_cells", "slide": 1, "shape": table_shape, "row": 9, "col": 0},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "split_table_cells", "slide": 1, "shape": table_shape, "row": 0, "col": 9},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "split_table_cells", "slide": 1, "shape": textbox_shape, "row": 0, "col": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "split_table_cells", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "extra": 1},
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad


@pytest.mark.asyncio
async def test_ppt_table_structure_with_merged_cells(office_dir: Path):
    from pptx import Presentation

    async def create_merged_table(path: Path):
        created = await office._ppt_create({"path": str(path), "title": "表格结构", "slides": [{"title": "内容"}]})
        assert created["ok"] is True, created
        added = await office._ppt_edit(
            {
                "path": str(path),
                "operations": [
                    {
                        "op": "add_table",
                        "slide": 1,
                        "headers": ["H1", "H2", "H3"],
                        "rows": [["A", "B", "C"], ["D", "E", "F"]],
                        "left": 0.6,
                        "top": 2.0,
                        "width": 8.0,
                        "height": 1.5,
                    }
                ],
            }
        )
        assert added["ok"] is True, added
        read = await office._ppt_read({"path": str(path)})
        table_shape = next(
            item["shape"] for item in read["slides"][1]["shapes"] if item.get("kind") == "table"
        )
        merged = await office._ppt_edit(
            {
                "path": str(path),
                "operations": [
                    {
                        "op": "merge_table_cells",
                        "slide": 1,
                        "shape": table_shape,
                        "row": 1,
                        "col": 0,
                        "row_span": 2,
                        "col_span": 2,
                    }
                ],
            }
        )
        assert merged["ok"] is True, merged
        return table_shape

    # 行增删与合并区域保护
    row_path = office_dir / "ppt-table-merged-rows.pptx"
    row_shape = await create_merged_table(row_path)
    before = row_path.read_bytes()
    inside_row = await office._ppt_edit(
        {
            "path": str(row_path),
            "operations": [
                {"op": "add_table_row", "slide": 1, "shape": row_shape, "row": 2, "values": ["x", "y", "z"]}
            ],
        }
    )
    assert inside_row["ok"] is False, inside_row
    assert inside_row["errorCode"] == "INVALID_INPUT"
    assert row_path.read_bytes() == before
    inside_col = await office._ppt_edit(
        {
            "path": str(row_path),
            "operations": [
                {"op": "add_table_column", "slide": 1, "shape": row_shape, "col": 1, "values": ["x", "y", "z"]}
            ],
        }
    )
    assert inside_col["ok"] is False, inside_col
    assert inside_col["errorCode"] == "INVALID_INPUT"
    assert row_path.read_bytes() == before

    added_row = await office._ppt_edit(
        {
            "path": str(row_path),
            "operations": [
                {
                    "op": "add_table_row",
                    "slide": 1,
                    "shape": row_shape,
                    "row": 3,
                    "values": ["X", "Y", "Z"],
                    "height": 0.6,
                }
            ],
        }
    )
    assert added_row["ok"] is True, added_row
    read_rows = await office._ppt_read({"path": str(row_path)})
    table_item = next(
        item for item in read_rows["slides"][1]["shapes"] if item.get("kind") == "table"
    )
    assert table_item["rows"] == 4 and table_item["cols"] == 3
    assert table_item["values"][3] == ["X", "Y", "Z"]
    prs = Presentation(str(row_path))
    table = next(shape.table for shape in prs.slides[1].shapes if shape.has_table)
    assert table.cell(1, 0).is_merge_origin is True
    assert table.cell(1, 0).span_height == 2 and table.cell(1, 0).span_width == 2
    del prs

    deleted_row = await office._ppt_edit(
        {
            "path": str(row_path),
            "operations": [
                {"op": "delete_table_row", "slide": 1, "shape": row_shape, "row": 2}
            ],
        }
    )
    assert deleted_row["ok"] is True, deleted_row
    prs = Presentation(str(row_path))
    table = next(shape.table for shape in prs.slides[1].shapes if shape.has_table)
    assert len(table.rows) == 3 and len(table.columns) == 3
    assert table.cell(1, 0).is_merge_origin is True
    assert table.cell(1, 0).span_height == 1 and table.cell(1, 0).span_width == 2
    assert table.cell(1, 1).is_spanned is True
    assert table.cell(2, 0).text == "X"
    assert table.cell(1, 0).text and "A" in table.cell(1, 0).text
    del prs

    # 删除横向合并覆盖列并保留纵向合并
    col_path = office_dir / "ppt-table-merged-cols.pptx"
    col_shape = await create_merged_table(col_path)
    deleted_covered_col = await office._ppt_edit(
        {
            "path": str(col_path),
            "operations": [
                {"op": "delete_table_column", "slide": 1, "shape": col_shape, "col": 1}
            ],
        }
    )
    assert deleted_covered_col["ok"] is True, deleted_covered_col
    prs = Presentation(str(col_path))
    table = next(shape.table for shape in prs.slides[1].shapes if shape.has_table)
    assert len(table.columns) == 2
    assert table.cell(1, 0).is_merge_origin is True
    assert table.cell(1, 0).span_height == 2 and table.cell(1, 0).span_width == 1
    assert table.cell(1, 0).text and "A" in table.cell(1, 0).text and "E" in table.cell(1, 0).text
    assert table.cell(0, 1).text == "H3"
    assert table.cell(2, 1).text == "F"
    del prs

    inserted_boundary_col = await office._ppt_edit(
        {
            "path": str(col_path),
            "operations": [
                {
                    "op": "add_table_column",
                    "slide": 1,
                    "shape": col_shape,
                    "col": 0,
                    "values": ["N1", "N2", "N3"],
                    "width": 1.5,
                }
            ],
        }
    )
    assert inserted_boundary_col["ok"] is True, inserted_boundary_col
    prs = Presentation(str(col_path))
    table = next(shape.table for shape in prs.slides[1].shapes if shape.has_table)
    assert len(table.columns) == 3
    assert [table.cell(r, 0).text for r in range(3)] == ["N1", "N2", "N3"]
    assert table.cell(1, 1).is_merge_origin is True
    assert table.cell(1, 1).span_height == 2 and table.cell(1, 1).span_width == 1
    assert table.cell(0, 2).text == "H3"
    del prs

    # 删除合并起始列与合并起始行：提升新的合并起始单元格并保留文字
    origin_path = office_dir / "ppt-table-merged-origins.pptx"
    origin_shape = await create_merged_table(origin_path)
    deleted_origin_col = await office._ppt_edit(
        {
            "path": str(origin_path),
            "operations": [
                {"op": "delete_table_column", "slide": 1, "shape": origin_shape, "col": 0}
            ],
        }
    )
    assert deleted_origin_col["ok"] is True, deleted_origin_col
    prs = Presentation(str(origin_path))
    table = next(shape.table for shape in prs.slides[1].shapes if shape.has_table)
    assert len(table.columns) == 2
    assert table.cell(1, 0).is_merge_origin is True
    assert table.cell(1, 0).span_height == 2 and table.cell(1, 0).span_width == 1
    assert table.cell(1, 0).text and "A" in table.cell(1, 0).text and "E" in table.cell(1, 0).text
    assert table.cell(0, 1).text == "H3"
    del prs
    deleted_origin_row = await office._ppt_edit(
        {
            "path": str(origin_path),
            "operations": [
                {"op": "delete_table_row", "slide": 1, "shape": origin_shape, "row": 1}
            ],
        }
    )
    assert deleted_origin_row["ok"] is True, deleted_origin_row
    prs = Presentation(str(origin_path))
    table = next(shape.table for shape in prs.slides[1].shapes if shape.has_table)
    assert len(table.rows) == 2 and len(table.columns) == 2
    assert table.cell(1, 0).is_merge_origin is False
    assert table.cell(1, 0).is_spanned is False
    assert table.cell(1, 0).text and "A" in table.cell(1, 0).text and "E" in table.cell(1, 0).text
    assert table.cell(0, 1).text == "H3"
    assert table.cell(1, 1).text == "F"
    del prs


@pytest.mark.asyncio
async def test_ppt_set_table_cell_borders(office_dir: Path):
    from pptx import Presentation
    from pptx.oxml.ns import qn

    path = office_dir / "ppt-table-cell-borders.pptx"
    created = await office._ppt_create({"path": str(path), "title": "单元格边框", "slides": [{"title": "内容"}]})
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_table",
                    "slide": 1,
                    "headers": ["项目", "金额"],
                    "rows": [["课程", 100], ["资料", 50]],
                    "left": 0.6,
                    "top": 2.0,
                    "width": 8.0,
                    "height": 1.5,
                },
                {
                    "op": "add_textbox",
                    "slide": 1,
                    "text": "说明",
                    "left": 0.6,
                    "top": 4.5,
                    "width": 3.0,
                    "height": 0.8,
                },
            ],
        }
    )
    assert added["ok"] is True, added
    read_initial = await office._ppt_read({"path": str(path)})
    shapes = read_initial["slides"][1]["shapes"]
    table_shape = next(item["shape"] for item in shapes if item.get("kind") == "table")
    textbox_shape = next(item["shape"] for item in shapes if item.get("kind") == "text")
    table_item = next(item for item in shapes if item.get("kind") == "table")
    assert "cell_borders" not in table_item

    styled = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_style",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 0,
                    "col": 0,
                    "fill": "FEF3C7",
                },
                {
                    "op": "set_table_cell_borders",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 0,
                    "col": 0,
                    "borders": {
                        "top": {"style": "single", "size": 1.5, "color": "1F4E79"},
                        "left": "thick",
                        "bottom": "none",
                        "right": {"style": "double", "size": 0.75, "color": "#c00000"},
                    },
                },
                {
                    "op": "set_table_cell_borders",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 1,
                    "col": 1,
                    "borders": {"top": "dotted", "left": "dash_dot"},
                },
            ],
        }
    )
    assert styled["ok"] is True, styled
    read_borders = await office._ppt_read({"path": str(path)})
    table_item = next(
        item for item in read_borders["slides"][1]["shapes"] if item.get("kind") == "table"
    )
    assert table_item["cell_borders"]["0,0"] == {
        "top": {"style": "single", "size": 1.5, "color": "1F4E79"},
        "left": {"style": "thick", "size": 2.25, "color": "000000"},
        "bottom": {"style": "none"},
        "right": {"style": "double", "size": 0.75, "color": "C00000"},
    }
    assert table_item["cell_borders"]["1,1"] == {
        "top": {"style": "dotted", "size": 0.5, "color": "000000"},
        "left": {"style": "dash_dot", "size": 0.5, "color": "000000"},
    }
    assert "0,1" not in table_item["cell_borders"]

    prs = Presentation(str(path))
    table = next(shape.table for shape in prs.slides[1].shapes if shape.has_table)
    tc_pr = table.cell(0, 0)._tc.tcPr
    assert [child.tag.split("}")[-1] for child in list(tc_pr)][:4] == [
        "lnL",
        "lnR",
        "lnT",
        "lnB",
    ]
    assert tc_pr.find(qn("a:solidFill")) is not None
    right_edge = tc_pr.find(qn("a:lnR"))
    assert right_edge is not None
    assert right_edge.get("cmpd") == "dbl"
    right_dash = right_edge.find(qn("a:prstDash"))
    assert right_dash is not None and right_dash.get("val") == "solid"
    bottom_edge = tc_pr.find(qn("a:lnB"))
    assert bottom_edge is not None and bottom_edge.find(qn("a:noFill")) is not None
    top_edge = tc_pr.find(qn("a:lnT"))
    assert top_edge is not None and top_edge.get("w") == "19050"
    del prs

    updated = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_table_cell_borders",
                    "slide": 1,
                    "shape": table_shape,
                    "row": 0,
                    "col": 0,
                    "borders": {
                        "top": {"style": "double", "size": 2, "color": "123456"},
                        "right": "none",
                    },
                }
            ],
        }
    )
    assert updated["ok"] is True, updated
    read_updated = await office._ppt_read({"path": str(path)})
    updated_item = next(
        item for item in read_updated["slides"][1]["shapes"] if item.get("kind") == "table"
    )
    updated_cell = updated_item["cell_borders"]["0,0"]
    assert updated_cell["top"] == {"style": "double", "size": 2.0, "color": "123456"}
    assert updated_cell["right"] == {"style": "none"}
    assert updated_cell["left"] == {"style": "thick", "size": 2.25, "color": "000000"}
    assert updated_cell["bottom"] == {"style": "none"}
    prs = Presentation(str(path))
    table = next(shape.table for shape in prs.slides[1].shapes if shape.has_table)
    cell_fill = table.cell(0, 0).fill
    assert str(cell_fill.fore_color.rgb) == "FEF3C7"
    del prs

    before_bad = path.read_bytes()
    bad_cases = [
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "col": 0, "borders": {"top": "single"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": "0", "borders": {"top": "single"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": True, "col": 0, "borders": {"top": "single"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 9, "col": 0, "borders": {"top": "single"}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": textbox_shape, "row": 0, "col": 0, "borders": {"top": "single"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": []},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {"inside_horizontal": "single"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {"top": "wavy"}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {"top": {"style": "single", "extra": 1}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {"top": {"style": "single", "size": True}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {"top": {"style": "single", "size": "1"}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {"top": {"style": "single", "size": 0.1}}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {"top": {"style": "single", "size": 20.1}}},
            "INDEX_OUT_OF_RANGE",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {"top": {"style": "single", "color": "red"}}},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_table_cell_borders", "slide": 1, "shape": table_shape, "row": 0, "col": 0, "borders": {"top": "single"}, "extra": 1},
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before_bad


@pytest.mark.asyncio
async def test_ppt_set_shape_rich_text(office_dir: Path):
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.enum.text import PP_ALIGN

    path = office_dir / "shape-rich-text.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "富文本测试", "slides": [{"title": "富文本", "bullets": []}]}
    )
    assert created["ok"] is True, created
    added = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "add_textbox",
                    "slide": 0,
                    "text": "占位",
                    "left": 1,
                    "top": 1.5,
                    "width": 5,
                    "height": 2,
                }
            ],
        }
    )
    assert added["ok"] is True, added
    read_one = await office._ppt_read({"path": str(path)})
    target_shape = next(
        shape for shape in read_one["slides"][0]["shapes"] if shape.get("text") == "占位"
    )["shape"]
    styled = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {
                    "op": "set_shape_rich_text",
                    "slide": 0,
                    "shape": target_shape,
                    "paragraphs": [
                        {
                            "align": "center",
                            "runs": [
                                {
                                    "text": "重点：",
                                    "bold": True,
                                    "color": "#c00000",
                                    "font_size": 20,
                                    "font_name": "微软雅黑",
                                },
                                {
                                    "text": "普通说明",
                                    "italic": True,
                                    "underline": True,
                                    "font_size": 14,
                                },
                            ],
                        },
                        {
                            "align": "right",
                            "level": 1,
                            "runs": [{"text": "第二段"}],
                        },
                    ],
                }
            ],
        }
    )
    assert styled["ok"] is True, styled
    prs = Presentation(str(path))
    target = list(prs.slides[0].shapes)[target_shape]
    paragraphs = list(target.text_frame.paragraphs)
    assert len(paragraphs) == 2
    assert paragraphs[0].alignment == PP_ALIGN.CENTER
    first_runs = list(paragraphs[0].runs)
    assert [run.text for run in first_runs] == ["重点：", "普通说明"]
    assert first_runs[0].font.bold is True
    assert first_runs[0].font.color.rgb == RGBColor(0xC0, 0, 0)
    assert round(float(first_runs[0].font.size) / 12700) == 20
    assert first_runs[0].font.name == "微软雅黑"
    assert first_runs[1].font.italic is True
    assert first_runs[1].font.underline is True
    assert round(float(first_runs[1].font.size) / 12700) == 14
    assert paragraphs[1].alignment == PP_ALIGN.RIGHT
    assert paragraphs[1].level == 1
    assert [run.text for run in paragraphs[1].runs] == ["第二段"]
    assert target.text_frame.text == "重点：普通说明\n第二段"

    before = path.read_bytes()
    bad_cases = [
        (
            {"op": "set_shape_rich_text", "slide": 0, "shape": target_shape, "paragraphs": []},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_shape_rich_text", "slide": 0, "shape": target_shape, "paragraphs": "x"},
            "INVALID_INPUT",
        ),
        (
            {"op": "set_shape_rich_text", "slide": 0, "shape": target_shape, "paragraphs": [{}]},
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": []}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": ""}]}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x", "bold": "yes"}]}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x", "color": "red"}]}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x", "font_size": 5}]}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x", "font_size": 201}]}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x", "font_size": "14"}]}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x", "font_name": ""}]}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x"}], "align": "justify"}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x"}], "level": -1}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x"}], "level": 9}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x"}], "level": True}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x"}], "extra": 1}],
            },
            "INVALID_INPUT",
        ),
        (
            {
                "op": "set_shape_rich_text",
                "slide": 0,
                "shape": target_shape,
                "paragraphs": [{"runs": [{"text": "x", "extra": 1}]}],
            },
            "INVALID_INPUT",
        ),
    ]
    for op, code in bad_cases:
        bad = await office._ppt_edit({"path": str(path), "operations": [op]})
        assert bad["ok"] is False, (op, bad)
        assert bad["errorCode"] == code, (op, bad)
    assert path.read_bytes() == before


@pytest.mark.asyncio
async def test_sensitive_file_is_denied(office_dir: Path):
    secret = office_dir / ".env"
    secret.write_text("TOKEN=secret", encoding="utf-8")
    result = await office._excel_read({"path": str(secret)})
    assert result["ok"] is False
    assert result["errorCode"] == "SENSITIVE_FILE_DENIED"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
