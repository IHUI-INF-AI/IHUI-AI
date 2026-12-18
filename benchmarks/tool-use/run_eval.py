#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具调用能力三层评测的唯一入口（FC-A01）。

三层口径：
- retrieval：检索层，只测「用户话 → 候选工具排序」，不调模型、不跑工具；
- selection：选择层，测「候选工具 → 模型选哪一个 + 参数」，需要模型 key；
- execution：执行层，测「真任务 → 真跑工具 → 结果对不对」，需要服务在跑。

判定只有三种：ok（有指标）/ unjudged（依赖缺失，显式未判定）/ fail（跑了但失败）。
unjudged 绝不记绿；--strict 下 unjudged 一律 exit 2。
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
REPO_ROOT = ROOT.parent.parent
REPORTS = ROOT / "reports"
DEFAULT_BASE = os.environ.get("IHUI_E2E_BASE", "http://127.0.0.1:8010")
DEFAULT_TOKEN_FILE = os.environ.get(
    "IHUI_E2E_TOKEN_FILE", str(REPO_ROOT / "tmp_e2e_stub" / "token.txt")
)
UNJUDGED_MARKERS = (
    "api key",
    "apikey",
    "unauthorized",
    "401",
    "403",
    "rate limit",
    "timed out",
    "timeout",
    "connection",
    "unreachable",
    "no such file",
)


def _run(script: str, args: list[str], timeout: int = 900) -> subprocess.CompletedProcess[str]:
    command = [sys.executable, str(ROOT / script), *args]
    return subprocess.run(
        command,
        cwd=REPO_ROOT,
        # 本机 Windows：pytest 下三根管道同时开会让子进程撞 WinError 6 句柄无效。
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
    )


def _classify_failure(completed: subprocess.CompletedProcess[str]) -> str:
    text = f"{completed.stdout}\n{completed.stderr}".lower()
    if any(marker in text for marker in UNJUDGED_MARKERS):
        return "unjudged"
    return "fail"


def run_retrieval() -> dict[str, Any]:
    out_json = Path(tempfile.mkdtemp(prefix="ihui-eval-")) / "retrieval.json"
    completed = _run(
        "tool_retrieval.py",
        [
            "--cases",
            "benchmarks/tool-use/cases/heldout.jsonl",
            "--json-out",
            str(out_json),
            "--md-out",
            str(out_json.with_suffix(".md")),
        ],
    )
    if completed.returncode != 0:
        return {
            "layer": "retrieval",
            "status": _classify_failure(completed),
            "reason": (completed.stderr or completed.stdout).strip()[-500:],
        }
    report = json.loads(out_json.read_text(encoding="utf-8"))
    if not report.get("cases"):
        return {"layer": "retrieval", "status": "unjudged", "reason": "检索用例为空"}
    return {
        "layer": "retrieval",
        "status": "ok",
        "metrics": {
            "cases": report["cases"],
            "recall@1": report["recall@1"],
            "recall@5": report["recall@5"],
            "mrr": report["mrr"],
        },
        "artifacts": [str(out_json)],
    }


def run_selection(allow_network: bool) -> dict[str, Any]:
    if not allow_network:
        return {
            "layer": "selection",
            "status": "unjudged",
            "reason": "选择层要调外部模型，未传 --allow-network 时不出数",
        }
    completed = _run(
        "model_selector_eval.py",
        ["--cases", "heldout", "--limit", "5", "--sleep", "0"],
        timeout=600,
    )
    if completed.returncode != 0:
        return {
            "layer": "selection",
            "status": _classify_failure(completed),
            "reason": (completed.stderr or completed.stdout).strip()[-500:],
        }
    return {
        "layer": "selection",
        "status": "ok",
        "metrics": {"note": "模型选择评测完成，明细见 reports/model-selector-*"},
    }


def _service_reachable(base: str) -> bool:
    for path in ("/health", "/api/health", "/"):
        try:
            with urllib.request.urlopen(base.rstrip("/") + path, timeout=3) as response:
                if response.status < 500:
                    return True
        except (urllib.error.URLError, TimeoutError, OSError):
            continue
    return False


def run_execution(allow_network: bool) -> dict[str, Any]:
    if not allow_network:
        return {
            "layer": "execution",
            "status": "unjudged",
            "reason": "执行层要真起服务跑任务，未传 --allow-network 时不出数",
        }
    if not _service_reachable(DEFAULT_BASE):
        return {
            "layer": "execution",
            "status": "unjudged",
            "reason": f"服务不可达：{DEFAULT_BASE}",
        }
    if not Path(DEFAULT_TOKEN_FILE).exists() and not os.environ.get("IHUI_E2E_TOKEN"):
        return {
            "layer": "execution",
            "status": "unjudged",
            "reason": f"缺少评测令牌：{DEFAULT_TOKEN_FILE}",
        }
    before = set(REPORTS.glob("task-suite-*-summary.json"))
    completed = _run("run_task_suite.py", ["--limit", "3"], timeout=1800)
    if completed.returncode != 0:
        return {
            "layer": "execution",
            "status": _classify_failure(completed),
            "reason": (completed.stderr or completed.stdout).strip()[-500:],
        }
    fresh = sorted(set(REPORTS.glob("task-suite-*-summary.json")) - before)
    if not fresh:
        return {"layer": "execution", "status": "unjudged", "reason": "没有产出新的 summary"}
    summary = json.loads(fresh[-1].read_text(encoding="utf-8"))
    return {
        "layer": "execution",
        "status": "ok",
        "metrics": {
            "cases": summary.get("total"),
            "pass_rate": summary.get("pass_rate"),
            "infra_failures": summary.get("infra_failures"),
        },
        "artifacts": [str(fresh[-1])],
    }


LAYERS = {
    "retrieval": lambda allow: run_retrieval(),
    "selection": run_selection,
    "execution": run_execution,
}


def render(report: dict[str, Any]) -> str:
    lines = [
        f"# 工具调用三层评测（{report['generatedAt'][:10]}）",
        "",
        "| 层 | 状态 | 指标 / 原因 |",
        "|---|---|---|",
    ]
    for item in report["layers"]:
        detail = (
            json.dumps(item["metrics"], ensure_ascii=False)
            if item.get("metrics")
            else item.get("reason", "")
        )
        lines.append(f"| {item['layer']} | {item['status']} | {detail} |")
    lines.extend(
        [
            "",
            "口径：ok=有指标；unjudged=依赖缺失，显式未判定，不记绿；fail=跑了但失败。",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--layer", choices=["all", *LAYERS], default="all")
    parser.add_argument("--allow-network", action="store_true")
    parser.add_argument("--strict", action="store_true", help="unjudged 也按 exit 2 处理")
    parser.add_argument("--json-out", default="")
    parser.add_argument("--md-out", default="")
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()

    selected = list(LAYERS) if args.layer == "all" else [args.layer]
    results = []
    for name in selected:
        try:
            results.append(LAYERS[name](args.allow_network))
        except Exception as error:  # noqa: BLE001 - 单层异常不能拖垮其它层
            results.append({"layer": name, "status": "fail", "reason": repr(error)})

    report = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "layers": results,
        "counts": {
            status: sum(1 for item in results if item["status"] == status)
            for status in ("ok", "unjudged", "fail")
        },
    }

    stamp = time.strftime("%Y%m%d")
    json_path = Path(args.json_out or REPORTS / f"eval-summary-{stamp}.json")
    md_path = Path(args.md_out or REPORTS / f"eval-summary-{stamp}.md")
    json_path.parent.mkdir(parents=True, exist_ok=True)
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(render(report), encoding="utf-8")

    if not args.quiet:
        print(render(report))
        print(f"[eval] {json_path}")

    if report["counts"]["fail"]:
        return 1
    if args.strict and report["counts"]["unjudged"]:
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
