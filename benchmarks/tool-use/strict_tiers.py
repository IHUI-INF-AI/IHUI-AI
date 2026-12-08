# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""strict 适用性分级（B01,2026-12-06）。

`strict_compatible` 是一个二值判据：properties 非空 ∧ additionalProperties=false ∧
required == 全部 properties。它把"零参工具"和"参数集天然可选的多动作工具"都判成
不兼容，于是单看 23/176 会误导成"还有 153 枚没做完"。

本诊断器把这 153 枚拆成四种成因，让"能不能再抬、抬了会不会更糟"变成可复现数字：
  strict_ready   已达标
  zero_param     零参（最窄的契约，但协议判据按定义不算）
  optional_small 可选参数 ≤2，nullable 化代价可控（候选）
  optional_many  可选参数 >2，nullable 化会逼模型传一串 null
  multi_action   描述里有 ≥5 个 action，参数集是并集，strict 化等于逼传全量
最后两档的正解是拆工具，不是硬 strict —— 这条结论必须带着数字出现。
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "apps" / "ai-service"))

from app.services.mcp_server import mcp_server  # noqa: E402

_ACTION_SPLIT = re.compile(r"[、,，/]")


def count_actions(description: str) -> int:
    match = re.search(r"action[：:](.+?)(?:\n|。|$)", description or "")
    if not match:
        return 0
    return len([part for part in _ACTION_SPLIT.split(match.group(1)) if part.strip()])


def classify(tool: Any) -> str:
    schema = tool.input_schema or {}
    props = schema.get("properties") or {}
    required = set(schema.get("required") or [])
    if not props:
        return "zero_param"
    if schema.get("additionalProperties") is False and required == set(props):
        return "strict_ready"
    # 宽工具两条特征取其一:描述里枚举 ≥5 个 action,或参数集 ≥8(并集形态)。
    # 参数阈值不能定太低 —— 8 个以上基本就不是"一个动作"的签名了。
    if count_actions(tool.description) >= 5 or len(props) >= 8:
        return "multi_action"
    optional = len(props) - len(required)
    return "optional_small" if optional <= 2 else "optional_many"


def build_report() -> dict[str, Any]:
    tiers: dict[str, list[str]] = {
        "strict_ready": [],
        "zero_param": [],
        "optional_small": [],
        "optional_many": [],
        "multi_action": [],
    }
    for tool in mcp_server.list_tools():
        tiers[classify(tool)].append(tool.name)
    total = sum(len(names) for names in tiers.values())
    return {
        "schema": "ihui-tool-strict-tiers/1",
        "tool_count": total,
        "strict_ready": len(tiers["strict_ready"]),
        "strict_ratio": round(len(tiers["strict_ready"]) / total, 4) if total else 0.0,
        "tiers": {name: sorted(names) for name, names in tiers.items()},
        "verdict": {
            "zero_param": "零参工具天然最窄，协议判据不计入 strict，不是缺口。",
            "optional_small": "可做 nullable 化试点，但要付 schema 膨胀与模型误传 null 的代价。",
            "optional_many": "nullable 化会逼模型每次传一串 null，净收益为负。",
            "multi_action": "参数集是多个 action 的并集，strict 化等于逼传全量；正解是拆工具。",
        },
    }


def render_md(report: dict[str, Any]) -> str:
    lines = [
        "# 工具 strict 适用性分级",
        "",
        f"- 工具总数：{report['tool_count']}",
        f"- strict 已达标：{report['strict_ready']}（{report['strict_ratio']:.1%}）",
        "",
        "| 分档 | 数量 | 含义 |",
        "| --- | --- | --- |",
    ]
    labels = {
        "strict_ready": "已达标",
        "zero_param": "零参",
        "optional_small": "可选 ≤2",
        "optional_many": "可选 >2",
        "multi_action": "多动作宽工具",
    }
    for key, label in labels.items():
        lines.append(f"| {label} | {len(report['tiers'][key])} | {report['verdict'].get(key, '')} |")
    lines.append("")
    for key in ("optional_small", "multi_action"):
        names = report["tiers"][key]
        if names:
            lines.append(f"## {labels[key]}（{len(names)}）")
            lines.append("")
            lines.append("、" .join(f"`{name}`" for name in names))
            lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="工具 strict 适用性分级")
    parser.add_argument("--json", type=Path, help="JSON 报告落点")
    parser.add_argument("--md", type=Path, help="Markdown 报告落点")
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()
    report = build_report()
    if args.json:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    if args.md:
        args.md.parent.mkdir(parents=True, exist_ok=True)
        args.md.write_text(render_md(report), encoding="utf-8")
    if not args.quiet:
        print(
            f"[strict-tiers] 总数 {report['tool_count']} / 已达标 {report['strict_ready']} "
            f"({report['strict_ratio']:.1%}) / 零参 {len(report['tiers']['zero_param'])} / "
            f"可选≤2 {len(report['tiers']['optional_small'])} / "
            f"可选>2 {len(report['tiers']['optional_many'])} / "
            f"多动作 {len(report['tiers']['multi_action'])}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
