#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# -*- coding: utf-8 -*-
"""单轮全量结果的生产入参纠偏离线回放（零模型调用）。

读取 single-all13-full-20261223.json 的原始模型 calls，逐题复用
`agentloop_bfcl_single_bench._coerce_calls_for_scoring`（内部复用生产
`app.services.tool_schema.coerce_tool_arguments`）后再走官方 `score_case`，
输出 13 类前后有效数与修复/回退题号，供报告引用。
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))

import agentloop_bfcl_single_bench as B  # noqa: E402


def main() -> None:
    source = ROOT / "fc-bench" / "bfcl-data" / "single-all13-full-20261223.json"
    payload = json.loads(source.read_text(encoding="utf-8"))
    rows = payload["runs"][0]["results"]
    cache: dict[str, tuple[dict[str, dict], dict[str, dict]]] = {}
    base = new = 0
    fixed: list[str] = []
    broke: list[str] = []
    category_stats: dict[str, dict[str, int]] = {}
    for row in rows:
        if row.get("infra"):
            continue
        category = row["category"]
        if category not in cache:
            items = {
                str(item["id"]): item
                for item in B._jsonl(B.DATA_DIR / f"BFCL_v4_{category}.json")
            }
            answer_path = B.ANSWER_DIR / f"BFCL_v4_{category}.json"
            answers = (
                {str(item["id"]): item for item in B._jsonl(answer_path)}
                if answer_path.exists()
                else {}
            )
            cache[category] = (items, answers)
        item = cache[category][0][row["id"]]
        answer = cache[category][1].get(row["id"])
        calls = row.get("calls") or []
        stat = category_stats.setdefault(category, {"base": 0, "new": 0, "total": 0})
        stat["total"] += 1
        if row["valid"]:
            base += 1
            stat["base"] += 1
        verdict = B.score_case(
            category,
            item,
            answer,
            B._coerce_calls_for_scoring(item, calls),
            model_name="offline-replay",
        )
        if verdict["valid"]:
            new += 1
            stat["new"] += 1
        if not row["valid"] and verdict["valid"]:
            fixed.append(row["id"])
        if row["valid"] and not verdict["valid"]:
            broke.append(row["id"])
    result = {
        "bench": "bfcl-v4-single-turn-prod-coercion-replay",
        "source": str(source.relative_to(ROOT)),
        "scope": "原始单轮输出在判分前复用生产 coerce_tool_arguments + 旧式 schema 类型名兼容，零模型调用",
        "base": base,
        "new": new,
        "delta": new - base,
        "total": len(rows),
        "fixed": fixed,
        "broke": broke,
        "categoryStats": category_stats,
    }
    out = ROOT / "fc-bench" / "bfcl-data" / "single-all13-prod-coercion-replay-20261223.json"
    out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps({k: result[k] for k in ("base", "new", "delta", "fixed", "broke")}, ensure_ascii=False))


if __name__ == "__main__":
    main()