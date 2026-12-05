# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""能力体检单一入口：一次跑完台账读数、结构一致性、接线探针交叉表。

不新增任何判据 —— 每条结论的真相源仍是它原来的地方：
- 台账条目与默认值：``app/core/capability_matrix.py``
- 放量分类（pending / in_rollout / held）：``bench.capability_rollout.build_plan``
- 接线形态（WIRED-FN / INLINE / SETTINGS / GHOST-FN / MISSING）：
  ``bench.probe_capability_wiring.collect``

本模块只做编排与结论聚合，让「体检」从一堆各跑各的脚本变成一条命令。
GHOST-FN 不算缺陷：它是探针给出的**分类**（有开关无调用点），是否合理由台账的
``hold-*`` 理由回答；只有 MISSING（代码里找不到 env 的读取点）才是真问题。

用法::

    python -m bench.capability_health             # 人读
    python -m bench.capability_health --json      # 机读

退出码：0 healthy / 1 drift / 2 undetermined。
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from dataclasses import asdict
from typing import Any

if __package__ in (None, ""):
    sys.path.insert(0, __file__.rsplit("bench", 1)[0])

from app.core.capability_matrix import DISPOSITIONS, get_capability_matrix
from bench.capability_rollout import build_plan
from bench.probe_capability_wiring import collect as probe_collect

HEALTHY = "healthy"
DRIFT = "drift"
UNDETERMINED = "undetermined"


def structure_checks(
    rows: list[dict[str, Any]], held_keys: set[str]
) -> list[dict[str, Any]]:
    """结构一致性四条。判据不在这里 —— 这里只把「两边应当相等」的等式写出来。"""
    matrix_keys = {str(r.get("key") or "") for r in rows}
    off_keys = {
        str(r.get("key") or "")
        for r in rows
        if str(r.get("default") or "").strip().lower() == "false"
    }
    disp_keys = set(DISPOSITIONS)
    return [
        {
            "id": "H1",
            "what": "档位表的每个 key 都在主表里",
            "extra": sorted(disp_keys - matrix_keys),
        },
        {
            "id": "H2",
            "what": "档位表只登记默认关的条目",
            "extra": sorted(disp_keys - off_keys),
        },
        {
            "id": "H3",
            "what": "held 的每个 key 都有档位",
            "extra": sorted(held_keys - disp_keys),
        },
        {
            "id": "H4",
            "what": "held 集合与档位表集合相等",
            "extra": sorted(held_keys ^ disp_keys),
        },
    ]


def run_health() -> dict[str, Any]:
    rows = get_capability_matrix()
    pending, in_rollout, held = build_plan(rows)
    held_keys = {str(h.get("key") or "") for h in held}

    checks = structure_checks(rows, held_keys)
    failed = [c for c in checks if c["extra"]]

    try:
        probe = probe_collect(scope="all")
    except Exception as e:  # noqa: BLE001 - 探针跑不动 = 未判定，不冒充 healthy
        return {
            "verdict": UNDETERMINED,
            "reason": f"接线探针无法执行: {e}",
            "total": len(rows),
            "pending": len(pending),
            "in_rollout": len(in_rollout),
            "held": len(held),
            "dispositions": len(DISPOSITIONS),
            "structure": checks,
        }

    verdicts = Counter(p.verdict for p in probe)
    rows_by_key = {str(r.get("key") or ""): r for r in rows}
    missing = [asdict(p) for p in probe if p.verdict == "MISSING"]
    ghosts = [
        {
            "key": p.key,
            "disposition": p.disposition,
            # default 只取布尔意义上的字面量：`0` 在 tool_budget_* 这类取值型
            # 旋钮里表示「不限制」，不是「能力已开」，不能拿它判假放量。
            "default": str(rows_by_key.get(p.key, {}).get("default") or "").strip().lower(),
            "reason": DISPOSITIONS.get(p.key, ("", ""))[1][:120],
        }
        for p in probe
        if p.verdict == "GHOST-FN"
    ]
    # 假放量:default 明确写着 true/on/yes/1 却判 GHOST-FN —— 开关说开着,代码里
    # 没人读它。第二十五批的 MCP_OFFICE_TOOLS_ENABLED 就是这一型(台账说已放量,
    # 代码默认仍是 false)。这一档此前完全在射程外,是本模块最要紧的判据。
    TRUE_LITERALS = {"true", "on", "yes", "1"}
    fake_rollouts = [g for g in ghosts if g["default"] in TRUE_LITERALS]
    ghosts_held = [g for g in ghosts if g["default"] not in TRUE_LITERALS]

    if failed or missing or fake_rollouts:
        verdict = DRIFT
    else:
        verdict = HEALTHY

    return {
        "verdict": verdict,
        "total": len(rows),
        "pending": len(pending),
        "in_rollout": len(in_rollout),
        "held": len(held),
        "dispositions": len(DISPOSITIONS),
        "by_disposition": dict(Counter(DISPOSITIONS[k][0] for k in held_keys if k in DISPOSITIONS)),
        "structure": checks,
        "failed_checks": [c["id"] for c in failed],
        "probe_total": len(probe),
        "probe_verdicts": dict(verdicts),
        "missing": missing,
        "ghost_fn": ghosts_held,
        "fake_rollouts": fake_rollouts,
    }


def render_text(report: dict[str, Any]) -> str:
    lines = [f"能力体检: {report['verdict'].upper()}", ""]
    if report["verdict"] == UNDETERMINED:
        lines.append(f"  原因: {report.get('reason')}")
        return "\n".join(lines)

    lines.append(
        f"  台账 {report['total']} 条 / 待放量 {report['pending']} / 灰度中 "
        f"{report['in_rollout']} / 已定档 {report['held']} / 档位表 {report['dispositions']} 条"
    )
    lines.append(f"  档位分布: {report['by_disposition']}")
    lines.append("")
    lines.append("  结构一致性:")
    for c in report["structure"]:
        mark = "✅" if not c["extra"] else "❌"
        detail = "" if not c["extra"] else f"  ← {c['extra']}"
        lines.append(f"    {mark} {c['id']} {c['what']}{detail}")
    lines.append("")
    lines.append(f"  接线探针 {report['probe_total']} 条: {report['probe_verdicts']}")
    if report["missing"]:
        lines.append(f"  ❌ MISSING {len(report['missing'])} 条(代码里找不到 env 读取点):")
        for m in report["missing"]:
            lines.append(f"      {m['key']} ({m['env']})")
    if report.get("fake_rollouts"):
        lines.append(
            f"  ❌ 假放量 {len(report['fake_rollouts'])} 条"
            "(默认已开却无人读 env —— 台账说开了,代码里没这回事):"
        )
        for f in report["fake_rollouts"]:
            lines.append(f"      {f['key']}  理由: {f['reason']}")
    if report["ghost_fn"]:
        lines.append(f"  ℹ GHOST-FN {len(report['ghost_fn'])} 条(默认关且有档位理由):")
        for g in report["ghost_fn"]:
            lines.append(f"      {g['key']} [{g['disposition']}] {g['reason']}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="能力体检单一入口")
    ap.add_argument("--json", action="store_true", help="输出 JSON")
    args = ap.parse_args(argv)

    report = run_health()
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        print(render_text(report))

    return {HEALTHY: 0, DRIFT: 1}.get(report["verdict"], 2)


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
