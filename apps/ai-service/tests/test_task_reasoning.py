# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""计划台账与依赖图判据的纯单元测试（零模型、零网络）。"""

from __future__ import annotations

from app.services.task_reasoning import (
    PlanLedger,
    build_plan_nudge,
    extract_plan_refs,
    plan_batches,
    resolve_step_arguments,
    should_restore_plan,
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
    assert "参数" in text and '"path"' in text
    assert "不要把未执行写成已完成" in text


def test_ledger_roundtrip_preserves_failure_state() -> None:
    ledger = PlanLedger(goal="读文件并总结", generation=3)
    ledger.register(_steps(), generation=3)
    ledger.mark_result_items(
        [
            {"id": "list", "tool": "list_files", "ok": False, "error": "权限不足"},
            {"id": "read", "tool": "read_file", "ok": True, "result": {"content": "ok"}},
        ]
    )
    restored = PlanLedger.from_dict(ledger.to_dict())
    assert restored.goal == "读文件并总结"
    assert restored.generation == 3
    assert len(restored.steps) == 3
    assert restored.steps[0].status == "failed"
    assert restored.steps[0].attempts == 1
    assert restored.steps[0].error == "权限不足"
    assert restored.steps[0].arguments == {"path": "."}
    assert restored.steps[1].status == "succeeded"
    assert restored.steps[1].result == {"content": "ok"}
    assert restored.steps[2].depends_on == ("read",)
    text = build_plan_nudge(restored.audit(), completed=restored.steps)
    assert "已完成、不要重做" in text
    assert "read · read_file" in text
    assert "内容" in text or "content" in text
    assert [issue.step_id for issue in restored.audit()] == ["list", "sum"]


def test_ledger_from_bad_snapshot_returns_empty() -> None:
    assert PlanLedger.from_dict(None).steps == []
    assert PlanLedger.from_dict({"steps": "not-a-list"}).steps == []
    assert PlanLedger.from_dict({"steps": [{"id": "", "tool": ""}]}).steps == []
    bad = PlanLedger.from_dict(
        {
            "generation": "bad",
            "steps": [
                {
                    "id": "a",
                    "tool": "t",
                    "attempts": "bad",
                    "depends_on": "not-a-list",
                }
            ],
        }
    )
    assert bad.generation == 0
    assert bad.steps[0].attempts == 0
    assert bad.steps[0].depends_on == ()


def test_nudge_marks_repeated_failure() -> None:
    ledger = PlanLedger()
    ledger.register([{"id": "write", "tool": "write_file", "arguments": {"path": "a"}}])
    ledger.mark_result_items([{"id": "write", "tool": "write_file", "ok": False, "error": "locked"}])
    ledger.mark_result_items([{"id": "write", "tool": "write_file", "ok": False, "error": "locked"}])
    text = build_plan_nudge(ledger.audit())
    assert "已重试 2 次，禁止原样重试" in text


def test_should_restore_plan_only_for_related_goal() -> None:
    assert should_restore_plan("把合同导出成 PDF 并发给客户", "继续") is True
    assert should_restore_plan("把合同导出成 PDF 并发给客户", "接着把刚才的合同发出去") is True
    assert should_restore_plan("把合同导出成 PDF 并发给客户", "剩下的也做完") is True
    assert should_restore_plan("把合同导出成 PDF 并发给客户", "查一下明天天气") is False
    assert should_restore_plan("", "继续") is False
    assert should_restore_plan("把合同导出成 PDF", "") is False


def test_extract_plan_refs_nested() -> None:
    args = {
        "path": "{{steps.s1.result.path}}",
        "items": [{"id": "{{steps.s2.result.data.0.id}}"}, "no-ref"],
    }
    assert extract_plan_refs(args) == {"s1", "s2"}
    assert extract_plan_refs({"x": "{{steps.bad"}) == set()
    assert extract_plan_refs({"x": "{{steps.查合同.result.编号}}"}) == {"查合同"}


def test_resolve_step_arguments_keeps_types_and_paths() -> None:
    results = {
        "s1": {
            "id": "s1",
            "ok": True,
            "result": {"data": {"id": "TKT-1", "count": 3}, "path": "a/b"},
        },
        "s2": {"id": "s2", "ok": True, "result": [{"id": "X"}]},
    }
    resolved, errors = resolve_step_arguments(
        {
            "id": "{{steps.s1.result.data.id}}",
            "count": "{{ steps.s1.result.data.count }}",
            "label": "编号 {{steps.s1.result.data.id}}",
            "obj": "{{steps.s1.result.data}}",
            "first": "{{steps.s2.result.0.id}}",
            "cn": "{{steps.查合同.result.编号}}",
        },
        {**results, "查合同": {"ok": True, "result": {"编号": "HT-7"}}},
    )
    assert errors == []
    assert resolved["id"] == "TKT-1"
    assert resolved["count"] == 3
    assert resolved["label"] == "编号 TKT-1"
    assert resolved["obj"] == {"id": "TKT-1", "count": 3}
    assert resolved["first"] == "X"
    assert resolved["cn"] == "HT-7"


def test_resolve_step_arguments_reports_unresolved() -> None:
    _, errors = resolve_step_arguments(
        {"id": "{{steps.missing.result.id}}"}, {}
    )
    assert errors and "不存在" in errors[0]

    _, errors = resolve_step_arguments(
        {"id": "{{steps.s1.result.nope}}"},
        {"s1": {"ok": True, "result": {"id": "TKT-1"}}},
    )
    assert errors and "无法解析" in errors[0]

    _, errors = resolve_step_arguments(
        {"id": "{{steps.s1.result.id}}"},
        {"s1": {"ok": False, "error": "boom", "result": None}},
    )
    assert errors and "未成功" in errors[0]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
