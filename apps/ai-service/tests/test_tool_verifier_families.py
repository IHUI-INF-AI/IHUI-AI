# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具结果校验的家族归一与动作族判定（2026-12-05）。

背景：mcp_server 侧共 165 个工具名，原四个家族只覆盖 6 个；本用例钉住
「mcp 前缀/驼峰归一」与「动作族只判有证据的」两条边界。
"""

from __future__ import annotations

from app.services.tool_result_verifier import (
    MUTATE_TOOLS,
    family_of,
    normalize_tool_name,
    verify_tool_result,
)


def test_normalize_strips_mcp_prefix() -> None:
    assert normalize_tool_name("mcp__fs__write_file") == "write_file"
    # server 段有语义时（browser_ 前缀），工具段本身是 click_element，
    # 归族由 family_of 的候选集兜住，归一结果仍是工具段。
    assert normalize_tool_name("mcp__browser__click_element") == "click_element"
    assert family_of("mcp__browser__click_element") == "mutate"


def test_normalize_camel_case() -> None:
    assert normalize_tool_name("WriteFile") == "write_file"
    assert normalize_tool_name("CreateArtifact") == "create_artifact"
    assert normalize_tool_name("browser-click-element") == "browser_click_element"


def test_family_mapping() -> None:
    assert family_of("write_file") == "write"
    assert family_of("mcp__fs__write_file") == "write"
    assert family_of("edit_file") == "edit"
    assert family_of("run_command") == "run"
    assert family_of("read_file") == "search"
    assert family_of("create_artifact") == "mutate"
    assert family_of("edu_create_refund") == "mutate"
    assert family_of("together_chat") == "unknown"


def test_mutate_without_receipt_is_suspect() -> None:
    verdict = verify_tool_result("browser_click_element", {}, "")
    assert verdict.verdict == "suspect"
    assert "没有回执" in verdict.reason


def test_mutate_ok_false_is_fail() -> None:
    verdict = verify_tool_result("create_artifact", {}, {"ok": False, "error": "disk full"})
    assert verdict.verdict == "fail"
    assert "disk full" in verdict.reason


def test_mutate_status_failed_is_fail() -> None:
    verdict = verify_tool_result("edu_create_refund", {}, {"status": "rejected"})
    assert verdict.verdict == "fail"


def test_mutate_with_receipt_passes() -> None:
    assert verify_tool_result("edu_create_refund", {}, {"refund_id": "r-1"}).verdict == "pass"
    assert verify_tool_result("create_artifact", {}, {"ok": True, "artifact_id": "a-9"}).verdict == "pass"


def test_mutate_payload_without_receipt_keys_is_suspect() -> None:
    verdict = verify_tool_result("computer_mouse_click", {}, {"note": "clicked"})
    assert verdict.verdict == "suspect"
    assert "可核对字段" in verdict.reason


def test_write_family_survives_prefix() -> None:
    verdict = verify_tool_result("mcp__fs__write_file", {}, {"ok": True, "changed": False})
    assert verdict.verdict == "suspect"


def test_unknown_tool_stays_pass() -> None:
    assert verify_tool_result("together_chat", {}, "").verdict == "pass"
    assert verify_tool_result("together_chat", {}, None).verdict == "pass"


def test_error_wins_over_family() -> None:
    verdict = verify_tool_result("create_artifact", {}, None, error="boom")
    assert verdict.verdict == "fail"
    assert "boom" in verdict.reason


def test_mutate_tool_list_is_explicit() -> None:
    # 动作族必须显式列举，不允许前缀通配（否则 read 类会被误判）。
    assert "browser_click_element" in MUTATE_TOOLS
    assert "browser_screenshot" not in MUTATE_TOOLS
    assert "edu_list_payment_records" not in MUTATE_TOOLS
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
