# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""采样择优判据(2026-12-05)。

同一题多次采样时「取哪一次」不能凭感觉:必须是一个严格弱序,任何一条都不许被
后面的盖过 —— 通过 > 检查数 > 工具错误少 > 迭代少 > 耗时短。这里逐层钉住。

注:结果字典里的键是 pass(与 bench 记录一致),但那是 Python 关键字,不能当
形参名,所以构造器对外叫 passed。
"""

from __future__ import annotations

from app.services.sample_best_of import pick_best, pick_best_index, summarize_samples


def _rec(**kw: object) -> dict:
    base: dict = {
        "pass": bool(kw.pop("passed", False)),
        "checks_passed": 0,
        "tool_errors": 0,
        "iterations": 5,
        "duration_ms": 1000.0,
    }
    base.update(kw)
    return base


def test_pass_beats_fail() -> None:
    """通过压过一切:哪怕另一次检查更多、更快。"""
    assert (
        pick_best_index(
            [
                _rec(passed=False, checks_passed=1, iterations=1, duration_ms=10.0),
                _rec(passed=True, checks_passed=1, iterations=9, duration_ms=9000.0),
            ]
        )
        == 1
    )


def test_more_checks_win_when_both_fail() -> None:
    assert pick_best_index([_rec(checks_passed=0), _rec(checks_passed=2)]) == 1


def test_fewer_errors_win() -> None:
    assert (
        pick_best_index(
            [
                _rec(checks_passed=1, tool_errors=3),
                _rec(checks_passed=1, tool_errors=0),
            ]
        )
        == 1
    )


def test_fewer_iters_win() -> None:
    assert (
        pick_best_index(
            [_rec(checks_passed=1, iterations=9), _rec(checks_passed=1, iterations=4)]
        )
        == 1
    )


def test_faster_wins_as_last_tiebreak() -> None:
    assert (
        pick_best_index(
            [
                _rec(checks_passed=1, duration_ms=9000.0),
                _rec(checks_passed=1, duration_ms=1200.0),
            ]
        )
        == 1
    )


def test_empty_is_undetermined() -> None:
    """没有候选就明确返回空,调用方不得把 -1 当合法下标用。"""
    assert pick_best_index([]) == -1
    assert pick_best([]) is None


def test_summary_counts_attempts_and_passes() -> None:
    summary = summarize_samples([_rec(), _rec(passed=True)])
    assert summary == {
        "attempted": 2,
        "passes": 1,
        "best_index": 1,
        "pass_any": True,
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
