# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import run_task_suite


def test_budget_hard_stop_is_infra_error() -> None:
    assert run_task_suite._is_budget_hard_stop(
        "已达硬停止阈值(100.6% ≥ 100%)"
    )
    assert run_task_suite._is_budget_hard_stop("budget_exceeded")


def test_plain_task_failure_is_not_infra_error() -> None:
    assert not run_task_suite._is_budget_hard_stop(
        "达到最大迭代数 8(轮次预算耗尽)"
    )
    assert not run_task_suite._is_budget_hard_stop("")


def _row(case_id: str, *, pass_: bool, index: int, **flags) -> dict:
    return {"id": case_id, "task_pass": pass_, "repeat_index": index, **flags}


def test_stability_two_passes_is_stable() -> None:
    rows = [_row("c1", pass_=True, index=0), _row("c1", pass_=True, index=1)]
    assert run_task_suite._aggregate_stability(rows)["c1"] == {
        "runs": 2,
        "passes": 2,
        "stable": True,
    }


def test_stability_one_fail_is_not_stable() -> None:
    rows = [_row("c1", pass_=True, index=0), _row("c1", pass_=False, index=1)]
    assert run_task_suite._aggregate_stability(rows)["c1"] == {
        "runs": 2,
        "passes": 1,
        "stable": False,
    }


def test_infra_failure_excluded_from_runs() -> None:
    # 额度熔断(infra_error=True)时 runs 不计:绝不能把"从没跑成"标成 stable
    rows = [
        _row("c1", pass_=False, index=0, infra_error=True),
        _row("c1", pass_=False, index=1, infra_error=True),
    ]
    assert run_task_suite._aggregate_stability(rows)["c1"] == {
        "runs": 0,
        "passes": 0,
        "stable": False,
    }


def test_transport_error_excluded_from_runs() -> None:
    rows = [_row("c1", pass_=False, index=0, transport_error=True)]
    assert run_task_suite._aggregate_stability(rows)["c1"] == {
        "runs": 0,
        "passes": 0,
        "stable": False,
    }


def test_single_run_keeps_old_semantics() -> None:
    # 单次跑(--repeat 1)也必须输出 stability,且 runs=1、stable==task_pass
    assert run_task_suite._aggregate_stability(
        [_row("c1", pass_=True, index=0)]
    )["c1"] == {"runs": 1, "passes": 1, "stable": True}
    assert run_task_suite._aggregate_stability(
        [_row("c1", pass_=False, index=0)]
    )["c1"] == {"runs": 1, "passes": 0, "stable": False}


def test_multiple_cases_aggregate_independently() -> None:
    rows = [
        _row("a", pass_=True, index=0),
        _row("a", pass_=True, index=1),
        _row("b", pass_=True, index=0),
        _row("b", pass_=False, index=1),
    ]
    stab = run_task_suite._aggregate_stability(rows)
    assert stab["a"]["stable"] is True
    assert stab["b"]["stable"] is False
    assert set(stab) == {"a", "b"}


def test_repeat_total_normalization() -> None:
    assert run_task_suite._repeat_total(0) == 1
    assert run_task_suite._repeat_total(-2) == 1
    assert run_task_suite._repeat_total(1) == 1
    assert run_task_suite._repeat_total(2) == 2
    assert run_task_suite._repeat_total(5) == 5


def test_should_stop_budget_stops() -> None:
    # 阈值开关:0/负数 = 关;达到阈值即停;未达不停
    assert run_task_suite._should_stop_budget_stops(3, 0) is False
    assert run_task_suite._should_stop_budget_stops(3, -1) is False
    assert run_task_suite._should_stop_budget_stops(2, 3) is False
    assert run_task_suite._should_stop_budget_stops(3, 3) is True
    assert run_task_suite._should_stop_budget_stops(4, 3) is True
