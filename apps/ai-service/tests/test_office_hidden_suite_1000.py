# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P1-6 中文企业办公隐藏集 1000 条扩容的回归锁（2026-12-17）。"""

from __future__ import annotations

import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_SUITE = ROOT / "tests" / "golden" / "chinese_office_hidden_golden_1000.jsonl"
_BASE = ROOT / "tests" / "golden" / "chinese_office_hidden_golden.jsonl"
_EXPANDER = ROOT / "scripts" / "expand_office_hidden_suite.py"
_PLACEHOLDER = re.compile(r"\{[a-zA-Z_]+\}")


def _load(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


expander = _load("expand_office_hidden_suite", _EXPANDER)


def _rows():
    assert _SUITE.exists(), "1000 条中文企业办公隐藏集未生成"
    return [json.loads(l) for l in _SUITE.read_text(encoding="utf-8").splitlines() if l.strip()]


def test_suite_1000_has_expected_bucket_quotas():
    rows = _rows()
    assert len(rows) == 1000
    counts: dict[str, int] = {}
    for r in rows:
        counts[r["bucket"]] = counts.get(r["bucket"], 0) + 1
    assert counts == expander.QUOTA
    assert sum(expander.QUOTA.values()) == 1000


def test_suite_1000_ids_and_requests_are_unique():
    rows = _rows()
    ids = [r["id"] for r in rows]
    reqs = [r["request"] for r in rows]
    assert len(set(ids)) == 1000
    assert len(set(reqs)) == 1000
    assert ids[0] == "fc-office-001" and ids[-1] == "fc-office-1000"


def test_suite_1000_prefix_keeps_original_21_cases():
    rows = _rows()
    base = [json.loads(l) for l in _BASE.read_text(encoding="utf-8").splitlines() if l.strip()]
    assert len(base) == 21
    assert [r["id"] for r in rows[:21]] == [r["id"] for r in base]
    assert [r["request"] for r in rows[:21]] == [r["request"] for r in base]
    assert [r["bucket"] for r in rows[:21]] == [r["bucket"] for r in base]


def test_suite_1000_every_case_is_gradable_and_whitelisted():
    rows = _rows()
    runner = _load("fc_golden_runner_office_1000", ROOT / "scripts" / "run_function_call_golden.py")
    for r in rows:
        assert r["request"].strip()
        assert r["mode"] == "multi_round"
        assert r.get("must_include") or r.get("must_include_any") or r.get("must_answer_any"), r["id"]
        assert not _PLACEHOLDER.search(r["request"]), r["id"]
        proj, untested = runner._project_for_agent(r)
        assert untested == [], (r["id"], untested)
        assert runner._agent_ungradable_reason(proj) == "", r["id"]


def test_suite_1000_every_case_has_positive_tool_rule_or_allow_no_call():
    """每条用例要么有正向工具判据，要么显式允许零调用（纯问答）。

    2026-12-21 线上实测 270-305 批纯算术（只回数字）缺 allow_no_call，导致
    「答案全对」仍被「未调用任何工具」判 FAIL；生成器与快照已同步补齐。
    """
    rows = _rows()
    bad = [
        r["id"]
        for r in rows
        if not (
            r.get("must_include")
            or r.get("must_include_any")
            or r.get("must_call_args_any")
            or r.get("allow_no_call")
        )
    ]
    assert bad == [], f"缺少正向工具判据又未允许零调用: {bad}"
    for r in rows:
        if r.get("allow_no_call") and not (
            r.get("must_include")
            or r.get("must_include_any")
            or r.get("must_call_args_any")
        ):
            assert r.get("must_answer_any") or r.get("must_answer_all"), r["id"]


def test_suite_1000_rebuild_matches_checked_in_snapshot():
    rows = _rows()
    rebuilt = expander.build_suite_1000()
    assert [r["id"] for r in rebuilt] == [r["id"] for r in rows]
    assert [r["request"] for r in rebuilt] == [r["request"] for r in rows]
    assert rebuilt == rows