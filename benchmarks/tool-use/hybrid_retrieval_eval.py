#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""混合检索评测：BM25 与 embedding 的分数归一化后加权。"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import embedding_retrieval_eval as er  # noqa: E402
import tool_retrieval as tr  # noqa: E402
from score_multitool import build_bm25  # noqa: E402

CASES = ROOT / "cases"
REPORTS = ROOT / "reports"
DATA = ROOT / "data"
ENV = Path("C:/IHUI-AI/apps/ai-service/.env")


def normalize(values: list[float]) -> list[float]:
    low, high = min(values), max(values)
    if high - low < 1e-9:
        return [0.0 for _ in values]
    return [(value - low) / (high - low) for value in values]


def rank_case(case: dict[str, Any], tools: dict[str, Any], bm25: Any, doc_vectors: list[list[float]], query_vector: list[float], alpha: float, synonyms: list[dict[str, Any]]) -> list[str]:
    names = list(tools)
    query = tr.expand_terms(tr.expand_query(case["user"], synonyms))
    bm_scores = [bm25.score(query, name) for name in names]
    emb_scores = [er.cosine(query_vector, vector) for vector in doc_vectors]
    bm_norm = normalize(bm_scores)
    emb_norm = normalize(emb_scores)
    combined = [alpha * bm + (1 - alpha) * emb for bm, emb in zip(bm_norm, emb_norm)]
    return [name for name, _ in sorted(zip(names, combined), key=lambda item: (-item[1], item[0]))]


def evaluate(cases: list[dict[str, Any]], tools: dict[str, Any], bm25: Any, doc_vectors: list[list[float]], query_vectors: list[list[float]], alpha: float, synonyms: list[dict[str, Any]]) -> dict[str, Any]:
    rows = []
    for case, query_vector in zip(cases, query_vectors):
        ranked = rank_case(case, tools, bm25, doc_vectors, query_vector, alpha, synonyms)
        accepted = {case["expected_tools"][0], *(case.get("alternatives") or [])}
        rank = next((index + 1 for index, name in enumerate(ranked) if name in accepted), 999)
        rows.append({"id": case["id"], "rank": rank, "top1": rank == 1, "top5": rank <= 5, "mrr": 1 / rank})
    total = len(rows)
    return {
        "alpha": alpha,
        "top1": round(sum(1 for row in rows if row["top1"]) / total, 4),
        "top5": round(sum(1 for row in rows if row["top5"]) / total, 4),
        "mrr": round(sum(row["mrr"] for row in rows) / total, 4),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--provider", default="nvidia")
    parser.add_argument("--model", default="nvidia/nemotron-3.5-embed-1b")
    parser.add_argument("--cases", default="heldout")
    args = parser.parse_args()

    tools = tr.load_tools()
    aliases = json.loads((DATA / "tool-aliases.json").read_text(encoding="utf-8"))
    synonyms = json.loads((DATA / "query-synonyms.json").read_text(encoding="utf-8"))
    bm25 = build_bm25(tools)
    names = list(tools)
    docs = [er.tool_text(name, tools[name], aliases) for name in names]
    cases = tr.load_cases(CASES / f"{args.cases}.jsonl")
    config = er.provider_config(args.provider)

    doc_vectors = er.embed(config, args.model, docs, input_type="passage")
    query_vectors = er.embed(config, args.model, [case["user"] for case in cases], input_type="query")
    results = [evaluate(cases, tools, bm25, doc_vectors, query_vectors, alpha, synonyms) for alpha in (1.0, 0.8, 0.6, 0.5, 0.4, 0.2, 0.0)]
    best = max(results, key=lambda item: (item["top1"], item["top5"], item["mrr"]))
    report = {
        "provider": args.provider,
        "model": args.model,
        "cases": args.cases,
        "results": results,
        "best_alpha": best["alpha"],
        "best": best,
    }
    REPORTS.mkdir(exist_ok=True)
    stem = f"hybrid-{args.cases}-{args.model.replace('/', '_')}"
    (REPORTS / f"{stem}.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"cases": args.cases, "model": args.model, "results": results, "best_alpha": best["alpha"]}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
