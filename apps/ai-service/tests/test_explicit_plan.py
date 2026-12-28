# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""显式指令补步编译器单测(2026-12-14 立)。"""

from __future__ import annotations

from app.core.explicit_plan import (
    build_compare_plan,
    build_copy_rename_plan,
    build_move_rename_plan,
    build_plan,
    build_ticket_plan,
)


def test_compare_plan_base0_uses_history_filename() -> None:
    goal = (
        "Move 'previous_report.pdf' in document directory to temp as well and "
        "having final report also there, proceed to juxtapose it with "
        "'previous_report.pdf' to detect any critical alterations."
    )
    context = (
        "Move 'final_report.pdf' within document directory to 'temp' directory "
        "in document. Make sure to create the directory"
    )
    plan = build_compare_plan(
        goal, {"cd", "diff"}, {"cd", "mv"}, context=context
    )
    assert [step.name for step in plan] == ["cd", "diff"]
    assert plan[0].args == {"folder": "temp"}
    assert plan[1].args == {
        "file_name1": "final_report.pdf",
        "file_name2": "previous_report.pdf",
    }


def test_compare_plan_skips_when_diff_already_executed() -> None:
    goal = "Compare 'a.txt' and 'b.txt'."
    assert build_compare_plan(goal, {"diff"}, {"diff"}) == []


def test_compare_plan_skips_when_diff_not_available() -> None:
    goal = "Compare 'a.txt' and 'b.txt'."
    assert build_compare_plan(goal, {"cd"}, set()) == []


def test_compare_plan_requires_two_known_files() -> None:
    goal = "Juxtapose it to detect alterations."
    assert build_compare_plan(goal, {"diff"}, set()) == []


def test_compare_plan_orders_with_target_second() -> None:
    goal = "Compare 'new.txt' with 'old.txt'."
    plan = build_compare_plan(goal, {"diff"}, set())
    assert plan[-1].args == {"file_name1": "new.txt", "file_name2": "old.txt"}


def test_copy_rename_plan_base9() -> None:
    goal = (
        "Make a copy of 'FinalReport.txt' to the 'Archives' directory inside "
        "the 'Documentation' folder, while ensuring the duplicate is preserved "
        "as 'ArchivedFinalReport2024.txt'."
    )
    plan = build_copy_rename_plan(goal, {"cd", "mv", "cp"}, {"cd", "cp"})
    assert [step.name for step in plan] == ["cd", "mv"]
    assert plan[0].args == {"folder": "Archives"}
    assert plan[1].args == {
        "source": "FinalReport.txt",
        "destination": "ArchivedFinalReport2024.txt",
    }


def test_copy_rename_plan_emits_copy_when_not_executed() -> None:
    goal = (
        "Make a copy of 'FinalReport.txt' to 'Archives' and rename it "
        "'ArchivedFinalReport2024.txt'."
    )
    plan = build_copy_rename_plan(goal, {"cd", "mv", "cp"}, {"cd"})
    assert [step.name for step in plan] == ["cp", "cd", "mv"]
    assert plan[0].args == {"source": "FinalReport.txt", "destination": "Archives"}


def test_copy_rename_plan_skips_without_copy_tool() -> None:
    goal = (
        "Make a copy of 'FinalReport.txt' to 'Archives' and rename it "
        "'ArchivedFinalReport2024.txt'."
    )
    assert build_copy_rename_plan(goal, {"cd", "mv"}, {"cd"}) == []


def test_move_rename_plan_emits_move_cd_mv() -> None:
    goal = (
        "Transfer 'temp_notes.txt' into the 'archives' directory and then "
        "rename it to 'notes_2024.txt'."
    )
    plan = build_move_rename_plan(goal, {"cd", "mv"}, set())
    assert [step.name for step in plan] == ["mv", "cd", "mv"]
    assert plan[0].args == {"source": "temp_notes.txt", "destination": "archives"}
    assert plan[2].args == {"source": "temp_notes.txt", "destination": "notes_2024.txt"}


def test_build_plan_prefers_compare_over_copy_rename() -> None:
    goal = (
        "Copy 'a.txt' to 'out' and compare 'a.txt' with 'b.txt'."
    )
    plan = build_plan(goal, {"cd", "diff", "cp", "mv"}, {"cd", "cp"})
    assert [step.name for step in plan] == ["cd", "diff"]


def test_build_plan_empty_for_plain_single_action() -> None:
    goal = "Move 'a.txt' to 'out'."
    assert build_plan(goal, {"cd", "mv"}, {"cd"}) == []


def test_ticket_plan_gets_ticket_and_resolves_with_given_text() -> None:
    goal = (
        "Retrieve ticket 987654 and resolve it. Summarize the resolution as: "
        "'Fixed through manual troubleshooting techniques.'"
    )
    plan = build_ticket_plan(goal, {"get_ticket", "resolve_ticket"}, set())
    assert [step.name for step in plan] == ["get_ticket", "resolve_ticket"]
    assert plan[0].args == {"ticket_id": 987654}
    assert plan[1].args["resolution"] == "Fixed through manual troubleshooting techniques."


def test_read_before_sort_plan_reads_named_file() -> None:
    goal = "Display the contents of 'archive_summary.txt' and sort it alphabetically."
    plan = build_plan(goal, {"cat", "sort"}, set())
    assert [step.name for step in plan] == ["cat", "sort"]
    assert plan[0].args == {"file_name": "archive_summary.txt"}


def test_read_content_plan_uses_last_history_filename() -> None:
    goal = "What's inside the last file displayed?"
    context = "ls() -> report.txt, final_report.pdf"
    plan = build_plan(goal, {"cat"}, set(), context=context)
    assert [step.name for step in plan] == ["cat"]
    assert plan[0].args == {"file_name": "final_report.pdf"}


def test_compare_plan_uses_last_two_history_names_for_pronoun_tail() -> None:
    goal = "Now compare the two files for me."
    context = "we have report_draft.txt and report_final.txt"
    plan = build_compare_plan(goal, {"diff"}, set(), context=context)
    assert [step.name for step in plan] == ["diff"]
    assert plan[0].args == {
        "file_name1": "report_draft.txt",
        "file_name2": "report_final.txt",
    }


def test_navigate_plan_base9_turn0() -> None:
    goal = (
        "I remember I should have a document called 'FinalReport.txt' in the "
        "'Documentation' folder."
    )
    plan = build_plan(goal, {"cd"}, set())
    assert [step.name for step in plan] == ["cd"]
    assert plan[0].args == {"folder": "Documentation"}


def test_create_file_plan_enters_target_directory_first() -> None:
    goal = (
        "Draft a document titled 'project_summary.txt' right here in "
        "documents directory."
    )
    plan = build_plan(goal, {"cd", "touch"}, set())
    assert [step.name for step in plan] == ["cd", "touch"]
    assert plan[0].args == {"folder": "documents"}
    assert plan[1].args == {"file_name": "project_summary.txt"}


def test_navigate_plan_skips_when_cd_already_executed() -> None:
    goal = "I remember 'FinalReport.txt' is in the 'Documentation' folder."
    assert build_plan(goal, {"cd"}, {"cd"}) == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
