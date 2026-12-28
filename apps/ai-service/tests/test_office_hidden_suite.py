# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P1-6 中文企业办公隐藏集 + 分桶统计的回归锁。"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_SUITE = ROOT / "tests" / "golden" / "chinese_office_hidden_golden.jsonl"
_BUILDER = ROOT / "scripts" / "build_office_hidden_suite.py"
_STATS = ROOT / "scripts" / "golden_bucket_stats.py"


def _load(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


builder = _load("build_office_hidden_suite", _BUILDER)
stats = _load("golden_bucket_stats", _STATS)


def test_hidden_suite_has_seven_buckets_three_each():
    assert _SUITE.exists(), "中文办公隐藏集未生成"
    rows = [json.loads(l) for l in _SUITE.read_text(encoding="utf-8").splitlines() if l.strip()]
    assert len(rows) == 21
    counts: dict[str, int] = {}
    for r in rows:
        counts[r["bucket"]] = counts.get(r["bucket"], 0) + 1
        assert r["request"].strip()
        assert r["mode"] == "multi_round"
        assert r.get("must_include") or r.get("must_include_any") or r.get("must_answer_any"), r["id"]
    assert counts == {b: 3 for b in builder.BUCKETS}
    rebuilt = builder.build_suite()
    assert [r["id"] for r in rebuilt] == [r["id"] for r in rows]
    assert [r["request"] for r in rebuilt] == [r["request"] for r in rows]


def test_every_hidden_case_tool_hits_via_agent_whitelist():
    """隐藏集点名的正向工具必须在 agent 档白名单内,否则会被投影裁成不可判。"""
    rows = [json.loads(l) for l in _SUITE.read_text(encoding="utf-8").splitlines() if l.strip()]
    runner = _load("fc_golden_runner_office", ROOT / "scripts" / "run_function_call_golden.py")
    for r in rows:
        _proj, untested = runner._project_for_agent(r)
        # 允许 forbidden 里有白名单外工具被记 untested? 不允许:全部夹具工具都在档内
        assert untested == [], (r["id"], untested)
        assert runner._agent_ungradable_reason(_proj) == "", r["id"]


def test_bucket_stats_summarizes_graded_skipped_missing_and_failed():
    buckets = {
        "a1": "请假",
        "a2": "请假",
        "a3": "请假",
        "b1": "表格",
        "b2": "表格",
        "c1": "审批",
    }
    results = [
        {"id": "a1", "ok": True},
        {"id": "a2", "ok": False, "reasons": ["x"]},
        {"id": "a3", "ok": False, "skipped": True},
        {"id": "b1", "ok": True},
        # b2 缺失(跑批中断)
        {"id": "c1", "ok": False},
    ]
    rows = stats.summarize(results, buckets)
    by = {r["bucket"]: r for r in rows}
    assert [r["bucket"] for r in rows] == ["请假", "表格", "审批"]
    assert by["请假"] == {
        "bucket": "请假",
        "total": 3,
        "graded": 2,
        "passed": 1,
        "failed": 1,
        "skipped": 1,
        "missing": 0,
        "pass_rate": 0.5,
        "failed_ids": ["a2"],
        "skipped_ids": ["a3"],
    }
    assert by["表格"]["graded"] == 1 and by["表格"]["missing"] == 1
    assert by["审批"]["passed"] == 0 and by["审批"]["pass_rate"] == 0.0
    md = stats.render_markdown(rows)
    assert "| 请假 | 1/2 | 50.0% | 1 | 0 | a2 |" in md
    assert "| 表格 | 1/1 | 100.0% | 0 | 1 | — |" in md


def test_bucket_stats_no_graded_has_no_rate():
    rows = stats.summarize([], {"x": "交付物"})
    assert rows[0]["graded"] == 0 and rows[0]["pass_rate"] is None
    assert "—" in stats.render_markdown(rows)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
