# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""父子块 vs 基线分块的召回对照(零成本、可复现、不调模型)。

为什么要有这份基准:台账把 `rag_parent_child_enabled` 判成 `hold-design`,理由写的是
「须用金标集在真实向量库跑 on/off 对照」。实际复核发现那条理由引错了对象
(`bench/fixtures_golden` 是任务对话 fixture,不是检索金标集),而真实向量库要
embedding 服务(付费门)。本基准改用 BM25 + 仓库真实文档 + 自动金标,把"能测的那部分"
测掉:分块边界是否毁掉召回、父子展开是否带来上下文增益。

口径(必须一起读):
- 检索器是 BM25(纯 Python),不是生产向量检索 ⇒ 本基准回答"分块层会不会丢答案",
  不回答"向量模型下谁更高";两者结论可能不同,不得把本表当成生产召回承诺。
- 金标自动生成:取段落内一句话作查询、该段所在位置作答案 ⇒ 无人工标注偏差,
  但也只覆盖"字面可命中"的问法。
- 公平性:父子与基线都给同量级上下文(父块预算 == 基线块预算)。

用法:
    python -m bench.rag_parent_child_bench [--docs 30] [--json]
"""

from __future__ import annotations

import argparse
import json
import math
import random
import re
import sys
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.parent_child_chunking import (  # noqa: E402
    ChunkerConfig,
    ParentChildChunker,
    estimate_tokens,
    strip_watermark,
)

REPO = Path(__file__).resolve().parents[3]
DOC_GLOBS = ("docs/engineering/*.md", "docs/*.md")

_CJK = re.compile(r"[\u4e00-\u9fff]")
_WORD = re.compile(r"[A-Za-z0-9_]{2,}")


def tokenize(text: str) -> list[str]:
    """中文按字 bigram、英文按词,足够 BM25 用且零依赖。"""
    out: list[str] = []
    cjk = _CJK.findall(text)
    for i in range(len(cjk) - 1):
        out.append(cjk[i] + cjk[i + 1])
    out.extend(w.lower() for w in _WORD.findall(text))
    return out


class BM25:
    def __init__(self, docs: list[list[str]], k1: float = 1.5, b: float = 0.75) -> None:
        self.docs = docs
        self.k1 = k1
        self.b = b
        self.n = len(docs)
        self.avg = sum(len(d) for d in docs) / max(1, self.n)
        self.df: Counter[str] = Counter()
        for d in docs:
            for t in set(d):
                self.df[t] += 1
        self.tf = [Counter(d) for d in docs]

    def score(self, q: list[str], i: int) -> float:
        s = 0.0
        tf, dl = self.tf[i], len(self.docs[i])
        for t in q:
            if t not in tf:
                continue
            idf = math.log(1 + (self.n - self.df[t] + 0.5) / (self.df[t] + 0.5))
            s += idf * tf[t] * (self.k1 + 1) / (
                tf[t] + self.k1 * (1 - self.b + self.b * dl / max(1.0, self.avg))
            )
        return s

    def top_k(self, q: list[str], k: int) -> list[int]:
        scored = [(self.score(q, i), i) for i in range(self.n)]
        scored.sort(reverse=True)
        return [i for _, i in scored[:k]]


@dataclass
class Span:
    text: str
    start: int
    end: int
    parent_start: int = -1
    parent_end: int = -1

    @property
    def ctx(self) -> tuple[int, int]:
        if self.parent_start >= 0:
            return self.parent_start, self.parent_end
        return self.start, self.end


def baseline_spans(text: str, budget: int) -> list[Span]:
    """基线:按字符滑窗切到 budget token 以内(不做标题/代码感知)。"""
    spans: list[Span] = []
    s = 0
    n = len(text)
    while s < n:
        e = s + 1
        while e < n and estimate_tokens(text[s:e]) <= budget:
            e += 1
        if e <= s:
            e = s + 1
        spans.append(Span(text[s:e], s, e))
        s = e
    return spans


def parent_child_spans(text: str, cfg: ChunkerConfig, doc_id: str) -> list[Span]:
    """子块作检索单元,父块作喂模型的上下文;偏移取 Chunk 自带的绝对 start/end。"""
    chunker = ParentChildChunker(cfg)
    res = chunker.chunk_document(text, doc_id)
    parents = res.parents_by_id
    spans: list[Span] = []
    for c in res.children:
        p = parents.get(c.parent_id or "")
        ps, pe = (p.start, p.end) if p is not None else (c.start, c.end)
        spans.append(
            Span(
                text=c.text,
                start=c.start,
                end=c.end,
                parent_start=ps,
                parent_end=pe,
            )
        )
    return spans


def gold_hit(spans: list[Span], idxs: list[int], gold: tuple[int, int]) -> bool:
    gs, ge = gold
    for i in idxs:
        s, e = spans[i].ctx
        if s < 0:
            continue
        if s < ge and gs < e:
            return True
    return False


def build_queries(text: str, rng: random.Random, count: int) -> list[tuple[str, tuple[int, int]]]:
    """从段落里抽句子作查询,返回 (查询文本, 金标区间)。"""
    out: list[tuple[str, tuple[int, int]]] = []
    for m in re.finditer(r"[^\n]{30,200}", text):
        sent = m.group(0).strip()
        if len(sent) < 30 or sent.startswith("#") or sent.startswith("|"):
            continue
        toks = tokenize(sent)
        if len(toks) < 8:
            continue
        # 取 6 个最具区分度的词形(去重后前 6)
        uniq: list[str] = []
        for t in toks:
            if t not in uniq:
                uniq.append(t)
            if len(uniq) >= 6:
                break
        q = " ".join(uniq)
        s = m.start()
        out.append((q, (s, m.end())))
    rng.shuffle(out)
    return out[:count]


@dataclass
class Arm:
    name: str
    spans: list[Span]
    bm25: BM25 = field(init=False)

    def __post_init__(self) -> None:
        self.bm25 = BM25([tokenize(s.text) for s in self.spans])


def load_docs(limit: int) -> list[tuple[str, str]]:
    files: list[Path] = []
    for pattern in DOC_GLOBS:
        files.extend(sorted(REPO.glob(pattern)))
    docs: list[tuple[str, str]] = []
    for f in files[:limit]:
        try:
            t = f.read_text(encoding="utf-8")
        except Exception:  # noqa: BLE001
            continue
        if len(t) < 500:
            continue
        docs.append((str(f.relative_to(REPO)), t))
    return docs


def run(doc_limit: int = 30, queries_per_doc: int = 6, seed: int = 20261205) -> dict[str, Any]:
    rng = random.Random(seed)
    cfg = ChunkerConfig()
    docs = load_docs(doc_limit)
    totals = {"base": {1: 0, 3: 0, 5: 0}, "pc": {1: 0, 3: 0, 5: 0}}
    nq = 0
    per_doc: list[dict[str, Any]] = []

    for name, raw in docs:
        # 分块器的 start/end 是相对 strip_watermark 后文本的偏移,基准同一预处理
        text = strip_watermark(raw)
        qs = build_queries(text, rng, queries_per_doc)
        if not qs:
            continue
        base = Arm("base", baseline_spans(text, cfg.parent_max_tokens))
        pc = Arm("pc", parent_child_spans(text, cfg, name))
        if not base.spans or not pc.spans:
            continue
        for q, gold in qs:
            qt = tokenize(q)
            if not qt:
                continue
            nq += 1
            for arm, key in ((base, "base"), (pc, "pc")):
                for k in (1, 3, 5):
                    if gold_hit(arm.spans, arm.bm25.top_k(qt, k), gold):
                        totals[key][k] += 1
        per_doc.append(
            {
                "doc": name,
                "queries": len(qs),
                "base_spans": len(base.spans),
                "pc_children": len(pc.spans),
            }
        )

    def rate(key: str, k: int) -> float:
        return round(totals[key][k] / nq, 4) if nq else 0.0

    return {
        "queries": nq,
        "docs": len(per_doc),
        "chunk_config": {
            "parent_max_tokens": cfg.parent_max_tokens,
            "child_max_tokens": cfg.child_max_tokens,
            "child_overlap_ratio": cfg.child_overlap_ratio,
        },
        "recall": {
            "baseline": {k: rate("base", k) for k in (1, 3, 5)},
            "parent_child": {k: rate("pc", k) for k in (1, 3, 5)},
        },
        "delta": {k: round(rate("pc", k) - rate("base", k), 4) for k in (1, 3, 5)},
        "per_doc": per_doc,
        "caveat": "BM25 非生产向量检索；结论只覆盖分块层是否丢答案",
    }


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="父子块 vs 基线分块召回对照")
    p.add_argument("--docs", type=int, default=30)
    p.add_argument("--queries", type=int, default=6)
    p.add_argument("--json", action="store_true")
    args = p.parse_args(argv)
    res = run(args.docs, args.queries)
    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        r = res["recall"]
        print(f"文档 {res['docs']} 篇 / 查询 {res['queries']} 条")
        print(f"{'k':>2} | {'基线':>8} | {'父子块':>8} | {'差值':>8}")
        for k in (1, 3, 5):
            print(
                f"{k:>2} | {r['baseline'][k]:>8.4f} | {r['parent_child'][k]:>8.4f} | "
                f"{res['delta'][k]:>+8.4f}"
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
