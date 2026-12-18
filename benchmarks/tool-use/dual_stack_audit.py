# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""双栈工具面对账（2026-12-07，任务 #1）。

两个栈各自服务不同宿主：
- Python（`apps/ai-service`）：Web/移动端会话的服务端工具面，182 枚注册。
- TypeScript（`apps/cli`）：桌面/终端 CLI 的本地工具面，179 条族内条目。

它们**不必逐名相等**（CLI 有 git/lsp 本地能力，服务端有 HR/教育业务域）。真正要判的是
三件会静默漂移的事：

1. **CLI 重名**：同名工具挂在两个族，运行时谁生效取决于注册顺序。
2. **共有工具的 required 不一致**：同一个名字，模型在两端被要求交不同参数。
3. **共有工具的顶层参数键差异**：一端有 `offset` 另一端没有，同一句提示在两端行为不同。

输出 `--json` 供回归基线；`--strict` 在出现"重名"或"required 不一致"时 exit 1。
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT.parents[1] / "apps" / "ai-service"))


def load_python_surface() -> dict[str, dict[str, Any]]:
    from app.services.mcp_server import mcp_server

    surface: dict[str, dict[str, Any]] = {}
    for tool in mcp_server.list_tools(include_hidden_aliases=True):
        schema = tool.input_schema or {}
        surface[tool.name] = {
            "parameters": sorted((schema.get("properties") or {}).keys()),
            "required": sorted(schema.get("required") or []),
        }
    return surface


def load_cli_surface(path: Path) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]], list[str]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    entries = raw.get("tools") or []
    surface: dict[str, dict[str, Any]] = {}
    duplicates: list[dict[str, Any]] = []
    # 聚合族（`GIT_TOOLS = [...GIT_ADVANCED_TOOLS]`）会把同一对象枚举两遍，
    # 那不是重名冲突。只有"同名且参数形状不同"才是两套定义在抢注册位。
    seen: defaultdict[str, list[dict[str, Any]]] = defaultdict(list)
    for entry in entries:
        name = entry["name"]
        seen[name].append(
            {
                "family": entry.get("family") or "",
                "parameters": sorted(entry.get("parameters") or []),
                "required": sorted(entry.get("required") or []),
            }
        )
        surface[name] = {
            "parameters": sorted(entry.get("parameters") or []),
            "required": sorted(entry.get("required") or []),
        }
    aggregate_duplicates = 0
    for name, variants in seen.items():
        if len(variants) < 2:
            continue
        shapes = {(tuple(v["parameters"]), tuple(v["required"])) for v in variants}
        if len(shapes) == 1:
            aggregate_duplicates += 1
            continue
        duplicates.append(
            {
                "name": name,
                "families": [v["family"] for v in variants],
                "shapes": [{"parameters": v["parameters"], "required": v["required"]} for v in variants],
            }
        )
    raw["_aggregate_duplicates"] = aggregate_duplicates
    return surface, duplicates, raw.get("loadErrors") or []


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--cli-json",
        default=str(ROOT / ".tmp" / "cli-tools.json"),
        help="dump_cli_tools.ts 的输出",
    )
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--strict", action="store_true")
    parser.add_argument("--out", default="")
    args = parser.parse_args()

    python_surface = load_python_surface()
    cli_surface, duplicates, load_errors = load_cli_surface(Path(args.cli_json))

    python_names = set(python_surface)
    cli_names = set(cli_surface)
    shared = python_names & cli_names

    required_mismatch = []
    parameter_mismatch = []
    for name in sorted(shared):
        left, right = python_surface[name], cli_surface[name]
        if left["required"] != right["required"]:
            required_mismatch.append(
                {
                    "tool": name,
                    "python_required": left["required"],
                    "cli_required": right["required"],
                }
            )
        if left["parameters"] != right["parameters"]:
            parameter_mismatch.append(
                {
                    "tool": name,
                    "python_only": sorted(set(left["parameters"]) - set(right["parameters"])),
                    "cli_only": sorted(set(right["parameters"]) - set(left["parameters"])),
                }
            )

    report = {
        "python_tools": len(python_names),
        "cli_tools": len(cli_names),
        "cli_entries": sum(1 for _ in json.loads(Path(args.cli_json).read_text(encoding="utf-8")).get("tools") or []),
        "shared": len(shared),
        "python_only": sorted(python_names - cli_names),
        "cli_only": sorted(cli_names - python_names),
        "duplicate_cli_names": duplicates,
        "required_mismatch": required_mismatch,
        "parameter_mismatch": parameter_mismatch,
        "load_errors": load_errors,
    }

    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(
            f"python={report['python_tools']} cli={report['cli_tools']} shared={report['shared']} "
            f"python_only={len(report['python_only'])} cli_only={len(report['cli_only'])}"
        )
        print(f"duplicate_cli_names={len(duplicates)} required_mismatch={len(required_mismatch)} "
              f"parameter_mismatch={len(parameter_mismatch)}")
        for item in duplicates:
            print(f"DUP  {item['name']} <- {','.join(item['families'])}")
        for item in required_mismatch[:20]:
            print(f"REQ  {item['tool']} py={item['python_required']} cli={item['cli_required']}")
        for item in parameter_mismatch[:20]:
            print(f"PAR  {item['tool']} py_only={item['python_only']} cli_only={item['cli_only']}")

    if args.out:
        Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"report -> {args.out}")

    blocking = bool(duplicates or required_mismatch)
    return 1 if (args.strict and blocking) else 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
