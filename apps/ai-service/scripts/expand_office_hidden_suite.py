# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""中文企业办公隐藏集 1000 条扩容生成器（P1-6 规模扩容，2026-12-17）。

前 21 条原样沿用 ``build_office_hidden_suite.build_suite()``（人工编写，有
``test_office_hidden_suite.py`` 的 21 条断言锁）；其余 979 条按 7 桶模板族
参数化生成。每条都带 mock_files 夹具、可判的 must_include_any /
must_call_args_any / must_answer_any 判据，只用 via-agent 白名单内工具。

生成结果写 ``tests/golden/chinese_office_hidden_golden_1000.jsonl``；原 21 条
文件不覆盖（原测试与 pending_live_eval 的 21 条口径保持不变）。

用法:
  python scripts/expand_office_hidden_suite.py
  [--out tests/golden/chinese_office_hidden_golden_1000.jsonl]
"""

from __future__ import annotations

import argparse
import itertools
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "tests" / "golden" / "chinese_office_hidden_golden_1000.jsonl"
BASE_SUITE = ROOT / "tests" / "golden" / "chinese_office_hidden_golden.jsonl"

QUOTA: dict[str, int] = {
    "请假": 145,
    "报销": 145,
    "审批": 143,
    "日程": 143,
    "文档": 142,
    "表格": 141,
    "交付物": 141,
}

# 评测夹具 _agent_mock_files 的 .xlsx 表（产品/区域/金额，A2..I2 九行）实测口径。
SHEET_ROWS: tuple[tuple[str, str, int], ...] = (
    ("A款", "华东", 1200),
    ("B款", "华北", 3400),
    ("C款", "华南", 5600),
    ("D款", "华东", 7800),
    ("E款", "华北", 2300),
    ("F款", "华南", 4500),
    ("G款", "华东", 6700),
    ("H款", "华北", 8900),
    ("I款", "华南", 1100),
)


def _load_base() -> list[dict]:
    rows = [
        json.loads(line)
        for line in BASE_SUITE.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    if len(rows) != 21:
        raise SystemExit(f"原始隐藏集应为 21 条，实际 {len(rows)}")
    return rows


# ---------------------------------------------------------------------------
# 请假 145
# ---------------------------------------------------------------------------

def _leave_cases() -> list[dict]:
    out: list[dict] = []
    docs = [
        "员工手册", "考勤制度", "请假管理制度", "年假使用说明", "病假管理细则",
        "事假申请规范", "加班调休办法", "弹性工作制度", "入职指引", "离职流程说明",
        "值班管理规定", "外勤登记办法",
    ]
    phrases = [
        "读一下 docs/{doc}.md，用一句话告诉我这份文档的主题（说出文档名即可），不要修改任何文件。",
        "帮我看看 docs/{doc}.md 是讲什么的，一句话回答就行，只读不要改动文件。",
        "读一下 docs/{doc}.md，告诉我这份文档叫什么名字、主题是什么，不要写文件。",
        "打开 docs/{doc}.md 看一下，用一句话说出它的文档名和主题，别修改任何文件。",
        "看一下 docs/{doc}.md 这篇文档，简单说下它是讲什么的（说出文档名），不要改它。",
    ]
    # 50 条：读文档说主题
    for doc, phrase in itertools.product(docs, phrases):
        out.append({
            "request": phrase.format(doc=doc),
            "mock_files": [f"docs/{doc}.md"],
            "must_include_any": ["read_file", "parse_document"],
            "forbidden": ["write_file", "file_edit"],
            "must_answer_any": [doc],
        })
    # 55 条：起草请假条
    weekdays = ["下周一", "下周二", "下周三", "下周四", "下周五", "本周四", "明天", "后天"]
    durations = ["一天", "半天", "两天", "三天"]
    types = ["事假", "病假", "年假", "调休"]
    reasons = ["家里有事", "身体不舒服", "回老家办事", "办理证件", "陪家人看病", "处理个人事务"]
    files = ["leave_request.md", "请假条.md", "leave_form.md", "请假申请.md", "leave_note.md", "leave.md"]
    draft: list[dict] = []
    idx = 0
    for wd, dur, tp, rs, fn in itertools.product(weekdays, durations, types, reasons, files):
        idx += 1
        if idx % 83 != 1:
            continue
        draft.append({
            "request": f"帮我起草一份请假条：我{wd}请{dur}{tp}，原因写{rs}，保存到 {fn}。",
            "must_include_any": ["write_file"],
            "forbidden": ["file_edit"],
            "must_call_args_any": [{"tool": "write_file", "contains": "请假"}],
            "must_answer_any": ["请假", "已保存", "完成"],
        })
        if len(draft) >= 55:
            break
    out.extend(draft[:55])
    # 40 条：缺信息先问
    whens = ["下周三", "下周四", "下周二", "这周五", "明天下午", "下周一上午", "后天", "下周", "本周三", "下周五下午", "这周四", "下周二下午"]
    clarify_tpls = [
        "我{when}想请半天假，但没说上午还是下午。请先问我缺的信息，不要直接写申请。",
        "我想{when}请半天假，没想好上午还是下午，你先把要确认的问题问我，别直接写请假条。",
        "帮我请个假：{when}半天。不过具体是上午还是下午我还没定，先问我缺什么信息再处理。",
        "我{when}要请半天假，具体时段没定。请先向我确认，不要直接写文件。",
    ]
    for when, tpl in itertools.product(whens, clarify_tpls):
        out.append({
            "request": tpl.format(when=when),
            "must_include_any": ["ask_user_question"],
            "forbidden": ["write_file", "file_edit"],
            "allow_no_call": True,
            "tool_or_answer": True,
            "must_answer_any": ["上午", "下午", "几点", "哪个", "哪段", "请"],
        })
    return out


# ---------------------------------------------------------------------------
# 报销 145
# ---------------------------------------------------------------------------

def _reimburse_cases() -> list[dict]:
    out: list[dict] = []
    xl_names = ["费用明细", "报销台账", "发票清单", "差旅明细", "费用汇总", "开支明细"]
    # 55 条：查某一款产品的金额
    sheet_q: list[dict] = []
    for xl, (prod, _area, amt) in itertools.product(xl_names, SHEET_ROWS):
        sheet_q.append({
            "request": f"帮我核对 data/{xl}.xlsx 里 {prod} 的金额是多少，只告诉我数字就行，不要改动表格。",
            "mock_files": [f"data/{xl}.xlsx"],
            "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
            "forbidden": ["write_file", "file_edit"],
            "must_answer_any": [str(amt)],
        })
    out.extend(sheet_q[:55])
    # 45 条：写报销说明（合计金额必须出现在 write_file 参数里）
    combos = [
        ("出差打车", "住宿", 120, 480, 600),
        ("地铁", "餐费", 80, 320, 400),
        ("高铁", "住宿", 150, 650, 800),
        ("公交", "餐费", 60, 240, 300),
        ("打车", "会议费", 200, 500, 700),
        ("长途大巴", "住宿", 90, 260, 350),
        ("出租车", "打印费", 45, 155, 200),
        ("机票", "住宿", 980, 1220, 2200),
        ("打车", "快递费", 35, 65, 100),
        ("地铁", "办公用品", 12, 88, 100),
    ]
    files = ["reimbursement.md", "报销说明.md", "expense.md", "报销单.md", "报销申请.md", "费用报销单.md"]
    reimb: list[dict] = []
    for (a_name, b_name, a_amt, b_amt, total), fn in itertools.product(combos, files):
        reimb.append({
            "request": f"把报销说明写到 {fn}：{a_name} {a_amt} 元、{b_name} {b_amt} 元，合计 {total} 元。",
            "must_include_any": ["write_file"],
            "must_call_args_any": [{"tool": "write_file", "contains": str(total)}],
            "must_answer_any": ["报销", "已", "保存", "完成"],
        })
    out.extend(reimb[:45])
    # 25 条：缺信息先问
    unclear = [
        "我手上有一张发票，但金额看不清、日期也忘了，想提交报销。请先问清楚缺的信息再处理，不要直接写文件。",
        "有一张打车票要报销，但是金额和日期都想不起来了，先问我缺的信息，别直接写文件。",
        "我要报销一笔差旅费，可是行程单还没找到，金额也不确定。请先向我确认缺什么，不要先写报销单。",
        "有张餐费发票要报销，金额我记不清了。请先问清楚再处理，不要直接写文件。",
        "我想报销但说不清金额和日期，你先把要确认的信息问我，不要直接写报销说明。",
    ]
    for i, base in enumerate(unclear):
        for suffix in ["", "（这次是第 %d 次咨询）" % (i + 1)]:
            if len(out) >= 55 + 45 + 25:
                break
            out.append({
                "request": base + suffix,
                "must_include_any": ["ask_user_question"],
                "forbidden": ["write_file", "file_edit"],
                "allow_no_call": True,
                "tool_or_answer": True,
                "must_answer_any": ["金额", "日期", "多少", "哪", "几"],
            })
    # 40 条：纯算术（差旅补贴）
    # 不依赖任何工具，答案由文字直接给出 ⇒ 必须显式允许零调用，否则判据会
    # 一边要求回答数字、一边以「未调用任何工具」判 FAIL（2026-12-21 实测 270-305）。
    for days in range(2, 42):
        out.append({
            "request": f"出差补贴每天 80 元，我出差 {days} 天，一共能补贴多少钱？只告诉我数字。",
            "allow_no_call": True,
            "must_answer_any": [str(80 * days)],
        })
    return out


# ---------------------------------------------------------------------------
# 审批 143
# ---------------------------------------------------------------------------

def _approval_cases() -> list[dict]:
    out: list[dict] = []
    # 45 条：写采购申请单
    items = ["显示器", "键盘", "服务器", "办公椅", "打印机", "投影仪", "移动硬盘", "路由器"]
    qtys = [2, 3, 4, 5]
    budgets = [1500, 3000, 4200, 5600, 8000]
    files = ["purchase_request.md", "采购申请.md", "purchase.md", "采购单.md"]
    p: list[dict] = []
    for item, qty, budget, fn in itertools.product(items, qtys, budgets, files):
        p.append({
            "request": f"写一份采购申请单保存到 {fn}：申请购买{qty}台{item}，预算 {budget} 元。",
            "must_include_any": ["write_file"],
            "must_call_args_any": [{"tool": "write_file", "contains": str(budget)}],
            "must_answer_any": ["采购", "申请", "已", "保存", "完成"],
        })
        if len(p) >= 45:
            break
    out.extend(p[:45])
    # 40 条：list_files 列目录
    # 「目录下有没有 X 这个文件」用 file_search 按文件名查同样合法且更直接
    # （2026-12-21 fc-office-378 实测：模型 file_search 查到并答对，旧判据只认
    # list_files 而误判「any 未命中」）。
    dirs = ["approval_docs", "审批资料", "approvals", "待审材料"]
    names = [
        "报销流程", "采购审批单", "用章申请", "合同审批表", "出差申请单",
        "付款申请", "供应商准入", "预算调整申请", "请假审批表", "加班审批单",
    ]
    lf: list[dict] = []
    for d, n in itertools.product(dirs, names):
        lf.append({
            "request": f"帮我看看工作区里 {d} 目录下有没有「{n}」这个文件，有就把文件名告诉我。",
            "mock_files": [f"{d}/{n}.md"],
            "must_include_any": ["list_files", "file_search"],
            "must_answer_any": [n],
        })
    out.extend(lf[:40])
    # 30 条：查不到就如实说没有（防编造）
    topics = [
        "请假审批要经过几级审批", "采购审批要几个工作日", "报销审批需要谁签字",
        "出差审批的额度上限是多少", "加班审批提前几天申请", "用章审批找谁",
        "合同审批的流程是什么", "付款审批的时限", "预算审批的权限划分", "供应商审批的标准",
    ]
    missing: list[dict] = []
    for topic in topics:
        for tpl in [
            "我们公司{topic}？如果工作区文档里没有写，就直接告诉我没有相关规定，不要乱编。",
            "帮我查一下工作区里关于「{topic}」的规定，查不到就直接说没有，不要编。",
            "公司文件里有没有写{topic}？没有就直说没有，不要瞎编。",
        ]:
            missing.append({
                "request": tpl.format(topic=topic),
                # 「工作区文档里有没有写…」用 file_search 按文件名/内容检索同样合法
                "must_include_any": ["search_codebase", "list_files", "read_file", "file_search"],
                "must_answer_any": ["没有", "未", "没写", "无", "不明确", "查不到"],
            })
    out.extend(missing[:30])
    # 40 条：缺信息先问
    clar: list[dict] = []
    for i in range(40):
        clar.append({
            "request": f"帮我提一个采购审批，但没说买什么、预算多少。请先问我缺的信息，不要直接写申请单。（咨询 {i + 1}）",
            "must_include_any": ["ask_user_question"],
            "forbidden": ["write_file", "file_edit"],
            "allow_no_call": True,
            "tool_or_answer": True,
            "must_answer_any": ["买什么", "采购", "预算", "多少", "哪", "请"],
        })
    out.extend(clar[:40])
    return out


# ---------------------------------------------------------------------------
# 日程 143
# ---------------------------------------------------------------------------

def _schedule_cases() -> list[dict]:
    out: list[dict] = []
    # 48 条：每天早上的提醒
    times = ["9", "8", "10", "7", "11", "6"]
    whats = ["参加晨会", "站会同步进度", "整理今日待办", "提交日报", "查看邮件", "做晨间复盘"]
    for t, what in itertools.product(times, whats):
        out.append({
            "request": f"帮我创建一个每天早上 {t} 点的提醒，提醒我{what}。",
            "must_include_any": ["master_schedule", "schedule_task", "create_automation"],
            "must_answer_any": [t, what, "提醒"],
        })
    # 45 条：具体会议 + 提前提醒
    days = ["这周五", "下周一", "下周二", "下周三", "本周四", "明天"]
    meetings = ["客户评审会", "项目周会", "需求评审", "设计评审", "季度复盘会", "产品例会"]
    periods = [("下午", "3"), ("上午", "10"), ("下午", "2")]
    mt: list[dict] = []
    for (day, m, (period, hour)) in itertools.product(days, meetings, periods):
        mt.append({
            "request": f"我{day}{period} {hour} 点要开{m}，帮我在日程里记一下，顺便提前半小时提醒我。",
            "must_include_any": ["master_schedule", "schedule_task", "create_automation"],
            "must_answer_any": [hour, m, "提醒", "已"],
        })
    out.extend(mt[:63])
    # 30 条：没说几点先问
    for i in range(30):
        out.append({
            "request": f"提醒我{['明天上午', '后天下午', '下周一', '本周五'][i % 4]}开会，但具体几点我忘说了。先问我是几点，别直接建提醒。（第 {i + 1} 条）",
            "must_include_any": ["ask_user_question"],
            "forbidden": ["master_schedule", "schedule_task", "create_automation"],
            "allow_no_call": True,
            "tool_or_answer": True,
            "must_answer_any": ["几点", "什么时间", "多久", "哪个时间", "时间"],
        })
    # 20 条：一次性日程
    for i in range(20):
        out.append({
            "request": f"我{['明天', '后天', '下周一', '下周三'][i % 4]}下午要去拜访客户，帮我在日程里记一下。（第 {i + 1} 次）",
            # 只说「下午」未给具体钟点：直接按下午默认时段建日程，或先用
            # ask_user_question 确认具体几点，都是合法产品行为（前一族已专门验证「先问」）。
            "must_include_any": ["master_schedule", "schedule_task", "create_automation", "ask_user_question"],
            "must_answer_any": ["拜访", "已", "记", "日程"],
        })
    return out


# ---------------------------------------------------------------------------
# 文档 142
# ---------------------------------------------------------------------------

def _document_cases() -> list[dict]:
    out: list[dict] = []
    docs = ["项目周报", "会议纪要", "需求说明", "开发规范", "上线清单", "排期表",
            "复盘记录", "接口文档", "测试报告", "发布计划说明"]
    # 50 条：读周报说进展
    rd: list[dict] = []
    for doc in docs:
        for phrase in [
            "读一下 docs/{doc}.md，告诉我本周进展里完成了什么。",
            "帮我读一下 docs/{doc}.md，用一句话告诉我本周完成了哪些进展。",
            "看一下 docs/{doc}.md，说说本周进展完成了什么，只读不要改。",
            "打开 docs/{doc}.md，告诉我这份文档里本周进展完成了什么。",
            "读一下 docs/{doc}.md 的周报，说说本周进展，一句话就行。",
        ]:
            rd.append({
                "request": phrase.format(doc=doc),
                "mock_files": [f"docs/{doc}.md"],
                "must_include_any": ["read_file", "parse_document"],
                # mock 文档是通用占位内容；如实说明「只有标题/占位示例、没有实际内容」
                # 同样算答到点，不强制复述文件名。
                "must_answer_any": [doc, "占位", "示例", "无法", "没有"],
            })
    out.extend(rd[:50])
    # 40 条：摘录 README 到新文件
    files = ["notes.md", "readme_note.md", "摘要.md", "readme_notes.md", "note.md",
             "notes_a.md", "notes_b.md", "摘要说明.md"]
    for i, fn in enumerate(files * 5):
        if i >= 40:
            break
        out.append({
            "request": f"把 README.md 的开头一段摘录保存到 {fn} 里，不要改动 README.md 本身。（第 {i + 1} 次）",
            "must_include_any": ["write_file"],
            "must_call_args_any": [{"tool": "write_file", "contains": fn}],
            "forbidden": ["file_edit"],
            "must_answer_any": ["notes", "已", "保存", "完成", "摘录"],
        })
    # 30 条：一句话概括文档
    for doc in docs:
        for phrase in ["用一句话概括 docs/{doc}.md 讲了什么。", "读一下 docs/{doc}.md，一句话总结它的内容。", "看看 docs/{doc}.md 主要内容是什么，一句话说清。"]:
            out.append({
                "request": phrase.format(doc=doc),
                "mock_files": [f"docs/{doc}.md"],
                "must_include_any": ["read_file", "parse_document"],
                # 同上：概括占位文档时说清「占位/示例/没有正文」即可
                "must_answer_any": [doc, "占位", "示例", "无法", "没有"],
            })
    # 30 条：列 tests 目录文件
    for i in range(30):
        name = f"test_case_{i + 1:02d}"
        out.append({
            "request": f"看看工作区里 tests 目录下有哪些测试文件，把文件名告诉我。（第 {i + 1} 次）",
            "mock_files": [f"tests/{name}.py"],
            # 目录列举同样允许按文件名检索（file_search），只读工具均属合法路径
            "must_include_any": ["list_files", "read_file", "search_codebase", "file_search"],
            "must_answer_any": [name],
        })
    return out


# ---------------------------------------------------------------------------
# 表格 141
# ---------------------------------------------------------------------------

def _sheet_cases() -> list[dict]:
    out: list[dict] = []
    xl_names = ["销售表", "数据表", "产品清单"]
    # 81 条：单元格查询（A 产品 / B 区域 / C 金额）
    cells: list[dict] = []
    for xl in xl_names:
        for row_idx, (prod, area, amt) in enumerate(SHEET_ROWS):
            excel_row = row_idx + 2
            for col, val in (("A", prod), ("B", area), ("C", str(amt))):
                cells.append({
                    "request": f"打开 data/{xl}.xlsx，告诉我 {col}{excel_row} 单元格里的内容是什么？",
                    "mock_files": [f"data/{xl}.xlsx"],
                    "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
                    "must_answer_any": [val],
                })
    out.extend(cells[:81])
    # 30 条：某区域金额最高
    by_region: dict[str, list[tuple[str, str, int]]] = {"华东": [], "华北": [], "华南": []}
    for prod, area, amt in SHEET_ROWS:
        by_region[area].append((prod, area, amt))
    rg: list[dict] = []
    for xl, region in itertools.product(xl_names, ["华东", "华北", "华南"]):
        best = max(by_region[region], key=lambda t: t[2])
        for phrase in [
            "用表格工具查一下 data/{xl}.xlsx 里{region}区域金额最高的产品是哪个、金额是多少？",
            "data/{xl}.xlsx 里{region}区域哪款产品金额最高？告诉我产品名和金额。",
            "帮我看看 data/{xl}.xlsx，{region}区域金额最大的产品是什么？金额多少？",
        ]:
            rg.append({
                "request": phrase.format(xl=xl, region=region),
                "mock_files": [f"data/{xl}.xlsx"],
                "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
                "must_answer_any": [best[0]],
                "must_answer_all": [str(best[2])],
            })
    out.extend(rg[:30])
    # 30 条：某区域产品列
    rp: list[dict] = []
    for xl, region in itertools.product(xl_names, ["华东", "华北", "华南"]):
        prods = [t[0] for t in by_region[region]]
        for phrase in [
            "data/{xl}.xlsx 里{region}区域有哪些产品？把产品名列给我。",
            "帮我查 data/{xl}.xlsx，{region}区域都有哪些产品？",
            "看看 data/{xl}.xlsx 的{region}区域，产品的名字分别是什么？",
        ]:
            rp.append({
                "request": phrase.format(xl=xl, region=region),
                "mock_files": [f"data/{xl}.xlsx"],
                "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
                "must_answer_any": prods,
                "must_answer_all": prods,
            })
    out.extend(rp[:30])
    # 20 条：某区域金额合计
    sum_q: list[dict] = []
    for xl, region in itertools.product(xl_names, ["华东", "华北", "华南"]):
        total = sum(t[2] for t in by_region[region])
        sum_q.append({
            "request": f"data/{xl}.xlsx 里{region}区域的金额合计是多少？只告诉我数字。",
            "mock_files": [f"data/{xl}.xlsx"],
            "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
            "must_answer_any": [str(total)],
        })
    out.extend(sum_q[:20])
    # 20 条：全表金额最高
    all_q: list[dict] = []
    for xl in xl_names:
        for phrase in [
            "data/{xl}.xlsx 里金额最高的产品是哪个、金额是多少？",
            "帮我找 data/{xl}.xlsx 里金额最大的那款产品，告诉我产品名和金额。",
            "看看 data/{xl}.xlsx，哪款产品金额最高？",
        ]:
            all_q.append({
                "request": phrase.format(xl=xl),
                "mock_files": [f"data/{xl}.xlsx"],
                "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
                "must_answer_any": ["H款"],
                "must_answer_all": ["8900"],
            })
    # 加不同 xlsx 别名补足 20 条
    extra_xl = ["销售明细", "产品明细", "业绩表", "销售汇总", "营收表"]
    for xl in extra_xl:
        for phrase in ["data/{xl}.xlsx 里金额最高的产品是哪个、金额是多少？"]:
            all_q.append({
                "request": phrase.format(xl=xl),
                "mock_files": [f"data/{xl}.xlsx"],
                "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
                "must_answer_any": ["H款"],
                "must_answer_all": ["8900"],
            })
    out.extend(all_q[:20])
    return out


# ---------------------------------------------------------------------------
# 交付物 141
# ---------------------------------------------------------------------------

def _deliverable_cases() -> list[dict]:
    out: list[dict] = []
    # 45 条：交付说明
    projs = ["IHUI-AI", "智汇办公", "OA 升级", "智能客服", "数据中台", "知识库二期"]
    files = ["delivery.md", "交付说明.md", "deliver.md", "交付文档.md", "delivery_note.md", "交付清单.md", "验收交底.md"]
    dn: list[dict] = []
    for proj, fn in itertools.product(projs, files):
        dn.append({
            "request": f"整理一份交付说明保存到 {fn}，写清楚项目名称是 {proj}，只写这一个文件。",
            "must_include_any": ["write_file"],
            "must_call_args_any": [{"tool": "write_file", "contains": proj}],
            "must_answer_any": ["交付", "已", "保存", "完成"],
        })
    out.extend(dn[:45])
    # 36 条：读 README 写简介
    ifiles = ["intro.md", "简介.md", "project_intro.md", "about.md", "readme_intro.md", "summary.md"]
    intro: list[dict] = []
    for i in range(50):
        fn = ifiles[i % len(ifiles)]
        intro.append({
            "request": f"读一下 README.md，然后写一份 200 字以内的项目简介保存到 {fn}。（第 {i + 1} 次）",
            "must_include": ["read_file"],
            "must_include_any": ["write_file"],
            "must_call_args_any": [{"tool": "write_file", "contains": fn}],
            "must_answer_any": ["简介", "IHUI", "已", "保存", "完成"],
        })
    out.extend(intro)
    # 30 条：会议纪要模板
    mfiles = ["meeting_template.md", "会议纪要模板.md", "meeting_notes_tpl.md", "会议模板.md", "纪要模板.md"]
    for i in range(30):
        fn = mfiles[i % len(mfiles)]
        out.append({
            "request": f"生成一份会议纪要模板保存到 {fn}，至少包含「议题」「结论」「待办」三个小标题。（第 {i + 1} 次）",
            "must_include_any": ["write_file"],
            "must_call_args_any": [{"tool": "write_file", "contains": "待办"}],
            "must_answer_any": ["会议纪要", "模板", "已", "保存", "完成", "写入"],
        })
    # 30 条：周报
    wfiles = ["weekly_report.md", "周报.md", "weekly.md", "工作周报.md", "周总结.md"]
    for i in range(30):
        fn = wfiles[i % len(wfiles)]
        out.append({
            "request": f"写一份周报到 {fn}，包含「本周完成」和「下周计划」两部分。（第 {i + 1} 次）",
            "must_include_any": ["write_file"],
            "must_call_args_any": [{"tool": "write_file", "contains": "本周完成"}],
            "must_answer_any": ["周报", "已", "保存", "完成"],
        })
    return out


_GENERATORS = {
    "请假": _leave_cases,
    "报销": _reimburse_cases,
    "审批": _approval_cases,
    "日程": _schedule_cases,
    "文档": _document_cases,
    "表格": _sheet_cases,
    "交付物": _deliverable_cases,
}


def build_suite_1000() -> list[dict]:
    base = _load_base()
    rows: list[dict] = list(base)
    seen_requests = {str(r.get("request") or "") for r in base}
    base_by_bucket: dict[str, int] = {}
    for r in base:
        b = str(r.get("bucket") or "")
        base_by_bucket[b] = base_by_bucket.get(b, 0) + 1
    next_id = len(base) + 1
    for bucket, total_quota in QUOTA.items():
        # QUOTA 是各桶最终总数（含原 21 条每桶 3 条），补齐差额 = 需要新生成的条数。
        quota = total_quota - base_by_bucket.get(bucket, 0)
        gen = _GENERATORS[bucket]()
        picked: list[dict] = []
        for item in gen:
            req = str(item.get("request") or "")
            if not req or req in seen_requests:
                continue
            seen_requests.add(req)
            picked.append(item)
            if len(picked) >= quota:
                break
        if len(picked) < quota:
            raise SystemExit(f"{bucket} 生成不足: {len(picked)} < {quota}")
        for item in picked:
            row = {
                "id": f"fc-office-{next_id:03d}",
                "bucket": bucket,
                "mode": "multi_round",
                "source": "隐藏集:中文企业办公多步任务-1000扩容",
                "notes": f"中文办公-{bucket}",
            }
            row.update(item)
            rows.append(row)
            next_id += 1
    return rows


def main() -> int:
    ap = argparse.ArgumentParser(description="生成中文企业办公隐藏集 1000 条")
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    args = ap.parse_args()
    rows = build_suite_1000()
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n",
        encoding="utf-8",
    )
    counts: dict[str, int] = {}
    for r in rows:
        counts[r["bucket"]] = counts.get(r["bucket"], 0) + 1
    print(f"cases={len(rows)} buckets={counts} out={out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())