#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""检索/选择评测集的静态校验（FC-A02 的守门）。

手写用例最容易出的两类错：工具名拼错（评测里永远召不回，看起来像检索差），
以及 id 重复（统计被同一道题灌水）。这里逐行查，并把「覆盖了注册表多少枚工具」
报出来——覆盖不到的工具就是评测盲区，不能拿总平均分掩盖。
"""

from __future__ import annotations

import argparse
import collections
import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
REPO_ROOT = ROOT.parent.parent
sys.path.insert(0, str(ROOT))

# 用例里写死的 Windows 绝对路径（夹具引用）。文件不存在 = 用例不可执行，
# 而分数看上去只是"模型没调对工具"——2026-12-07 的 task-office-docx-tables
# 就是这样被夹具坑掉的，所以静态校验必须把它挡在跑分之前。
WIN_PATH_RE = re.compile(r"[A-Za-z]:\\[^\s，。；、）“”]+")


def load_tools() -> list[str]:
    """工具清单只从生产工具面取（模型可见面），不在评测脚本里另存一份名单。"""
    sys.path.insert(0, str(REPO_ROOT / "apps" / "ai-service"))
    from app.services.mcp_server import mcp_server

    return [tool.name for tool in mcp_server.list_tools()]


def load_rows(paths: list[Path]) -> tuple[list[dict[str, Any]], list[str]]:
    rows: list[dict[str, Any]] = []
    errors: list[str] = []
    for path in paths:
        if not path.exists():
            errors.append(f"{path}: 文件不存在")
            continue
        for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as error:
                errors.append(f"{path}:{line_number}: JSON 非法（{error.msg}）")
                continue
            row["_source"] = f"{path.name}:{line_number}"
            rows.append(row)
    return rows, errors


def validate(rows: list[dict[str, Any]], known: set[str]) -> tuple[list[str], dict[str, Any]]:
    errors: list[str] = []
    seen: dict[str, str] = {}
    covered: set[str] = set()
    domains: collections.Counter[str] = collections.Counter()

    for row in rows:
        where = row.get("_source", "?")
        case_id = str(row.get("id") or "").strip()
        if not case_id:
            errors.append(f"{where}: 缺 id")
            continue
        if case_id in seen:
            errors.append(f"{where}: id 重复 {case_id}（先出现在 {seen[case_id]}）")
        seen[case_id] = where

        user = str(row.get("user") or row.get("goal") or "").strip()
        # 短问句是真实口吻（"截个图""按回车"都是用户会说的话），空串或单字才是缺陷，
        # 所以下限放到 3 而不是 6。
        if len(user) < 3:
            errors.append(f"{where}: user 太短（{user!r}）")

        # 执行层用例的 goal 允许写死夹具路径；路径不存在时用例只会产出假的"选错工具"，
        # 必须在跑之前点名。只读判据，不创建任何文件。
        for raw in WIN_PATH_RE.findall(user):
            candidate = Path(raw.rstrip("。，、）)\"'"))
            if not candidate.exists():
                errors.append(f"{where}: 引用的文件不存在（{raw}）")

        expected = row.get("expected_tools") or []
        if not expected:
            errors.append(f"{where}: expected_tools 为空")
        for name in expected:
            if name not in known:
                errors.append(f"{where}: expected_tools 里的 {name} 不在注册表")
            else:
                covered.add(name)

        for name in row.get("alternatives") or []:
            if name not in known:
                errors.append(f"{where}: alternatives 里的 {name} 不在注册表")
            if name in expected:
                errors.append(f"{where}: {name} 同时出现在 expected 与 alternatives")

        for name in row.get("forbidden_tools") or []:
            if name not in known:
                errors.append(f"{where}: forbidden_tools 里的 {name} 不在注册表")

        domains[str(row.get("domain") or "unknown")] += 1

    summary = {
        "cases": len(rows),
        "domains": dict(domains),
        "covered_tools": len(covered),
        "known_tools": len(known),
        "coverage": round(len(covered) / len(known), 4) if known else 0.0,
        "uncovered": sorted(known - covered),
    }
    return errors, summary


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cases", nargs="+", default=["benchmarks/tool-use/cases/heldout.jsonl"])
    parser.add_argument("--require-count", type=int, default=0)
    parser.add_argument("--json-out", default="")
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()

    paths = [Path(item) if Path(item).is_absolute() else REPO_ROOT / item for item in args.cases]
    rows, errors = load_rows(paths)
    known = set(load_tools())
    validate_errors, summary = validate(rows, known)
    errors.extend(validate_errors)

    if args.require_count and summary["cases"] < args.require_count:
        errors.append(f"用例数 {summary['cases']} 少于要求的 {args.require_count}")

    if args.json_out:
        Path(args.json_out).write_text(
            json.dumps({"summary": summary, "errors": errors}, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    if not args.quiet:
        print(f"用例 {summary['cases']} 条，覆盖 {summary['covered_tools']}/{summary['known_tools']} 枚工具"
              f"（{summary['coverage']:.1%}）")
        print(f"域分布：{json.dumps(summary['domains'], ensure_ascii=False)}")
        for error in errors:
            print(f"  ✗ {error}")

    if errors:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
