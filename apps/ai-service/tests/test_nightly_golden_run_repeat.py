# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P0-2 夜间跑批(nightly_golden_run.py)的回归锁。

钉:
1. 基线兼容旧单次报告(results[].ok)与新多次报告(cases[].status=stable_pass);
2. 回归/转好的判定口径:上次通过这次 0/3=回归,上次没过这次 3/3=转好,
   flaky 既不算回归也不算转好;
3. 退出码映射:有回归 2 / 全稳定通过 0 / 其余 1;
4. 单次跑批命令走 via-agent(真实 /api/agents/execute),带影子沙箱默认口径。
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
_SCRIPT = ROOT / "scripts" / "nightly_golden_run.py"


def _load():
    spec = importlib.util.spec_from_file_location("nightly_golden_run_mod", _SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


ng = _load()


def test_baseline_pass_ids_supports_legacy_and_repeat_formats():
    legacy = {
        "results": [
            {"id": "a", "ok": True},
            {"id": "b", "ok": False},
            {"id": "c", "ok": True, "skipped": True},
        ]
    }
    assert ng._baseline_pass_ids(legacy) == {"a"}
    modern = {
        "cases": [
            {"id": "a", "status": "stable_pass"},
            {"id": "b", "status": "flaky"},
            {"id": "c", "status": "fail"},
            {"id": "d", "status": "skipped"},
        ]
    }
    assert ng._baseline_pass_ids(modern) == {"a"}
    assert ng._baseline_pass_ids(None) == set()


def test_diff_against_baseline_flags_only_stable_regressions_and_improvements():
    cases = [
        {"id": "was_pass_now_fail", "status": "fail"},
        {"id": "was_pass_now_flaky", "status": "flaky"},
        {"id": "was_pass_still", "status": "stable_pass"},
        {"id": "was_fail_now_pass", "status": "stable_pass"},
        {"id": "skipped", "status": "skipped"},
    ]
    diff = ng._diff_against_baseline(
        cases, {"was_pass_now_fail", "was_pass_now_flaky", "was_pass_still"}
    )
    assert diff == {
        "regressions": ["was_pass_now_fail"],
        "improvements": ["was_fail_now_pass"],
    }


def test_exit_code_mapping():
    assert ng._exit_code_for(["fc-golden-001"], {"always_fail_cases": 0, "flaky_cases": 0}) == 2
    assert ng._exit_code_for([], {"always_fail_cases": 0, "flaky_cases": 0}) == 0
    assert ng._exit_code_for([], {"always_fail_cases": 1, "flaky_cases": 0}) == 1
    assert ng._exit_code_for([], {"always_fail_cases": 0, "flaky_cases": 2}) == 1


def test_build_runner_cmd_targets_via_agent_shadow(monkeypatch):
    monkeypatch.setattr(ng, "REPEAT", 3)
    cmd = ng._build_runner_cmd(Path("out.json"), Path("progress.log"))
    assert cmd[1].endswith("run_function_call_golden.py")
    assert "--via-agent" in cmd
    i = cmd.index("--agent-url")
    assert cmd[i + 1].endswith("/api/agents/execute")
    m = cmd.index("--model")
    assert cmd[m + 1] == ng.MODEL
    assert "--agent-timeout" in cmd
    assert "--out" in cmd and "--log" in cmd


def test_report_undetermined_flags_supply_abort_and_zero_graded():
    assert "供给中断" in ng._report_undetermined(
        {"aborted_due_to_supply": True, "graded": 44, "total": 50}
    )
    assert "可判用例为 0" in ng._report_undetermined({"graded": 0, "total": 50})
    assert "用例数为 0" in ng._report_undetermined({"total": 0})
    assert ng._report_undetermined({"graded": 44, "total": 50}) == ""


def test_main_returns_undetermined_without_writing_latest_on_supply_abort(
    tmp_path, monkeypatch
):
    data_dir = tmp_path / "data"
    tmp_dir = tmp_path / "tmp"
    data_dir.mkdir()
    tmp_dir.mkdir()
    monkeypatch.setattr(ng, "DATA", data_dir)
    monkeypatch.setattr(ng, "TMP", tmp_dir)
    monkeypatch.setattr(ng, "REPEAT", 1)
    monkeypatch.setattr(ng, "RUN_TIMEOUT_SECONDS", 10)
    monkeypatch.setattr(ng, "_ensure_eval_instance", lambda _log: True)
    monkeypatch.setattr(ng, "_mint_token", lambda _log: "tok")

    def fake_run(cmd, **kwargs):
        out = Path(cmd[cmd.index("--out") + 1])
        out.write_text(
            json.dumps(
                {
                    "model": ng.MODEL,
                    "total": 50,
                    "graded": 0,
                    "passed": 0,
                    "skipped_count": 50,
                    "aborted_due_to_supply": True,
                    "results": [],
                }
            ),
            encoding="utf-8",
        )
        return SimpleNamespace(returncode=1, stdout="", stderr="")

    monkeypatch.setattr(ng.subprocess, "run", fake_run)
    assert ng.main() == 3
    assert not (data_dir / "fc-golden-nightly-latest.json").exists()
    log_text = next(tmp_dir.glob("golden-nightly-*.log")).read_text(encoding="utf-8")
    assert "UNDETERMINED" in log_text and "供给中断" in log_text
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
