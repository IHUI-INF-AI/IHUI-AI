# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""从公司测试库导出真实业务数据，供 30 题工具基线直接使用。

导出的是已归一化的事实表，不重新解析原始 Excel：
- 缴费流水 139 条，合计 107929.72
- 报名记录 97 条
- 出勤记录 2458 条，48 名学生，9 个班级

用法：
    python -m bench.fixtures.company.export_company_data
    python -m bench.fixtures.company.export_company_data --out-dir C:/IHUI-AI/.tmp/company-bench
"""

from __future__ import annotations

import argparse
import asyncio
import os
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

import asyncpg
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

SERVICE_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_OUT = Path(__file__).resolve().parent / "data"
HEADER_FILL = PatternFill("solid", fgColor="DCE6F1")
HEADER_FONT = Font(bold=True)


def _database_url() -> str:
    for line in (SERVICE_ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if line.startswith("DATABASE_URL="):
            dsn = line.split("=", 1)[1].strip().strip('"').strip("'")
            return dsn.replace("postgresql+psycopg://", "postgresql://").replace(
                "postgresql+asyncpg://", "postgresql://"
            )
    env_dsn = os.environ.get("DATABASE_URL", "").strip()
    if env_dsn:
        return env_dsn.replace("postgresql+psycopg://", "postgresql://").replace(
            "postgresql+asyncpg://", "postgresql://"
        )
    raise SystemExit("DATABASE_URL 未配置")


def _month(value: date | None) -> str:
    return value.strftime("%Y-%m") if value else "未填写"


def _money(value: Any) -> float:
    if value is None:
        return 0.0
    return float(Decimal(str(value)).quantize(Decimal("0.01")))


def _write_workbook(path: Path, title: str, headers: list[str], rows: list[list[Any]]) -> None:
    wb = Workbook()
    ws = wb.active
    ws.title = title
    ws.append(headers)
    for cell in ws[1]:
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center")
    for row in rows:
        ws.append(row)
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(rows) + 1}"
    for idx, header in enumerate(headers, start=1):
        width = max(10, min(28, len(str(header)) + 6))
        if header in {"学生", "班级", "缴费类别", "收费项目", "备注"}:
            width = max(width, 16)
        ws.column_dimensions[get_column_letter(idx)].width = width
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            if isinstance(cell.value, float):
                cell.number_format = "#,##0.00"
    path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(str(path))
    wb.close()


async def _export(out_dir: Path) -> dict[str, int]:
    conn = await asyncpg.connect(_database_url())
    try:
        payments = await conn.fetch(
            """
            select p.occurred_on, p.fee_category, p.fee_item, p.amount, p.remark,
                   p.enrollment_id, u.nickname as student_name, c.name as class_name
            from edu_payment_fact p
            left join users u on u.id = p.student_id
            left join edu_class c on c.id = p.class_id
            order by p.occurred_on nulls last, p.source_sheet, p.source_row_no
            """
        )
        enrollments = await conn.fetch(
            """
            select e.enroll_date, e.total_fee, e.paid_amount, e.status, e.remark,
                   u.nickname as student_name, c.name as class_name, t.name as term_name
            from edu_enrollment e
            left join users u on u.id = e.student_id
            left join edu_class c on c.id = e.class_id
            left join edu_term t on t.id = e.term_id
            order by e.enroll_date, u.nickname
            """
        )
        attendance = await conn.fetch(
            """
            select a.date, a.status, a.raw_status, a.remark,
                   u.nickname as student_name, c.name as class_name
            from edu_attendance_fact a
            left join users u on u.id = a.student_id
            left join edu_class c on c.id = a.class_id
            order by a.date, c.name, u.nickname
            """
        )
    finally:
        await conn.close()

    payment_rows: list[list[Any]] = []
    for item in payments:
        occurred = item["occurred_on"]
        payment_rows.append(
            [
                _month(occurred),
                occurred.isoformat() if occurred else "",
                item["student_name"] or "未匹配学生",
                item["class_name"] or "未匹配班级",
                item["fee_category"] or "",
                item["fee_item"] or "",
                _money(item["amount"]),
                "已匹配" if item["enrollment_id"] else "未匹配",
                item["remark"] or "",
            ]
        )
    _write_workbook(
        out_dir / "缴费流水_139.xlsx",
        "缴费流水",
        ["月份", "缴费日期", "学生", "班级", "缴费类别", "收费项目", "金额", "报名匹配", "备注"],
        payment_rows,
    )

    enrollment_rows: list[list[Any]] = []
    for item in enrollments:
        enrolled = item["enroll_date"]
        enrollment_rows.append(
            [
                _month(enrolled),
                enrolled.isoformat() if enrolled else "",
                item["student_name"] or "未知学生",
                item["class_name"] or "未知班级",
                item["term_name"] or "",
                _money(item["total_fee"]),
                _money(item["paid_amount"]),
                item["status"] or "",
                item["remark"] or "",
            ]
        )
    _write_workbook(
        out_dir / "报名记录_97.xlsx",
        "报名记录",
        ["月份", "报名日期", "学生", "班级", "学期", "应收金额", "已缴金额", "状态", "备注"],
        enrollment_rows,
    )

    attendance_rows: list[list[Any]] = []
    for item in attendance:
        day = item["date"]
        status = item["status"] or ""
        attendance_rows.append(
            [
                _month(day),
                day.isoformat() if day else "",
                item["student_name"] or "未知学生",
                item["class_name"] or "未知班级",
                status,
                "出勤" if status == "present" else "缺勤" if status == "absent" else "请假" if status == "leave" else status,
                item["raw_status"] or "",
                1 if status == "present" else 0,
                1 if status == "absent" else 0,
                1 if status == "leave" else 0,
                item["remark"] or "",
            ]
        )
    _write_workbook(
        out_dir / "出勤记录_2458.xlsx",
        "出勤记录",
        [
            "月份",
            "日期",
            "学生",
            "班级",
            "状态",
            "状态说明",
            "原始状态",
            "出勤计次",
            "缺勤计次",
            "请假计次",
            "备注",
        ],
        attendance_rows,
    )
    return {"payments": len(payment_rows), "enrollments": len(enrollment_rows), "attendance": len(attendance_rows)}


def main() -> int:
    parser = argparse.ArgumentParser(description="导出公司真实业务数据")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    counts = asyncio.run(_export(args.out_dir))
    print(f"已导出到 {args.out_dir}")
    print(f"缴费流水 {counts['payments']} 条 / 报名记录 {counts['enrollments']} 条 / 出勤记录 {counts['attendance']} 条")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
