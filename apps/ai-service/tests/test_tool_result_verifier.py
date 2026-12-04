# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具结果事后校验的逐规则测试（纯函数，不执行工具）。"""

from __future__ import annotations

from types import SimpleNamespace

from app.services.tool_result_verifier import (
    VerifyVerdict,
    apply_verdict,
    verify_tool_result,
    verify_tool_results,
)


def test_error_wins_and_keeps_next_step() -> None:
    verdict = verify_tool_result("write_file", {}, None, error="permission denied")
    assert verdict.verdict == "fail"
    assert "permission denied" in verdict.reason
    assert verdict.hint


def test_write_changed_false_is_suspect() -> None:
    verdict = verify_tool_result("write_file", {}, {"ok": True, "changed": False})
    assert verdict.verdict == "suspect"
    assert "changed=false" in verdict.reason


def test_write_equal_bytes_is_suspect() -> None:
    verdict = verify_tool_result(
        "write_file", {}, {"ok": True, "bytesBefore": 12, "bytesAfter": 12}
    )
    assert verdict.verdict == "suspect"
    assert "字节数相同" in verdict.reason


def test_write_created_with_equal_bytes_is_pass() -> None:
    verdict = verify_tool_result(
        "write_file", {}, {"ok": True, "created": True, "bytesBefore": 0, "bytesAfter": 0}
    )
    assert verdict.ok


def test_edit_zero_occurrences_is_fail() -> None:
    verdict = verify_tool_result("edit_file", {}, {"ok": True, "occurrences": 0})
    assert verdict.verdict == "fail"
    assert "命中 0 处" in verdict.reason


def test_edit_changed_false_is_suspect() -> None:
    verdict = verify_tool_result("edit_file", {}, {"ok": True, "occurrences": 1, "changed": False})
    assert verdict.verdict == "suspect"


def test_edit_dry_run_is_pass() -> None:
    verdict = verify_tool_result(
        "edit_file", {"dryRun": True}, {"ok": True, "occurrences": 1, "changed": False}
    )
    assert verdict.ok


def test_run_nonzero_exit_is_fail() -> None:
    verdict = verify_tool_result(
        "run_command", {}, {"exit_code": 2, "stderr": "module not found"}
    )
    assert verdict.verdict == "fail"
    assert "退出码 2" in verdict.reason
    assert "module not found" in verdict.reason


def test_run_zero_exit_is_pass() -> None:
    assert verify_tool_result("run_command", {}, {"exit_code": 0, "stdout": "ok"}).ok


def test_run_ok_false_is_fail() -> None:
    verdict = verify_tool_result("run_command", {}, {"ok": False, "error": "timeout"})
    assert verdict.verdict == "fail"


def test_search_empty_is_suspect() -> None:
    verdict = verify_tool_result("grep", {}, "")
    assert verdict.verdict == "suspect"
    assert "为空" in verdict.reason


def test_search_zero_total_is_suspect() -> None:
    verdict = verify_tool_result("grep", {}, {"total": 0, "entries": []})
    assert verdict.verdict == "suspect"
    assert "0 条" in verdict.reason


def test_search_truncated_is_suspect() -> None:
    verdict = verify_tool_result("glob", {}, {"total": 5, "truncated": True})
    assert verdict.verdict == "suspect"
    assert "截断" in verdict.reason


def test_search_normal_is_pass() -> None:
    assert verify_tool_result("grep", {}, {"total": 3, "entries": ["a"]}).ok


def test_broken_json_is_suspect() -> None:
    verdict = verify_tool_result("unknown_tool", {}, '{"ok": true,')
    assert verdict.verdict == "suspect"
    assert "无法解析" in verdict.reason


def test_unstructured_text_is_pass() -> None:
    assert verify_tool_result("unknown_tool", {}, "plain text").ok


def test_apply_verdict_to_dict_preserves_fields() -> None:
    item = SimpleNamespace(result={"ok": True, "changed": False}, name="write_file")
    apply_verdict(item, VerifyVerdict("suspect", "why", "how"))
    assert item.result["ok"] is True
    assert item.result["_verify"]["verdict"] == "suspect"
    assert item.result["_verify"]["hint"] == "how"


def test_apply_verdict_to_string_appends_marker() -> None:
    item = SimpleNamespace(result="raw output", name="run_command")
    apply_verdict(item, VerifyVerdict("fail", "exit 1", "read stderr"))
    assert "raw output" in item.result
    assert "[VERIFY:fail]" in item.result
    assert "read stderr" in item.result


def test_pass_verdict_does_not_touch_result() -> None:
    item = SimpleNamespace(result={"ok": True}, name="write_file")
    apply_verdict(item, VerifyVerdict("pass"))
    assert item.result == {"ok": True}


def test_verify_tool_results_pairs_by_id_not_order() -> None:
    calls = [
        SimpleNamespace(id="a", args={"dryRun": True}),
        SimpleNamespace(id="b", args={}),
    ]
    results = [
        SimpleNamespace(tool_call_id="b", name="edit_file", result={"ok": True, "occurrences": 1, "changed": False}, error=None),
        SimpleNamespace(tool_call_id="a", name="edit_file", result={"ok": True, "occurrences": 1, "changed": False}, error=None),
    ]
    verify_tool_results(calls, results)
    assert results[0].result["_verify"]["verdict"] == "suspect"
    assert "_verify" not in results[1].result


def _loop_with_failing_write() -> tuple[object, list[object]]:
    from app.services.agent_loop_v2 import AgentLoopV2

    loop = object.__new__(AgentLoopV2)
    calls = [SimpleNamespace(id="c1", args={})]
    results = [
        SimpleNamespace(
            tool_call_id="c1",
            name="write_file",
            result={"ok": True, "changed": False},
            error=None,
        )
    ]
    return loop, [calls, results]


def test_loop_verifier_default_on_and_rollback_off(monkeypatch) -> None:
    # 2026-12-05 放量第一批：默认开，只追加 _verify 结论，不改原始结果。
    monkeypatch.delenv("AGENT_TOOL_VERIFIER_ENABLED", raising=False)
    loop, (calls, results) = _loop_with_failing_write()
    returned = loop._verify_tool_results(calls, results)
    assert returned[0].result["_verify"]["verdict"] == "suspect"
    assert returned[0].result["ok"] is True

    # 显式 false = 回滚旧行为（零改动返回）。
    monkeypatch.setenv("AGENT_TOOL_VERIFIER_ENABLED", "false")
    loop2, (calls2, results2) = _loop_with_failing_write()
    returned2 = loop2._verify_tool_results(calls2, results2)
    assert returned2[0].result == {"ok": True, "changed": False}


def test_loop_verifier_switch_on_applies_verdict(monkeypatch) -> None:
    monkeypatch.setenv("AGENT_TOOL_VERIFIER_ENABLED", "1")
    loop, (calls, results) = _loop_with_failing_write()
    returned = loop._verify_tool_results(calls, results)
    assert returned[0].result["_verify"]["verdict"] == "suspect"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
