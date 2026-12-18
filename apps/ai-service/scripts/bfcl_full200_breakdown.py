# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""BFCL v4 full-200 结果分项表(P0-3)。

背景:200 条合并结果里已有 itemPass 134/200、turns 600/734 两个总数,但"错在哪"
没有拆开 —— 不知道是漏调、多调、错参还是顺序问题,就没法排改进优先级。
本脚本只读既有合并结果 JSON(不改判分),把每条失败用例的失败轮次按
「调用序列 vs 标准答案」拆成可排队的机制类目,并给出按 API/按轮次深度的分项。

用法:
  python scripts/bfcl_full200_breakdown.py \
      --input C:/IHUI-AI/fc-bench/bfcl-data/agentloop-bfcl-full200-glm54-merged-20261214-merged.json \
      [--json-out result.json] [--md-out table.md]
"""

from __future__ import annotations

import argparse
import collections
import json
import sys
from typing import Any

MECH_LABELS = {
    "extra_call": "多调(调用器按标准答案没有的动作)",
    "missing_call": "漏调(标准答案要求但没调)",
    "missing_and_extra": "漏调且多调(该做的没做/做错了别的)",
    "args_diff": "调用序列同名但参数值不同",
    "order_or_dup": "调用名集合相同但顺序/重复次数不同",
    "identical_calls": "调用与标准答案完全一致却仍失败(判分/状态口径差)",
}


def call_name(call_str: str) -> str:
    """从 `tool(a=1, b=2)` 这样的调用字符串里取工具名。"""
    return str(call_str).split("(", 1)[0].strip()


def classify_failure(call_strings: list[str], truth: list[str]) -> str:
    """把一条失败轮次归类到 MECH_LABELS 的键。"""
    cs = [call_name(x) for x in call_strings or []]
    tr = [call_name(x) for x in truth or []]
    if cs == tr:
        if list(call_strings or []) == list(truth or []):
            return "identical_calls"
        return "args_diff"
    missing = [x for x in tr if x not in cs]
    extra = [x for x in cs if x not in tr]
    if missing and not extra:
        return "missing_call"
    if extra and not missing:
        return "extra_call"
    if missing and extra:
        return "missing_and_extra"
    return "order_or_dup"


def state_api_of(error_message: str) -> str:
    """从 BFCL 检查器错误文案里取「哪个 API 的状态不符」。"""
    text = str(error_message or "")
    if "Model instance for " in text:
        tail = text.split("Model instance for ", 1)[1]
        return tail.split(" does not", 1)[0].strip()
    return "unknown"


def summarize(data: dict[str, Any]) -> dict[str, Any]:
    """输入合并结果 JSON(含 results 列表),输出分项统计。"""
    results = data.get("results") or []
    total = len(results)
    passed = sum(1 for r in results if r.get("full"))
    total_turns = sum(int(r.get("turns") or 0) for r in results)
    executed_turns = sum(len(r.get("rounds") or []) for r in results)
    passed_turns = sum(
        1 for r in results for rd in (r.get("rounds") or []) if rd.get("ok")
    )

    # 1) 失败机制:按轮次逐条归类(state / exec 分开计数)
    mech: collections.Counter[str] = collections.Counter()
    mech_by_kind: dict[str, collections.Counter[str]] = {
        "state": collections.Counter(),
        "exec": collections.Counter(),
    }
    api_state: collections.Counter[str] = collections.Counter()
    failed_items = 0
    failed_turns = 0
    for r in results:
        if r.get("full"):
            continue
        failed_items += 1
        for rd in r.get("rounds") or []:
            if rd.get("ok"):
                continue
            failed_turns += 1
            checker = rd.get("checker") or {}
            etype = str(checker.get("error_type") or "")
            kind = "state" if "instance_state" in etype else "exec"
            if kind == "state":
                api_state[state_api_of(checker.get("error_message") or "")] += 1
            key = classify_failure(rd.get("callStrings") or [], rd.get("truth") or [])
            mech[key] += 1
            mech_by_kind[kind][key] += 1

    # 2) 按用例轮次深度
    depth: dict[int, dict[str, int]] = {}
    for r in results:
        t = int(r.get("turns") or 0)
        slot = depth.setdefault(t, {"total": 0, "passed": 0})
        slot["total"] += 1
        if r.get("full"):
            slot["passed"] += 1

    # 3) 按失败用例涉及的 API 类
    class_fail: collections.Counter[str] = collections.Counter()
    class_total: collections.Counter[str] = collections.Counter()
    for r in results:
        for cls in r.get("classes") or []:
            class_total[cls] += 1
            if not r.get("full"):
                class_fail[cls] += 1

    # 4) 按题型:标准答案里有没有「一轮多调用(并行)」
    shape: dict[str, dict[str, int]] = {}
    for r in results:
        multi = any(len(rd.get("truth") or []) > 1 for rd in r.get("rounds") or [])
        label = "multi_call" if multi else "single_call"
        slot = shape.setdefault(label, {"total": 0, "passed": 0})
        slot["total"] += 1
        if r.get("full"):
            slot["passed"] += 1

    return {
        "model": data.get("model"),
        "total_items": total,
        "passed_items": passed,
        "item_accuracy": round(passed / total, 4) if total else None,
        "failed_items": failed_items,
        # planned=计划轮次(失败即止后未执行的后续轮次也计入分母,同合并文件 totalTurns 口径)
        "planned_turns": total_turns,
        "executed_turns": executed_turns,
        "passed_turns": passed_turns,
        "failed_turns": failed_turns,
        "turn_accuracy": round(passed_turns / total_turns, 4)
        if total_turns
        else None,
        "executed_turn_accuracy": round(passed_turns / executed_turns, 4)
        if executed_turns
        else None,
        "mechanism": dict(mech.most_common()),
        "mechanism_by_kind": {
            k: dict(v.most_common()) for k, v in mech_by_kind.items()
        },
        "state_api": dict(api_state.most_common()),
        "by_depth": {str(k): depth[k] for k in sorted(depth)},
        "by_call_shape": shape,
        "by_class": {
            cls: {
                "total": class_total[cls],
                "passed": class_total[cls] - class_fail[cls],
                "failed": class_fail[cls],
                "pass_rate": round(
                    (class_total[cls] - class_fail[cls]) / class_total[cls], 4
                ),
            }
            for cls in sorted(
                class_total,
                key=lambda c: (
                    (class_total[c] - class_fail[c]) / class_total[c],
                    -class_total[c],
                ),
            )
        },
    }


def render_markdown(summary: dict[str, Any]) -> str:
    """把 summarize() 结果渲染成报告里可直接粘贴的 Markdown 表格。"""
    s = summary
    lines: list[str] = []
    lines.append(
        f"- 用例通过:{s['passed_items']}/{s['total_items']}"
        f"({(s['item_accuracy'] or 0) * 100:.1f}%)"
        f";失败 {s['failed_items']} 条 / 失败轮次 {s['failed_turns']} 个"
        f";已执行 {s['executed_turns']} 轮中通过 {s['passed_turns']} 轮"
        f"({(s['executed_turn_accuracy'] or 0) * 100:.2f}%)"
        f";按计划 {s['planned_turns']} 轮口径 {(s['turn_accuracy'] or 0) * 100:.2f}%"
        "(失败即止,未执行的后续轮次计入分母)。"
    )
    lines.append("")
    lines.append("| 失败机制 | 次数 | 占失败轮次 |")
    lines.append("|---|---:|---:|")
    ft = s["failed_turns"] or 1
    for key, cnt in s["mechanism"].items():
        label = MECH_LABELS.get(key, key)
        lines.append(f"| {label} | {cnt} | {cnt / ft * 100:.1f}% |")
    lines.append("")
    lines.append("| 判定类型 | 各机制拆解 |")
    lines.append("|---|---|")
    kind_label = {"state": "终态不符(instance_state_mismatch)", "exec": "执行结果不符(execution_response_mismatch)"}
    for kind in ("state", "exec"):
        parts = "、".join(
            f"{MECH_LABELS.get(k, k)} {v}"
            for k, v in (s["mechanism_by_kind"].get(kind) or {}).items()
        ) or "无"
        lines.append(f"| {kind_label[kind]} | {parts} |")
    lines.append("")
    if s["state_api"]:
        lines.append("| 终态不符的 API | 次数 |")
        lines.append("|---|---:|")
        for api, cnt in s["state_api"].items():
            lines.append(f"| {api} | {cnt} |")
        lines.append("")
    lines.append("| 用例轮次数 | 总数 | 通过 | 通过率 |")
    lines.append("|---:|---:|---:|---:|")
    for depth, slot in s["by_depth"].items():
        rate = slot["passed"] / slot["total"] * 100 if slot["total"] else 0.0
        lines.append(f"| {depth} | {slot['total']} | {slot['passed']} | {rate:.0f}% |")
    if s.get("by_call_shape"):
        lines.append("")
        shape_label = {"single_call": "单调用轮", "multi_call": "多调用并行轮"}
        lines.append("| 题型 | 总数 | 通过 | 通过率 |")
        lines.append("|---|---:|---:|---:|")
        for key, slot in s["by_call_shape"].items():
            rate = slot["passed"] / slot["total"] * 100 if slot["total"] else 0.0
            lines.append(
                f"| {shape_label.get(key, key)} | {slot['total']} | {slot['passed']} | {rate:.0f}% |"
            )
    if s.get("by_class"):
        lines.append("")
        lines.append("| API 类(弱→强) | 用例数 | 通过 | 失败 | 通过率 |")
        lines.append("|---|---:|---:|---:|---:|")
        for cls, slot in s["by_class"].items():
            lines.append(
                f"| {cls} | {slot['total']} | {slot['passed']} | {slot['failed']} | "
                f"{slot['pass_rate'] * 100:.0f}% |"
            )
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="BFCL v4 full-200 分项表")
    ap.add_argument(
        "--input",
        default=r"C:\IHUI-AI\fc-bench\bfcl-data\agentloop-bfcl-full200-glm54-merged-20261214-merged.json",
    )
    ap.add_argument("--json-out", default="")
    ap.add_argument("--md-out", default="")
    ns = ap.parse_args(argv)
    with open(ns.input, "r", encoding="utf-8") as f:
        data = json.load(f)
    summary = summarize(data)
    md = render_markdown(summary)
    if ns.json_out:
        with open(ns.json_out, "w", encoding="utf-8") as f:
            json.dump(summary, f, ensure_ascii=False, indent=2)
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
