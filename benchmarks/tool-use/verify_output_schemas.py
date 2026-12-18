# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""outputSchema 契约静态校验（2026-12-07，B02 收口）。

为什么需要：112+ 枚工具已声明 outputSchema，但运行期只探过 5 枚只读工具。
剩下的契约一旦写错，模型会按错的形状解析返回 —— 它不会报错，只会静默读丢字段。

本脚本做四件**全量、零副作用**的静态判定：
1. 顶层必须是 `{"type": "object"}`（MCP structuredContent 只接受对象）。
2. `required` 必须是 `properties` 的子集（否则 required 键永远取不到）。
3. `required` 必须含 `ok`（项目信封约定：成功/失败都带 ok）。
4. `required` 超过 6 个键的标 WARN —— 真实返回常按分支裁剪，required 过宽会让
   模型把"合法分支缺字段"误判成"返回损坏"。

输出 `--json` 供回归基线比对；`--strict` 有 ERROR 时 exit 1。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "apps" / "ai-service"))

from app.services.mcp_server import mcp_server  # noqa: E402

_VALID_TYPES = {
    "object",
    "array",
    "string",
    "number",
    "integer",
    "boolean",
    "null",
}

#: 历史工具里确实不返回 ok 信封的白名单（逐条写明理由，不允许"看着像"就加）。
_OK_EXEMPT: dict[str, str] = {
    "get_tool_schema": "返回的是被查工具的 schema 本身，不是调用结果信封",
}


def _check_schema(name: str, schema: dict[str, Any]) -> list[dict[str, str]]:
    issues: list[dict[str, str]] = []
    if schema.get("type") != "object":
        issues.append({"tool": name, "level": "error", "code": "TOP_NOT_OBJECT"})
        return issues
    properties = schema.get("properties")
    if not isinstance(properties, dict) or not properties:
        issues.append({"tool": name, "level": "error", "code": "NO_PROPERTIES"})
        return issues
    required = schema.get("required") or []
    if not isinstance(required, list):
        issues.append({"tool": name, "level": "error", "code": "REQUIRED_NOT_LIST"})
        return issues
    missing = [key for key in required if key not in properties]
    if missing:
        issues.append(
            {
                "tool": name,
                "level": "error",
                "code": "REQUIRED_NOT_IN_PROPERTIES",
                "detail": ",".join(missing),
            }
        )
    if "ok" not in required and name not in _OK_EXEMPT:
        issues.append({"tool": name, "level": "error", "code": "REQUIRED_MISSING_OK"})
    if len(required) > 6:
        issues.append(
            {
                "tool": name,
                "level": "warn",
                "code": "REQUIRED_TOO_WIDE",
                "detail": str(len(required)),
            }
        )
    for key, spec in properties.items():
        if not isinstance(spec, dict):
            issues.append(
                {"tool": name, "level": "error", "code": "PROPERTY_NOT_OBJECT", "detail": key}
            )
            continue
        declared = spec.get("type")
        if isinstance(declared, str) and declared not in _VALID_TYPES:
            issues.append(
                {
                    "tool": name,
                    "level": "error",
                    "code": "INVALID_TYPE",
                    "detail": f"{key}={declared}",
                }
            )
    return issues


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", action="store_true", help="输出机器可读 JSON")
    parser.add_argument("--strict", action="store_true", help="有 ERROR 时 exit 1")
    args = parser.parse_args()

    tools = [
        tool
        for tool in mcp_server.list_tools(include_hidden_aliases=True)
        if tool.output_schema is not None
    ]
    issues: list[dict[str, str]] = []
    for tool in tools:
        issues.extend(_check_schema(tool.name, tool.output_schema or {}))

    errors = [item for item in issues if item["level"] == "error"]
    warnings = [item for item in issues if item["level"] == "warn"]
    report = {
        "tools_with_schema": len(tools),
        "errors": len(errors),
        "warnings": len(warnings),
        "issues": issues,
    }
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"tools_with_schema={len(tools)} errors={len(errors)} warnings={len(warnings)}")
        for item in errors:
            print(f"ERROR {item['tool']} {item['code']} {item.get('detail', '')}")
        for item in warnings:
            print(f"WARN  {item['tool']} {item['code']} {item.get('detail', '')}")
    return 1 if (args.strict and errors) else 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
