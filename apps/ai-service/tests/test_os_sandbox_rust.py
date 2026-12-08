# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Rust 沙箱适配器单测：契约映射、输出解析、开关与影子对拍语义。"""

from __future__ import annotations

import json
import types

import pytest

from app.services import os_sandbox as sb
from app.services import os_sandbox_rust as rs


@pytest.fixture()
def linux(monkeypatch):
    monkeypatch.setattr(rs.sys, "platform", "linux")


def _policy(**kwargs):
    base = {
        "readable_paths": ["/srv"],
        "writable_paths": ["/srv/work"],
        "denied_paths": [],
        "env_whitelist": ["PATH"],
        "timeout_s": 5,
        "memory_mb": 64,
        "cpu_seconds": 10,
        "max_processes": 8,
        "base_dir": "/",
    }
    base.update(kwargs)
    return sb.SandboxPolicy(**base)


def test_build_spec_maps_full_linux_contract(linux):
    spec = rs.build_spec(_policy(), ["/bin/echo", "hi"], cwd="/tmp")
    assert spec["command"] == ["/bin/echo", "hi"]
    assert spec["cwd"] == "/tmp"
    assert spec["timeout_ms"] == 5000
    assert spec["memory_limit_bytes"] == 64 * 1024 * 1024
    assert spec["active_process_limit"] == 8
    assert spec["cpu_time_limit_ms"] == 10_000
    assert spec["readable_paths"] == ["/srv"]
    assert spec["writable_paths"] == ["/srv/work"]
    assert spec["env_whitelist"] == ["PATH"]


def _win_policy(**kwargs):
    base = {
        "readable_paths": [],
        "writable_paths": [r"C:\Temp\ihui"],
        "denied_paths": [],
        "env_whitelist": ["PATH", "SystemRoot"],
        "timeout_s": 5,
        "memory_mb": 64,
        "cpu_seconds": 10,
        "max_processes": 8,
        "base_dir": "C:\\",
    }
    base.update(kwargs)
    return sb.SandboxPolicy(**base)


def test_build_spec_maps_windows_contract(monkeypatch):
    monkeypatch.setattr(rs.sys, "platform", "win32")
    spec = rs.build_spec(_win_policy(), ["cmd.exe", "/c", "echo", "hi"], cwd="Temp")
    assert spec["command"] == ["cmd.exe", "/c", "echo", "hi"]
    assert spec["cwd"].endswith("Temp")
    assert spec["restrict_token"] is True
    assert spec["low_integrity"] is True
    assert spec["writable_paths"] == [r"C:\Temp\ihui"]
    assert spec["env_whitelist"] == ["PATH", "SystemRoot"]
    assert "readable_paths" not in spec
    assert spec["denied_paths"] == []


def test_build_spec_maps_denied_inside_writable(monkeypatch):
    monkeypatch.setattr(rs.sys, "platform", "win32")
    policy = _win_policy(denied_paths=[r"C:\Temp\ihui\locked"])
    spec = rs.build_spec(policy, ["cmd.exe"])
    assert spec["denied_paths"] == [r"C:\Temp\ihui\locked"]
    assert spec["low_integrity"] is True


def test_build_spec_maps_denied_outside_writable(monkeypatch):
    monkeypatch.setattr(rs.sys, "platform", "win32")
    policy = _win_policy(denied_paths=[r"C:\Temp\secret"])
    spec = rs.build_spec(policy, ["cmd.exe"])
    assert spec["denied_paths"] == [r"C:\Temp\secret"]
    assert "denied_paths" in spec


def test_windows_backend_uses_run_subcommand(monkeypatch):
    monkeypatch.setattr(rs.sys, "platform", "win32")
    captured = {}

    def fake_run(argv, input, capture_output, timeout, env, check):  # noqa: A002
        captured["argv"] = argv
        payload = {
            "exit_code": 0,
            "timed_out": False,
            "stdout": "hi\r\n",
            "stderr": "",
            "elapsed_ms": 9,
            "backend": "windows_job+restricted_token+low_il+path_acl",
        }
        return types.SimpleNamespace(
            returncode=0, stdout=json.dumps(payload).encode(), stderr=b""
        )

    monkeypatch.setattr(rs, "resolve_binary", lambda: r"C:\x\ihui-sandboxd.exe")
    monkeypatch.setattr(rs.subprocess, "run", fake_run)
    result = rs.RustSandboxBackend(_win_policy()).run(["cmd.exe", "/c", "echo", "hi"])
    assert captured["argv"] == [r"C:\x\ihui-sandboxd.exe", "run"]
    assert result.backend.startswith("windows_job")


def test_parse_outcome_rejects_bad_shape():
    with pytest.raises(sb.SandboxError):
        rs.parse_outcome({"stdout": "x"})
    out = rs.parse_outcome(
        {
            "exit_code": 0,
            "timed_out": False,
            "stdout": "ok",
            "stderr": "",
            "elapsed_ms": 12,
            "backend": "linux_landlock_abi3",
        }
    )
    assert out.exit_code == 0
    assert out.backend == "linux_landlock_abi3"


def test_rust_backend_run_calls_binary(linux, monkeypatch):
    captured = {}

    def fake_run(argv, input, capture_output, timeout, env, check):  # noqa: A002
        captured["argv"] = argv
        payload = {
            "exit_code": 0,
            "timed_out": False,
            "stdout": "hi\n",
            "stderr": "",
            "stdout_truncated": False,
            "stderr_truncated": False,
            "elapsed_ms": 15,
            "backend": "linux_landlock_abi3",
        }
        return types.SimpleNamespace(
            returncode=0, stdout=json.dumps(payload).encode(), stderr=b""
        )

    monkeypatch.setattr(rs, "resolve_binary", lambda: "/x/ihui-sandboxd-linux")
    monkeypatch.setattr(rs.subprocess, "run", fake_run)
    result = rs.RustSandboxBackend(_policy()).run(["/bin/echo", "hi"], cwd="/tmp")
    assert captured["argv"] == ["/x/ihui-sandboxd-linux"]
    assert result.returncode == 0
    assert result.stdout == "hi\n"
    assert result.backend == "linux_landlock_abi3"
    assert result.guard["stdout_truncated"] == "false"


def test_rust_backend_spec_rejection_is_error(linux, monkeypatch):
    def fake_run(*args, **kwargs):
        return types.SimpleNamespace(returncode=2, stdout=b"", stderr=b"denied conflict")

    monkeypatch.setattr(rs, "resolve_binary", lambda: "/x/bin")
    monkeypatch.setattr(rs.subprocess, "run", fake_run)
    with pytest.raises(sb.SandboxError):
        rs.RustSandboxBackend(_policy()).run(["/bin/true"])


def test_shadow_keeps_primary_result(linux, caplog):
    primary = types.SimpleNamespace(
        backend_name="synthetic",
        run=lambda argv, cwd=".", env=None: sb.ExecResult(
            cmd=list(argv), returncode=0, stdout="A", stderr="", duration_ms=1.0, backend="synthetic"
        ),
    )

    class Secondary:
        backend_name = "rust"
        calls = 0

        def run(self, argv, cwd=".", env=None):
            self.calls += 1
            return sb.ExecResult(
                cmd=list(argv), returncode=1, stdout="B", stderr="", duration_ms=1.0, backend="rust"
            )

    shadow = rs.ShadowSandboxBackend(primary, Secondary())
    with caplog.at_level("WARNING"):
        result = shadow.run(["/bin/true"])
    assert result.stdout == "A"
    assert result.returncode == 0
    assert any("shadow mismatch" in record.message for record in caplog.records)


def test_handle_switches_by_env(monkeypatch, linux):
    sentinel = object()
    monkeypatch.setenv("IHUI_OS_SANDBOX_BACKEND", "rust")
    monkeypatch.setattr(rs, "backend_name", lambda: "rust_linux_landlock")
    monkeypatch.setattr(rs, "build_impl", lambda policy, shadow: sentinel)
    handle = sb.SandboxHandle(_policy())
    assert handle.backend == "rust_linux_landlock"
    assert handle._impl is sentinel
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
