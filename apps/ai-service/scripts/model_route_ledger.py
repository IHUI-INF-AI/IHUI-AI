# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""零付费模型路由台账 CLI（2026-12-17 立）。

把 ``fc-bench/bfcl-data/`` 下已落盘的跑批结果 JSON 汇总成
「模型 × 任务类型 × 成功率」台账。只读本地文件：不发任何网络请求、
不调账号池、不产生费用（零付费红线）。

口径：
- 判定读数：可判数 graded>0，成功率 = passed / graded；
- 可判数为 0（含供给中止 aborted_due_to_supply）的读数记「未判定」，不填成功率；
- 每个（模型, 任务类型）取最具代表性读数：覆盖面 total 最大优先（全量压过子集），
  其次有判定读数优先，同覆盖面取判定里最新；
- 路由 = 模型名的渠道前缀：``workbuddy/…`` 走 WorkBuddy 免费号池，
  无前缀的（glm-5.4 等）走 admin 账号池默认渠道；``--all`` 列全部历史读数。

用法:
  python scripts/model_route_ledger.py            # Markdown 台账（stdout）
  python scripts/model_route_ledger.py --json     # JSON
  python scripts/model_route_ledger.py --all      # 全部历史读数（不去重）
  python scripts/model_route_ledger.py --dir <结果目录> [--out <文件>]
"""

from __future__ import annotations

import argparse
import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parents[1]
DEFAULT_RESULTS_DIR = REPO_ROOT / "fc-bench" / "bfcl-data"

TASK_FULL200 = "bfcl-v4-multi-turn-200"
TASK_SINGLE_FULL = "bfcl-v4-single-turn-3641"
TASK_PRODUCT = "product-regression-50"
TASK_PRODUCT_NIGHTLY = "product-regression-50-nightly"


@dataclass
class LedgerRow:
    model: str
    route: str
    task: str
    passed: int
    total: int
    graded: int
    skipped: int
    aborted: bool
    status: str          # 判定 / 未判定
    rate: float | None   # passed / graded；未判定为 None
    file: str
    mtime: float


def _route_of(model: str) -> str:
    return model.split("/", 1)[0] if "/" in model else "admin-pool"


def _task_of_name(name: str, data: dict[str, Any]) -> str:
    bench = data.get("bench")
    if bench:
        suite = data.get("suite")
        return f"{bench}/{suite}" if suite else str(bench)
    low = name.lower()
    if "full200" in low:
        return TASK_FULL200
    if "nightly" in low:
        return TASK_PRODUCT_NIGHTLY
    return TASK_PRODUCT


def _row(
    model: str,
    task: str,
    passed: int,
    total: int,
    graded: int,
    skipped: int,
    aborted: bool,
    file: str,
    mtime: float,
) -> LedgerRow:
    graded = max(0, graded)
    status = "判定" if graded > 0 else "未判定"
    rate = round(passed / graded, 4) if graded > 0 else None
    return LedgerRow(
        model=model,
        route=_route_of(model),
        task=task,
        passed=passed,
        total=total,
        graded=graded,
        skipped=skipped,
        aborted=aborted,
        status=status,
        rate=rate,
        file=file,
        mtime=mtime,
    )


def parse_result(path: Path, data: Any) -> LedgerRow | None:
    """把一份结果 JSON 归一化成台账行；不认识的形态返回 None。"""
    if not isinstance(data, dict):
        return None
    try:
        mtime = path.stat().st_mtime
    except OSError:
        mtime = 0.0
    # ① BFCL v4 multi-turn 200 合并件
    if "fullItemPass" in data and "items" in data:
        model = str(data.get("model") or "unknown")
        total = int(data.get("items") or 0)
        passed = int(data.get("fullItemPass") or 0)
        return _row(model, TASK_FULL200, passed, total, total, 0, False, path.name, mtime)
    # ①b BFCL v4 single-turn 13 类全量合并件（total/valid/infra）
    if data.get("bench") == "bfcl-v4-single-turn-full" and "total" in data and "valid" in data:
        model = str(data.get("model") or "unknown")
        total = int(data.get("total") or 0)
        passed = int(data.get("valid") or 0)
        infra = max(0, int(data.get("infra") or 0))
        graded = max(0, total - infra)
        return _row(
            model, TASK_SINGLE_FULL, passed, total, graded, infra, False,
            path.name, mtime,
        )
    # ② Agentic 套件（bench/suite）
    if "total_cases" in data and ("accuracy" in data or "passed" in data):
        model = str(data.get("model") or data.get("provider") or "unknown")
        total = int(data.get("total_cases") or 0)
        passed = int(data.get("passed") or 0)
        graded = int(data.get("executed") or total)
        skipped = max(0, total - graded)
        aborted = bool(data.get("aborted_due_to_supply"))
        return _row(
            model, _task_of_name(path.name, data), passed, total, graded, skipped,
            aborted, path.name, mtime,
        )
    # ③ 产品金标 / 夜间重复（passed/total/graded）
    if "passed" in data and "total" in data:
        model = str(data.get("model") or "unknown")
        total = int(data.get("total") or 0)
        passed = int(data.get("passed") or 0)
        skipped = int(data.get("skipped_count") or 0)
        graded = int(data.get("graded") or max(0, total - skipped))
        aborted = bool(data.get("aborted_due_to_supply"))
        return _row(
            model, _task_of_name(path.name, data), passed, total, graded, skipped,
            aborted, path.name, mtime,
        )
    return None


def load_rows(results_dir: str | Path = DEFAULT_RESULTS_DIR) -> list[LedgerRow]:
    rows: list[LedgerRow] = []
    for path in sorted(Path(results_dir).glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        row = parse_result(path, data)
        if row is not None:
            rows.append(row)
    return rows


def summarize(rows: list[LedgerRow]) -> list[LedgerRow]:
    """每个（模型, 任务类型）取最具代表性的一份读数。

    代表性排序：覆盖面 total 最大（全量优先于子集）→ 有判定读数优先 →
    判定里 mtime 最新。
    """
    groups: dict[tuple[str, str], list[LedgerRow]] = {}
    for r in rows:
        groups.setdefault((r.model, r.task), []).append(r)
    picked: list[LedgerRow] = []
    for group in groups.values():
        max_total = max(r.total for r in group)
        full = [r for r in group if r.total == max_total]
        judged = [r for r in full if r.status == "判定"]
        pool = judged or full
        picked.append(max(pool, key=lambda r: (r.mtime, r.graded)))
    return sorted(picked, key=lambda r: (r.model, r.task))


def _pct(rate: float | None) -> str:
    return "—" if rate is None else f"{rate * 100:.1f}%"


def render_markdown(rows: list[LedgerRow]) -> str:
    lines = [
        "| 模型 | 路由 | 任务类型 | 通过/可判 | 成功率 | 状态 | 来源 |",
        "|---|---|---|---|---|---|---|",
    ]
    for r in rows:
        note = r.status if not r.aborted else f"{r.status}(供给中止)"
        lines.append(
            f"| {r.model} | {r.route} | {r.task} | {r.passed}/{r.graded} | "
            f"{_pct(r.rate)} | {note} | {r.file} |"
        )
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="零付费模型路由台账（只读本地结果文件）")
    ap.add_argument("--dir", default=str(DEFAULT_RESULTS_DIR), help="结果 JSON 目录")
    ap.add_argument("--json", action="store_true", help="输出 JSON")
    ap.add_argument("--all", action="store_true", help="全部历史读数（不做每模型×任务去重）")
    ap.add_argument("--out", default="", help="把台账写入文件（不传则只打 stdout）")
    args = ap.parse_args(argv)

    rows = load_rows(args.dir)
    picked = sorted(rows, key=lambda r: (r.model, r.task, r.mtime)) if args.all else summarize(rows)

    if args.json:
        text = json.dumps([asdict(r) for r in picked], ensure_ascii=False, indent=2) + "\n"
    else:
        text = render_markdown(picked)

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text, encoding="utf-8")
        print(f"written: {out} rows={len(picked)}")
    else:
        print(text, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())