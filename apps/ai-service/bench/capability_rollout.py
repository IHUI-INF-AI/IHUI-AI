# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""能力放量计划：把「默认关」的 71 条台账变成可执行的灰度顺序。

这不是又一个台账——台账的单一真相源仍是 ``app/core/capability_matrix.py``。
本模块只做三件事：

1. 读出默认关且当前未开启的条目；
2. 按 ``owner_module`` / ``env`` 关键词**建议**影响面与风险档（明确标注是建议，
   要 owner 复核，不当判据用）；
3. 输出「低风险 → 中风险 → 高风险」的放量顺序，同档按影响面成组，避免一次
   把主循环、压缩、沙箱同时打开导致故障归因不了。

纪律：只读台账，不改任何默认值；``--json`` 供自动化，默认 Markdown 供人读。
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from typing import Any

SURFACE_RULES: tuple[tuple[str, str], ...] = (
    ("compact", "上下文与长任务"),
    ("context", "上下文与长任务"),
    ("token", "上下文与长任务"),
    ("memory", "记忆"),
    ("tool", "工具执行与沙箱"),
    ("sandbox", "工具执行与沙箱"),
    ("toolhost", "工具执行与沙箱"),
    ("approval", "工具执行与沙箱"),
    ("voice", "感知"),
    ("vision", "感知"),
    ("ocr", "感知"),
    ("stt", "感知"),
    ("router", "推理大脑"),
    ("model", "推理大脑"),
    ("provider", "推理大脑"),
)

HIGH_RISK_MARKERS = ("sandbox", "approval", "auth", "security", "permission", "delete")
MID_RISK_MARKERS = ("compaction", "memory", "context", "token", "checkpoint")

RISK_ORDER = {"低": 0, "中": 1, "高": 2}


@dataclass(frozen=True)
class RolloutItem:
    key: str
    env: str
    category: str
    owner_module: str
    reason: str
    surface: str
    risk: str

    def to_dict(self) -> dict[str, str]:
        return {
            "key": self.key,
            "env": self.env,
            "category": self.category,
            "owner_module": self.owner_module,
            "reason": self.reason,
            "surface": self.surface,
            "risk": self.risk,
        }


def classify_surface(entry: dict[str, Any]) -> str:
    """按 env/key/owner_module 关键词建议影响面；没命中就归「通用」。"""
    haystack = " ".join(
        str(entry.get(field) or "") for field in ("env", "key", "owner_module")
    ).lower()
    for marker, surface in SURFACE_RULES:
        if marker in haystack:
            return surface
    return "通用"


def classify_risk(entry: dict[str, Any]) -> str:
    """建议风险档：越接近权限/沙箱/删除越高；纯上下文优化居中；其余为低。"""
    haystack = " ".join(
        str(entry.get(field) or "") for field in ("env", "key", "owner_module")
    ).lower()
    if any(marker in haystack for marker in HIGH_RISK_MARKERS):
        return "高"
    if any(marker in haystack for marker in MID_RISK_MARKERS):
        return "中"
    return "低"


def is_default_off(entry: dict[str, Any]) -> bool:
    return str(entry.get("default", "")).strip().lower() == "false"


def is_currently_on(entry: dict[str, Any]) -> bool:
    return str(entry.get("current", "")).strip().lower() in {"1", "true", "yes", "on"}


def build_plan(
    rows: list[dict[str, Any]],
) -> tuple[list[RolloutItem], list[dict[str, Any]], list[dict[str, Any]]]:
    """返回（待放量项，灰度中项，已定档不待放量项）。

    「默认关」有两种含义：待还的欠账（rollout）与有理由的终态（hold-*）。
    台账用 ``disposition`` 字段区分，缺省视为 rollout。

    判定顺序（2026-12-05 第二十五批修正）：``disposition`` 优先于 ``current``。
    已定档为终态的能力**不存在放量这件事** —— 它当前是 true 只说明部署方显式
    开启了它（如 checkin_cron_enabled），不是「灰度中等放量」的欠账。反过来把
    终态算进 in_rollout，会让清单永远清不零，也会把「有理由的默认关」说成欠账。
    """
    from app.core.capability_matrix import DISPOSITION_ROLLOUT

    pending: list[RolloutItem] = []
    in_rollout: list[dict[str, Any]] = []
    held: list[dict[str, Any]] = []
    for row in rows:
        if not is_default_off(row):
            continue
        if str(row.get("disposition") or DISPOSITION_ROLLOUT) != DISPOSITION_ROLLOUT:
            held.append(row)
            continue
        if is_currently_on(row):
            in_rollout.append(row)
            continue
        pending.append(
            RolloutItem(
                key=str(row.get("key") or ""),
                env=str(row.get("env") or ""),
                category=str(row.get("category") or ""),
                owner_module=str(row.get("owner_module") or ""),
                reason=str(row.get("reason_if_off") or ""),
                surface=classify_surface(row),
                risk=classify_risk(row),
            )
        )
    pending.sort(key=lambda item: (RISK_ORDER[item.risk], item.surface, item.key))
    return pending, in_rollout, held


def render_markdown(
    pending: list[RolloutItem],
    in_rollout: list[dict[str, Any]],
    held: list[dict[str, Any]],
    total: int,
) -> str:
    lines = [
        "# 能力放量计划",
        "",
        "## 口径",
        "",
        f"- 台账共 {total} 条；待放量 {len(pending)} 条；灰度中（默认关但当前已开）{len(in_rollout)} 条；"
        f"已定档不待放量 {len(held)} 条。",
        "- 「默认关」分两种：待还的欠账（rollout）与有理由的终态（hold-*）。"
        "只有前者进待放量清单，后者逐条在台账 `disposition_reason` 里写明理由。",
        "- 影响面与风险档是**按 env/key/owner_module 关键词给的建议**，不是判据，需 owner 复核。",
        "- 顺序：低风险 → 中风险 → 高风险；同档按影响面成组，一次只放一组，便于归因。",
        "",
        "## 待放量",
        "",
        "| 顺序 | 风险 | 影响面 | key | env | 默认关的原因 |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for index, item in enumerate(pending, start=1):
        lines.append(
            f"| {index} | {item.risk} | {item.surface} | `{item.key}` | `{item.env}` | {item.reason} |"
        )
    lines.append("")
    if held:
        lines.extend(
            [
                "## 已定档不待放量",
                "",
                "| 档位 | key | env | 理由 |",
                "| --- | --- | --- | --- |",
            ]
        )
        for row in sorted(held, key=lambda r: (str(r.get("disposition")), str(r.get("key")))):
            lines.append(
                f"| {row.get('disposition')} | `{row.get('key')}` | `{row.get('env')}` | "
                f"{row.get('disposition_reason') or ''} |"
            )
        lines.append("")
    if in_rollout:
        lines.extend(["## 灰度中", ""])
        for row in in_rollout:
            lines.append(
                f"- `{row.get('key')}`（{row.get('env')}）：当前 {row.get('current')}，"
                f"owner {row.get('owner_module')}"
            )
        lines.append("")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="按风险与影响面生成能力放量顺序")
    parser.add_argument("--json", action="store_true", help="输出 JSON 而不是 Markdown")
    parser.add_argument("--out", type=str, default=None, help="写入文件（默认 stdout）")
    args = parser.parse_args(argv)

    try:
        from app.core.capability_matrix import get_capability_matrix
    except Exception as exc:  # noqa: BLE001 - 取不到台账 ⇒ 未判定，不造计划
        print(f"读取能力台账失败，判未判定：{exc}", file=sys.stderr)
        return 2

    rows = get_capability_matrix()
    pending, in_rollout, held = build_plan(rows)
    if args.json:
        payload = json.dumps(
            {
                "total": len(rows),
                "pending": [item.to_dict() for item in pending],
                "in_rollout": in_rollout,
                "held": [
                    {
                        "key": row.get("key"),
                        "env": row.get("env"),
                        "disposition": row.get("disposition"),
                        "reason": row.get("disposition_reason"),
                    }
                    for row in held
                ],
            },
            ensure_ascii=False,
            indent=2,
        )
    else:
        payload = render_markdown(pending, in_rollout, held, len(rows))

    if args.out:
        from pathlib import Path

        Path(args.out).write_text(payload, encoding="utf-8")
        print(f"已写入 {args.out}")
    else:
        print(payload)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
