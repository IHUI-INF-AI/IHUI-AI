# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""记忆质量离线评测入口（2026-12-09 立）。

背景：`memory_quality_eval.py` 早已写好五维评测（写入一致性 / 召回率 / 精度 /
变更正确性 / 噪声鲁棒性），但全仓没有一个调用方——造好没装车。本入口把它接成
一条可重复执行、可进日报的证据链：

    python scripts/evals/run_memory_quality.py
    python scripts/evals/run_memory_quality.py --min 0.6

零依赖、零模型调用、零费用：内置内存存储 + 词袋伪向量，结果可重复。
退出码：0 五维齐全且（若给 --min）达标；2 有维度缺失（未判定，不冒充通过）；
1 综合分低于给定下限。
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "apps" / "ai-service"))

from app.services.memory_quality_eval import run_offline  # noqa: E402

EXPECTED_DIMENSIONS = (
    "write_consistency",
    "recall_at_k",
    "precision_at_k",
    "mutation_correct",
    "noise_robustness",
)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="记忆质量离线评测")
    parser.add_argument("--out", default=None, help="输出目录（默认 docs/engineering/evals）")
    parser.add_argument("--min", type=float, default=None, help="综合分下限，低于则 exit 1")
    args = parser.parse_args(argv)

    report = asyncio.run(run_offline())
    data = report.as_dict()
    data["generated_at"] = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")

    names = [dim["name"] for dim in data["dimensions"]]
    missing = [name for name in EXPECTED_DIMENSIONS if name not in names]

    out_dir = Path(args.out) if args.out else REPO_ROOT / "docs" / "engineering" / "evals"
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y-%m-%d")
    (out_dir / f"memory-quality-{stamp}.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (out_dir / f"memory-quality-{stamp}.md").write_text(
        report.summary() + "\n", encoding="utf-8"
    )

    print(report.summary())
    if missing:
        print(f"[memory-quality] 未判定：缺维度 {missing}")
        return 2
    if args.min is not None and float(data["overall"]) < args.min:
        print(f"[memory-quality] 综合分 {data['overall']} 低于下限 {args.min}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
