#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Top-5 特征重排器：金标训练、隐藏集测试，不改变候选集合。"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import numpy as np

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import tool_retrieval as tr  # noqa: E402

DATA = ROOT / "data"
CASES = ROOT / "cases"
REPORTS = ROOT / "reports"


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def build_bm25(tools: dict[str, Any]):
    aliases = load_json(DATA / "tool-aliases.json")
    lexicon = load_json(DATA / "bilingual-lexicon.json")
    return tr.BM25({name: tr.document(tool, aliases.get(name), lexicon) for name, tool in tools.items()})


def query_for(case: dict[str, Any]) -> str:
    synonyms = load_json(DATA / "query-synonyms.json")
    return tr.expand_terms(tr.expand_query(case["user"], synonyms))


def features(query: str, name: str, score: float, index: int, lo: float, hi: float) -> list[float]:
    read, write, execute, actions = tr.query_intents(query)
    domains = tr.query_domains(query)
    span = max(hi - lo, 1e-9)
    low = query.lower()
    return [
        (score - lo) / span,
        1.0 if domains & tr.tool_domains(name) else 0.0,
        1.0 if read and any(t in name for t in tr.TOOL_READ) else 0.0,
        1.0 if write and any(t in name for t in tr.TOOL_WRITE) else 0.0,
        1.0 if execute and any(t in name for t in tr.TOOL_EXEC) else 0.0,
        1.0 if any(t in name for t in actions) else 0.0,
        1.0 if ("我的" in low or "我这" in low) and "my" in name else 0.0,
        1.0 if any(p in low for p in name.split("_") if len(p) >= 4) else 0.0,
        1.0 / (index + 1),
        1.0,
    ]


def collect(cases: list[dict[str, Any]], bm25: tr.BM25, topk: int = 5):
    rows = []
    for case in cases:
        accepted = {case["expected_tools"][0], *(case.get("alternatives") or [])}
        query = query_for(case)
        ranking = bm25.rank(query)[:topk]
        scores = [s for _, s in ranking]
        lo, hi = min(scores), max(scores)
        xs, ys = [], []
        for index, (name, score) in enumerate(ranking):
            xs.append(features(query, name, score, index, lo, hi))
            ys.append(1.0 if name in accepted else 0.0)
        if any(ys):
            rows.append((case, ranking, xs, ys))
    return rows


def fit(rows, epochs: int = 3000, lr: float = 0.08, l2: float = 1e-3):
    x = np.array([v for row in rows for v in row[2]], dtype=float)
    y = np.array([v for row in rows for v in row[3]], dtype=float)
    mu, sd = x.mean(axis=0), x.std(axis=0)
    sd[sd == 0] = 1.0
    xs = (x - mu) / sd
    w = np.zeros(xs.shape[1])
    for _ in range(epochs):
        p = 1.0 / (1.0 + np.exp(-(xs @ w)))
        grad = xs.T @ (p - y) / len(y) + l2 * w
        w -= lr * grad
    return w, mu, sd


def evaluate(rows, w, mu, sd) -> dict[str, Any]:
    top1 = 0
    reciprocal = 0.0
    for case, ranking, xs, _ in rows:
        accepted = {case["expected_tools"][0], *(case.get("alternatives") or [])}
        probs = [1.0 / (1.0 + np.exp(-(np.array(x) - mu) / sd @ w)) for x in xs]
        order = sorted(range(len(ranking)), key=lambda i: -probs[i])
        rank = next((i + 1 for i, idx in enumerate(order) if ranking[idx][0] in accepted), None)
        if rank == 1:
            top1 += 1
        if rank:
            reciprocal += 1.0 / rank
    total = len(rows)
    return {"cases": total, "top1": top1 / total, "mrr5": reciprocal / total}


def main() -> int:
    tools = tr.load_tools()
    bm25 = build_bm25(tools)
    golden = tr.load_cases(CASES / "golden.jsonl")
    heldout = tr.load_cases(CASES / "heldout.jsonl")
    train_rows = collect(golden, bm25)
    w, mu, sd = fit(train_rows)
    result = {
        "train_cases": len(train_rows),
        "golden": evaluate(collect(golden, bm25), w, mu, sd),
        "heldout": evaluate(collect(heldout, bm25), w, mu, sd),
        "weights": [round(float(v), 4) for v in w],
    }
    (REPORTS / "tool-rerank-linear.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    lines = [
        "# Top-5 线性重排器",
        "",
        "训练集：金标 100 条；测试集：隐藏集 62 条（未参与训练）。",
        "",
        "| 集合 | Top-1 | Top-5 MRR |",
        "|---|---:|---:|",
        f"| 金标（训练） | {result['golden']['top1']:.1%} | {result['golden']['mrr5']:.3f} |",
        f"| 隐藏（测试） | {result['heldout']['top1']:.1%} | {result['heldout']['mrr5']:.3f} |",
        "",
        "Top-5 候选集合不变，只重排顺序。",
    ]
    (REPORTS / "tool-rerank-linear.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
