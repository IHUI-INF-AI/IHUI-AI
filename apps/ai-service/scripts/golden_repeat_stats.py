# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""golden 50 条多次重复的稳定性统计(P0-2,2026-12-17)。

为什么需要:单次跑批把「模型偶发抽风」和「产品真缺陷」混在一起 —— 同一用例
跑三次,3/3 才算稳;1/3 或 2/3 标记为 flaky(抽风,要看但不该立刻当回归);
0/3 才是稳定失败。判分仍由 run_function_call_golden.py 单源负责,这里只做
汇总,不重算任何判据。

口径(李总要求):同模型同题 3 次重复,汇总报**中位数 / 极差 / p95**;
对外只引用**中位数**(均值会被一次极端低分拉偏,不作为对外读数)。

用法:
  python scripts/golden_repeat_stats.py --inputs r1.json r2.json r3.json \
      [--json-out stats.json] [--md-out stats.md]
"""

from __future__ import annotations

import argparse
import json
import math
import statistics
import sys
from typing import Any


def _case_map(report: dict[str, Any]) -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    for item in report.get("results") or []:
        cid = str(item.get("id") or "")
        if cid:
            out[cid] = item
    return out


def _report_pass_rate(report: dict[str, Any]) -> float | None:
    """单份报告的通过率(不把 skipped 计入分母)。"""
    graded = [
        it for it in (report.get("results") or []) if not it.get("skipped")
    ]
    if not graded:
        return None
    passed = sum(1 for it in graded if it.get("ok") is True)
    return round(passed / len(graded), 4)


def _p95(values: list[float]) -> float:
    """nearest-rank 百分位:排序后取第 ceil(0.95*n) 个(小样本也确定可复现)。"""
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = max(0, min(len(ordered) - 1, math.ceil(0.95 * len(ordered)) - 1))
    return ordered[idx]


def _moment_stats(rates: list[float]) -> dict[str, Any]:
    if not rates:
        return {
            "run_pass_rates": [],
            "median_pass_rate": None,
            "range_pass_rate": None,
            "p95_pass_rate": None,
        }
    ordered = sorted(rates)
    return {
        "run_pass_rates": rates,
        "median_pass_rate": round(statistics.median(rates), 4),
        "range_pass_rate": round(ordered[-1] - ordered[0], 4),
        "p95_pass_rate": round(_p95(rates), 4),
    }


def aggregate(reports: list[dict[str, Any]]) -> dict[str, Any]:
    """把同一套用例的 N 份 runner 报告聚合成逐用例稳定性表。"""
    if not reports:
        return {"runs": 0, "cases": [], "summary": {}}
    maps = [_case_map(rep) for rep in reports]
    all_ids: list[str] = []
    for m in maps:
        for cid in m:
            if cid not in all_ids:
                all_ids.append(cid)
    all_ids.sort()

    cases: list[dict[str, Any]] = []
    skipped: list[str] = []
    flaky: list[str] = []
    stable_pass: list[str] = []
    always_fail: list[str] = []
    total_passes = 0
    total_runs = 0
    for cid in all_ids:
        rows = [m.get(cid) for m in maps]
        present = [r for r in rows if r is not None]
        if present and all(r.get("skipped") for r in present):
            skipped.append(cid)
            cases.append(
                {
                    "id": cid,
                    "runs": 0,
                    "passes": 0,
                    "pass_rate": None,
                    "status": "skipped",
                }
            )
            continue
        graded = [r for r in present if not r.get("skipped")]
        runs = len(graded)
        passes = sum(1 for r in graded if r.get("ok") is True)
        total_passes += passes
        total_runs += runs
        if passes == runs and runs > 0:
            status = "stable_pass"
            stable_pass.append(cid)
        elif passes == 0:
            status = "fail"
            always_fail.append(cid)
        else:
            status = "flaky"
            flaky.append(cid)
        cases.append(
            {
                "id": cid,
                "runs": runs,
                "passes": passes,
                "pass_rate": round(passes / runs, 4) if runs else None,
                "status": status,
            }
        )

    graded_cases = len(all_ids) - len(skipped)
    moments = _moment_stats(
        [r for r in (_report_pass_rate(rep) for rep in reports) if r is not None]
    )
    summary = {
        "reports": len(reports),
        "cases_total": len(all_ids),
        "cases_graded": graded_cases,
        "cases_skipped": len(skipped),
        "mean_pass_rate": round(total_passes / total_runs, 4) if total_runs else None,
        "strict_pass_cases": len(stable_pass),
        "strict_pass_rate": round(len(stable_pass) / graded_cases, 4)
        if graded_cases
        else None,
        "flaky_cases": len(flaky),
        "always_fail_cases": len(always_fail),
        "flaky_ids": flaky,
        "always_fail_ids": always_fail,
        "skipped_ids": skipped,
        **moments,
    }
    return {"runs": len(reports), "cases": cases, "summary": summary}


def render_markdown(stats: dict[str, Any]) -> str:
    s = stats.get("summary") or {}
    lines: list[str] = []
    if not s:
        return "无报告。\n"
    lines.append(
        f"- 对外读数(中位数):通过率 {(s.get('median_pass_rate') or 0) * 100:.1f}%"
        f"(极差 {(s.get('range_pass_rate') or 0) * 100:.1f} 个百分点,"
        f"p95 {(s.get('p95_pass_rate') or 0) * 100:.1f}%,"
        f"各次 {[round(x * 100, 1) for x in (s.get('run_pass_rates') or [])]});"
        f"平均 {(s.get('mean_pass_rate') or 0) * 100:.1f}%(仅参考,不对外引用)。"
    )
    lines.append(
        f"- 报告 {s['reports']} 份;用例 {s['cases_total']} 条(可判 {s['cases_graded']},"
        f"跳过 {s['cases_skipped']});"
        f"三次全稳 {s['strict_pass_cases']}/{s['cases_graded']}"
        f"({(s['strict_pass_rate'] or 0) * 100:.1f}%);"
        f"波动 flaky {s['flaky_cases']} 条;稳定失败 {s['always_fail_cases']} 条。"
    )
    if s["flaky_ids"]:
        lines.append(f"- 波动用例:{', '.join(s['flaky_ids'])}")
    if s["always_fail_ids"]:
        lines.append(f"- 稳定失败用例:{', '.join(s['always_fail_ids'])}")
    lines.append("")
    lines.append("| 用例 | 通过/有效次数 | 通过率 | 判定 |")
    lines.append("|---|---:|---:|---|")
    label = {"stable_pass": "稳定通过", "flaky": "波动", "fail": "稳定失败", "skipped": "跳过"}
    for c in stats.get("cases") or []:
        if c["status"] == "skipped":
            continue
        if c["status"] == "stable_pass":
            continue
        lines.append(
            f"| {c['id']} | {c['passes']}/{c['runs']} | "
            f"{(c['pass_rate'] or 0) * 100:.0f}% | {label.get(c['status'], c['status'])} |"
        )
    if len(lines) and lines[-1].startswith("| 用例"):
        lines.append("| (全部用例稳定通过,无失败/波动项) | — | — | — |")
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="golden 多次重复稳定性统计")
    ap.add_argument("--inputs", nargs="+", required=True, help="同一套用例的多份 runner 报告 JSON")
    ap.add_argument("--json-out", default="")
    ap.add_argument("--md-out", default="")
    ns = ap.parse_args(argv)
    reports: list[dict[str, Any]] = []
    for p in ns.inputs:
        with open(p, "r", encoding="utf-8") as f:
            reports.append(json.load(f))
    stats = aggregate(reports)
    md = render_markdown(stats)
    if ns.json_out:
        with open(ns.json_out, "w", encoding="utf-8") as f:
            json.dump(stats, f, ensure_ascii=False, indent=2)
    if ns.md_out:
        with open(ns.md_out, "w", encoding="utf-8") as f:
            f.write(md)
    if hasattr(sys.stdout, "buffer"):
        sys.stdout.buffer.write(md.encode("utf-8"))
    else:
        sys.stdout.write(md)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
