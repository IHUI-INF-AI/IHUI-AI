# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Rust 沙箱后端适配器（影子期）。

把 ``SandboxPolicy`` 翻译成 Rust 侧 JSON 契约，调用 ``ihui-sandboxd`` 执行；
开关读取 ``IHUI_OS_SANDBOX_BACKEND``：

- ``rust``：Rust 后端接管执行（Python 后端不跑）。
- ``rust_shadow``：先跑 Python 后端（生产结果不变），再跑 Rust 后端并逐项比对，
  差异只记日志、不改返回，用于灰度取证。

当前只支持 Linux：Rust 契约里的 ``readable_paths/writable_paths/denied_paths/
env_whitelist`` 与 ``SandboxPolicy`` 一一对应；Windows 版缺 env 白名单与 deny 表达，
在补齐前一律明确拒绝（``CapabilityMissingError``），不做“看起来接了其实没生效”的假接线。
"""

from __future__ import annotations

import json
import logging
import os
import posixpath
import subprocess
import sys
import time
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.services.os_sandbox import (
    CapabilityMissingError,
    ExecResult,
    SandboxError,
    SandboxPolicy,
    get_default_backend,
)

logger = logging.getLogger(__name__)

BACKEND_RUST_LINUX = "rust_linux_landlock"

#: 默认单流输出上限（与 Rust crate 的 DEFAULT_OUTPUT_LIMIT 一致）。
DEFAULT_OUTPUT_LIMIT = 256 * 1024

_ENV_BIN = "IHUI_SANDBOXD_BIN"
_ENV_OUTPUT_LIMIT = "IHUI_SANDBOX_OUTPUT_LIMIT"
_ENV_BACKEND = "IHUI_OS_SANDBOX_BACKEND"


def _repo_root() -> Path:
    # app/services/os_sandbox_rust.py → app/services → app → ai-service → apps → 仓库根
    return Path(__file__).resolve().parents[4]


def backend_name() -> str:
    """当前平台的 Rust 后端点名。"""
    if sys.platform.startswith("linux"):
        return BACKEND_RUST_LINUX
    raise CapabilityMissingError("Rust 沙箱后端当前只支持 Linux（Windows 契约缺 env/deny 表达）")


def resolve_binary() -> str:
    """定位 ihui-sandboxd-linux：显式环境变量优先，其次仓库构建产物。"""
    explicit = os.environ.get(_ENV_BIN, "").strip()
    if explicit:
        p = Path(explicit)
        if not p.is_file():
            raise CapabilityMissingError(f"{_ENV_BIN} 指向的文件不存在: {explicit}")
        return str(p)

    root = _repo_root() / "rust"
    candidates = [
        root / "target" / "release" / "ihui-sandboxd-linux",
        root / "target" / "debug" / "ihui-sandboxd-linux",
        Path("/usr/local/bin/ihui-sandboxd-linux"),
    ]
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    raise CapabilityMissingError(
        "未找到 ihui-sandboxd-linux（可设 IHUI_SANDBOXD_BIN 或先 cargo build -p ihui-sandbox-linux --release）"
    )


def _abs(path: str, base_dir: str) -> str:
    """Linux 契约只用 POSIX 路径语义；不能借宿主的 os.path（Windows 会带盘符）。"""
    raw = os.path.expanduser(path)
    if posixpath.isabs(raw):
        return raw
    base = base_dir or "/"
    return posixpath.abspath(posixpath.join(base, raw))


def build_spec(
    policy: SandboxPolicy,
    argv: Sequence[str],
    cwd: str = ".",
    env: Mapping[str, str] | None = None,
) -> dict[str, Any]:
    """把策略与命令翻译成 Rust JSON 契约（Linux 字段全覆盖）。"""
    if not sys.platform.startswith("linux"):
        raise CapabilityMissingError("build_spec 仅实现了 Linux 契约")
    if not argv:
        raise SandboxError("argv 不能为空")

    base = policy.base_dir or "/"
    output_limit = int(os.environ.get(_ENV_OUTPUT_LIMIT, DEFAULT_OUTPUT_LIMIT))
    spec: dict[str, Any] = {
        "command": [str(a) for a in argv],
        "cwd": posixpath.normpath(posixpath.join(base, cwd)) if cwd else base,
        "timeout_ms": max(1, int(policy.timeout_s * 1000)),
        "memory_limit_bytes": int(policy.memory_mb) * 1024 * 1024,
        "active_process_limit": int(policy.max_processes),
        "cpu_time_limit_ms": max(1, int(policy.cpu_seconds * 1000)),
        "output_limit_bytes": max(1, output_limit),
        "readable_paths": [_abs(p, base) for p in policy.readable_paths],
        "writable_paths": [_abs(p, base) for p in policy.writable_paths],
        "denied_paths": [_abs(p, base) for p in policy.denied_paths],
        "env_whitelist": list(policy.env_whitelist),
    }
    if not policy.allow_network:
        # Rust Linux 后端当前没有网络规则（Landlock ABI<4）；allow_network=False 时
        # 由调用方决定是否接受这一差距，这里显式记录，不假装隔离。
        spec["_network_unsupported"] = True
    return spec


@dataclass
class RustRunResult:
    """Rust 侧返回的字段（JSON 原样保留，便于审计）。"""

    exit_code: int
    timed_out: bool
    stdout: str
    stderr: str
    stdout_truncated: bool
    stderr_truncated: bool
    elapsed_ms: int
    backend: str
    raw: dict[str, Any]


def parse_outcome(payload: dict[str, Any]) -> RustRunResult:
    """校验并搬运 Rust JSON 输出；形状不对直接报错。"""
    try:
        return RustRunResult(
            exit_code=int(payload["exit_code"]),
            timed_out=bool(payload["timed_out"]),
            stdout=str(payload["stdout"]),
            stderr=str(payload["stderr"]),
            stdout_truncated=bool(payload.get("stdout_truncated", False)),
            stderr_truncated=bool(payload.get("stderr_truncated", False)),
            elapsed_ms=int(payload.get("elapsed_ms", 0)),
            backend=str(payload.get("backend", "unknown")),
            raw=payload,
        )
    except (KeyError, TypeError, ValueError) as exc:
        raise SandboxError(f"Rust 沙箱输出不符合契约: {exc}") from exc


class RustSandboxBackend:
    """Linux Rust 后端：子进程调用 ihui-sandboxd-linux。"""

    backend_name = BACKEND_RUST_LINUX

    def __init__(self, policy: SandboxPolicy) -> None:
        self.policy = policy

    @staticmethod
    def check_available() -> None:
        backend_name()

    def run(
        self,
        argv: Sequence[str],
        cwd: str = ".",
        env: Mapping[str, str] | None = None,
    ) -> ExecResult:
        self.check_available()
        cmd = [str(a) for a in argv]
        spec = build_spec(self.policy, cmd, cwd=cwd, env=env)
        binary = resolve_binary()

        merged_env = dict(os.environ)
        if env:
            merged_env.update({str(k): str(v) for k, v in env.items()})

        start = time.monotonic()
        try:
            proc = subprocess.run(
                [binary],
                input=json.dumps(spec).encode("utf-8"),
                capture_output=True,
                timeout=self.policy.timeout_s + 10,
                env=merged_env,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            return ExecResult(
                cmd=cmd,
                returncode=124,
                stdout=(exc.stdout or b"").decode("utf-8", errors="replace")
                if isinstance(exc.stdout, bytes)
                else str(exc.stdout or ""),
                stderr="Rust 沙箱守护进程超时（外层层超时）",
                duration_ms=(time.monotonic() - start) * 1000,
                backend=self.backend_name,
                timed_out=True,
                killed_by_limit=True,
            )

        if proc.returncode == 2:
            raise SandboxError(
                "Rust 沙箱拒绝规格: " + (proc.stderr or b"").decode("utf-8", errors="replace").strip()
            )
        if proc.returncode != 0 and not proc.stdout:
            raise SandboxError(
                f"Rust 沙箱执行失败(rc={proc.returncode}): "
                + (proc.stderr or b"").decode("utf-8", errors="replace").strip()
            )

        try:
            payload = json.loads(proc.stdout.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise SandboxError(f"Rust 沙箱输出不是 JSON: {exc}") from exc
        outcome = parse_outcome(payload)

        return ExecResult(
            cmd=cmd,
            returncode=outcome.exit_code,
            stdout=outcome.stdout,
            stderr=outcome.stderr,
            duration_ms=float(outcome.elapsed_ms),
            backend=outcome.backend,
            timed_out=outcome.timed_out,
            killed_by_limit=outcome.timed_out,
            guard={
                "rust_binary": binary,
                "stdout_truncated": str(outcome.stdout_truncated).lower(),
                "stderr_truncated": str(outcome.stderr_truncated).lower(),
            },
        )


class ShadowSandboxBackend:
    """影子对拍：Python 结果为准，Rust 结果旁路比对。"""

    backend_name = "shadow"

    def __init__(self, primary: Any, secondary: RustSandboxBackend) -> None:
        self.primary = primary
        self.secondary = secondary
        self.backend_name = f"shadow+{getattr(primary, 'backend_name', 'python')}"

    def run(
        self,
        argv: Sequence[str],
        cwd: str = ".",
        env: Mapping[str, str] | None = None,
    ) -> ExecResult:
        primary = self.primary.run(argv, cwd=cwd, env=env)
        try:
            secondary = self.secondary.run(argv, cwd=cwd, env=env)
        except Exception as exc:  # noqa: BLE001 — 影子失败不能影响生产
            logger.warning("rust shadow failed: %s", exc)
            return primary

        self._compare(argv, primary, secondary)
        return primary

    @staticmethod
    def _compare(argv: Sequence[str], python: ExecResult, rust: ExecResult) -> None:
        diffs: list[str] = []
        if python.returncode != rust.returncode:
            diffs.append(f"exit {python.returncode} != {rust.returncode}")
        if python.timed_out != rust.timed_out:
            diffs.append(f"timed_out {python.timed_out} != {rust.timed_out}")
        if python.stdout != rust.stdout:
            diffs.append(f"stdout len {len(python.stdout)} != {len(rust.stdout)}")
        if python.stderr != rust.stderr:
            diffs.append(f"stderr len {len(python.stderr)} != {len(rust.stderr)}")
        if diffs:
            logger.warning(
                "rust shadow mismatch cmd=%s: %s", " ".join(argv[:3]), "; ".join(diffs)
            )


def build_impl(policy: SandboxPolicy, *, shadow: bool) -> Any:
    """按开关组装执行实现；影子模式需要先有 Python 默认后端。"""
    rust = RustSandboxBackend(policy)
    if not shadow:
        return rust
    from app.services import os_sandbox as python_sandbox

    primary = python_sandbox._BACKENDS[get_default_backend()](policy)
    return ShadowSandboxBackend(primary, rust)


__all__ = [
    "BACKEND_RUST_LINUX",
    "DEFAULT_OUTPUT_LIMIT",
    "RustRunResult",
    "RustSandboxBackend",
    "ShadowSandboxBackend",
    "backend_name",
    "build_impl",
    "build_spec",
    "parse_outcome",
    "resolve_binary",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
