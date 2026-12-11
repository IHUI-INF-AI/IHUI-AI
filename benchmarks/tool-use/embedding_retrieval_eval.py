#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""语义检索评测：NVIDIA embedding + cosine Top-5。"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

import requests
from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import tool_retrieval as tr  # noqa: E402

CASES = ROOT / "cases"
REPORTS = ROOT / "reports"
DATA = ROOT / "data"
ENV = Path("C:/IHUI-AI/apps/ai-service/.env")


def provider_config(provider: str) -> dict[str, Any]:
    values = dotenv_values(ENV)
    providers = json.loads(values.get("LLM_PROVIDERS", "{}"))
    if provider not in providers:
        raise SystemExit(f"provider 不存在: {provider}")
    config = providers[provider]
    if not config.get("api_key"):
        raise SystemExit(f"provider 没有 api_key: {provider}")
    return config


def embed(config: dict[str, Any], model: str, texts: list[str], input_type: str, batch_size: int = 32) -> list[list[float]]:
    url = config["api_base"].rstrip("/") + "/embeddings"
    vectors: list[list[float]] = []
    # 本机注册表残留代理已停；默认 trust_env 会把所有请求打到 127.0.0.1:7897
    # 并 ConnectError，评测会把"网络被代理劫持"误记成"嵌入不可用"。
    session = requests.Session()
    session.trust_env = False
    for start in range(0, len(texts), batch_size):
        batch = texts[start : start + batch_size]
        for attempt in range(4):
            response = session.post(
                url,
                headers={"Authorization": f"Bearer {config['api_key']}", "Content-Type": "application/json"},
                json={"model": model, "input": batch, "input_type": input_type},
                timeout=60,
            )
            if response.status_code == 429 or response.status_code >= 500:
                time.sleep(2 ** attempt + 1)
                continue
            if response.status_code >= 400:
                raise SystemExit(f"embeddings HTTP {response.status_code}: {response.text[:400]}")
            payload = response.json()
            vectors.extend(item["embedding"] for item in payload["data"])
            break
        else:
            raise SystemExit("embeddings 连续限流")
        time.sleep(0.5)
    return vectors


def cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = sum(x * x for x in a) ** 0.5
    norm_b = sum(y * y for y in b) ** 0.5
    return dot / (norm_a * norm_b + 1e-9)


def tool_text(name: str, tool: Any, aliases: dict[str, list[str]]) -> str:
    parts = [name, getattr(tool, "description", "") or ""]
    if aliases.get(name):
        parts.append(" ".join(aliases[name]))
    return "\n".join(parts)


def measure(cases: list[dict[str, Any]], names: list[str], vectors: list[list[float]], query_vectors: list[list[float]]) -> dict[str, Any]:
    rows = []
    for case, query_vector in zip(cases, query_vectors):
        scores = [(name, cosine(query_vector, vector)) for name, vector in zip(names, vectors)]
        ranked = [name for name, _ in sorted(scores, key=lambda item: -item[1])]
        accepted = {case["expected_tools"][0], *(case.get("alternatives") or [])}
        rank = next((index + 1 for index, name in enumerate(ranked) if name in accepted), 999)
        rows.append(
            {
                "id": case["id"],
                "domain": case["domain"],
                "expected": case["expected_tools"][0],
                "rank": rank,
                "top5": ranked[:5],
                "top1": rank == 1,
                "top5_hit": rank <= 5,
                "mrr": 1 / rank,
            }
        )
    total = len(rows)
    return {
        "cases": total,
        "top1": round(sum(1 for row in rows if row["top1"]) / total, 4),
        "top5": round(sum(1 for row in rows if row["top5_hit"]) / total, 4),
        "mrr": round(sum(row["mrr"] for row in rows) / total, 4),
        "misses": [row for row in rows if not row["top5_hit"]],
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--provider", default="nvidia")
    parser.add_argument("--model", default="nvidia/llama-3.2-nv-embedqa-1b-v1")
    parser.add_argument("--cases", default="heldout")
    parser.add_argument("--limit", type=int, default=0)
    args = parser.parse_args()

    tools = tr.load_tools()
    aliases = json.loads((DATA / "tool-aliases.json").read_text(encoding="utf-8"))
    names = list(tools)
    docs = [tool_text(name, tools[name], aliases) for name in names]
    cases = tr.load_cases(CASES / f"{args.cases}.jsonl")
    if args.limit:
        cases = cases[: args.limit]
    config = provider_config(args.provider)

    doc_vectors = embed(config, args.model, docs, input_type="passage")
    query_vectors = embed(config, args.model, [case["user"] for case in cases], input_type="query")
    report = {
        "provider": args.provider,
        "model": args.model,
        "cases": args.cases,
        **measure(cases, names, doc_vectors, query_vectors),
    }
    REPORTS.mkdir(exist_ok=True)
    stem = f"embedding-{args.cases}-{args.model.replace('/', '_')}"
    (REPORTS / f"{stem}.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({key: report[key] for key in ("provider", "model", "cases", "cases", "top1", "top5", "mrr")}, ensure_ascii=False, indent=2))
    for row in report["misses"]:
        print(f"MISS {row['id']} expected={row['expected']} rank={row['rank']} top5={row['top5']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
