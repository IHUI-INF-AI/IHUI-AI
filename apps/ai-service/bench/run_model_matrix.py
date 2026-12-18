# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""多模型质量矩阵执行器（CLI 薄壳）。

用法（与 run_bench 同一入口形态）::

    cd apps/ai-service
    .venv/Scripts/python.exe -m bench.run_model_matrix \
        --models agnes/agnes-3.0-flash,gemini/gemini-3.8-flash \
        --limit 9 --report bench_model_matrix.md

纪律：
- 模型必须显式给出（或 IHUI_BENCH_MODELS），不默认跑全目录 —— 免付费红线。
- 未配凭据 / 全部任务异常 ⇒ 该模型判「未判定」，退出码 2，不写 0 分。
- 每个模型独立工作目录，任务副本互不覆盖。
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from typing import Any

from .model_matrix import (
    ModelSummary,
    judge_exit,
    pick_routing,
    render_markdown,
    summarize_model,
)
from .run_bench import _load_tasks, _run_all, resolve_tasks_path


def parse_models(raw: str | None) -> list[str]:
    """逗号/空白分隔，去重保序；空 ⇒ 空列表（由 main 判参数错误）。"""
    if not raw:
        return []
    seen: set[str] = set()
    models: list[str] = []
    for token in re.split(r"[\s,]+", raw.strip()):
        if token and token not in seen:
            seen.add(token)
            models.append(token)
    return models


def safe_slug(model: str, used: set[str]) -> str:
    """模型名 → 目录名。只留安全字符，重名加序号，绝不带路径分隔符。"""
    base = re.sub(r"[^A-Za-z0-9._-]+", "_", model).strip("._-")[:48] or "model"
    slug = base
    index = 2
    while slug in used:
        slug = f"{base}-{index}"
        index += 1
    used.add(slug)
    return slug


def _write_reports(
    summaries: list[ModelSummary],
    routing: dict[str, str],
    report_path: Path,
) -> dict[str, Any]:
    report_path.parent.mkdir(parents=True, exist_ok=True)
    payload: dict[str, Any] = {
        "models": [item.to_dict() for item in summaries],
        "routing": routing,
        "scored": sum(1 for item in summaries if item.scored),
        "unjudged": sum(1 for item in summaries if not item.scored),
    }
    report_path.write_text(render_markdown(summaries, routing), encoding="utf-8")
    report_path.with_suffix(".json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return payload


async def run_matrix(
    tasks: list[dict[str, Any]],
    models: list[str],
    base_workdir: Path,
    *,
    dry_run: bool = False,
) -> list[ModelSummary]:
    summaries: list[ModelSummary] = []
    used: set[str] = set()
    for index, model in enumerate(models, start=1):
        slug = safe_slug(model, used)
        workdir = base_workdir / slug
        print(
            f"[{index}/{len(models)}] model={model} tasks={len(tasks)} workdir={workdir}",
            flush=True,
        )
        if dry_run:
            continue
        workdir.mkdir(parents=True, exist_ok=True)
        try:
            results = await _run_all(tasks, "loop_v2", workdir, model=model)
        except Exception as exc:  # noqa: BLE001 - 单模型环境级异常不应中断整轮矩阵
            summaries.append(
                ModelSummary(
                    model=model,
                    total=0,
                    passed=0,
                    errors=0,
                    tokens=0,
                    duration_ms=0.0,
                    verdict="unjudged",
                    reason=f"执行器异常: {exc}",
                )
            )
            print(f"  未判定: 执行器异常 {exc}", flush=True)
            continue
        summary = summarize_model(model, results)
        summaries.append(summary)
        mark = "有分数" if summary.scored else "未判定"
        print(
            f"  {mark}: {summary.passed}/{summary.total} "
            f"({summary.pass_rate:.1%}) tokens={summary.tokens} "
            f"duration={summary.duration_ms:.0f}ms",
            flush=True,
        )
        if not summary.scored:
            print(f"  原因: {summary.reason}", flush=True)
    return summaries


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="同一任务集跑多个模型通道，产出质量矩阵")
    parser.add_argument(
        "--models",
        type=str,
        default=os.environ.get("IHUI_BENCH_MODELS"),
        help="逗号分隔的模型通道（如 agnes/agnes-3.0-flash,gemini/gemini-3.8-flash）",
    )
    parser.add_argument("--limit", type=int, default=None, help="只跑前 N 个任务")
    parser.add_argument("--category", type=str, default=None, help="按 category 过滤")
    parser.add_argument("--tasks-file", type=str, default=None, help="任务集路径（默认 tasks_v1.json）")
    parser.add_argument("--report", type=str, default="bench_model_matrix.md", help="报告输出路径")
    parser.add_argument("--workdir", type=str, default=None, help="临时目录根")
    parser.add_argument(
        "--min-pass-rate",
        type=float,
        default=None,
        help="任一有分数模型低于该通过率时退出码 1（0.0~1.0）",
    )
    parser.add_argument("--dry-run", action="store_true", help="只打印执行计划，不调模型")
    args = parser.parse_args(argv)

    models = parse_models(args.models)
    if not models:
        print(
            "必须用 --models 显式给出模型通道（或设置 IHUI_BENCH_MODELS）；"
            "不默认跑全目录，避免产生未授权开销。",
            file=sys.stderr,
            flush=True,
        )
        return 2

    tasks = _load_tasks(resolve_tasks_path(args.tasks_file))
    if args.category:
        tasks = [task for task in tasks if task.get("category") == args.category]
    if args.limit is not None:
        tasks = tasks[: max(0, args.limit)]
    if not tasks:
        print("没有匹配的任务，判未判定。", file=sys.stderr, flush=True)
        return 2

    base_workdir = (
        Path(args.workdir) if args.workdir else Path(tempfile.mkdtemp(prefix="ihui_model_matrix_"))
    )
    base_workdir.mkdir(parents=True, exist_ok=True)

    print(
        f"模型质量矩阵: models={len(models)} tasks={len(tasks)} workdir={base_workdir}",
        flush=True,
    )
    summaries = asyncio.run(run_matrix(tasks, models, base_workdir, dry_run=args.dry_run))

    if args.dry_run:
        print("dry-run 结束：未调用任何模型，不产出分数。", flush=True)
        return 0

    routing = pick_routing(summaries)
    payload = _write_reports(summaries, routing, Path(args.report))
    print(
        f"完成: 有分数 {payload['scored']} / 未判定 {payload['unjudged']}；"
        f"报告 {args.report}（同名 .json）",
        flush=True,
    )
    if routing.get("overall"):
        print(f"总体最优: {routing['overall']}", flush=True)
    for category in sorted(name for name in routing if name != "overall"):
        print(f"  {category}: {routing[category]}", flush=True)

    code = judge_exit(summaries, args.min_pass_rate)
    if code == 2:
        print("没有任何模型拿到有效分数：判未判定（exit 2），不写 0 分结论。", file=sys.stderr, flush=True)
    elif code == 1:
        print("有模型低于 --min-pass-rate 门槛（exit 1）。", file=sys.stderr, flush=True)
    return code


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
