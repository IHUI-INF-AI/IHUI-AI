#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""B04 诊断：找出首行超过 deferral 上限（120 字符）的工具描述。

只诊断不修改：先量清楚 102 枚里有多少能在句读处断开、多少只能硬断，
再决定规范化策略。输出 JSON + Markdown 清单，供逐条核对。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
REPO_ROOT = ROOT.parent.parent
LIMIT = 120
BREAKS = "。；;.!?，,"


def diagnose(tools: list[Any]) -> dict[str, Any]:
    rows: list[dict[str, Any]] = []
    for tool in tools:
        description = tool.description or ""
        first_line = description.split("\n", 1)[0].strip()
        if len(first_line) <= LIMIT:
            continue
        window = first_line[:LIMIT]
        cut = max((window.rfind(char) for char in BREAKS), default=-1)
        rows.append(
            {
                "name": tool.name,
                "first_line_chars": len(first_line),
                "break_at": cut + 1 if cut >= 0 else -1,
                "breakable": cut >= 0,
                "first_line": first_line,
            }
        )
    return {
        "limit": LIMIT,
        "total_tools": len(tools),
        "over_limit": len(rows),
        "breakable": sum(1 for row in rows if row["breakable"]),
        "hard_cut_only": sum(1 for row in rows if not row["breakable"]),
        "rows": sorted(rows, key=lambda row: -row["first_line_chars"]),
    }


def render(report: dict[str, Any]) -> str:
    lines = [
        "# 工具描述首行超限诊断（B04）",
        "",
        f"- 上限：{report['limit']} 字符",
        f"- 工具总数：{report['total_tools']}",
        f"- 首行超限：{report['over_limit']}",
        f"- 可在句读处断开：{report['breakable']}",
        f"- 只能硬断：{report['hard_cut_only']}",
        "",
        "| 工具 | 首行字符数 | 断点 |",
        "|---|---:|---:|",
    ]
    for row in report["rows"]:
        lines.append(f"| {row['name']} | {row['first_line_chars']} | {row['break_at']} |")
    lines.extend(["", "## 最长的 10 条首行", ""])
    for row in report["rows"][:10]:
        lines.append(f"- **{row['name']}**（{row['first_line_chars']}）：{row['first_line'][:160]}")
    lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--json-out", default="benchmarks/tool-use/reports/tool-description-firstline.json")
    parser.add_argument("--md-out", default="benchmarks/tool-use/reports/tool-description-firstline.md")
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()

    sys.path.insert(0, str(REPO_ROOT / "apps" / "ai-service"))
    from app.services.mcp_server import mcp_server

    report = diagnose(mcp_server.list_tools())
    json_path = Path(args.json_out)
    md_path = Path(args.md_out)
    json_path.parent.mkdir(parents=True, exist_ok=True)
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(render(report), encoding="utf-8")
    if not args.quiet:
        print(
            f"超限 {report['over_limit']} / {report['total_tools']}；"
            f"可句读断开 {report['breakable']}；只能硬断 {report['hard_cut_only']}"
        )
        print(f"[b04] {json_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
