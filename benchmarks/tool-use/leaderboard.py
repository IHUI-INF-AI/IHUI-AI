# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""中文工具调用榜：一键跑检索层指标（2026-12-07，任务 #7）。

为什么单独一层：模型选择层要连模型、会被限流、读数随模型版本漂移；检索层是
**纯本地、零网络、可逐字节复现**的那一层。榜单把两层分开量，读者才知道
"掉分是检索没召回，还是模型在候选里选错"。

指标定义（与 BFCL/τ-bench 的常用口径对齐，但只取本仓能真跑的部分）：
- Recall@K：expected_tools ∩ 前 K 个候选 ≠ ∅ 的比例。K=1 时即"检索直出正确"。
- MRR：第一个命中位置的倒数均值。
- Coverage：expected_tools 全部出现在前 K 的比例（多工具请求更严）。

用法：
    python benchmarks/tool-use/leaderboard.py            # heldout + golden
    python benchmarks/tool-use/leaderboard.py --cases heldout golden multitool --json
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import tool_retrieval as tr  # noqa: E402

CASES = ROOT / "cases"
REPORTS = ROOT / "reports"


def evaluate(index: Any, cases: list[dict[str, Any]], topk: int, mode: str = "search") -> dict[str, Any]:
    hits_at_1 = 0
    hits_at_5 = 0
    coverage = 0
    reciprocal = 0.0
    misses: list[dict[str, Any]] = []
    for case in cases:
        expected = set(case["expected_tools"]) | set(case.get("alternatives") or [])
        if mode == "auto":
            # 生产路径：多意图自动并集（agents.py 的 tool_search 走 search_auto）
            ranking = [hit.name for hit in index.search_auto(case["user"], topk, per_query=topk, cap=topk)]
        else:
            ranking = [hit.name for hit in index.search(case["user"], limit=topk)]
        first = next((pos for pos, name in enumerate(ranking, 1) if name in expected), None)
        if first is not None:
            reciprocal += 1.0 / first
            if first == 1:
                hits_at_1 += 1
            if first <= 5:
                hits_at_5 += 1
            if expected <= set(ranking):
                coverage += 1
        else:
            misses.append(
                {
                    "id": case.get("id"),
                    "expected": sorted(expected),
                    "top5": ranking[:5],
                }
            )
    total = len(cases)
    return {
        "total": total,
        "recall_at_1": round(hits_at_1 / total, 4) if total else 0.0,
        "recall_at_5": round(hits_at_5 / total, 4) if total else 0.0,
        "coverage": round(coverage / total, 4) if total else 0.0,
        "mrr": round(reciprocal / total, 4) if total else 0.0,
        "misses": misses,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cases", nargs="+", default=["heldout", "golden"])
    parser.add_argument("--topk", type=int, default=5)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="")
    parser.add_argument(
        "--mode",
        choices=["search", "auto"],
        default="search",
        help="search=单意图检索原始面；auto=生产路径 search_auto（多意图自动并集）",
    )
    args = parser.parse_args()

    index = tr.build_production_index()
    per_set: dict[str, Any] = {}
    all_cases: list[dict[str, Any]] = []
    for name in args.cases:
        path = CASES / f"{name}.jsonl"
        if not path.exists():
            raise SystemExit(f"用例集不存在: {path}")
        cases = tr.load_cases(path)
        per_set[name] = evaluate(index, cases, args.topk, args.mode)
        all_cases.extend(cases)

    overall = evaluate(index, all_cases, args.topk, args.mode)
    report = {
        "sets": per_set,
        "overall": {key: value for key, value in overall.items() if key != "misses"},
        "overall_misses": overall["misses"],
    }

    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        for name, stats in per_set.items():
            print(
                f"{name:10s} n={stats['total']:4d} R@1={stats['recall_at_1']:.4f} "
                f"R@5={stats['recall_at_5']:.4f} coverage={stats['coverage']:.4f} MRR={stats['mrr']:.4f}"
            )
        print(
            f"{'overall':10s} n={overall['total']:4d} R@1={overall['recall_at_1']:.4f} "
            f"R@5={overall['recall_at_5']:.4f} coverage={overall['coverage']:.4f} MRR={overall['mrr']:.4f}"
        )
        for item in overall["misses"][:15]:
            print(f"MISS {item['id']} expected={item['expected']} top5={item['top5']}")

    if args.out:
        Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"report -> {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
