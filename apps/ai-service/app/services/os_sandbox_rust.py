# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Rust 沙箱后端适配器（影子期）。

把 ``SandboxPolicy`` 翻译成 Rust 侧 JSON 契约，调用 ``ihui-sandboxd`` 执行；
开关读取 ``IHUI_OS_SANDBOX_BACKEND``：

- ``rust``：Rust 后端接管执行（Python 后端不跑）。
- ``rust_shadow``：先跑 Python 后端（生产结果不变），再跑 Rust 后端并逐项比对，
  差异只记日志、不改返回，用于灰度取证。

当前支持 Linux 与 Windows：Linux 走 Landlock（readable/writable/denied/env 全覆盖）；
Windows 走 Job Object + 受限令牌 + Low IL（writable_paths 打标签、env_whitelist 收敛环境）。
Windows 的读面与 deny 由策略层 ``can_read`` 负责，OS 层只能挡写；denied 与可写根重叠时
无法表达“根内局部禁写”，一律拒绝（``CapabilityMissingError``），不做假边界。
"""

from __future__ import annotations

import json
import logging
import ntpath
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
BACKEND_RUST_WIN = "rust_windows_job"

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
    if sys.platform == "win32":
        return BACKEND_RUST_WIN
    raise CapabilityMissingError(f"Rust 沙箱后端不支持当前平台: {sys.platform}")


def resolve_binary() -> str:
    """定位守护进程：显式环境变量优先，其次仓库构建产物。"""
    explicit = os.environ.get(_ENV_BIN, "").strip()
    if explicit:
        p = Path(explicit)
        if not p.is_file():
            raise CapabilityMissingError(f"{_ENV_BIN} 指向的文件不存在: {explicit}")
        return str(p)

    root = _repo_root() / "rust"
    if sys.platform == "win32":
        names = ["ihui-sandboxd.exe"]
        system_dirs = []
    else:
        names = ["ihui-sandboxd-linux"]
        system_dirs = [Path("/usr/local/bin")]
    candidates = [root / "target" / sub / name for name in names for sub in ("release", "debug")]
    candidates += [d / names[0] for d in system_dirs]
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    raise CapabilityMissingError(
        f"未找到 {names[0]}（可设 IHUI_SANDBOXD_BIN 或先在 rust/ 下 cargo build）"
    )


def _abs(path: str, base_dir: str) -> str:
    """按目标平台语义拼绝对路径；Windows 用 ntpath，Linux 用 posixpath。"""
    raw = os.path.expanduser(path)
    if sys.platform == "win32":
        if ntpath.isabs(raw):
            return ntpath.normpath(raw)
        base = base_dir or os.environ.get("SYSTEMDRIVE", "C:") + "\\"
        return ntpath.abspath(ntpath.join(base, raw))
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
    """把策略与命令翻译成 Rust JSON 契约（Linux/Windows 按平台分流）。"""
    if not argv:
        raise SandboxError("argv 不能为空")
    if sys.platform == "win32":
        return _build_spec_windows(policy, argv, cwd)
    if not sys.platform.startswith("linux"):
        raise CapabilityMissingError(f"build_spec 不支持当前平台: {sys.platform}")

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


def _build_spec_windows(
    policy: SandboxPolicy, argv: Sequence[str], cwd: str
) -> dict[str, Any]:
    """Windows 契约：Job Object + 受限令牌 + Low IL；局部 deny 不可表达时显式拒绝。"""
    base = policy.base_dir or os.environ.get("SYSTEMDRIVE", "C:") + "\\"
    writable = [_abs(p, base) for p in policy.writable_paths]
    denied = [_abs(p, base) for p in policy.denied_paths]
    for w in writable:
        for d in denied:
            try:
                common = ntpath.commonpath([w, d])
            except ValueError:  # 不同盘符，必然不重叠
                continue
            if common in (w, d):
                raise CapabilityMissingError(
                    "Windows Rust 后端无法表达可写根内的局部禁写，denied 与 writable 重叠"
                )
    output_limit = int(os.environ.get(_ENV_OUTPUT_LIMIT, DEFAULT_OUTPUT_LIMIT))
    spec: dict[str, Any] = {
        "command": [str(a) for a in argv],
        "cwd": ntpath.normpath(ntpath.join(base, cwd)) if cwd else ntpath.normpath(base),
        "timeout_ms": max(1, int(policy.timeout_s * 1000)),
        "memory_limit_bytes": int(policy.memory_mb) * 1024 * 1024,
        "active_process_limit": int(policy.max_processes),
        "cpu_time_limit_ms": max(1, int(policy.cpu_seconds * 1000)),
        "output_limit_bytes": max(1, output_limit),
        "restrict_token": True,
        "low_integrity": bool(writable),
        "writable_paths": writable,
        "env_whitelist": list(policy.env_whitelist),
    }
    if denied:
        # 读面/写面都在可写根之外：Low IL 下本来就不允许写，deny 只是策略层语义。
        spec["_denied_outside_writable"] = True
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
    """Rust 后端：子进程调用 ihui-sandboxd（Windows 需 ``run`` 子命令，Linux 读 stdin）。"""

    def __init__(self, policy: SandboxPolicy) -> None:
        self.policy = policy
        self.backend_name = backend_name()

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
        invocation = [binary, "run"] if sys.platform == "win32" else [binary]

        merged_env = dict(os.environ)
        if env:
            merged_env.update({str(k): str(v) for k, v in env.items()})

        start = time.monotonic()
        try:
            proc = subprocess.run(
                invocation,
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
    "BACKEND_RUST_WIN",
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
