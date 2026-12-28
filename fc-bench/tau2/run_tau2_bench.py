# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""τ²-bench（tau2-bench）官方评测的零成本包装器。

做什么
------
1. 调用 Sierra 官方 tau2-bench 源码里的 `tau2 run --benchmark text`（不复制、不改写
   上游任何代码，只通过环境变量注入零成本网关和判分模型补丁）；
2. 把 agent、用户模拟器、通信判官、自然语言断言判官全部切到本机零成本账号池
   网关上的同一个模型（默认 `deepseek-v4.1-flash`：账号池规则「豆包免费通道优先、
   WorkBuddy 兜底」）；不要用 `trae/*` 路由——实测它会把 system 提示当普通文本且
   上游自带 ~16.7k token 的编程助手提示，对 τ²-bench 无效；
3. 跑完用官方 `export_submission` 重新汇总分数（不自己复算分），落一份精简
   `summary-<name>.json`，字段与官方 BenchmarkSummary 对齐。

为什么判分模型要打补丁
----------------------
tau2 官方把自然语言断言判分模型写死成 `gpt-5.4-mini-2026-03-17`（付费 OpenAI）。
零付费红线要求换成本机账号池模型，所以通过 PYTHONPATH 注入同目录 `sitecustomize.py`
（官方 CLI 及其 worker 子进程都会自动加载）。

口径差异（必须在报告里写清）
--------------------------
- 官方榜单：用户模拟器 gpt-5.5、通信判官 gpt-5.5、NL 断言判官 gpt-5.4-mini；
- 本包装器：四个角色全部是账号池同一个模型。分数只用于「同一把尺子下的内部
  基线与改进对照」，不能当成官方榜单同口径分数。

用法示例
--------
python fc-bench/tau2/run_tau2_bench.py \
  --tau2-src C:/IHUI-AI/.DevEnv/Temp/tau2-bench-src \
  --out C:/IHUI-AI/.DevEnv/Temp/tau2-runs/en-150 \
  --domains airline,retail,telecom --languages en --max-concurrency 2
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_MODEL = "deepseek-v4.1-flash"
DEFAULT_GATEWAY = "http://127.0.0.1:18816/v1"
DEFAULT_KEY = "sk-local"
LLM_ARGS = '{"temperature": 0}'


def build_cli_args(args: argparse.Namespace) -> list[str]:
    """拼出官方 tau2 CLI 参数（纯函数，便于单测）。"""
    model = f"openai/{args.model}"
    judge = json.dumps(
        {"model": model, "model_args": {"temperature": 0}}, separators=(",", ":")
    )
    cmd = [
        "run",
        "--benchmark",
        "text",
        "--agent-llm",
        model,
        "--agent-llm-args",
        LLM_ARGS,
        "--user-llm",
        model,
        "--user-llm-args",
        LLM_ARGS,
        "--communicate-judge",
        judge,
        "--max-concurrency",
        str(args.max_concurrency),
        "--save-to",
        str(Path(args.out).resolve()),
        "--auto-resume",
    ]
    for lang in [x.strip() for x in args.languages.split(",") if x.strip()]:
        cmd += ["--language", lang]
    for domain in [x.strip() for x in args.domains.split(",") if x.strip()]:
        cmd += ["--domain", domain]
    if args.num_tasks > 0:
        cmd += ["--num-tasks", str(args.num_tasks)]
    if args.task_ids:
        ids = [x.strip() for x in args.task_ids.split(",") if x.strip()]
        if ids:
            cmd += ["--task-ids"] + ids
    if args.workers is not None:
        cmd += ["--workers", str(args.workers)]
    if args.dry_run:
        cmd.append("--dry-run")
    return cmd


def build_env(args: argparse.Namespace) -> dict[str, str]:
    """构造子进程环境：网关地址/密钥 + 零成本判分模型补丁开关。"""
    env = dict(os.environ)
    env["OPENAI_API_BASE"] = args.base_url
    env["OPENAI_API_KEY"] = args.api_key
    if args.extra_llm_env:
        for kv in args.extra_llm_env.split(";"):
            if "=" in kv:
                k, v = kv.split("=", 1)
                env[k.strip()] = v.strip()
    old_path = env.get("PYTHONPATH", "")
    env["PYTHONPATH"] = str(HERE) + (os.pathsep + old_path if old_path else "")
    env["IHUI_TAU2_NL_JUDGE_MODEL"] = f"openai/{args.model}"
    env["IHUI_TAU2_NL_JUDGE_ARGS"] = LLM_ARGS
    if getattr(args, "agent_guardrails", False):
        from agent_guardrails import (
            AGENT_GUARDRAILS,
            AIRLINE_GUARDRAILS,
            RETAIL_GUARDRAILS,
            TELECOM_GUARDRAILS,
        )

        env["IHUI_TAU2_AGENT_GUIDE"] = AGENT_GUARDRAILS
        env["IHUI_TAU2_AGENT_GUIDE_AIRLINE"] = AIRLINE_GUARDRAILS
        env["IHUI_TAU2_AGENT_GUIDE_RETAIL"] = RETAIL_GUARDRAILS
        env["IHUI_TAU2_AGENT_GUIDE_TELECOM"] = TELECOM_GUARDRAILS
    else:
        for key in (
            "IHUI_TAU2_AGENT_GUIDE",
            "IHUI_TAU2_AGENT_GUIDE_AIRLINE",
            "IHUI_TAU2_AGENT_GUIDE_RETAIL",
            "IHUI_TAU2_AGENT_GUIDE_TELECOM",
        ):
            env.pop(key, None)
    if getattr(args, "transfer_retry", False):
        env["IHUI_TAU2_TRANSFER_RETRY"] = "1"
    else:
        env.pop("IHUI_TAU2_TRANSFER_RETRY", None)
    if getattr(args, "response_recovery", False):
        env["IHUI_TAU2_RESPONSE_RECOVERY"] = "1"
    else:
        env.pop("IHUI_TAU2_RESPONSE_RECOVERY", None)
    if getattr(args, "confirm_retry", False):
        env["IHUI_TAU2_CONFIRM_RETRY"] = "1"
    else:
        env.pop("IHUI_TAU2_CONFIRM_RETRY", None)
    return env


def tau2_bin(tau2_src: Path) -> Path:
    """定位 tau2 虚拟环境里的官方 CLI 可执行文件。"""
    scripts = tau2_src / ".venv" / "Scripts"
    posix = tau2_src / ".venv" / "bin"
    for cand in (scripts / "tau2.exe", scripts / "tau2", posix / "tau2"):
        if cand.exists():
            return cand
    raise FileNotFoundError(
        f"未找到 tau2 CLI：请先在 {tau2_src} 里执行 uv sync 安装文本版依赖"
    )


def tau2_python(tau2_src: Path) -> Path:
    scripts = tau2_src / ".venv" / "Scripts"
    posix = tau2_src / ".venv" / "bin"
    for cand in (scripts / "python.exe", posix / "python"):
        if cand.exists():
            return cand
    raise FileNotFoundError(f"未找到 tau2 虚拟环境解释器：{tau2_src}/.venv")


_SUMMARY_SNIPPET = r"""
import json, sys
from pathlib import Path
from tau2.metrics.benchmark import export_submission
from tau2.runner.presets import load_frame

out = Path(sys.argv[1])
frame = load_frame("text")
sub = export_submission(out, frame)

def cov(x):
    return {
        "score": x.score,
        "observed_score": x.observed_score,
        "complete": x.complete,
        "expected_trials": x.expected_trials,
        "scored_trials": x.scored_trials,
        "error_trials": x.error_trials,
        "unscored_trials": x.unscored_trials,
        "missing_trials": x.missing_trials,
    }

summary = sub.requested or sub.summary
payload = {
    "kind": "tau2-summary-v1",
    "benchmark": "tau2-bench text-v1 (en official frozen subsets)",
    "complete": summary.complete,
    "score": summary.score,
    "observed_score": summary.observed_score,
    "expected_trials": summary.expected_trials,
    "scored_trials": summary.scored_trials,
    "error_trials": summary.error_trials,
    "unscored_trials": summary.unscored_trials,
    "missing_trials": summary.missing_trials,
    "by_language": {k: cov(v) for k, v in summary.by_language.items()},
    "by_domain": {k: cov(v) for k, v in summary.by_domain.items()},
    "cells": [
        {
            "language": c.language,
            "domain": c.domain,
            "score": c.score,
            "observed_score": c.observed_score,
            "complete": c.complete,
            "expected_trials": c.expected_trials,
            "scored_trials": c.scored_trials,
            "error_trials": c.error_trials,
        }
        for c in summary.cells
    ],
    "trials": [
        {
            "language": t.language,
            "domain": t.domain,
            "task_id": t.canonical_task_id,
            "trial": t.trial,
            "status": t.status.value if hasattr(t.status, "value") else str(t.status),
            "reward": t.reward,
        }
        for t in sub.trials
    ],
}
print(json.dumps(payload, ensure_ascii=False))
"""


def summarize(tau2_src: Path, out: Path, summary_path: Path | None) -> dict | None:
    """调用官方 export_submission 汇总已落盘结果。"""
    py = tau2_python(tau2_src)
    proc = subprocess.run(
        [str(py), "-c", _SUMMARY_SNIPPET, str(out)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode != 0:
        print(proc.stdout[-2000:], file=sys.stderr)
        print(proc.stderr[-2000:], file=sys.stderr)
        return None
    line = [ln for ln in proc.stdout.splitlines() if ln.strip().startswith("{")]
    if not line:
        print("官方汇总未输出 JSON", file=sys.stderr)
        return None
    data = json.loads(line[-1])
    if summary_path is not None:
        summary_path.parent.mkdir(parents=True, exist_ok=True)
        summary_path.write_text(
            json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
        )
    return data


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="τ²-bench 官方评测零成本包装器")
    p.add_argument(
        "--tau2-src",
        default=os.environ.get("IHUI_TAU2_SRC", ""),
        help="tau2-bench 源码检出目录（含 .venv）",
    )
    p.add_argument("--out", required=True, help="结果输出目录（传给 --save-to）")
    p.add_argument("--model", default=DEFAULT_MODEL, help="账号池模型名")
    p.add_argument(
        "--base-url",
        default=os.environ.get("IHUI_TAU2_BASE_URL", DEFAULT_GATEWAY),
        help="OpenAI 兼容网关地址",
    )
    p.add_argument(
        "--api-key", default=os.environ.get("IHUI_TAU2_API_KEY", DEFAULT_KEY)
    )
    p.add_argument("--domains", default="airline,retail,telecom")
    p.add_argument("--languages", default="en")
    p.add_argument("--num-tasks", type=int, default=0, help="每域取前 N 题；0=全部")
    p.add_argument("--task-ids", default="", help="逗号分隔的指定任务 ID（小样本对照用）")
    p.add_argument("--max-concurrency", type=int, default=2)
    p.add_argument("--workers", type=int, default=None)
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--no-run", action="store_true", help="只汇总已有结果，不启动评测")
    p.add_argument(
        "--summary-json",
        default="",
        help="汇总 JSON 落点；缺省为 <out>/summary.json",
    )
    p.add_argument("--extra-llm-env", default="", help="附加 env，k=v;k2=v2")
    p.add_argument(
        "--agent-guardrails",
        action="store_true",
        help="给被测 agent 的 system prompt 追加通用执行守护规则（同尺对照用，默认关闭）",
    )
    p.add_argument(
        "--transfer-retry",
        action="store_true",
        help="助手准备转人工时先复核政策并尝试可做步骤（agent 侧编排，默认关闭）",
    )
    p.add_argument(
        "--response-recovery",
        action="store_true",
        help="助手空回复或切到中文时重试一次（agent 侧可靠性兜底，默认关闭）",
    )
    p.add_argument(
        "--confirm-retry",
        action="store_true",
        help="助手只请用户确认/回答 yes 且未调工具时，带执行复核提示重生成一次（默认关闭）",
    )
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if not args.tau2_src:
        print("缺少 --tau2-src（或 IHUI_TAU2_SRC）", file=sys.stderr)
        return 2
    tau2_src = Path(args.tau2_src).resolve()
    out = Path(args.out).resolve()
    summary_path = (
        Path(args.summary_json).resolve() if args.summary_json else out / "summary.json"
    )
    if not args.no_run:
        cmd = [str(tau2_bin(tau2_src))] + build_cli_args(args)
        env = build_env(args)
        print("[tau2] " + " ".join(cmd), flush=True)
        code = subprocess.run(cmd, env=env, cwd=str(tau2_src)).returncode
        if code != 0:
            print(f"[tau2] 官方 CLI 退出码 {code}", file=sys.stderr)
            # 即使有部分结果也尝试汇总
    if args.dry_run:
        return 0
    data = summarize(tau2_src, out, summary_path)
    if data is None:
        return 2
    print(
        f"[tau2] complete={data['complete']} score={data['score']} "
        f"observed={data['observed_score']} "
        f"scored={data['scored_trials']}/{data['expected_trials']} "
        f"error={data['error_trials']} -> {summary_path}"
    )
    for dom, cov in data.get("by_domain", {}).items():
        print(f"  {dom}: {cov['score'] if cov['score'] is not None else cov['observed_score']} "
              f"({cov['scored_trials']}/{cov['expected_trials']} scored)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
