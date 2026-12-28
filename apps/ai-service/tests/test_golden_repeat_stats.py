# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P0-2 重复统计脚本(scripts/golden_repeat_stats.py)的回归锁。

钉:三次都过=stable_pass、1~2 次=flaky、0 次=fail、三次都 skipped=skipped;
某份报告缺该用例时不计入分母但保留在表中。
"""

from __future__ import annotations

import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_SCRIPT = ROOT / "scripts" / "golden_repeat_stats.py"


def _load():
    spec = importlib.util.spec_from_file_location("golden_repeat_stats_mod", _SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


st = _load()


def _rep(rows):
    return {"results": rows}


def test_aggregate_classifies_stable_flaky_fail_skipped():
    reports = [
        _rep(
            [
                {"id": "c1", "ok": True},
                {"id": "c2", "ok": True},
                {"id": "c3", "ok": False},
                {"id": "c4", "skipped": True},
            ]
        ),
        _rep(
            [
                {"id": "c1", "ok": True},
                {"id": "c2", "ok": False},
                {"id": "c3", "ok": False},
                {"id": "c4", "skipped": True},
            ]
        ),
        _rep(
            [
                {"id": "c1", "ok": True},
                {"id": "c2", "ok": False},
                {"id": "c3", "ok": False},
                {"id": "c4", "skipped": True},
            ]
        ),
    ]
    out = st.aggregate(reports)
    by_id = {c["id"]: c for c in out["cases"]}
    assert by_id["c1"]["status"] == "stable_pass"
    assert by_id["c2"] == {
        "id": "c2",
        "runs": 3,
        "passes": 1,
        "pass_rate": 0.3333,
        "status": "flaky",
    }
    assert by_id["c3"]["status"] == "fail" and by_id["c3"]["passes"] == 0
    assert by_id["c4"]["status"] == "skipped" and by_id["c4"]["runs"] == 0

    s = out["summary"]
    assert s["cases_total"] == 4
    assert s["cases_graded"] == 3
    assert s["cases_skipped"] == 1
    # (3+1+0) / (3+3+3) = 4/9
    assert s["mean_pass_rate"] == 0.4444
    # 各次通过率 2/3, 1/3, 1/3 → 中位数 0.3333、极差 0.3334、p95 取最大值 0.6667
    assert s["run_pass_rates"] == [0.6667, 0.3333, 0.3333]
    assert s["median_pass_rate"] == 0.3333
    assert s["range_pass_rate"] == 0.3334
    assert s["p95_pass_rate"] == 0.6667
    assert s["strict_pass_cases"] == 1
    assert s["flaky_ids"] == ["c2"]
    assert s["always_fail_ids"] == ["c3"]
    assert s["skipped_ids"] == ["c4"]


def test_missing_case_in_one_report_narrows_denominator():
    reports = [
        _rep([{"id": "c1", "ok": True}]),
        _rep([{"id": "c1", "ok": True}]),
        _rep([]),
    ]
    out = st.aggregate(reports)
    c1 = out["cases"][0]
    assert c1["runs"] == 2 and c1["passes"] == 2 and c1["status"] == "stable_pass"


def test_render_markdown_lists_only_problem_cases():
    reports = [
        _rep([{"id": "ok1", "ok": True}, {"id": "bad1", "ok": False}]),
        _rep([{"id": "ok1", "ok": True}, {"id": "bad1", "ok": True}]),
    ]
    md = st.render_markdown(st.aggregate(reports))
    assert "波动 flaky 1 条" in md
    assert "bad1" in md and "ok1" not in md.split("| 用例 |")[-1]
    assert "波动" in md
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
