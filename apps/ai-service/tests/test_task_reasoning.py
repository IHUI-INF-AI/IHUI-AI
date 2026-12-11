# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""计划台账与依赖图判据的纯单元测试（零模型、零网络）。"""

from __future__ import annotations

from app.services.task_reasoning import (
    PlanLedger,
    build_plan_nudge,
    plan_batches,
)


def _steps() -> list[dict]:
    return [
        {"id": "list", "tool": "list_files", "arguments": {"path": "."}},
        {"id": "read", "tool": "read_file", "arguments": {"path": "a.txt"}, "depends_on": ["list"]},
        {"id": "sum", "tool": "summarize", "arguments": {"path": "a.txt"}, "depends_on": ["read"]},
    ]


def test_register_and_audit_pending() -> None:
    ledger = PlanLedger(goal="读文件并总结")
    assert ledger.register(_steps()) == []
    issues = ledger.audit()
    assert [issue.kind for issue in issues] == ["pending", "pending", "pending"]
    assert [issue.step_id for issue in issues] == ["list", "read", "sum"]


def test_mark_inner_results_and_complete() -> None:
    ledger = PlanLedger()
    ledger.register(_steps())
    ledger.mark_result_items(
        [
            {"id": "list", "tool": "list_files", "ok": True},
            {"id": "read", "tool": "read_file", "ok": False, "error": "not found"},
        ]
    )
    issues = ledger.audit()
    assert [issue.kind for issue in issues] == ["failed", "pending"]
    assert issues[0].detail == "not found"

    ledger.mark_result_items([{"id": "read", "tool": "read_file", "ok": True}])
    ledger.mark_result_items([{"id": "sum", "tool": "summarize", "ok": True}])
    assert ledger.audit() == []


def test_external_retry_resolves_failed_step() -> None:
    ledger = PlanLedger()
    ledger.register(_steps())
    ledger.mark_result_items([{"id": "list", "tool": "list_files", "ok": False, "error": "x"}])
    assert ledger.resolve_external(
        tool="list_files", args={"path": "."}, ok=True
    )
    step = ledger.steps[0]
    assert step.status == "succeeded"
    assert step.attempts == 2


def test_new_plan_replaces_old_failures() -> None:
    ledger = PlanLedger()
    ledger.register(_steps())
    ledger.mark_result_items([{"id": "list", "tool": "list_files", "ok": False}])
    assert ledger.audit()
    ledger.register(
        [{"id": "alt", "tool": "file_search", "arguments": {"q": "a"}}],
        generation=2,
    )
    assert ledger.generation == 2
    assert ledger.audit()[0].step_id == "alt"


def test_plan_batches_follows_dependencies() -> None:
    batches, errors = plan_batches(_steps())
    assert errors == []
    assert batches == [["list"], ["read"], ["sum"]]


def test_plan_batches_parallel_ready_nodes() -> None:
    batches, errors = plan_batches(
        [
            {"id": "root", "tool": "a"},
            {"id": "b", "tool": "b", "depends_on": ["root"]},
            {"id": "c", "tool": "c", "depends_on": ["root"]},
        ]
    )
    assert errors == []
    assert sorted(batches[1]) == ["b", "c"]


def test_plan_batches_rejects_cycle_and_unknown_dep() -> None:
    batches, errors = plan_batches(
        [
            {"id": "a", "tool": "a", "depends_on": ["b"]},
            {"id": "b", "tool": "b", "depends_on": ["a"]},
        ]
    )
    assert batches == []
    assert any("环" in error for error in errors)

    batches, errors = plan_batches(
        [{"id": "a", "tool": "a", "depends_on": ["missing"]}]
    )
    assert batches == []
    assert any("未知步骤" in error for error in errors)


def test_nudge_lists_gaps_and_exit() -> None:
    ledger = PlanLedger()
    ledger.register(_steps())
    ledger.mark_result_items([{"id": "list", "tool": "list_files", "ok": False, "error": "权限不足"}])
    text = build_plan_nudge(ledger.audit())
    assert "计划未收口" in text
    assert "list · list_files" in text
    assert "权限不足" in text
    assert "不要把未执行写成已完成" in text
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
