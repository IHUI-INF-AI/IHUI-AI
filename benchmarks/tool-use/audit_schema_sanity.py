# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具 schema 自洽审计：抓"能让模型传错参"的结构性错误。

`audit_tool_surface.py` 看的是规模（多少工具、多少 token、多少 strict），
`audit_output_contracts.py` 看的是出参。这一层补的是**入参自洽**：
required 写了不存在的键、default 与 type 打架、enum 与 default 不一致、
属性没有 type —— 这些错误不会让服务崩，只会让模型"按 schema 传却被拒"。

判据都是"两种合法写法之外"的硬矛盾，不做风格判断（例如不要求每条都有 description）。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "apps" / "ai-service"))
sys.path.insert(0, str(REPO / "benchmarks" / "tool-use"))

import _watermark  # noqa: E402 —— 生成物注入唯一入口

JSON_TYPES = {
    "string": str,
    "integer": int,
    "number": (int, float),
    "boolean": bool,
    "array": list,
    "object": dict,
}


def _type_matches(value: Any, declared: str) -> bool:
    expected = JSON_TYPES.get(declared)
    if expected is None:
        return True  # 未知 type 由别的判据负责，这里不重复报
    # boolean 是 int 的子类，必须先排除，否则 default=False 会被判成合法的 integer
    if declared in {"integer", "number"} and isinstance(value, bool):
        return False
    return isinstance(value, expected)


def audit_tool(tool: dict[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    issues: list[dict[str, Any]] = []
    notes: list[dict[str, Any]] = []
    name = tool.get("name", "?")
    schema = tool.get("inputSchema") or tool.get("input_schema") or {}
    props: dict[str, Any] = schema.get("properties") or {}
    required: list[str] = schema.get("required") or []

    for key in required:
        if key not in props:
            issues.append(
                {"tool": name, "kind": "required_not_in_properties", "detail": key}
            )

    for key, spec in props.items():
        if not isinstance(spec, dict):
            issues.append({"tool": name, "kind": "property_not_object", "detail": key})
            continue
        declared = spec.get("type")
        if not declared and "enum" not in spec and "anyOf" not in spec and "$ref" not in spec:
            issues.append({"tool": name, "kind": "property_without_type", "detail": key})
        if "enum" in spec:
            values = spec["enum"]
            if not isinstance(values, list):
                issues.append({"tool": name, "kind": "enum_not_list", "detail": key})
            elif len(values) != len(set(map(str, values))):
                issues.append({"tool": name, "kind": "enum_duplicates", "detail": key})
            if "default" in spec and spec["default"] not in values:
                issues.append(
                    {
                        "tool": name,
                        "kind": "default_not_in_enum",
                        "detail": f"{key}={spec['default']!r}",
                    }
                )
        if "default" in spec and declared:
            if not _type_matches(spec["default"], declared):
                issues.append(
                    {
                        "tool": name,
                        "kind": "default_type_mismatch",
                        "detail": f"{key}: {declared} vs {type(spec['default']).__name__}",
                    }
                )
        if declared == "object" and "additionalProperties" not in spec:
            # 自由对象参数（payload/arguments/context/input）语义上就该透传，
            # 强制关掉额外属性反而会让"任意键的载荷"没法传 —— 记成信息项，不算问题。
            notes.append(
                {"tool": name, "kind": "object_open_by_design", "detail": key}
            )

    if schema.get("additionalProperties") is False and not props and required:
        # 零参工具（required 也空）是合法形态：它就是一个"不吃参数的动作"。
        # 但 required 有键、properties 空 = 点名要参数却没声明，模型永远填不对。
        issues.append(
            {"tool": name, "kind": "closed_empty_schema", "detail": "required 有键但 properties 为空"}
        )

    return issues, notes


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", default="")
    parser.add_argument("--md", default="")
    parser.add_argument("--fail-on", choices=["none", "conflict"], default="none")
    args = parser.parse_args()

    from app.services.mcp_server import mcp_server  # noqa: PLC0415

    # MCPTool 是 dataclass，直接读属性；不走 model_dump（那是 pydantic 的方法）。
    tools = [
        {"name": tool.name, "input_schema": tool.input_schema}
        for tool in mcp_server.list_tools()
    ]
    issues: list[dict[str, Any]] = []
    notes: list[dict[str, Any]] = []
    for tool in tools:
        tool_issues, tool_notes = audit_tool(tool)
        issues.extend(tool_issues)
        notes.extend(tool_notes)

    # "硬矛盾"= 模型按 schema 写了却一定不合法的那几档
    hard_kinds = {
        "required_not_in_properties",
        "default_type_mismatch",
        "default_not_in_enum",
        "enum_duplicates",
        "closed_empty_schema",
    }
    hard = [item for item in issues if item["kind"] in hard_kinds]
    by_kind: dict[str, int] = {}
    for item in issues:
        by_kind[item["kind"]] = by_kind.get(item["kind"], 0) + 1

    report = {
        "schema": "ihui-tool-schema-sanity/1",
        "tool_count": len(tools),
        "issue_count": len(issues),
        "hard_conflict_count": len(hard),
        "by_kind": dict(sorted(by_kind.items(), key=lambda kv: -kv[1])),
        "hard_conflicts": hard,
        "issues": issues,
        "note_count": len(notes),
        "notes": notes,
    }

    if args.json:
        Path(args.json).write_text(
            json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
        )
    if args.md:
        lines = [
            "# 工具 schema 自洽审计",
            "",
            f"- 工具数：{report['tool_count']}",
            f"- 问题总数：{report['issue_count']}",
            f"- 硬矛盾：{report['hard_conflict_count']}",
            f"- 信息项（自由对象参数，按设计开放）：{report['note_count']}",
            "",
            "| 类别 | 条数 |",
            "|---|---:|",
        ]
        lines += [f"| {kind} | {count} |" for kind, count in report["by_kind"].items()]
        lines.append("")
        lines.append("## 硬矛盾明细")
        lines.append("")
        lines += (
            [f"- {item['tool']}：{item['kind']} — {item['detail']}" for item in hard]
            or ["- 无"]
        )
        Path(args.md).write_text("\n".join(lines) + "\n", encoding="utf-8")
        _watermark.inject(args.md)

    print(
        f"[schema-sanity] tools={report['tool_count']} issues={report['issue_count']} "
        f"hard={report['hard_conflict_count']}"
    )
    for kind, count in report["by_kind"].items():
        print(f"  {kind}: {count}")
    if args.fail_on == "conflict" and hard:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
