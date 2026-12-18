# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具描述质量审计：把"描述里有没有返回结构、有没有示例、必填是否齐全"变成可复现读数。

用途：S2（返回结构）与 S3（调用示例）是逐族推广的长活，靠人记"还差哪些"必然遗漏。
本脚本输出一份可交付的缺口清单，作为后续按族推进的工单来源。

用法：
    python benchmarks/tool-use/tool_description_audit.py
    python benchmarks/tool-use/tool_description_audit.py --json reports/desc-audit.json
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "apps" / "ai-service"))


def load_tools():
    from app.services.mcp_server import _TOOLS

    return _TOOLS


def audit() -> dict:
    tools = load_tools()
    rows = []
    for t in tools:
        desc = t.description or ""
        schema = t.input_schema or {}
        props = schema.get("properties") or {}
        rows.append(
            {
                "name": t.name,
                "props": len(props),
                "required": len(schema.get("required") or []),
                "desc_len": len(desc),
                "has_return": "返回" in desc and "{" in desc,
                "has_example": "示例" in desc,
                "has_default": "默认" in desc,
                "has_action": "action" in props,
            }
        )
    wide = [r for r in rows if r["props"] >= 8]
    return {
        "total": len(rows),
        "with_return": sum(1 for r in rows if r["has_return"]),
        "with_example": sum(1 for r in rows if r["has_example"]),
        "wide_tools": len(wide),
        "wide_with_return": sum(1 for r in wide if r["has_return"]),
        "missing_return_wide": sorted(
            (r["name"] for r in wide if not r["has_return"])
        ),
        "short_desc": sorted(
            (r["name"] for r in rows if r["desc_len"] < 60)
        ),
        "rows": rows,
    }


def render(result: dict) -> str:
    lines = [
        "# 工具描述质量看板",
        "",
        f"- 工具总数：{result['total']}",
        f"- 带返回结构说明：{result['with_return']}（{result['with_return'] * 100 // max(result['total'], 1)}%）",
        f"- 带调用示例：{result['with_example']}",
        f"- 宽工具（参数 ≥ 8）：{result['wide_tools']}，其中带返回结构：{result['wide_with_return']}",
        "",
        "## 缺返回结构的宽工具（按优先级推进）",
        "",
    ]
    lines.extend(f"- `{n}`" for n in result["missing_return_wide"]) or lines.append("（无）")
    lines.extend(["", "## 描述过短（< 60 字）", ""])
    lines.extend(f"- `{n}`" for n in result["short_desc"]) or lines.append("（无）")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", dest="json_path", default="")
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()

    result = audit()
    if not args.quiet:
        print(render(result))
    if args.json_path:
        path = Path(args.json_path)
        if not path.is_absolute():
            path = REPO_ROOT / path
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\n-> {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
