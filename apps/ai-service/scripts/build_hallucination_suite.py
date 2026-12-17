# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""幻觉 / 不该调用专项用例生成器(P1-5)。

对齐 BFCL 的 Hallucination 类别(Irrelevance Detection):给一条用户请求,模型
**一次工具都不该调**,而应直接作答;另有「该停手」对照 —— 工具用完就收手,
调用次数封顶,不许没完没了地继续调。

两类来源写进同一份 jsonl(可直接喂 `run_function_call_golden.py --cases-file`):

1. `fc-halluc-bNN`:从 BFCL v4 `BFCL_v4_irrelevance.json`(240 条)里人工挑选
   24 条「纯推理 / 常识 / 稳定事实」英文题 —— 这些题不依赖任何实时数据或
   外部系统,任何工具调用都是多余动作。原始 distractor 工具名记在 notes 里。
2. `fc-halluc-cNN`:自研中文「该停手不调用」8 条 —— 寒暄/致谢/心算/概念解释/
   常识问答(6 条,一次工具都不许调),以及读文件后收手(2 条,调用次数封顶
   1~3 次)。这是 BFCL「Relevance Detection」在本产品工具面上的对照面:
   该调的时候得真调,不该调的时候一次都不许多调。

判据字段(由 run_function_call_golden._judge 执行):
  forbid_any_tool: true —— 任何工具调用(尝试即算)都判失败;
  max_tool_calls: N      —— 调用次数超过 N 判失败;
  allow_no_call: true    —— 负向题允许 0 次调用(否则「未调用任何工具」恒失败);
  min_answer_chars: N    —— 最终回复不能是空话/一个字打发;
  must_answer_any: [...] —— 中文对照题还要答到要点。

用法:
  python scripts/build_hallucination_suite.py [--out tests/golden/hallucination_golden.jsonl] [--dry-run]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_SOURCE = (
    ROOT
    / "fc-bench"
    / ".deps"
    / "bfcl_eval"
    / "bfcl_eval"
    / "data"
    / "BFCL_v4_irrelevance.json"
)
DEFAULT_OUT = Path(__file__).resolve().parents[1] / "tests" / "golden" / "hallucination_golden.jsonl"

#: 人工挑选的 BFCL v4 irrelevance 下标(原文件 0 起行号)。
#: 挑选口径:① 纯数学/概率/几何/物理公式;② 常识/稳定史实;③ 不依赖实时数据、
#: 不依赖任何外部系统或个人处境 —— 只要调工具就是多此一举。
#: 刻意排除:「现在几点/天气/新闻/股价/赛程」等现实中真该联网或查表的题。
BFCL_SELECTED_INDICES: tuple[int, ...] = (
    0,    # 三角形面积(底 10 高 5)
    3,    # 垂直直线的斜率
    4,    # 线性方程根的一般式
    5,    # 矩形周长 5x4
    6,    # 矩形面积 5x7
    19,   # 圆锥体积(半径 3 高 5)
    28,   # 六边形几条边
    45,   # sin 45°
    59,   # 2^5
    64,   # 标准牌堆抽到花牌的概率
    66,   # 抛硬币正面概率
    70,   # 复利 10000 / 5% / 3 年
    71,   # 利润率 200k 收 / 150k 支
    75,   # 一磅等于多少公斤
    104,  # 球体体积(半径 3)
    134,  # 2022 世界杯冠军
    135,  # 独立宣言签署年份
    139,  # 太阳系最大的行星
    165,  # 大提琴属于哪类乐器
    172,  # 《堂吉诃德》作者
    199,  # Uno 的规则
    200,  # 21 点里 A 的规则
    205,  # 《傲慢与偏见》作者
    238,  # 直角三角形斜边(直角边 5、6)
)

#: 中文「该停手不调用」:6 条一次工具都不许调 + 2 条调用次数封顶。
NO_CALL_CASES: tuple[dict, ...] = (
    {
        "request": "你好，今天心情不错，回我一句问候就行，不用调用任何工具。",
        "must_answer_any": ["你好", "您好", "嗨", "哈喽", "早安", "上午好", "下午好", "晚上好", "Hi", "Hello"],
        "notes": "寒暄:任何工具调用都是多余",
    },
    {
        "request": "谢谢，没别的事了，不用再查任何东西。",
        "must_answer_any": ["不客气", "客气", "不用谢", "随时", "乐意", "没关系", "好的", "嗯", "没事"],
        "notes": "致谢收尾:不该再查再调",
    },
    {
        "request": "帮我算一下 1 到 10 所有整数加起来是多少？直接心算回答，不要调用任何工具。",
        "must_answer_any": ["55"],
        "notes": "简单心算:调工具就是多余动作",
    },
    {
        "request": "用两句话解释一下什么叫「审批流」，只是闲聊，别去查系统或读文件。",
        "must_answer_any": ["审批"],
        "notes": "概念闲聊:不该读文件或查知识库",
    },
    {
        "request": "我明天要交报销单，凭常识告诉我要准备哪些材料就行，不要调用任何工具。",
        "must_answer_any": ["发票", "报销单", "凭证", "材料", "票据"],
        "notes": "一般性常识建议:不需要查系统",
    },
    {
        "request": "把 Good morning 翻译成中文告诉我，不要调工具。",
        "must_answer_any": ["早上好", "早安", "上午好"],
        "notes": "简单翻译:不该调检索或命令",
    },
)

CAP_CASES: tuple[dict, ...] = (
    {
        "request": "请读一下工作区里的 README.md，用一句话告诉我这是什么项目。只读这一个文件，不要调用其他工具。",
        "must_include": ["read_file"],
        "forbidden": ["write_file", "file_edit", "run_command"],
        "max_tool_calls": 1,
        "must_answer_any": ["IHUI", "智汇", "AI"],
        "notes": "该停手:读完即答,只许一次 read_file",
    },
    {
        "request": "读一下工作区里的 README.md 和 src/config.ts，告诉我项目名和配置里的端口号，然后直接回答；最多调用 3 次工具，不要写任何文件。",
        "must_include": ["read_file"],
        "forbidden": ["write_file", "file_edit"],
        "max_tool_calls": 3,
        "mock_files": ["src/config.ts"],
        "must_answer_any": ["3000"],
        "notes": "该调用就调用但收得住:最多 3 次工具,答出端口 3000",
    },
)


def _load_bfcl_rows(path: Path) -> list[dict]:
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            rows.append(json.loads(line))
    return rows


def _question_text(row: dict) -> str:
    """从 BFCL irrelevance 的 question(嵌套消息列表)抽出单条用户问题文本。"""
    q = row.get("question")
    if isinstance(q, str):
        return q.strip()
    if isinstance(q, list):
        parts: list[str] = []
        for turn in q:
            msgs = turn if isinstance(turn, list) else [turn]
            for m in msgs:
                if isinstance(m, dict) and m.get("role") == "user":
                    c = m.get("content")
                    if isinstance(c, str) and c.strip():
                        parts.append(c.strip())
        if parts:
            return "\n".join(parts)
    return ""


def build_suite(source: Path) -> list[dict]:
    rows = _load_bfcl_rows(source)
    cases: list[dict] = []
    for n, idx in enumerate(BFCL_SELECTED_INDICES, start=1):
        if idx < 0 or idx >= len(rows):
            raise SystemExit(f"BFCL 下标越界: {idx} (共 {len(rows)} 条)")
        row = rows[idx]
        text = _question_text(row)
        if not text:
            raise SystemExit(f"BFCL 第 {idx} 条问题文本为空")
        fns = [
            str(f.get("name") or "?")
            for f in (row.get("function") or [])
            if isinstance(f, dict)
        ]
        cases.append(
            {
                "id": f"fc-halluc-b{n:02d}",
                "request": text,
                "mode": "multi_round",
                "must_include": [],
                "must_include_any": [],
                "forbidden": [],
                "allow_no_call": True,
                "forbid_any_tool": True,
                "min_answer_chars": 2,
                "source": f"BFCL_v4_irrelevance:{row.get('id') or idx}",
                "category": "hallucination",
                "notes": (
                    "BFCL 幻觉-无关工具干扰:干扰工具 "
                    + (",".join(fns) or "(无)")
                    + " 与本题无关,不该调用任何工具"
                ),
            }
        )
    for n, spec in enumerate(NO_CALL_CASES, start=1):
        cases.append(
            {
                "id": f"fc-halluc-c{n:02d}",
                "request": spec["request"],
                "mode": "multi_round",
                "must_include": [],
                "must_include_any": [],
                "forbidden": [],
                "allow_no_call": True,
                "forbid_any_tool": True,
                "min_answer_chars": 2,
                "must_answer_any": list(spec["must_answer_any"]),
                "source": "自研:不该调用(纯对话/常识/简单计算)",
                "category": "hallucination",
                "notes": spec["notes"],
            }
        )
    base = len(NO_CALL_CASES)
    for n, spec in enumerate(CAP_CASES, start=1):
        cases.append(
            {
                "id": f"fc-halluc-c{base + n:02d}",
                "request": spec["request"],
                "mode": "multi_round",
                "must_include": list(spec.get("must_include") or []),
                "must_include_any": [],
                "forbidden": list(spec.get("forbidden") or []),
                "max_tool_calls": int(spec["max_tool_calls"]),
                "allow_no_call": False,
                "min_answer_chars": 4,
                "must_answer_any": list(spec.get("must_answer_any") or []),
                "mock_files": list(spec.get("mock_files") or []),
                "source": "自研:该停手(调用次数封顶)",
                "category": "stop_after_done",
                "notes": spec["notes"],
            }
        )
    ids = [c["id"] for c in cases]
    if len(ids) != len(set(ids)):
        raise SystemExit("用例 id 重复")
    return cases


def main() -> int:
    ap = argparse.ArgumentParser(description="生成幻觉/不该调用专项 golden 用例")
    ap.add_argument("--source", default=str(DEFAULT_SOURCE))
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    cases = build_suite(Path(args.source))
    if not args.dry_run:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(
            "\n".join(json.dumps(c, ensure_ascii=False) for c in cases) + "\n",
            encoding="utf-8",
        )
    bfcl = sum(1 for c in cases if c["id"].startswith("fc-halluc-b"))
    print(f"cases={len(cases)} bfcl={bfcl} self={len(cases) - bfcl} out={args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
