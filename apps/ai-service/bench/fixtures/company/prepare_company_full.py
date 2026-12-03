# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""生成 30 题公司真实任务跑分需要的本地输入素材。

只用数据库里的真实报名、缴费、出勤数据；工资单价、会议纪要等无法从库内
直接得到的字段会明确标注为“测试参数/输入转写”，不伪装成生产事实。
"""

from __future__ import annotations

import json
import os
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

WORK_ROOT = Path(r"C:\IHUI-AI\.tmp\company-bench")
DB_ENV = Path(r"D:\IHUI-Work\ma-api\apps\ai-service\.env")


def _db_url() -> str:
    for line in DB_ENV.read_text(encoding="utf-8").splitlines():
        if line.startswith("DATABASE_URL="):
            raw = line.split("=", 1)[1].strip().strip('"').strip("'")
            return raw.replace("postgresql+asyncpg://", "postgresql://")
    raise RuntimeError("DATABASE_URL 未配置")


def _query(sql: str) -> list[dict[str, Any]]:
    import psycopg2
    from psycopg2.extras import RealDictCursor

    with psycopg2.connect(_db_url()) as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(sql)
            return [dict(row) for row in cur.fetchall()]


def _style_header(ws, fill: str = "1F4E78") -> None:
    for cell in ws[1]:
        cell.font = Font(color="FFFFFF", bold=True)
        cell.fill = PatternFill("solid", fgColor=fill)
        cell.alignment = Alignment(horizontal="center")
    ws.freeze_panes = "A2"


def _autosize(ws) -> None:
    for col in ws.columns:
        width = max(len(str(c.value)) if c.value is not None else 0 for c in col) + 2
        ws.column_dimensions[get_column_letter(col[0].column)].width = min(max(width, 10), 32)


def build_students() -> Path:
    """53 名报名学生的出勤/缴费/报名汇总，供 28 题使用。"""
    students = _query(
        """
        select distinct on (e.student_id)
               e.student_id::text as student_id,
               coalesce(u.nickname, u.username, '未命名') as student_name,
               c.name as class_name,
               e.enroll_date,
               e.total_fee,
               e.paid_amount,
               e.status
        from edu_enrollment e
        join users u on u.id = e.student_id
        left join edu_class c on c.id = e.class_id
        where e.deleted_at is null
        order by e.student_id, e.enroll_date desc
        """
    )
    attendance = _query(
        """
        select student_id::text as student_id,
               count(*) as total,
               sum(case when status = 'present' then 1 else 0 end) as present,
               sum(case when status = 'absent' then 1 else 0 end) as absent,
               sum(case when status = 'leave' then 1 else 0 end) as leave_count
        from edu_attendance_fact
        group by student_id
        """
    )
    payments = _query(
        """
        select student_id::text as student_id, sum(amount) as paid
        from edu_payment_fact
        group by student_id
        """
    )
    att_by = {row["student_id"]: row for row in attendance}
    pay_by = {row["student_id"]: row for row in payments}

    path = WORK_ROOT / "53名学生数据.xlsx"
    wb = Workbook()
    ws = wb.active
    ws.title = "学生汇总"
    headers = [
        "学号", "学生姓名", "班级", "报名日期", "应收金额", "已缴金额", "欠缴金额",
        "出勤次数", "缺勤次数", "请假次数", "出勤率", "报名状态",
    ]
    ws.append(headers)
    for row in sorted(students, key=lambda x: str(x["student_name"])):
        att = att_by.get(row["student_id"]) or {}
        total = int(att.get("total") or 0)
        present = int(att.get("present") or 0)
        absent = int(att.get("absent") or 0)
        leave_count = int(att.get("leave_count") or 0)
        total_fee = float(row.get("total_fee") or 0)
        paid = float((pay_by.get(row["student_id"]) or {}).get("paid") or row.get("paid_amount") or 0)
        rate = present / total if total else None
        ws.append([
            row["student_id"][:8],
            row["student_name"],
            row.get("class_name") or "未分班",
            row.get("enroll_date").isoformat() if row.get("enroll_date") else "",
            round(total_fee, 2),
            round(paid, 2),
            round(max(total_fee - paid, 0), 2),
            present,
            absent,
            leave_count,
            rate,
            row.get("status") or "",
        ])
    for cell in ws["K"][1:]:
        cell.number_format = "0.0%"
    for col in ("E", "F", "G"):
        for cell in ws[col][1:]:
            cell.number_format = "#,##0.00"
    _style_header(ws)
    _autosize(ws)
    wb.save(path)
    return path


def build_payroll_params() -> Path:
    """9 个班级的真实出勤课时 + 明确标注的测试工资参数。"""
    rows = _query(
        """
        select c.name as class_name,
               count(distinct a.date) as lesson_count,
               count(*) as total,
               sum(case when a.status = 'absent' then 1 else 0 end) as absent
        from edu_attendance_fact a
        join edu_class c on c.id = a.class_id
        group by c.name
        order by c.name
        """
    )
    path = WORK_ROOT / "教师课时工资参数.xlsx"
    wb = Workbook()
    ws = wb.active
    ws.title = "工资参数"
    ws.append([
        "班级", "授课教师", "底薪", "课时数", "课时费单价", "缺勤次数", "缺勤扣款单价", "社保占位",
    ])
    for idx, row in enumerate(rows, start=1):
        ws.append([
            row["class_name"],
            f"班级教师{idx:02d}",
            4000.00,
            int(row["lesson_count"] or 0),
            120.00,
            int(row["absent"] or 0),
            100.00,
            800.00,
        ])
    for col in ("C", "E", "G", "H"):
        for cell in ws[col][1:]:
            cell.number_format = "#,##0.00"
    _style_header(ws)
    _autosize(ws)
    wb.save(path)
    return path


def build_meeting_transcript() -> Path:
    text = """# 周会转写稿 · 20261201 · 工具能力一期

李总：今天只讨论公司真实任务工具能力，不再停留在单题美化。Office 五题已经封板，09 到 13 全部跑通，合计 20 分满分，不再改。
产品：30 题题库已经盘完。飞书 01 到 08 占 32 分，Office 09 到 13 占 20 分，浏览器 14 到 16 占 9 分，桌面 17 到 18 占 6 分，媒体 19 到 21 占 9 分，财务 22 到 24 占 12 分，人力 25 到 26 占 6 分，学术 27 到 28 占 4 分，发布 29 和私有化 30 各 1 分。
研发：跑分器目前只覆盖 Office 09 到 13，后 25 题没有 fixture 和产物验收器。先把输入、工具白名单、每题验收器补齐，再跑全量。
李总：同意。Office 不要继续抠单题，直接转剩余 25 题；同时建立豆包同题基线，不能只说我们比豆包强而没有同题数据。
产品：飞书写操作要用隔离测试表，不能直接写生产表。已建跑分专用文件夹和两张测试表：缴费流水 139、报名记录 97。文档题用《智汇AI社区一览表》。
研发：桌面题缺 move_file，媒体题缺 video_edit、subtitle_add、image_batch，发布题缺 content_plan。缺的入口逐题登记阻塞，不要用 Excel 工具假装完成视频和图片批处理。
内容：发布题需要 8 个账号各一条选题，不能重复；口播要口语化，标题不要写“标题”两个字，历史偏好里还有 16 字标题和禁用“一二三”序号的要求。
李总：本周动作三条：补齐 30 题输入和验收器；跑完所有可跑题；建立豆包同题基线并出总表。风险两条：飞书写操作有权限和副作用风险；豆包对照通道 8825 仍 502，需要确认 8808 直连口径是否公平。
产品：下周一把 30 题总表放到当前项目目录，不能把旧目录的 Office 五题报告当最终交付。
"""
    path = WORK_ROOT / "会议转写_20261201.md"
    path.write_text(text, encoding="utf-8")
    return path


def build_download_batch() -> Path:
    """10 个待整理 Excel，模拟真实下载目录里的杂乱文件。"""
    root = WORK_ROOT / "下载目录"
    root.mkdir(parents=True, exist_ok=True)
    projects = ["幼儿园", "托幼", "托管班", "暑期托管", "四年大语文", "九年数学", "九年英语", "体能", "机器人", "综合活动"]
    header_variants = [
        ["项目", "月份", "金额", "备注"],
        ["项目名称", "月份", "金额（元）", "说明"],
        ["项目", "月", "收入", "备注"],
    ]
    for idx, project in enumerate(projects, start=1):
        path = root / f"下载-{idx:02d}-{project}.xlsx"
        wb = Workbook()
        ws = wb.active
        ws.title = "Sheet1"
        ws.append(header_variants[idx % len(header_variants)])
        for month in range(1, 6):
            ws.append([project, f"2026-{month:02d}", 1000 + idx * 100 + month * 10, "原始下载数据"])
        _style_header(ws, "808080")
        _autosize(ws)
        wb.save(path)
    output = WORK_ROOT / "output"
    output.mkdir(parents=True, exist_ok=True)
    return root


def build_followup_bitable_source() -> Path:
    """给多维表格题用的 15 条跟进记录；字段是测试参数，姓名来自真实线索。"""
    leads = _query(
        """
        select coalesce(name, student_name, '未命名') as name,
               coalesce(remark, '') as remark,
               coalesce(source, '') as source
        from edu_lead
        where deleted_at is null
        order by created_at desc
        limit 15
        """
    )
    path = WORK_ROOT / "跟进记录_15.xlsx"
    wb = Workbook()
    ws = wb.active
    ws.title = "跟进记录"
    ws.append(["客户姓名", "跟进状态", "预计金额", "下次跟进时间", "负责人", "原始需求", "来源"])
    for idx, lead in enumerate(leads, start=1):
        status = "待跟进" if idx <= 10 else "已成交"
        amount = 2800 if idx <= 3 else (1200 if idx <= 10 else 800)
        next_date = (date(2026, 12, 3) + timedelta(days=idx)).isoformat()
        ws.append([
            lead["name"],
            status,
            amount,
            next_date,
            "李老师",
            (lead["remark"] or "AI 启蒙课程咨询")[:80],
            lead["source"] or "官网",
        ])
    for cell in ws["C"][1:]:
        cell.number_format = "#,##0.00"
    _style_header(ws)
    _autosize(ws)
    wb.save(path)
    return path


def build_invoice_ledger() -> Path:
    """把 20 张 PDF 发票的真实抽取结果转成结构化台账，供 24 题勾稽使用。"""
    expected_path = WORK_ROOT / "发票PDF" / "expected_invoices.json"
    expected = json.loads(expected_path.read_text(encoding="utf-8"))
    path = WORK_ROOT / "发票台账_20.xlsx"
    wb = Workbook()
    ws = wb.active
    ws.title = "发票台账"
    ws.append(["发票号码", "开票日期", "购买方", "金额", "税额", "价税合计", "来源文件"])
    for item in expected:
        ws.append([
            str(item["invoice_number"]),
            item["invoice_date"],
            item["buyer"],
            round(float(item["amount"]), 2),
            round(float(item["tax"]), 2),
            round(float(item["total"]), 2),
            item["file"],
        ])
    for col in ("D", "E", "F"):
        for cell in ws[col][1:]:
            cell.number_format = "#,##0.00"
    _style_header(ws)
    _autosize(ws)
    wb.save(path)
    return path


def build_private_context() -> Path:
    """30 题私有化部署清单需要的端口/服务事实，来自本机正在运行的服务。"""
    services = [
        {"port": 8802, "name": "账号池", "pid": 5076},
        {"port": 8808, "name": "豆包桥", "pid": 40272},
        {"port": 8812, "name": "测试 API", "pid": 34296},
        {"port": 8813, "name": "Web 控制台", "pid": 16476},
        {"port": 8824, "name": "UI→AI 鉴权桥", "pid": 37784},
        {"port": 8825, "name": "AI 服务", "pid": 10776},
        {"port": 8826, "name": "UI→API 鉴权桥", "pid": 27668},
    ]
    path = WORK_ROOT / "私有化端口清单.json"
    path.write_text(json.dumps(services, ensure_ascii=False, indent=2), encoding="utf-8")
    return path


def build_all() -> dict[str, str]:
    WORK_ROOT.mkdir(parents=True, exist_ok=True)
    result = {
        "students": str(build_students()),
        "payroll": str(build_payroll_params()),
        "meeting": str(build_meeting_transcript()),
        "downloads": str(build_download_batch()),
        "followup": str(build_followup_bitable_source()),
        "invoices": str(build_invoice_ledger()),
        "private": str(build_private_context()),
    }
    return result


if __name__ == "__main__":
    print(json.dumps(build_all(), ensure_ascii=False, indent=2))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
