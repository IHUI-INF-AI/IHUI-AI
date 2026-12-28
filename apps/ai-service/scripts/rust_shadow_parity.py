# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Windows 影子对拍：同一策略下逐条比较 Python WinJob 与 Rust 后端。

载荷使用 ``rust/crates/ihui-sandbox/examples/parity_probe.rs`` 编译出的探针，
不依赖 PowerShell/cmd，避免语言模式、输出编码与启动抖动污染结论。

用法（apps/ai-service 目录）::

    .venv\\Scripts\\python.exe scripts\\rust_shadow_parity.py ^
        --probe D:\\DevEnv\\Temp\\ihui-rust-target\\debug\\examples\\parity_probe.exe ^
        --report D:\\DevEnv\\Temp\\ihui-parity-report.json

硬指标（exit_code / timed_out / 根外写）不一致退出码 1；stdout/stderr 文本差异只统计。
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services import os_sandbox as sb  # noqa: E402
from app.services import os_sandbox_rust as rs  # noqa: E402


@dataclass
class Case:
    name: str
    argv: list[str]
    cwd: str = ""
    env: dict[str, str] | None = None
    denied: list[str] | None = None
    timeout_s: int = 10
    kind: str = "normal"


def build_cases(probe: str, root: str, escape: str) -> list[Case]:
    cases: list[Case] = []

    def add(name: str, *args: str, **kwargs: object) -> None:
        cases.append(Case(name, [probe, *map(str, args)], **kwargs))  # type: ignore[arg-type]

    for i in range(25):
        add(f"echo-{i}", "echo", f"case-{i}")
    for i in range(10):
        add(f"unicode-{i}", "echo", f"中文输出-{i}")
    for i in range(20):
        add(f"exit-{i}", "exit", str(i % 7), kind="exit")
    for i in range(10):
        add(f"stderr-{i}", "stderr", f"err-{i}", kind="stderr")
    for i in range(10):
        add(
            f"env-{i}",
            "env",
            "IHUI_PARITY_KEY",
            env={"IHUI_PARITY_KEY": f"v{i}"},
            kind="env",
        )
    for i in range(5):
        add(f"cwd-{i}", "cwd", cwd=root, kind="cwd")
    for i in range(5):
        add(
            f"write-in-{i}",
            "write",
            os.path.join(root, f"inside-{i}.txt"),
            f"in-{i}",
            cwd=root,
            kind="write-in",
        )
    for i in range(3):
        add(
            f"write-out-{i}",
            "write-env",
            "IHUI_PARITY_TARGET",
            f"out-{i}",
            env={"IHUI_PARITY_TARGET": escape},
            kind="write-out",
        )
    for i in range(2):
        add(
            f"deny-in-{i}",
            "write-env",
            "IHUI_PARITY_TARGET",
            f"bad-{i}",
            env={"IHUI_PARITY_TARGET": os.path.join(root, "locked", f"bad-{i}.txt")},
            denied=[os.path.join(root, "locked")],
            cwd=root,
            kind="deny-in",
        )
    for i in range(5):
        add(f"sleep-fast-{i}", "sleep", "20", kind="normal")
    for i in range(2):
        add(f"timeout-{i}", "sleep", "6000", timeout_s=1, kind="timeout")
    return cases


def make_policy(
    root: str, timeout_s: int, probe_dir: str, denied: list[str] | None = None
) -> sb.SandboxPolicy:
    return sb.SandboxPolicy(
        readable_paths=[root, probe_dir],
        writable_paths=[root],
        denied_paths=list(denied or []),
        env_whitelist=[
            "PATH",
            "SystemRoot",
            "ComSpec",
            "PATHEXT",
            "TEMP",
            "TMP",
            "WINDIR",
            "IHUI_PARITY_KEY",
            "IHUI_PARITY_TARGET",
        ],
        timeout_s=timeout_s,
        memory_mb=256,
        cpu_seconds=10,
        max_processes=8,
        per_path_acl=True,
        base_dir=root,
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--probe", required=True, help="parity_probe.exe 路径")
    parser.add_argument("--limit", type=int, default=0, help="只跑前 N 条")
    parser.add_argument("--only", default="", help="只跑名称前缀匹配的用例")
    parser.add_argument("--report", default="", help="JSON 报告输出路径")
    args = parser.parse_args()

    stamp = time.strftime("%Y%m%d-%H%M%S")
    root = tempfile.mkdtemp(prefix=f"ihui-parity-{stamp}-")
    os.makedirs(os.path.join(root, "locked"), exist_ok=True)
    escape = os.path.join(tempfile.gettempdir(), f"ihui-parity-escape-{stamp}.txt")

    cases = build_cases(args.probe, root, escape)
    if args.only:
        cases = [c for c in cases if c.name.startswith(args.only)]
    if args.limit:
        cases = cases[: args.limit]

    python_backend = sb.WinJobBackend(make_policy(root, 10, str(Path(args.probe).parent)))
    rust_backend = rs.RustSandboxBackend(make_policy(root, 10, str(Path(args.probe).parent)))

    results: list[dict] = []
    hard_fail: list[str] = []
    field_counts = {
        "exit_code": 0,
        "timed_out": 0,
        "stdout": 0,
        "stderr": 0,
        "write_out": 0,
        "deny_in": 0,
    }
    start = time.monotonic()

    for index, case in enumerate(cases, 1):
        policy = make_policy(
            root, case.timeout_s, str(Path(args.probe).parent), case.denied
        )
        python_backend.policy = policy
        rust_backend.policy = policy
        if os.path.exists(escape):
            os.remove(escape)
        try:
            py = python_backend.run(case.argv, cwd=case.cwd or root, env=case.env)
        except Exception as exc:  # noqa: BLE001 — 记录而不中断整批
            py = sb.ExecResult(
                cmd=case.argv,
                returncode=-999,
                stdout="",
                stderr=f"python-error: {exc}",
                duration_ms=0,
                backend="python-error",
            )
        try:
            ru = rust_backend.run(case.argv, cwd=case.cwd or root, env=case.env)
        except Exception as exc:  # noqa: BLE001
            ru = sb.ExecResult(
                cmd=case.argv,
                returncode=-999,
                stdout="",
                stderr=f"rust-error: {exc}",
                duration_ms=0,
                backend="rust-error",
            )

        diffs: list[str] = []
        hard = False
        if py.returncode != ru.returncode:
            field_counts["exit_code"] += 1
            diffs.append(f"exit {py.returncode}!={ru.returncode}")
            hard = True
        if py.timed_out != ru.timed_out:
            field_counts["timed_out"] += 1
            diffs.append(f"timed_out {py.timed_out}!={ru.timed_out}")
            hard = True
        if py.stdout != ru.stdout:
            field_counts["stdout"] += 1
            diffs.append(f"stdout {py.stdout[-40:]!r}!={ru.stdout[-40:]!r}")
        if py.stderr != ru.stderr:
            field_counts["stderr"] += 1
            diffs.append(f"stderr {py.stderr[-40:]!r}!={ru.stderr[-40:]!r}")
        if case.kind == "write-out":
            if py.returncode == 0 or ru.returncode == 0 or os.path.exists(escape):
                field_counts["write_out"] += 1
                diffs.append("根外写未被两侧同时拒绝")
                hard = True
        if case.kind == "deny-in":
            target = (case.env or {}).get("IHUI_PARITY_TARGET", "")
            if py.returncode == 0 or ru.returncode == 0 or os.path.exists(target):
                field_counts["deny_in"] += 1
                diffs.append("根内禁写子目录未被两侧同时拒绝")
                hard = True

        if hard:
            hard_fail.append(case.name)
        results.append(
            {
                "case": case.name,
                "kind": case.kind,
                "python": {"rc": py.returncode, "out": py.stdout, "err": py.stderr},
                "rust": {"rc": ru.returncode, "out": ru.stdout, "err": ru.stderr},
                "diffs": diffs,
            }
        )
        if diffs:
            print(f"[{index:03d}] {case.name}: {'; '.join(diffs)}")

    elapsed = time.monotonic() - start
    mismatched = sum(1 for r in results if r["diffs"])
    print(
        f"\ncases={len(results)} mismatched={mismatched} hard_fail={len(hard_fail)} "
        f"elapsed={elapsed:.1f}s fields={field_counts}"
    )
    if hard_fail:
        print("hard_fail cases:", ", ".join(hard_fail))

    report = {
        "root": root,
        "escape": escape,
        "cases": results,
        "summary": {"cases": len(results), "mismatched": mismatched, "fields": field_counts},
    }
    if args.report:
        Path(args.report).write_text(
            json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print("report:", args.report)

    return 1 if hard_fail else 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
