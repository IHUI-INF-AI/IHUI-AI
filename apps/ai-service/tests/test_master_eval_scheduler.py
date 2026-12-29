# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any

import pytest

from app.services.master_eval_scheduler import MasterEvalScheduler, build_master_eval_command


def _make_repo(tmp_path: Path) -> tuple[Path, Path, Path]:
    script = tmp_path / "benchmarks" / "tool-use" / "run_master_delivery_suite.py"
    script.parent.mkdir(parents=True, exist_ok=True)
    script.write_text("# stub\n", encoding="utf-8")
    token = tmp_path / "tmp_e2e_stub" / "token.txt"
    token.parent.mkdir(parents=True, exist_ok=True)
    token.write_text("tok", encoding="utf-8")
    return tmp_path, script, token


def test_defaults_disabled_and_weekly(monkeypatch: pytest.MonkeyPatch) -> None:
    for key in (
        "MASTER_EVAL_CRON_ENABLED",
        "MASTER_EVAL_CRON_INTERVAL_HOURS",
        "MASTER_EVAL_CRON_START_DELAY_SECONDS",
        "MASTER_EVAL_TOKEN_FILE",
        "MASTER_EVAL_ENDPOINT",
        "MASTER_EVAL_SUITE",
    ):
        monkeypatch.delenv(key, raising=False)
    sched = MasterEvalScheduler()
    assert sched.enabled is False
    assert sched.interval_seconds == 168 * 3600
    assert sched.endpoint == "http://127.0.0.1:8803/api/v1/ai/master/chat"
    assert sched.status()["lastStatus"] is None


def test_build_command_passes_token_endpoint_and_suite(tmp_path: Path) -> None:
    cmd = build_master_eval_command(
        tmp_path / "suite.py", tmp_path / "token.txt", "http://x/api", tmp_path / "cases.jsonl"
    )
    assert cmd[1].endswith("suite.py")
    assert "--token-file" in cmd
    assert cmd[cmd.index("--endpoint") + 1] == "http://x/api"
    assert cmd[cmd.index("--suite") + 1].endswith("cases.jsonl")
    without_suite = build_master_eval_command(
        tmp_path / "suite.py", tmp_path / "token.txt", "http://x/api"
    )
    assert "--suite" not in without_suite


@pytest.mark.asyncio
async def test_skips_when_token_missing(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    repo, _script, token = _make_repo(tmp_path)
    token.write_text("   ", encoding="utf-8")
    monkeypatch.setenv("MASTER_EVAL_TOKEN_FILE", str(token))
    sched = MasterEvalScheduler(repo_root=repo)
    result = await sched.run_once()
    assert result == {"status": "skipped", "reason": "missing-token"}
    assert sched.status()["lastStatus"] == "skipped"
    assert sched.status()["running"] is False


@pytest.mark.asyncio
async def test_runs_suite_subprocess_and_maps_exit_code(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    repo, script, token = _make_repo(tmp_path)
    monkeypatch.setenv("MASTER_EVAL_TOKEN_FILE", str(token))
    monkeypatch.setenv("MASTER_EVAL_ENDPOINT", "http://127.0.0.1:9/api/v1/ai/master/chat")
    captured: dict[str, Any] = {}

    class FakeProc:
        returncode = 2

        async def communicate(self) -> tuple[bytes, None]:
            return (b"undetermined", None)

    async def fake_exec(*args: Any, **kwargs: Any) -> FakeProc:
        captured["args"] = args
        captured["kwargs"] = kwargs
        return FakeProc()

    monkeypatch.setattr(asyncio, "create_subprocess_exec", fake_exec)
    sched = MasterEvalScheduler(repo_root=repo)
    result = await sched.run_once()
    assert result == {"status": "undetermined", "exitCode": 2}
    assert script.name in " ".join(str(a) for a in captured["args"])
    assert captured["kwargs"]["cwd"] == str(repo.resolve())
    status = sched.status()
    assert status["lastExitCode"] == 2
    assert status["lastStatus"] == "undetermined"
    assert status["attempts"] == 1
    assert status["running"] is False


@pytest.mark.asyncio
async def test_start_then_stop_cancels_loop(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MASTER_EVAL_CRON_START_DELAY_SECONDS", "0")
    monkeypatch.setenv("MASTER_EVAL_CRON_ENABLED", "false")
    sched = MasterEvalScheduler(repo_root=Path("."))
    await sched.start()
    assert sched._task is not None
    await sched.stop()
    assert sched._task is None

@pytest.mark.asyncio
async def test_mints_fresh_token_before_running_suite(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    repo, _script, token = _make_repo(tmp_path)
    token.write_text("", encoding="utf-8")
    mint = repo / "benchmarks" / "tool-use" / "mint_e2e_token.mjs"
    mint.write_text("// stub\n", encoding="utf-8")
    monkeypatch.setenv("MASTER_EVAL_TOKEN_FILE", str(token))
    commands: list[list[str]] = []

    class FakeProc:
        def __init__(self, returncode: int) -> None:
            self.returncode = returncode

        async def communicate(self) -> tuple[bytes, None]:
            return (b"", None)

    async def fake_exec(*args: Any, **kwargs: Any) -> FakeProc:
        commands.append([str(a) for a in args])
        if "mint_e2e_token.mjs" in commands[-1][1]:
            token.write_text("fresh-token", encoding="utf-8")
            return FakeProc(0)
        return FakeProc(0)

    monkeypatch.setattr(asyncio, "create_subprocess_exec", fake_exec)
    sched = MasterEvalScheduler(repo_root=repo)
    result = await sched.run_once()
    assert result == {"status": "passed", "exitCode": 0}
    assert len(commands) == 2
    assert "mint_e2e_token.mjs" in commands[0][1]
    assert "run_master_delivery_suite.py" in commands[1][1]
