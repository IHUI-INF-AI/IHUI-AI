# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import score


@pytest.fixture(scope="module")
def registry():
    return score.load_registry()


def case(**overrides):
    base = {
        "id": "t-001",
        "domain": "code",
        "user": "读一下文件",
        "expected_tools": ["read_file"],
        "alternatives": [],
        "required_args": {"read_file": ["path"]},
        "forbidden_tools": [],
        "_line": 1,
    }
    base.update(overrides)
    return base


def test_top1_and_args_pass(registry):
    result = score.score_case(case(), {"tool_calls": [{"name": "read_file", "arguments": {"path": "a.ts"}}]}, registry)
    assert result["top1"] is True
    assert result["top3"] is True
    assert result["arg_pass"] is True
    assert result["arg_problems"] == []


def test_wrong_tool_but_alternative_in_top3(registry):
    result = score.score_case(
        case(alternatives=["list_files"]),
        {"tool_calls": [{"name": "write_file", "arguments": {"path": "a", "content": "x"}}, {"name": "list_files", "arguments": {"path": "."}}]},
        registry,
    )
    assert result["top1"] is False
    assert result["top3"] is True
    assert result["arg_pass"] is True


def test_missing_required_arg(registry):
    result = score.score_case(case(), {"tool_calls": [{"name": "read_file", "arguments": {}}]}, registry)
    assert result["arg_pass"] is False
    assert "缺 path" in result["arg_problems"]


def test_sequence_hit_allows_extra_calls(registry):
    result = score.score_case(
        case(expected_tools=["edu_list_arrears", "edu_send_fee_reminder_batch"], required_args={}),
        {
            "tool_calls": [
                {"name": "edu_list_arrears", "arguments": {"keyword": "三年级二班"}},
                {"name": "todo_write", "arguments": {}},
                {"name": "edu_send_fee_reminder_batch", "arguments": {"enrollmentIds": ["1"]}},
            ]
        },
        registry,
    )
    assert result["sequence"] is True


def test_forbidden_and_invalid_tools(registry):
    result = score.score_case(
        case(),
        {"tool_calls": [{"name": "read_file", "arguments": {"path": "a"}}, {"name": "not_a_tool", "arguments": {}}]},
        registry,
    )
    assert result["invalid_tools"] == ["not_a_tool"]


def test_validate_cases_rejects_unknown_tool(registry):
    errors = score.validate_cases([case(expected_tools=["no_such_tool"])], registry)
    assert any("未注册工具" in error for error in errors)


def test_validate_cases_rejects_bad_arg_key(registry):
    errors = score.validate_cases([case(required_args={"read_file": ["not_a_param"]})], registry)
    assert any("不在 schema" in error for error in errors)


def test_sample_trajectories_summary(registry):
    cases = score.load_cases(Path(__file__).resolve().parents[1] / "cases" / "golden.jsonl")
    case_by_id = {item["id"]: item for item in cases}
    fixture = Path(__file__).resolve().parent / "fixtures" / "sample_trajectories.jsonl"
    trajectories = {}
    for line in fixture.read_text(encoding="utf-8").splitlines():
        if line.strip():
            payload = json.loads(line)
            trajectories[payload["case_id"]] = payload
    results = [score.score_case(case_by_id[item], payload, registry) for item, payload in trajectories.items()]
    summary = score.summarize(results)
    assert summary["cases"] == 7
    assert summary["top1_rate"] == pytest.approx(6 / 7, abs=1e-4)
    assert summary["arg_pass_rate"] == pytest.approx(5 / 7, abs=1e-4)
    assert summary["clean_rate"] == 1.0


def test_production_retrieval_keeps_key_tools_in_top5(registry):
    """生产检索器（不是评测器自带的旧 BM25 副本）必须把关键工具放进 Top5。

    2026-12-06 起 `tool_retrieval` 只做"调生产 `ToolSearchIndex.search()` → 统计"，
    旧副本已删：两套代码曾让别名表从 35 条扩到 177 条后读数纹丝不动，量具本身是坏的。
    """
    import tool_retrieval

    root = Path(__file__).resolve().parents[1]
    index = tool_retrieval.build_production_index()
    checks = [
        ("查一下三年级二班还有哪些学员欠费", "edu_list_arrears"),
        ("按 Ctrl+Shift+A", "computer_keyboard_hotkey"),
        ("读一下 apps/web/src/app.tsx", "read_file"),
        ("查我待审批的请假单", "hr_my_leaves"),
    ]
    for query, expected in checks:
        hits = index.search(query, limit=5)
        top5 = [getattr(hit, "name", str(hit)) for hit in hits]
        assert expected in top5, (query, expected, top5)


def test_production_full_golden_recall_is_measured(registry):
    """golden 集全量召回必须有真实读数，落在合理区间（离线关键词腿）。"""
    import tool_retrieval

    cases = score.load_cases(Path(__file__).resolve().parents[1] / "cases" / "golden.jsonl")
    report = tool_retrieval.evaluate(cases, topk=5)
    assert report["cases"] == len(cases) > 0
    assert 0.70 <= report["recall@5"] <= 1.0, report


def test_production_aliases_present_and_clean(registry):
    """别名表必须存在、非空、无空白项 —— 别名是检索召回的输入，坏了读数会静默塌。"""
    aliases = json.loads((Path(__file__).resolve().parents[1] / "data" / "tool-aliases.json").read_text(encoding="utf-8"))
    assert isinstance(aliases, dict) and aliases, "别名表为空"
    blank = [name for name, value in aliases.items() if not str(value).strip()]
    assert not blank, f"别名空白: {blank[:5]}"


def test_production_heldout_recall_is_measured(registry):
    """heldout 200 条必须量得到召回，且不低于 golden 的口径下限太多。"""
    import tool_retrieval

    root = Path(__file__).resolve().parents[1]
    heldout = score.load_cases(root / "cases" / "heldout.jsonl")
    report = tool_retrieval.evaluate(heldout, topk=5)
    assert report["cases"] == len(heldout) > 0, report
    assert report["recall@5"] >= 0.60, f"heldout 召回塌到 {report['recall@5']:.3f}，检查检索链是否断开"


def test_retrieval_report_shape_is_complete(registry):
    """评测报告必须带 engine 字段 —— 没有它就无法区分"生产检索器"与"旧副本"。"""
    import tool_retrieval

    cases = score.load_cases(Path(__file__).resolve().parents[1] / "cases" / "golden.jsonl")[:5]
    report = tool_retrieval.evaluate(cases, topk=5)
    for key in ("cases", "recall@1", "recall@5", "mrr", "engine"):
        assert key in report, f"报告缺 {key}: {sorted(report)}"
    assert "production" in str(report["engine"]).lower() or "toolsearchindex" in str(report["engine"]).lower(), report["engine"]





# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
