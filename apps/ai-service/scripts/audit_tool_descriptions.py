# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具描述质量审计(2026-12-10)。

为什么量这个:模型选错工具,一半是检索没召回,另一半是**描述没写清"什么时候该用它"**。
Claude Code 的工具描述普遍包含"何时用 / 何时不要用 / 参数怎么填",这是它工具命中率高的
直接原因之一。本脚本把 181 枚工具的描述面量成可行动的清单。

判据(全部可从 Tool 对象直接读出,不猜):
- len_desc:描述字符数(<60 视为过短,模型只能靠名字猜)
- has_when:是否含"何时/当…时/用于/用来/适合"等使用场景线索
- has_never:是否写了反例边界("不要/禁止/勿/仅当")
- has_examples:是否带 input_examples
- has_output:是否有 output_schema

输出按"缺 when + 描述短"排序,取最差 20 枚 —— 那就是下一批该补描述的工具。
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.mcp_server import mcp_server  # noqa: E402

WHEN_PATTERNS = re.compile(r"何时|当.{0,8}时|用于|用来|适合|需要|场景|用途")
NEVER_PATTERNS = re.compile(r"不要|禁止|勿|仅当|只在|不得|避免")
MIN_DESC = 60


def audit() -> dict:
    tools = mcp_server.list_tools()
    rows = []
    for tool in tools:
        desc = (tool.description or "").strip()
        rows.append(
            {
                "name": tool.name,
                "len": len(desc),
                "has_when": bool(WHEN_PATTERNS.search(desc)),
                "has_never": bool(NEVER_PATTERNS.search(desc)),
                "has_examples": bool(getattr(tool, "input_examples", None)),
                "has_output": bool(getattr(tool, "output_schema", None)),
                "params": len((tool.input_schema or {}).get("properties", {}) or {}),
            }
        )

    total = len(rows)
    summary = {
        "total": total,
        "tooShort": sum(1 for r in rows if r["len"] < MIN_DESC),
        "withWhen": sum(1 for r in rows if r["has_when"]),
        "withNever": sum(1 for r in rows if r["has_never"]),
        "withExamples": sum(1 for r in rows if r["has_examples"]),
        "withOutput": sum(1 for r in rows if r["has_output"]),
        "avgLen": round(sum(r["len"] for r in rows) / max(total, 1), 1),
    }

    def badness(row: dict) -> tuple:
        # 缺使用场景最致命,其次过短,再次缺反例
        return (0 if row["has_when"] else 1, 0 if row["len"] < MIN_DESC else 1, -row["len"])

    worst = sorted(rows, key=badness, reverse=True)[:20]
    return {"summary": summary, "worst": worst}


def main() -> None:
    out = audit()
    target = (
        Path(__file__).resolve().parents[1]
        / "bench"
        / "reports"
        / "tool-description-audit-2026-12-10.json"
    )
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(out["summary"], ensure_ascii=False))
    for row in out["worst"]:
        print(f"  {row['name']:<34} len={row['len']:<4} when={int(row['has_when'])} never={int(row['has_never'])}")


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
