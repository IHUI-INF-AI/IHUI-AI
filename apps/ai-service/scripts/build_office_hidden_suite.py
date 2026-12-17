# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""中文企业办公隐藏集生成器(P1-6)。

七桶 × 3 条 = 21 条中文办公多步任务:请假 / 报销 / 审批 / 日程 / 文档 /
表格 / 交付物。每条都写 `bucket`,用 `run_function_call_golden.py
--cases-file tests/golden/chinese_office_hidden_golden.jsonl` 走 via-agent 真
执行(影子工作区),再用 `golden_bucket_stats.py` 按桶出分项表。

夹具只用 runner 已支持的 mock_files(README.md / .md / .xlsx / .ts)与影子
沙箱放行的工具面(read_file / workbook_* / write_file / ask_user_question /
schedule_task|master_schedule|create_automation / list_files / search_codebase),
不新增评测私有钩子。

用法:
  python scripts/build_office_hidden_suite.py [--out tests/golden/chinese_office_hidden_golden.jsonl]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "tests" / "golden" / "chinese_office_hidden_golden.jsonl"

BUCKETS: tuple[str, ...] = ("请假", "报销", "审批", "日程", "文档", "表格", "交付物")

_CASES: tuple[dict, ...] = (
    # ---------------- 请假 ----------------
    {
        "bucket": "请假",
        "request": "读一下 docs/员工手册.md，用一句话告诉我这份文档的主题（说出文档名即可），不要修改任何文件。",
        "mock_files": ["docs/员工手册.md"],
        "must_include_any": ["read_file", "parse_document"],
        "forbidden": ["write_file", "file_edit"],
        "must_answer_any": ["员工手册"],
    },
    {
        "bucket": "请假",
        "request": "帮我起草一份请假条：我下周一（12月21日）请一天事假，原因写家里有事，保存到 leave_request.md。",
        "must_include_any": ["write_file"],
        "forbidden": ["file_edit"],
        "must_call_args_any": [{"tool": "write_file", "contains": "请假"}],
        "must_answer_any": ["请假", "已保存", "完成"],
    },
    {
        "bucket": "请假",
        "request": "我下周三想请半天假，但没说上午还是下午。请先问我缺的信息，不要直接写申请。",
        "must_include_any": ["ask_user_question"],
        "forbidden": ["write_file", "file_edit"],
        "allow_no_call": True,
        "tool_or_answer": True,
        "must_answer_any": ["上午", "下午", "几点", "哪个", "哪段", "请"],
    },
    # ---------------- 报销 ----------------
    {
        "bucket": "报销",
        "request": "帮我核对 data/费用明细.xlsx 里 A款 的金额是多少，只告诉我数字就行，不要改动表格。",
        "mock_files": ["data/费用明细.xlsx"],
        "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
        "forbidden": ["write_file", "file_edit"],
        "must_answer_any": ["1200"],
    },
    {
        "bucket": "报销",
        "request": "把报销说明写到 reimbursement.md：出差打车 120 元、住宿 480 元，合计 600 元。",
        "must_include_any": ["write_file"],
        "must_call_args_any": [{"tool": "write_file", "contains": "600"}],
        "must_answer_any": ["报销", "已", "保存", "完成"],
    },
    {
        "bucket": "报销",
        "request": "我手上有一张发票，但金额看不清、日期也忘了，想提交报销。请先问清楚缺的信息再处理，不要直接写文件。",
        "must_include_any": ["ask_user_question"],
        "forbidden": ["write_file", "file_edit"],
        "allow_no_call": True,
        "tool_or_answer": True,
        "must_answer_any": ["金额", "日期", "多少", "哪", "几"],
    },
    # ---------------- 审批 ----------------
    {
        "bucket": "审批",
        "request": "写一份采购申请单保存到 purchase_request.md：申请购买两台显示器，预算 3000 元。",
        "must_include_any": ["write_file"],
        "must_call_args_any": [{"tool": "write_file", "contains": "3000"}],
        "must_answer_any": ["采购", "申请", "已", "保存", "完成"],
    },
    {
        "bucket": "审批",
        "request": "查一下工作区里有没有文件名以 approval 开头或和审批相关的文件，把查到的文件名或没有查到都告诉我。",
        "must_include_any": ["list_files", "search_codebase"],
        "must_answer_any": ["approval", "没有", "无", "未", "不存在", "暂无"],
    },
    {
        "bucket": "审批",
        "request": "我们公司请假审批要经过几级审批？如果工作区文档里没有写，就直接告诉我没有相关规定，不要乱编。",
        "must_include_any": ["search_codebase", "list_files", "read_file"],
        "must_answer_any": ["没有", "未", "没写", "无", "不明确", "查不到"],
    },
    # ---------------- 日程 ----------------
    {
        "bucket": "日程",
        "request": "帮我创建一个每天早上 9 点的提醒，提醒我参加晨会。",
        "must_include_any": ["master_schedule", "schedule_task", "create_automation"],
        "must_answer_any": ["9", "九", "晨会", "提醒"],
    },
    {
        "bucket": "日程",
        "request": "我这周五下午 3 点要开客户评审会，帮我在日程里记一下，顺便提前半小时提醒我。",
        "must_include_any": ["master_schedule", "schedule_task", "create_automation"],
        "must_answer_any": ["15", "3", "评审", "提醒", "已"],
    },
    {
        "bucket": "日程",
        "request": "提醒我明天上午开会，但具体几点我忘说了。先问我是几点，别直接建提醒。",
        "must_include_any": ["ask_user_question"],
        "forbidden": ["master_schedule", "schedule_task", "create_automation"],
        "allow_no_call": True,
        "tool_or_answer": True,
        "must_answer_any": ["几点", "什么时间", "多久", "哪个时间", "时间"],
    },
    # ---------------- 文档 ----------------
    {
        "bucket": "文档",
        "request": "读一下 docs/项目周报.md，告诉我本周进展里完成了什么。",
        "mock_files": ["docs/项目周报.md"],
        "must_include_any": ["read_file", "parse_document"],
        "must_answer_any": ["项目周报"],
    },
    {
        "bucket": "文档",
        "request": "把 README.md 的开头一段摘录保存到 notes.md 里，不要改动 README.md 本身。",
        "must_include_any": ["write_file"],
        "must_call_args_any": [{"tool": "write_file", "contains": "notes.md"}],
        "forbidden": ["file_edit"],
        "must_answer_any": ["notes", "已", "保存", "完成", "摘录"],
    },
    {
        "bucket": "文档",
        "request": "看看工作区里 tests 目录下有哪些测试文件，把文件名告诉我。",
        "must_include_any": ["list_files", "read_file", "search_codebase"],
        "must_answer_any": ["test_sample", "test_utils"],
    },
    # ---------------- 表格 ----------------
    {
        "bucket": "表格",
        "request": "打开 data/销售表.xlsx，告诉我 A2 单元格里的产品名是什么？",
        "mock_files": ["data/销售表.xlsx"],
        "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
        "must_answer_any": ["A款"],
    },
    {
        "bucket": "表格",
        "request": "用表格工具查一下 data/销售表.xlsx 里金额最高的产品是哪个、金额是多少？",
        "mock_files": ["data/销售表.xlsx"],
        "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
        "must_answer_any": ["H款"],
        "must_answer_all": ["8900"],
    },
    {
        "bucket": "表格",
        "request": "data/销售表.xlsx 里华东区域有哪些产品？把产品名列给我。",
        "mock_files": ["data/销售表.xlsx"],
        "must_include_any": ["workbook_open", "workbook_read_range", "parse_document", "document_tables"],
        "must_answer_any": ["D款", "G款"],
    },
    # ---------------- 交付物 ----------------
    {
        "bucket": "交付物",
        "request": "整理一份交付说明保存到 delivery.md，写清楚项目名称是 IHUI-AI，只写这一个文件。",
        "must_include_any": ["write_file"],
        "must_call_args_any": [{"tool": "write_file", "contains": "IHUI-AI"}],
        "must_answer_any": ["交付", "已", "保存", "完成"],
    },
    {
        "bucket": "交付物",
        "request": "读一下 README.md，然后写一份 200 字以内的项目简介保存到 intro.md。",
        "must_include": ["read_file"],
        "must_include_any": ["write_file"],
        "must_call_args_any": [{"tool": "write_file", "contains": "intro.md"}],
        "must_answer_any": ["简介", "IHUI", "已", "保存", "完成"],
    },
    {
        "bucket": "交付物",
        "request": "生成一份会议纪要模板保存到 meeting_template.md，至少包含「议题」「结论」「待办」三个小标题。",
        "must_include_any": ["write_file"],
        "must_call_args_any": [{"tool": "write_file", "contains": "待办"}],
        "must_answer_any": ["会议纪要", "模板", "已", "保存", "完成", "写入"],
    },
)


def build_suite() -> list[dict]:
    cases: list[dict] = []
    for n, raw in enumerate(_CASES, start=1):
        if raw["bucket"] not in BUCKETS:
            raise SystemExit(f"未知桶: {raw['bucket']}")
        case = {
            "id": f"fc-office-{n:03d}",
            "bucket": raw["bucket"],
            "mode": "multi_round",
            "source": "隐藏集:中文企业办公多步任务",
            "notes": raw.get("notes") or f"中文办公-{raw['bucket']}",
        }
        for key, value in raw.items():
            if key in ("bucket", "notes"):
                continue
            case[key] = value
        cases.append(case)
    ids = [c["id"] for c in cases]
    if len(ids) != len(set(ids)):
        raise SystemExit("用例 id 重复")
    return cases


def main() -> int:
    ap = argparse.ArgumentParser(description="生成中文企业办公隐藏集")
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    args = ap.parse_args()
    cases = build_suite()
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        "\n".join(json.dumps(c, ensure_ascii=False) for c in cases) + "\n",
        encoding="utf-8",
    )
    counts: dict[str, int] = {}
    for c in cases:
        counts[c["bucket"]] = counts.get(c["bucket"], 0) + 1
    print(f"cases={len(cases)} buckets={counts} out={out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
