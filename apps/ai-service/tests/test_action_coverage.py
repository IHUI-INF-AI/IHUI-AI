# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""action_coverage 判据单测(2026-12-14)。"""

from app.core.action_coverage import (
    build_action_coverage_nudge,
    extract_requested_actions,
    missing_actions,
)


def _kinds(goal: str) -> set[str]:
    return {spec.kind for spec in extract_requested_actions(goal)}


def test_copy_rename_goal() -> None:
    goal = (
        "Make a copy of 'FinalReport.txt' to the 'Archives' directory, "
        "ensuring the duplicate is preserved as 'ArchivedFinalReport2024.txt'."
    )
    assert {"copy", "rename"} <= _kinds(goal)


def test_display_and_sort_goal() -> None:
    goal = (
        "Within the 'MonthlySummary.docx' file, display the content and sort it "
        "alphabetically by line."
    )
    assert {"read", "sort"} <= _kinds(goal)


def test_move_and_compare_goal() -> None:
    goal = (
        "Move 'previous_report.pdf' in document directory to temp as well and "
        "proceed to juxtapose it with 'previous_report.pdf'."
    )
    assert {"move", "compare"} <= _kinds(goal)


def test_copy_rename_missing_rename() -> None:
    goal = (
        "Make a copy of 'FinalReport.txt' to the 'Archives' directory, "
        "ensuring the duplicate is preserved as 'ArchivedFinalReport2024.txt'."
    )
    missing = missing_actions(goal, {"cp"})
    assert [spec.kind for spec in missing] == ["rename"]


def test_copy_rename_complete() -> None:
    goal = "Copy the file to Archives and rename it to 2024_backup.txt."
    assert missing_actions(goal, {"cp", "mv"}) == []


def test_display_sort_missing_read() -> None:
    goal = "Display the content of MonthlySummary.docx and sort it alphabetically."
    missing = missing_actions(goal, {"sort"})
    assert [spec.kind for spec in missing] == ["read"]


def test_find_out_is_not_search() -> None:
    assert "search" not in _kinds("Find out how many lines are in the sorted file.")


def test_memory_sentence_has_no_action() -> None:
    assert extract_requested_actions("I remember I should have a document there.") == []


def test_nudge_lists_missing_and_done() -> None:
    missing = [spec for spec in extract_requested_actions(
        "Copy the file to Archives and rename it to 2024_backup.txt."
    ) if spec.kind == "rename"]
    text = build_action_coverage_nudge(missing, {"cp"})
    assert "重命名" in text
    assert "cp" in text


def test_compare_nudge_names_diff_tool() -> None:
    missing = [spec for spec in extract_requested_actions(
        "Move it to temp and juxtapose it with the previous report."
    ) if spec.kind == "compare"]
    text = build_action_coverage_nudge(missing, {"cd", "mv"})
    assert "比较/对比" in text
    assert "diff" in text


def test_nudge_never_names_unavailable_tools() -> None:
    missing = [spec for spec in extract_requested_actions(
        "Move it to temp and juxtapose it with the previous report."
    ) if spec.kind == "compare"]
    text = build_action_coverage_nudge(missing, {"cd", "mv"}, {"cd", "mv", "diff"})
    assert "diff" in text
    assert "compare_files" not in text
    assert "可用：compare" not in text
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
