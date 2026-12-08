# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""执行层失败归因：把"没通过"拆成可整改的几类（2026-12-07）。

为什么单列:执行层 pass_rate 是个混合数——"模型一个工具都不调"和"调了但选错"
是两种完全不同的病,前者改守卫与工具描述能救,后者只能换模型。只看总分会让
人对着错误的方向使劲。

分类口径(互斥,按优先级):
- infra:上游限流/传输错误导致这一条**没被判定**(不许算进模型能力);
- zero_tool:整轮没有任何工具调用(模型直接文字收尾);
- wrong_tool:有工具动作但期望工具没被成功调到(选错工具);
- pass:期望工具全部被成功调用。

`infra` 必须单列:2026-12-07 全量 60 条实测 42 条撞限流(免费池小时窗口),
混进分母会把 72.2% 读成 21.7%,对着错误的方向整改。

用法:
    python benchmarks/tool-use/analyze_task_suite.py <report.jsonl> [--json]
"""

from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any


def classify(row: dict[str, Any]) -> str:
    """按"有没有真调工具"与"期望工具差几个"分类。

    报告行结构（run_task_suite.py 2026-12-07 版）：顶层 `missing` 列出没被成功
    调到的期望工具；`tool_steps` 只记 tool 类步骤（元工具 run_tool_plan 也算一步，
    其内层业务工具在 content_preview 里，所以业务动作是否发生要看顶层 missing）。
    """
    if row.get("transport_error") or row.get("infra_error"):
        return "infra"
    steps = row.get("tool_steps") or []
    # 空回复也是上游问题：HTTP 200、无工具、无正文，AgentLoop 按 AIS-059 记
    # "模型返回空回复(疑似内容过滤或空回包)"。把它算成"模型不调工具"会误导整改。
    if not steps and not str(row.get("answer_preview") or "").strip():
        return "infra"
    missing = list(row.get("missing") or [])
    if steps and not missing:
        return "pass"
    if not steps:
        return "zero_tool"
    if missing:
        return "wrong_tool"
    return "pass"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("report", help="run_task_suite.py 产出的 jsonl")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    path = Path(args.report)
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]

    buckets: Counter[str] = Counter()
    by_domain: dict[str, Counter[str]] = defaultdict(Counter)
    own: Counter[str] = Counter()
    detail: list[dict[str, Any]] = []
    for row in rows:
        kind = classify(row)
        buckets[kind] += 1
        by_domain[str(row.get("domain") or "?")][kind] += 1
        used = {str(step.get("tool_name") or "") for step in (row.get("tool_steps") or [])}
        used.discard("")
        own[str(row.get("status"))] += 1
        if kind != "pass":
            detail.append(
                {
                    "id": row.get("id"),
                    "domain": row.get("domain"),
                    "kind": kind,
                    "status": row.get("status"),
                    "iterations": row.get("iterations"),
                    "missing": list(row.get("missing") or []),
                    "used": sorted(used)[:6],
                }
            )

    total = len(rows)
    report = {
        "total": total,
        "pass_rate": round(buckets["pass"] / total, 4) if total else 0.0,
        "buckets": dict(buckets),
        "by_domain": {dom: dict(counter) for dom, counter in sorted(by_domain.items())},
        "status": dict(own),
        "failures": detail,
    }
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0

    print(f"total={total} pass_rate={report['pass_rate']:.4f} {dict(buckets)}")
    for dom, counter in report["by_domain"].items():
        print(f"  {dom:12s} {dict(counter)}")
    for item in detail:
        print(
            f"FAIL {item['id']:28s} {item['kind']:10s} iters={item['iterations']} "
            f"missing={item['missing']} used={item['used'][:3]}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
