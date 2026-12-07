# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具检索基线（2026-12-06 重写：只量生产检索器）。

历史问题：本文件原来自己实现了一份 BM25 + 规则重排，**生产 `tool_search.py` 是另一份**。
两套实现各有各的同义词表、权重和特征，评测数字与线上行为没有对应关系——量具比被测物
更聪明时，Recall 越高越骗人（实测：生产侧别名表从 35 条扩到 177 条，本文件读数纹丝不动，
因为根本没用那份数据）。

现在这里只剩：加载用例 → 调 `ToolSearchIndex.search()` → 统计。检索逻辑一行不复制；
要改召回率，去改 `app/services/tool_search.py` 与 `tool_search_data/`。
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]


def build_production_index(embedding: bool = False) -> Any:
    """建生产索引。默认强制离线：在线 query 向量要 key、会超时重试，量具必须可复现。"""
    os.environ["TOOL_SEARCH_EMBEDDING"] = "on" if embedding else "off"
    sys.path.insert(0, str(REPO_ROOT / "apps" / "ai-service"))
    from app.services.tool_search import build_index

    return build_index()


_build_index = build_production_index


def load_tools_map() -> dict[str, Any]:
    """工具名 → 生产工具对象（含描述与参数），供选择器评测渲染候选说明。

    工具清单只从生产工具面取；评测脚本不另存名单，也不另建检索。
    """
    sys.path.insert(0, str(REPO_ROOT / "apps" / "ai-service"))
    from app.services.mcp_server import mcp_server

    return {tool.name: tool for tool in mcp_server.list_tools()}


def load_cases(path: Path) -> list[dict[str, Any]]:
    return [
        json.loads(line)
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def evaluate(cases: list[dict[str, Any]], topk: int = 5, embedding: bool = False) -> dict[str, Any]:
    index = _build_index(embedding=embedding)
    results: list[dict[str, Any]] = []
    for case in cases:
        accepted = {case["expected_tools"][0], *(case.get("alternatives") or [])}
        hits = index.search(case["user"], limit=topk)
        top = [hit.name for hit in hits]
        rank = next((i + 1 for i, name in enumerate(top) if name in accepted), None)
        if rank is None:
            # 深排名只为诊断"差多远"：放开返回上限再查一次，找不到记 None。
            deep = [hit.name for hit in index.search(case["user"], limit=32, cap=32)]
            rank = next((i + 1 for i, name in enumerate(deep) if name in accepted), None)
        results.append(
            {
                "id": case["id"],
                "domain": case["domain"],
                "user": case["user"],
                "expected": case["expected_tools"][0],
                "rank": rank,
                "top5": top,
            }
        )
    total = len(results)
    vector_on = bool(getattr(index, "embeddings", None))
    return {
        "engine": "app.services.tool_search.ToolSearchIndex.search"
        + (" (embedding)" if vector_on else " (offline bm25+signals)"),
        "embedding": vector_on,
        "cases": total,
        "recall@1": round(sum(1 for item in results if item["rank"] == 1) / total, 4),
        f"recall@{topk}": round(
            sum(1 for item in results if item["rank"] and item["rank"] <= topk) / total, 4
        ),
        "mrr": round(sum(1 / item["rank"] for item in results if item["rank"]) / total, 4),
        "misses": [item for item in results if not item["rank"] or item["rank"] > topk],
    }


def evaluate_plan(cases: list[dict[str, Any]], per_query: int = 8, limit: int = 20) -> dict[str, Any]:
    """多工具请求按生产入口 `search_plan` 评测（逐子意图并集）。

    单条 `search` 对「查欠费→批量催缴→记录」这类请求天然吃亏：一次检索只能
    排出一个工具。原来 multitool 只有 36.67% 的工具覆盖率，就是拿单检索口径
    量的。本函数按每子意图各搜一次再取并集，命中数/期望数才是多工具能力的
    真读数。
    """
    index = _build_index(embedding=False)
    results: list[dict[str, Any]] = []
    for case in cases:
        accepted = list(case["expected_tools"])
        hits = index.search_plan(case["user"], per_query=per_query, limit=limit)
        names = [hit.name for hit in hits]
        found = [name for name in accepted if name in names]
        results.append(
            {
                "id": case["id"],
                "domain": case["domain"],
                "user": case["user"],
                "expected": accepted,
                "found": found,
                "missing": [name for name in accepted if name not in names],
                "coverage": len(found) / len(accepted),
                "all": len(found) == len(accepted),
                "candidates": names[:10],
            }
        )
    total = len(results)
    return {
        "engine": f"app.services.tool_search.ToolSearchIndex.search_plan(per_query={per_query}, limit={limit})",
        "cases": total,
        "coverage": round(sum(item["coverage"] for item in results) / total, 4),
        "all_tools_hit": round(sum(1 for item in results if item["all"]) / total, 4),
        "misses": [item for item in results if not item["all"]],
    }


def render(report: dict[str, Any], topk: int = 5) -> str:
    lines = [
        f"工具检索基线（生产检索器：{report.get('engine', 'unknown')}）",
        "",
        f"- 用例：{report['cases']}",
        f"- Recall@1：{report['recall@1']:.1%}",
        f"- Recall@{topk}：{report[f'recall@{topk}']:.1%}",
        f"- MRR：{report['mrr']:.3f}",
        "",
        "Top-5 未命中：",
    ]
    for item in report["misses"]:
        lines.append(
            f"- {item['id']}「{item['user']}」期望 {item['expected']}，Top5={item['top5']}"
        )
    if not report["misses"]:
        lines.append("- 无")
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cases", default="benchmarks/tool-use/cases/golden.jsonl")
    parser.add_argument("--topk", type=int, default=5)
    parser.add_argument(
        "--json-out", default="benchmarks/tool-use/reports/tool-retrieval-baseline.json"
    )
    parser.add_argument("--md-out", default="benchmarks/tool-use/reports/tool-retrieval-baseline.md")
    # 兼容旧调用方：这些参数已无作用，检索数据一律由生产 `tool_search_data/` 决定。
    parser.add_argument("--aliases", default=None, help=argparse.SUPPRESS)
    parser.add_argument("--synonyms", default=None, help=argparse.SUPPRESS)
    parser.add_argument("--lexicon", default=None, help=argparse.SUPPRESS)
    parser.add_argument(
        "--lexicon-scope", choices=["docs", "query", "both"], default="both", help=argparse.SUPPRESS
    )
    parser.add_argument("--rerank", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument(
        "--embedding",
        action="store_true",
        help="启用在线 query 向量（要 key、会超时重试，读数不稳定，不建议做基线）",
    )
    parser.add_argument(
        "--plan",
        action="store_true",
        help="多工具口径：走 search_plan 逐子意图并集，报告工具覆盖率而不是单条命中",
    )
    args = parser.parse_args()

    cases = load_cases(REPO_ROOT / args.cases)
    if args.plan:
        report = evaluate_plan(cases)
        json_path = REPO_ROOT / args.json_out
        json_path.parent.mkdir(parents=True, exist_ok=True)
        json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"多工具口径（{report['engine']}）")
        print(f"- 用例：{report['cases']}")
        print(f"- 工具覆盖率：{report['coverage']:.2%}")
        print(f"- 全部命中：{report['all_tools_hit']:.2%}")
        for item in report["misses"]:
            print(f"- {item['id']}「{item['user'][:32]}」缺 {item['missing']}")
        return 0
    report = evaluate(cases, args.topk, embedding=args.embedding)
    json_path = REPO_ROOT / args.json_out
    md_path = REPO_ROOT / args.md_out
    json_path.parent.mkdir(parents=True, exist_ok=True)
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(render(report, args.topk), encoding="utf-8")
    print(render(report, args.topk))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
