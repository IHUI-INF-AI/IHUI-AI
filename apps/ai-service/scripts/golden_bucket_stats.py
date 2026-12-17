# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""按桶汇总跑批结果(P1-6 中文企业办公隐藏集配套)。

跑批 JSON(`run_function_call_golden.py --out ...`)里的 results 只按用例 id
罗列;隐藏集按 `bucket` 分桶(请假/报销/…),这里把两边按 id 对齐,出每桶的
通过数/可判数/通过率以及失败用例 id。skipped(不可判)单列,不并进通过率。

用法:
  python scripts/golden_bucket_stats.py \
      --results fc-bench/bfcl-data/fc-office-hidden.json \
      --cases tests/golden/chinese_office_hidden_golden.jsonl \
      [--json-out bucket_stats.json]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def load_buckets(cases_path: str | Path) -> dict[str, str]:
    out: dict[str, str] = {}
    for line in Path(cases_path).read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        cid = str(row.get("id") or "")
        if cid:
            out[cid] = str(row.get("bucket") or "未分桶")
    return out


def summarize(results: list[dict[str, Any]], buckets: dict[str, str]) -> list[dict[str, Any]]:
    """按桶聚合。返回按用例集出现顺序排序的桶行。

    统计口径:
    - total:该桶在用例集里的条数;
    - graded:该桶在结果里出现且非 skipped 的条数(可判);
    - passed:graded 里 ok==True 的条数;
    - skipped:该桶标了 skipped 的条数;
    - missing:该桶在结果里根本没出现的条数(例如跑批中断);
    - pass_rate:passed / graded(graded=0 时给 None,不写成 0 冒充分数)。
    """
    by_id = {str(r.get("id") or ""): r for r in results}
    order: list[str] = []
    for b in buckets.values():
        if b not in order:
            order.append(b)
    rows: list[dict[str, Any]] = []
    for b in order:
        ids = [cid for cid, bb in buckets.items() if bb == b]
        passed = graded = skipped = missing = 0
        failed_ids: list[str] = []
        skipped_ids: list[str] = []
        for cid in ids:
            r = by_id.get(cid)
            if r is None:
                missing += 1
                continue
            if r.get("skipped"):
                skipped += 1
                skipped_ids.append(cid)
                continue
            graded += 1
            if r.get("ok"):
                passed += 1
            else:
                failed_ids.append(cid)
        rows.append(
            {
                "bucket": b,
                "total": len(ids),
                "graded": graded,
                "passed": passed,
                "failed": graded - passed,
                "skipped": skipped,
                "missing": missing,
                "pass_rate": (passed / graded) if graded else None,
                "failed_ids": failed_ids,
                "skipped_ids": skipped_ids,
            }
        )
    return rows


def render_markdown(rows: list[dict[str, Any]]) -> str:
    lines = [
        "| 分桶 | 通过/可判 | 通过率 | 跳过 | 缺失 | 失败用例 |",
        "|---|---:|---:|---:|---:|---|",
    ]
    for r in rows:
        rate = "—" if r["pass_rate"] is None else f"{r['pass_rate'] * 100:.1f}%"
        lines.append(
            f"| {r['bucket']} | {r['passed']}/{r['graded']} | {rate} | "
            f"{r['skipped']} | {r['missing']} | {','.join(r['failed_ids']) or '—'} |"
        )
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(description="按桶汇总隐藏集跑批结果")
    ap.add_argument("--results", required=True)
    ap.add_argument("--cases", required=True)
    ap.add_argument("--json-out", default="")
    args = ap.parse_args()
    data = json.loads(Path(args.results).read_text(encoding="utf-8"))
    results = data.get("results") if isinstance(data, dict) else data
    buckets = load_buckets(args.cases)
    rows = summarize(list(results or []), buckets)
    md = render_markdown(rows)
    print(md)
    if args.json_out:
        Path(args.json_out).write_text(
            json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
