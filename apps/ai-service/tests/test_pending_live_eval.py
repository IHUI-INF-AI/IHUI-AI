# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""pending_live_eval 回归锁:判断未判定/阶段顺序/退避/状态落盘。"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
SCRIPTS = HERE.parent / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

import pending_live_eval as pending  # noqa: E402


def _stage_by_id(stage_id: str) -> pending.StageSpec:
    return next(s for s in pending._stage_specs() if s.stage_id == stage_id)


def test_stage_order_prioritizes_small_retests_then_agentic() -> None:
    ids = [s.stage_id for s in pending._stage_specs()]
    assert ids[:3] == [
        "fc-shadow-p0fix-retest.json",
        "fc-hallucination-live.json",
        "fc-office-hidden-live.json",
    ]
    assert ids[3:5] == [
        "agentic-web-base-live.json",
        "agentic-web-no_snippet-live.json",
    ]
    assert ids[5:] == [
        "agentic-memory-kv-live.json",
        "agentic-memory-vector-live.json",
        "agentic-memory-rec_sum-live.json",
    ]


def test_golden_stage_commands_carry_via_agent_and_expected_cases(tmp_path: Path) -> None:
    retest = _stage_by_id("fc-shadow-p0fix-retest.json")
    cmd = retest.build_cmd(tmp_path / "out.json", tmp_path / "log.txt")
    assert "--via-agent" in cmd
    assert "--abort-on-supply" in cmd
    assert cmd[cmd.index("--case-ids") + 1] == "fc-golden-036,fc-golden-020,fc-golden-030"

    halluc = _stage_by_id("fc-hallucination-live.json")
    hcmd = halluc.build_cmd(tmp_path / "h.json", tmp_path / "h.log")
    assert hcmd[hcmd.index("--cases-file") + 1] == str(pending.HALLUCINATION_CASES)


def test_agentic_stage_commands_set_backend_and_provider(tmp_path: Path) -> None:
    memory = _stage_by_id("agentic-memory-vector-live.json")
    cmd = memory.build_cmd(tmp_path / "m.json", tmp_path / "m.log")
    assert cmd[cmd.index("--suite") + 1] == "memory"
    assert cmd[cmd.index("--memory-backend") + 1] == "vector"
    assert cmd[cmd.index("--model") + 1] == pending.MODEL
    expected_provider = "workbuddy" if pending.MODEL.startswith("workbuddy/") else "product"
    assert cmd[cmd.index("--provider") + 1] == expected_provider
    assert pending.MODEL.startswith("doubao/"), "2026-12-17 起默认走 admin 号池 doubao"
    assert not memory.needs_agent_token


def test_eval_env_forces_admin_pool_gateway_and_relay_transport() -> None:
    env = pending._eval_env({"IHUI_EVAL_ACCOUNT_POOL_BASE": "http://127.0.0.1:8815"})
    assert env["ACCOUNT_POOL_GATEWAY_BASE"] == "http://127.0.0.1:8815/v1"
    assert env["ACCOUNT_POOL_TRANSPORT"] == "relay"
    env2 = pending._eval_env({"ACCOUNT_POOL_GATEWAY_BASE": "http://127.0.0.1:8802/v1"})
    assert env2["ACCOUNT_POOL_GATEWAY_BASE"] == "http://127.0.0.1:8802/v1"
    assert env2["ACCOUNT_POOL_TRANSPORT"] == "relay"


def test_eval_env_auto_resolves_gateway_when_unspecified_or_auto(monkeypatch) -> None:
    seen: list[dict] = []

    def fake_resolve(env: dict) -> str:
        seen.append(dict(env))
        return "http://127.0.0.1:8805/v1"

    monkeypatch.setattr(pending, "_default_eval_gateway_base", fake_resolve)
    auto_env = pending._eval_env({"ACCOUNT_POOL_GATEWAY_BASE": "auto"})
    assert auto_env["ACCOUNT_POOL_GATEWAY_BASE"] == "http://127.0.0.1:8805/v1"
    implicit_env = pending._eval_env({})
    assert implicit_env["ACCOUNT_POOL_GATEWAY_BASE"] == "http://127.0.0.1:8805/v1"
    assert len(seen) == 2


def test_eval_env_loads_ai_service_dotenv_for_agentic_subprocess(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text(
        "ACCOUNT_POOL_RELAY_API_KEY=from-file\nIHUI_EVAL_OVERRIDE=file\n", encoding="utf-8"
    )
    monkeypatch.setattr(pending, "AI_SERVICE_ENV_FILE", env_file)
    monkeypatch.setattr(
        pending, "_default_eval_gateway_base", lambda _env: "http://127.0.0.1:8805/v1"
    )
    env = pending._eval_env({"IHUI_EVAL_OVERRIDE": "explicit"})
    assert env["ACCOUNT_POOL_RELAY_API_KEY"] == "from-file"
    assert env["IHUI_EVAL_OVERRIDE"] == "explicit"
    assert env["ACCOUNT_POOL_GATEWAY_BASE"] == "http://127.0.0.1:8805/v1"


def test_report_undetermined_rejects_supply_abort_and_short_graded() -> None:
    assert "供给中断" in pending._report_undetermined(
        {"aborted_due_to_supply": True, "graded": 3}, 3
    )
    assert "不足" in pending._report_undetermined({"graded": 2, "total": 3}, 3)
    assert pending._report_undetermined({"graded": 3, "total": 3, "results": []}, 3) == ""


def test_agentic_undetermined_rejects_partial_and_supply_error() -> None:
    assert "供给中断" in pending._agentic_undetermined(
        {"aborted_due_to_supply": True, "executed": 10, "total_cases": 100}, 100
    )
    assert "不足" in pending._agentic_undetermined(
        {"executed": 80, "total_cases": 100, "results": []}, 100
    )
    assert "供给失败" in pending._agentic_undetermined(
        {"executed": 100, "total_cases": 100, "results": [{"id": "x", "supply_error": "429"}]},
        100,
    )
    assert "执行失败" in pending._agentic_undetermined(
        {"executed": 100, "total_cases": 100, "results": [{"id": "x", "error": "RuntimeError: boom"}]},
        100,
    )
    assert (
        pending._agentic_undetermined(
            {"executed": 100, "total_cases": 100, "results": [{"id": "x", "ok": True}]},
            100,
        )
        == ""
    )


def test_should_attempt_respects_backoff_window(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(pending, "ATTEMPT_EPOCH_PATH", tmp_path / "no-attempt")
    now = dt.datetime(2026, 12, 18, 0, 30, tzinfo=dt.timezone.utc)
    assert pending.should_attempt(now, gap_seconds=3600, last_attempt=None) is True
    assert (
        pending.should_attempt(
            now,
            gap_seconds=3600,
            last_attempt=dt.datetime(2026, 12, 17, 23, 45, tzinfo=dt.timezone.utc),
        )
        is False
    )
    assert (
        pending.should_attempt(
            now,
            gap_seconds=3600,
            last_attempt=dt.datetime(2026, 12, 17, 23, 0, tzinfo=dt.timezone.utc),
        )
        is True
    )


def test_all_stages_completed_requires_every_stage(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(pending, "STATE_PATH", tmp_path / "state.json")
    ids = [s.stage_id for s in pending._stage_specs()]
    pending.STATE_PATH.write_text(
        json.dumps({"completed": {sid: {"at": "x"} for sid in ids[:-1]}}),
        encoding="utf-8",
    )
    assert pending.all_stages_completed() is False
    pending.STATE_PATH.write_text(
        json.dumps({"completed": {sid: {"at": "x"} for sid in ids}}),
        encoding="utf-8",
    )
    assert pending.all_stages_completed() is True


def test_main_marks_stage_incomplete_on_supply_abort(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(pending, "STATE_PATH", tmp_path / "state.json")
    monkeypatch.setattr(pending, "ATTEMPT_EPOCH_PATH", tmp_path / "attempt.txt")
    monkeypatch.setattr(pending, "DATA", tmp_path)
    monkeypatch.setattr(pending, "TMP", tmp_path)
    spec = _stage_by_id("fc-shadow-p0fix-retest.json")

    def fake_run(cmd, env, log_path, timeout):  # noqa: ANN001
        out = Path(cmd[cmd.index("--out") + 1])
        out.write_text(
            json.dumps({"aborted_due_to_supply": True, "graded": 0, "total": 3}),
            encoding="utf-8",
        )
        return 1, False

    monkeypatch.setattr(pending, "_stage_specs", lambda stamp="": [spec])
    monkeypatch.setattr(pending, "_assert_eval_instance", lambda log_path: True)
    monkeypatch.setattr(pending.nightly, "_mint_token", lambda log_path: "tok")
    monkeypatch.setattr(pending, "_run_subprocess", fake_run)

    assert pending.main([]) == 3
    state = json.loads((tmp_path / "state.json").read_text(encoding="utf-8"))
    assert state["completed"] == {}


def test_main_marks_stage_complete_on_real_report(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(pending, "STATE_PATH", tmp_path / "state.json")
    monkeypatch.setattr(pending, "ATTEMPT_EPOCH_PATH", tmp_path / "attempt.txt")
    monkeypatch.setattr(pending, "DATA", tmp_path)
    monkeypatch.setattr(pending, "TMP", tmp_path)
    spec = _stage_by_id("fc-shadow-p0fix-retest.json")

    def fake_run(cmd, env, log_path, timeout):  # noqa: ANN001
        out = Path(cmd[cmd.index("--out") + 1])
        out.write_text(
            json.dumps(
                {
                    "aborted_due_to_supply": False,
                    "passed": 3,
                    "graded": 3,
                    "total": 3,
                    "results": [{"id": "fc-golden-036", "ok": True}],
                }
            ),
            encoding="utf-8",
        )
        return 0, False

    monkeypatch.setattr(pending, "_stage_specs", lambda stamp="": [spec])
    monkeypatch.setattr(pending, "_assert_eval_instance", lambda log_path: True)
    monkeypatch.setattr(pending.nightly, "_mint_token", lambda log_path: "tok")
    monkeypatch.setattr(pending, "_run_subprocess", fake_run)

    assert pending.main([]) == 0
    state = json.loads((tmp_path / "state.json").read_text(encoding="utf-8"))
    assert state["completed"][spec.stage_id]["passed"] == 3
    assert state["completed"][spec.stage_id]["graded"] == 3
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
