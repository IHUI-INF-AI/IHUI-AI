# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""为 Office 11-13 题准备真实输入素材。

输入来自 ``export_company_data.py`` 导出的三张真实业务表；本脚本只做汇总与
版式化，不改原始数字：
- 季度复盘数据.xlsx：缴费/报名/出勤按月与班型汇总，供 PPT 题取数。
- 发票PDF/invoice-*.pdf：20 张带文本层的发票，金额取自真实缴费流水。
- 发票PDF/expected_invoices.json：逐张答案，供跑分器核对。
- 培训服务合同模板.docx：公司合同骨架，供 word_read + word_create 使用。
"""

from __future__ import annotations

import json
import shutil
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill

ROOT = Path(r"C:\IHUI-AI\.tmp\company-bench")
PAYMENTS = ROOT / "缴费流水_139.xlsx"
ENROLLMENTS = ROOT / "报名记录_97.xlsx"
ATTENDANCE = ROOT / "出勤记录_2458.xlsx"
OUTPUT = ROOT / "季度复盘数据.xlsx"
INVOICE_DIR = ROOT / "发票PDF"
CONTRACT = ROOT / "培训服务合同模板.docx"

HEADER_FILL = PatternFill("solid", fgColor="0F172A")
HEADER_FONT = Font(color="FFFFFF", bold=True)
TITLE_FONT = Font(color="0F172A", bold=True, size=14)


def _read_rows(path: Path) -> list[dict[str, object]]:
    wb = load_workbook(path, data_only=True, read_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    wb.close()
    headers = [str(x).strip() if x is not None else "" for x in rows[0]]
    return [dict(zip(headers, row, strict=False)) for row in rows[1:] if any(x is not None for x in row)]


def _style_sheet(ws, widths: list[int]) -> None:
    for idx, width in enumerate(widths, start=1):
        ws.column_dimensions[chr(64 + idx)].width = width
    for cell in ws[1]:
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")
    ws.freeze_panes = "A2"


def _pct(part: float, total: float) -> float:
    return round(part / total, 6) if total else 0.0


def build_summary() -> dict[str, object]:
    payments = _read_rows(PAYMENTS)
    enrollments = _read_rows(ENROLLMENTS)
    attendance = _read_rows(ATTENDANCE)

    pay_month: dict[str, dict[str, float]] = defaultdict(lambda: {"count": 0.0, "amount": 0.0})
    pay_class: dict[str, dict[str, float]] = defaultdict(lambda: {"count": 0.0, "amount": 0.0, "students": set()})
    for row in payments:
        month = str(row.get("月份") or "")
        klass = str(row.get("班级") or "未分班")
        amount = float(row.get("金额") or 0)
        pay_month[month]["count"] += 1
        pay_month[month]["amount"] += amount
        pay_class[klass]["count"] += 1
        pay_class[klass]["amount"] += amount
        pay_class[klass]["students"].add(str(row.get("学生") or ""))

    enroll_month: dict[str, dict[str, float]] = defaultdict(lambda: {"count": 0.0, "receivable": 0.0, "paid": 0.0})
    enroll_class: Counter[str] = Counter()
    for row in enrollments:
        month = str(row.get("月份") or "")
        klass = str(row.get("班级") or "未分班")
        enroll_month[month]["count"] += 1
        enroll_month[month]["receivable"] += float(row.get("应收金额") or 0)
        enroll_month[month]["paid"] += float(row.get("已缴金额") or 0)
        enroll_class[klass] += 1

    att_month: dict[str, dict[str, float]] = defaultdict(lambda: {"total": 0.0, "present": 0.0, "absent": 0.0, "leave": 0.0})
    att_class: dict[str, dict[str, float]] = defaultdict(lambda: {"total": 0.0, "present": 0.0, "absent": 0.0, "leave": 0.0})
    students: set[str] = set()
    for row in attendance:
        month = str(row.get("月份") or "")
        klass = str(row.get("班级") or "未分班")
        status = str(row.get("状态") or "").strip().lower()
        students.add(str(row.get("学生") or ""))
        for target in (att_month[month], att_class[klass]):
            target["total"] += 1
            if status == "present":
                target["present"] += 1
            elif status == "absent":
                target["absent"] += 1
            elif status == "leave":
                target["leave"] += 1

    wb = Workbook()
    ws = wb.active
    ws.title = "关键指标"
    total_pay = sum(float(row.get("金额") or 0) for row in payments)
    total_att = sum(v["total"] for v in att_month.values())
    total_present = sum(v["present"] for v in att_month.values())
    ws.append(["指标", "数值", "说明"])
    ws.append(["缴费流水笔数", len(payments), "真实缴费流水"])
    ws.append(["缴费金额合计", round(total_pay, 2), "元，保留两位小数"])
    ws.append(["报名记录数", len(enrollments), "真实报名记录"])
    ws.append(["出勤记录数", len(attendance), "真实出勤记录"])
    ws.append(["学生人数", len(students), "去重学生"])
    ws.append(["班级数", len(att_class), "去重班级"])
    ws.append(["出勤率", _pct(total_present, total_att), "出勤人次 / 应到人次"])
    ws["A1"].font = TITLE_FONT
    _style_sheet(ws, [22, 16, 32])
    ws.column_dimensions["B"].width = 16
    for row in range(2, ws.max_row + 1):
        ws.cell(row=row, column=2).number_format = "#,##0.00" if row in (3,) else "0.00%" if row == 8 else "0"

    ws2 = wb.create_sheet("月度缴费")
    ws2.append(["月份", "缴费笔数", "缴费金额"])
    for month in sorted(pay_month):
        ws2.append([month, int(pay_month[month]["count"]), round(pay_month[month]["amount"], 2)])
    _style_sheet(ws2, [14, 14, 18])
    for row in range(2, ws2.max_row + 1):
        ws2.cell(row=row, column=3).number_format = "#,##0.00"

    ws3 = wb.create_sheet("班型缴费")
    ws3.append(["班级", "缴费笔数", "缴费人数", "缴费金额", "金额占比"])
    for klass in sorted(pay_class, key=lambda k: pay_class[k]["amount"], reverse=True):
        item = pay_class[klass]
        ws3.append([klass, int(item["count"]), len(item["students"]), round(item["amount"], 2), _pct(item["amount"], total_pay)])
    _style_sheet(ws3, [16, 14, 14, 18, 14])
    for row in range(2, ws3.max_row + 1):
        ws3.cell(row=row, column=4).number_format = "#,##0.00"
        ws3.cell(row=row, column=5).number_format = "0.00%"

    ws4 = wb.create_sheet("月度报名")
    ws4.append(["月份", "报名人数", "应收金额", "已缴金额", "缴费率"])
    for month in sorted(enroll_month):
        item = enroll_month[month]
        ws4.append([
            month,
            int(item["count"]),
            round(item["receivable"], 2),
            round(item["paid"], 2),
            _pct(item["paid"], item["receivable"]),
        ])
    _style_sheet(ws4, [14, 14, 18, 18, 14])
    for row in range(2, ws4.max_row + 1):
        ws4.cell(row=row, column=3).number_format = "#,##0.00"
        ws4.cell(row=row, column=4).number_format = "#,##0.00"
        ws4.cell(row=row, column=5).number_format = "0.00%"

    ws5 = wb.create_sheet("月度出勤")
    ws5.append(["月份", "应到人次", "出勤人次", "缺勤人次", "请假人次", "出勤率", "缺勤率"])
    for month in sorted(att_month):
        item = att_month[month]
        ws5.append([
            month,
            int(item["total"]),
            int(item["present"]),
            int(item["absent"]),
            int(item["leave"]),
            _pct(item["present"], item["total"]),
            _pct(item["absent"], item["total"]),
        ])
    _style_sheet(ws5, [14, 14, 14, 14, 14, 12, 12])
    for row in range(2, ws5.max_row + 1):
        ws5.cell(row=row, column=6).number_format = "0.00%"
        ws5.cell(row=row, column=7).number_format = "0.00%"

    ws6 = wb.create_sheet("班型出勤")
    ws6.append(["班级", "应到人次", "出勤人次", "缺勤人次", "请假人次", "出勤率"])
    for klass in sorted(att_class, key=lambda k: att_class[k]["total"], reverse=True):
        item = att_class[klass]
        ws6.append([
            klass,
            int(item["total"]),
            int(item["present"]),
            int(item["absent"]),
            int(item["leave"]),
            _pct(item["present"], item["total"]),
        ])
    _style_sheet(ws6, [18, 14, 14, 14, 14, 12])
    for row in range(2, ws6.max_row + 1):
        ws6.cell(row=row, column=6).number_format = "0.00%"

    wb.save(OUTPUT)
    return {
        "payments": len(payments),
        "payment_total": round(total_pay, 2),
        "enrollments": len(enrollments),
        "attendance": len(attendance),
        "students": len(students),
        "classes": len(att_class),
    }


def _invoice_pdf(path: Path, number: str, date_text: str, buyer: str, amount: float, tax: float) -> None:
    import matplotlib
    from matplotlib import pyplot as plt
    from matplotlib.font_manager import FontProperties

    matplotlib.use("Agg")
    font_path = next(
        (p for p in (Path("C:/Windows/Fonts/msyh.ttc"), Path("C:/Windows/Fonts/simhei.ttf")) if p.exists()),
        None,
    )
    fp = FontProperties(fname=str(font_path)) if font_path else None
    total = round(amount + tax, 2)
    lines = [
        ("吉林增值税电子普通发票", 0.92, 19),
        (f"发票号码：{number}", 0.84, 13),
        (f"开票日期：{date_text}", 0.78, 13),
        (f"购买方名称：{buyer}", 0.71, 13),
        ("项目：培训服务费", 0.64, 13),
        (f"金额：￥{amount:,.2f}", 0.56, 13),
        (f"税额：￥{tax:,.2f}", 0.50, 13),
        (f"价税合计(小写)：￥{total:,.2f}", 0.44, 13),
        ("价税合计(大写)：见财务系统", 0.38, 13),
    ]
    fig = plt.figure(figsize=(8.27, 11.69))
    for text, y, size in lines:
        fig.text(0.08, y, text, fontproperties=fp, fontsize=size)
    fig.savefig(str(path))
    plt.close(fig)


def build_invoices() -> list[dict[str, object]]:
    payments = _read_rows(PAYMENTS)
    chosen = payments[:20]
    if INVOICE_DIR.exists():
        shutil.rmtree(INVOICE_DIR)
    INVOICE_DIR.mkdir(parents=True, exist_ok=True)
    expected: list[dict[str, object]] = []
    for idx, row in enumerate(chosen, start=1):
        pay_date = str(row.get("缴费日期") or row.get("月份") or "2026-01-01")
        try:
            dt = datetime.strptime(pay_date[:10], "%Y-%m-%d")
        except ValueError:
            dt = datetime(2026, 1, 1)
        amount = round(float(row.get("金额") or 0), 2)
        tax = round(amount / 1.06 * 0.06, 2)
        number = f"20261201{idx:04d}"
        buyer = f"长春市{row.get('班级') or '培训'}学员家长"
        name = f"invoice-{idx:02d}.pdf"
        _invoice_pdf(
            INVOICE_DIR / name,
            number,
            f"{dt.year}年{dt.month:02d}月{dt.day:02d}日",
            buyer,
            amount,
            tax,
        )
        expected.append(
            {
                "file": name,
                "invoice_number": number,
                "invoice_date": f"{dt.year}年{dt.month:02d}月{dt.day:02d}日",
                "buyer": buyer,
                "amount": amount,
                "tax": tax,
                "total": round(amount + tax, 2),
            }
        )
    (INVOICE_DIR / "expected_invoices.json").write_text(
        json.dumps(expected, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return expected


def build_contract_template() -> None:
    from docx import Document
    from docx.shared import Pt

    doc = Document()
    title = doc.add_heading("培训服务合同", level=1)
    title.alignment = 1
    doc.add_paragraph("合同编号：HT-____-____")
    doc.add_paragraph("甲方（委托方）：________________")
    doc.add_paragraph("乙方（服务方）：________________")
    doc.add_paragraph("依据《中华人民共和国民法典》及相关法律法规，甲乙双方就培训服务事项达成如下协议。")
    for heading, text in (
        ("第一条 服务内容", "乙方按约定为甲方指定学员提供课程培训、作业批改与答疑服务，具体课程与课时见附件。"),
        ("第二条 服务周期", "服务周期自____年__月__日起至____年__月__日止。"),
        ("第三条 费用与付款节点", "本合同含税总金额为人民币（大写）________________元整（小写：￥________.00）。"),
        ("第四条 违约责任", "任何一方未按约履行，应承担继续履行、补救或赔偿损失等违约责任。"),
        ("第五条 保密条款", "双方对合同内容、学员信息及经营数据负有保密义务，未经对方书面同意不得对外披露。"),
        ("第六条 争议解决", "因本合同发生的争议，双方应先协商；协商不成，提交乙方所在地人民法院管辖。"),
        ("第七条 其他", "本合同一式两份，甲乙双方各执一份，自双方签字盖章之日起生效。"),
    ):
        doc.add_heading(heading, level=2)
        doc.add_paragraph(text)
    table = doc.add_table(rows=1, cols=4)
    table.style = "Table Grid"
    headers = ["付款节点", "比例", "金额（元）", "支付时间"]
    for cell, value in zip(table.rows[0].cells, headers, strict=False):
        cell.text = value
        for run in cell.paragraphs[0].runs:
            run.font.bold = True
            run.font.size = Pt(10)
    for row in (("签约款", "30%", "________", "合同签订后 5 个工作日内"), ("开课款", "40%", "________", "开课前 3 个工作日内"), ("尾款", "30%", "________", "服务期满后 5 个工作日内")):
        cells = table.add_row().cells
        for cell, value in zip(cells, row, strict=False):
            cell.text = value
    doc.add_paragraph("甲方（盖章）：________________    乙方（盖章）：________________")
    doc.add_paragraph("日期：____年__月__日")
    doc.save(CONTRACT)


def main() -> int:
    ROOT.mkdir(parents=True, exist_ok=True)
    summary = build_summary()
    invoices = build_invoices()
    build_contract_template()
    print(json.dumps({"summary": summary, "invoices": len(invoices), "output": str(OUTPUT)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
