#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""多工具请求检索评测：单查询 vs 子意图分解。"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import tool_retrieval as tr  # noqa: E402

DATA = ROOT / "data"
CASES = ROOT / "cases"
REPORTS = ROOT / "reports"
SPLIT_RE = re.compile(r"[，。；]|然后|接着|最后|同时|之后|还要|以及|再")


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def build_bm25(tools: dict[str, Any]) -> tr.BM25:
    aliases = load_json(DATA / "tool-aliases.json")
    lexicon = load_json(DATA / "bilingual-lexicon.json")
    return tr.BM25({name: tr.document(tool, aliases.get(name), lexicon) for name, tool in tools.items()})


def query_text(case: dict[str, Any]) -> str:
    synonyms = load_json(DATA / "query-synonyms.json")
    return tr.expand_terms(tr.expand_query(case["user"], synonyms))


def split_intents(query: str) -> list[str]:
    parts = [part.strip() for part in SPLIT_RE.split(query) if len(part.strip()) >= 2]
    return parts or [query]


def union_rank(bm25: tr.BM25, segments: list[str], per_segment: int = 5, limit: int = 10) -> list[str]:
    best: dict[str, tuple[int, float]] = {}
    for segment in segments:
        ranking = bm25.rank(segment)[:per_segment]
        for index, (name, score) in enumerate(ranking):
            if name not in best or index < best[name][0]:
                best[name] = (index, score)
    ordered = sorted(best.items(), key=lambda item: (item[1][0], -item[1][1]))
    return [name for name, _ in ordered[:limit]]


def measure(cases: list[dict[str, Any]], bm25: tr.BM25, decompose: bool, topk: int) -> dict[str, Any]:
    rows = []
    for case in cases:
        expected = set(case["expected_tools"])
        if decompose:
            candidates = union_rank(bm25, split_intents(query_text(case)), limit=topk)
        else:
            candidates = [name for name, _ in bm25.rank(query_text(case))[:topk]]
        hit = expected & set(candidates)
        rows.append(
            {
                "id": case["id"],
                "domain": case["domain"],
                "expected": sorted(expected),
                "hit": sorted(hit),
                "missing": sorted(expected - set(candidates)),
                "coverage": len(hit) / len(expected),
                "all": hit == expected,
                "candidates": candidates,
            }
        )
    total = len(rows)
    by_domain: dict[str, list[dict[str, Any]]] = {}
    for row in rows:
        by_domain.setdefault(row["domain"], []).append(row)
    return {
        "cases": total,
        "coverage": round(sum(row["coverage"] for row in rows) / total, 4),
        "all": round(sum(1 for row in rows if row["all"]) / total, 4),
        "by_domain": {
            domain: {
                "cases": len(items),
                "coverage": round(sum(item["coverage"] for item in items) / len(items), 4),
                "all": round(sum(1 for item in items if item["all"]) / len(items), 4),
            }
            for domain, items in by_domain.items()
        },
        "misses": [row for row in rows if not row["all"]],
    }


def union_all(bm25: tr.BM25, segments: list[str], per_segment: int = 5) -> list[str]:
    names: list[str] = []
    for segment in segments:
        for name, _ in bm25.rank(segment)[:per_segment]:
            if name not in names:
                names.append(name)
    return names


def measure_multi_call(cases: list[dict[str, Any]], bm25: tr.BM25, per_segment: int = 5) -> dict[str, Any]:
    rows = []
    for case in cases:
        expected = set(case["expected_tools"])
        candidates = union_all(bm25, split_intents(query_text(case)), per_segment)
        hit = expected & set(candidates)
        rows.append(
            {
                "id": case["id"],
                "domain": case["domain"],
                "expected": sorted(expected),
                "missing": sorted(expected - set(candidates)),
                "coverage": len(hit) / len(expected),
                "all": hit == expected,
                "candidates": candidates,
            }
        )
    total = len(rows)
    return {
        "cases": total,
        "coverage": round(sum(row["coverage"] for row in rows) / total, 4),
        "all": round(sum(1 for row in rows if row["all"]) / total, 4),
        "avg_candidates": round(sum(len(row["candidates"]) for row in rows) / total, 2),
        "misses": [row for row in rows if not row["all"]],
    }


def render(report: dict[str, Any]) -> str:
    lines = [
        "# 多工具请求检索评测",
        "",
        f"- 用例：{report['cases']} 条，每条 2–3 个必需工具",
        f"- 单查询 coverage@10：{report['single']['coverage']:.1%}，全中率 {report['single']['all']:.1%}",
        f"- 子意图分解 coverage@10：{report['decompose']['coverage']:.1%}，全中率 {report['decompose']['all']:.1%}",
        f"- 每个子意图各调一次 search（各 5 个）：coverage {report['multi_call']['coverage']:.1%}，全中率 {report['multi_call']['all']:.1%}，平均候选 {report['multi_call']['avg_candidates']}",
        "",
        "## 分域",
        "",
        "| 域 | 用例 | 单查询 coverage | 分解 coverage | 单查询全中 | 分解全中 |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for domain, item in report["single"]["by_domain"].items():
        dec = report["decompose"]["by_domain"][domain]
        lines.append(
            f"| {domain} | {item['cases']} | {item['coverage']:.1%} | {dec['coverage']:.1%} | {item['all']:.1%} | {dec['all']:.1%} |"
        )
    lines.extend(["", "## 分解后仍缺工具", ""])
    for row in report["decompose"]["misses"]:
        lines.append(f"- {row['id']}「{row['expected']}」缺 {row['missing']}，候选={row['candidates']}")
    return "\n".join(lines) + "\n"


def main() -> int:
    tools = tr.load_tools()
    bm25 = build_bm25(tools)
    cases = tr.load_cases(CASES / "multitool.jsonl")
    report = {
        "cases": len(cases),
        "single": measure(cases, bm25, decompose=False, topk=10),
        "decompose": measure(cases, bm25, decompose=True, topk=10),
        "multi_call": measure_multi_call(cases, bm25),
    }
    (REPORTS / "tool-retrieval-multitool.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (REPORTS / "tool-retrieval-multitool.md").write_text(render(report), encoding="utf-8")
    print(render(report))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
