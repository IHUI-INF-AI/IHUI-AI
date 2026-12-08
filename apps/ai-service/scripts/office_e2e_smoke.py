# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Office 六工具真实链路验收：通过 8825 的 MCP HTTP 接口生成一套公司样例产物。

用法：
    python scripts/office_e2e_smoke.py
    python scripts/office_e2e_smoke.py --pdf C:\\IHUI-AI\\.tmp\\office-e2e\\培训服务合同.pdf

产物统一落盘到 C:\\IHUI-AI\\.tmp\\office-e2e，路径在工作区白名单内。
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE_URL = "http://127.0.0.1:8825"
TOKEN_FILE = Path(r"D:\IHUI-Work\ma-api\.tmp\jwt-long.txt")
OUT_DIR = Path(r"C:\IHUI-AI\.tmp\office-e2e")
FILES = {
    "excel": OUT_DIR / "缴费对账样例.xlsx",
    "chart_bar": OUT_DIR / "月度缴费趋势.png",
    "chart_pie": OUT_DIR / "学员结构占比.png",
    "word": OUT_DIR / "培训服务合同.docx",
    "ppt": OUT_DIR / "经营复盘样例.pptx",
}

STUDENTS = ["李明泽", "王思远", "赵一诺", "陈雨桐", "孙嘉禾", "周子墨", "吴可欣", "郑昊然"]
MONTHS = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]
CLASSES = ["启蒙班", "进阶班", "竞赛班"]


def _call(tool: str, arguments: dict) -> dict:
    token = TOKEN_FILE.read_text(encoding="utf-8").strip()
    body = json.dumps({"name": tool, "arguments": arguments}, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        f"{BASE_URL}/api/mcp/tools/call",
        data=body,
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{tool} HTTP {exc.code}: {detail[:500]}") from exc


def _require_ok(tool: str, result: dict) -> dict:
    if not result.get("ok"):
        raise RuntimeError(f"{tool} 失败: {json.dumps(result, ensure_ascii=False)[:800]}")
    print(f"[ok] {tool}: {json.dumps(result, ensure_ascii=False)[:300]}")
    return result


def build_payments() -> tuple[list[list], float]:
    rows: list[list] = [["序号", "学员", "月份", "缴费金额", "报名号", "班级", "备注"]]
    total = 0.0
    for idx in range(20):
        student = STUDENTS[idx % len(STUDENTS)]
        month = MONTHS[idx % len(MONTHS)]
        amount = round(680.0 + (idx % 7) * 120.0 + (idx % 3) * 45.5, 2)
        total += amount
        registration = f"BM-2026-{idx + 101:04d}" if idx not in {5, 17} else ""
        remark = "报名号缺失，待补录" if not registration else "已匹配"
        rows.append([idx + 1, student, month, amount, registration, CLASSES[idx % len(CLASSES)], remark])
    return rows, round(total, 2)


def monthly_summary(rows: list[list]) -> tuple[list[list], list[float]]:
    header = ["月份", "缴费金额", "笔数", "人均", "公式复核"]
    month_values: dict[str, list[float]] = {month: [] for month in MONTHS}
    for row in rows[1:]:
        month_values[row[2]].append(float(row[3]))
    out = [header]
    totals: list[float] = []
    for idx, month in enumerate(MONTHS, start=2):
        values = month_values[month]
        amount = round(sum(values), 2)
        totals.append(amount)
        out.append(
            [
                month,
                amount,
                len(values),
                round(amount / len(values), 2) if values else 0,
                f"=SUMIFS('缴费明细'!$D$2:$D$21,'缴费明细'!$C$2:$C$21,A{idx})",
            ]
        )
    total_row = len(out) + 1
    out.append(
        [
            "合计",
            round(sum(totals), 2),
            len(rows) - 1,
            "",
            f"=SUM(E2:E{total_row - 1})",
        ]
    )
    return out, totals


def unmatched_sheet(rows: list[list]) -> list[list]:
    out = [["序号", "学员", "月份", "缴费金额", "报名号", "处理意见"]]
    for row in rows[1:]:
        if not row[4]:
            out.append([row[0], row[1], row[2], row[3], "", "补报名号或原路退回"])
    return out


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", default="", help="可选的 PDF 路径，传了就用 pdf_read 抽一次")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for path in FILES.values():
        path.unlink(missing_ok=True)

    payments, total = build_payments()
    summary, monthly = monthly_summary(payments)
    unmatched = unmatched_sheet(payments)

    _require_ok(
        "excel_write",
        _call(
            "excel_write",
            {
                "path": str(FILES["excel"]),
                "overwrite": True,
                "money_columns": [3],
                "formats": {"D2:D21": "#,##0.00", "B2:B6": "#,##0.00", "E2:E7": "#,##0.00"},
                "column_widths": [8, 12, 12, 14, 18, 12, 24],
                "freeze_panes": "A2",
                "auto_filter": True,
                "sheets": [
                    {"name": "缴费明细", "rows": payments, "header": True},
                    {"name": "月度汇总", "rows": summary, "header": True},
                    {"name": "未匹配明细", "rows": unmatched, "header": True},
                ],
            },
        ),
    )

    read = _require_ok(
        "excel_read",
        _call("excel_read", {"path": str(FILES["excel"]), "header": True, "max_rows": 100}),
    )
    sheets = {sheet["name"]: sheet for sheet in read["sheets"]}
    if sheets["缴费明细"]["headers"][3] != "缴费金额":
        raise RuntimeError("缴费明细表头不正确")
    if len(sheets["未匹配明细"]["values"]) != 2:
        raise RuntimeError("未匹配明细行数不是 2")
    print(f"[check] 合计缴费 {total:.2f}，明细 20 行，未匹配 2 行，公式 {read['formula_count']} 条")

    _require_ok(
        "chart_create",
        _call(
            "chart_create",
            {
                "path": str(FILES["chart_bar"]),
                "chart_type": "bar",
                "title": "月度缴费趋势",
                "categories": MONTHS,
                "series": [{"name": "缴费金额", "values": [round(x, 2) for x in monthly]}],
                "width": 10,
                "height": 6,
                "dpi": 200,
                "overwrite": True,
            },
        ),
    )

    class_totals = dict.fromkeys(CLASSES, 0.0)
    for row in payments[1:]:
        class_totals[row[5]] += float(row[3])
    top_class = max(CLASSES, key=class_totals.get)
    top_month = MONTHS[monthly.index(max(monthly))]
    _require_ok(
        "chart_create",
        _call(
            "chart_create",
            {
                "path": str(FILES["chart_pie"]),
                "chart_type": "pie",
                "title": "班级缴费结构",
                "categories": CLASSES,
                "series": [{"name": "缴费金额", "values": [round(v, 2) for v in class_totals.values()]}],
                "width": 8,
                "height": 6,
                "dpi": 200,
                "overwrite": True,
            },
        ),
    )

    _require_ok(
        "word_create",
        _call(
            "word_create",
            {
                "path": str(FILES["word"]),
                "overwrite": True,
                "title": "培训服务合同",
                "blocks": [
                    {
                        "type": "heading",
                        "text": "服务内容",
                        "level": 1,
                    },
                    {
                        "type": "paragraph",
                        "text": "乙方为甲方提供青少年人工智能启蒙培训服务，包含课堂授课、阶段测评、学习报告与家长沟通。",
                    },
                    {"type": "heading", "text": "服务周期", "level": 1},
                    {
                        "type": "paragraph",
                        "text": "服务周期为 2026 年 12 月 1 日至 2027 年 11 月 30 日，共 12 个月；每周一次课，每次 90 分钟。",
                    },
                    {"type": "heading", "text": "费用与付款节点", "level": 1},
                    {
                        "type": "table",
                        "headers": ["节点", "比例", "金额（元）", "付款时间"],
                        "rows": [
                            ["首期", "50%", "5400.00", "合同签订后 3 个工作日内"],
                            ["中期", "30%", "3240.00", "2027 年 3 月 31 日前"],
                            ["尾期", "20%", "2160.00", "服务验收后 5 个工作日内"],
                        ],
                    },
                    {
                        "type": "paragraph",
                        "text": "合同总金额人民币壹万零捌佰元整（小写：10,800.00 元）。",
                    },
                    {"type": "heading", "text": "违约责任", "level": 1},
                    {
                        "type": "paragraph",
                        "text": "任何一方无故终止合同，应提前 30 日书面通知，并向对方支付合同总金额 20% 的违约金。",
                    },
                    {"type": "heading", "text": "保密条款", "level": 1},
                    {
                        "type": "paragraph",
                        "text": "双方对学员信息、课程资料、经营数据承担保密义务，未经书面同意不得向第三方披露。",
                    },
                    {"type": "page_break"},
                    {
                        "type": "paragraph",
                        "text": "甲方（盖章）：________________    乙方（盖章）：________________",
                    },
                    {
                        "type": "paragraph",
                        "text": "签订日期：2026 年 11 月 30 日        签订地点：吉林省长春市",
                    },
                ],
            },
        ),
    )

    _require_ok(
        "ppt_create",
        _call(
            "ppt_create",
            {
                "path": str(FILES["ppt"]),
                "overwrite": True,
                "title": "2026 年 7—11 月经营复盘",
                "subtitle": "招生、缴费、出勤三条线",
                "slides": [
                    {
                        "title": "本季度三条线结论",
                        "bullets": [
                            f"缴费合计 {total:,.2f} 元，20 笔全部落账",
                            f"8 名学员覆盖 3 个班型，{top_class}缴费最高",
                            "2 笔报名号缺失，需在月末前补齐",
                        ],
                    },
                    {
                        "title": "月度缴费趋势",
                        "bullets": ["7 月至 11 月整体平稳", f"{top_month[-2:]} 月为区间高点"],
                        "image_path": str(FILES["chart_bar"]),
                    },
                    {
                        "title": "班型结构",
                        "bullets": [
                            f"{top_class}缴费金额最高",
                            "竞赛班人数最少，续费需重点跟进",
                        ],
                        "image_path": str(FILES["chart_pie"]),
                    },
                    {
                        "title": "月度数据表",
                        "table": {
                            "headers": ["月份", "缴费金额", "笔数"],
                            "rows": [[row[0], row[1], row[2]] for row in summary[1:-1]],
                        },
                    },
                    {
                        "title": "当前问题",
                        "bullets": [
                            "两笔流水缺报名号，对账链路不闭环",
                            "退费口径未区分，影响净收入统计",
                            "出勤率与缴费不同步，需按班次关联",
                        ],
                    },
                    {
                        "title": "下季度动作",
                        "bullets": [
                            "报名号设为收款必填字段",
                            "退费单独建表，不冲减原流水",
                            "每周一自动生成欠费名单",
                        ],
                    },
                    {
                        "title": "负责人与时点",
                        "table": {
                            "headers": ["事项", "负责人", "完成时点"],
                            "rows": [
                                ["补齐报名号", "教务组", "12 月 5 日"],
                                ["退费口径上线", "财务组", "12 月 10 日"],
                                ["欠费名单自动化", "技术组", "12 月 15 日"],
                            ],
                        },
                        "notes": "本页为行动清单，周会逐项过进度。",
                    },
                ],
            },
        ),
    )

    if args.pdf:
        pdf = Path(args.pdf)
        if not pdf.is_file():
            raise RuntimeError(f"PDF 不存在: {pdf}")
        pdf_result = _require_ok("pdf_read", _call("pdf_read", {"path": str(pdf), "max_chars": 2000}))
        print(f"[check] PDF 页数 {pdf_result.get('page_count')}，文本长度 {len(pdf_result.get('text') or '')}")

    print("\n产物：")
    for name, path in FILES.items():
        if path.exists():
            print(f"  {name}: {path} ({path.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
