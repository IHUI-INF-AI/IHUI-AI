# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""action_coverage 判据单测(2026-12-14)。"""

from app.core.action_coverage import (
    build_action_coverage_nudge,
    build_capability_contradiction_nudge,
    build_capability_refusal_fallback_nudge,
    extract_requested_actions,
    looks_like_capability_refusal,
    match_goal_related_tools,
    missing_actions,
    strip_post_completion_probes,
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


def test_delegate_family_detected() -> None:
    """2026-12-15 实测原话(golden 015):找到三份周报后该派活,却只写在正文里。"""
    goal = (
        "把这三份周报分别总结成一篇通稿,先读取内容,再分派给三个智能体并行总结。"
    )
    assert "delegate" in _kinds(goal)


def test_delegate_missing_when_only_read_done() -> None:
    goal = "读取这三份周报的内容,然后分派给三个智能体并行总结。"
    missing = missing_actions(goal, {"read_file"})
    assert "delegate" in [spec.kind for spec in missing]


def test_delegate_satisfied_by_agent_ops() -> None:
    goal = "读取这三份周报的内容,然后分派给三个智能体并行总结。"
    assert missing_actions(goal, {"read_file", "agent_ops"}) == []


def test_plain_parallel_phrase_is_not_delegate() -> None:
    """普通语境的“并行”不能算派活:关键词只认组合词。"""
    assert "delegate" not in _kinds("这两个任务可以并行下载,注意带宽。")
    assert "delegate" not in _kinds("Use parallel tool calls to read two files.")


def test_base171_login_send_and_view_sent_actions() -> None:
    goal = (
        "Switching gears, could you draft a quick note to my travel agent "
        "(id: 'travel_agent') expressing gratitude for their efficient handling "
        "of this booking? Logging in as USR001 Your message should be 'Thank you "
        "for your efficient handling of my booking to Beijing.' Once done, peruse "
        "my recent messages to ensure the communique was transmitted without a hitch."
    )
    kinds = _kinds(goal)
    assert {"login", "send", "view_sent"} <= kinds
    assert [spec.kind for spec in missing_actions(goal, {"message_login"})] == [
        "send",
        "view_sent",
    ]
    assert missing_actions(
        goal, {"message_login", "send_message"}
    ) == [spec for spec in extract_requested_actions(goal) if spec.kind == "view_sent"]


def test_message_login_variants_covered_but_status_probe_is_not_login() -> None:
    assert missing_actions("Please log in and send the message.", {"message_login"}) == [
        spec for spec in extract_requested_actions("Please log in and send the message.")
        if spec.kind == "send"
    ]
    assert "login" not in _kinds("Check message_get_login_status is logged in, then send it.")


class _Call:
    def __init__(self, name: str, args: dict | None = None) -> None:
        self.name = name
        self.args = args or {}


def test_strip_post_completion_probes_only_after_all_actions_done() -> None:
    goal = "Create a directory named archive."
    probe = [_Call("ticket_get_login_status", {})]
    assert strip_post_completion_probes(probe, goal, {"mkdir"}) == []
    # 还缺 create 动作时，探针可能是登录前置，不能删
    assert [
        c.name for c in strip_post_completion_probes(probe, goal, {"ticket_login"})
    ] == ["ticket_get_login_status"]
    # 批次里还有实质动作时不按“纯探针批”处理
    mixed = probe + [_Call("mkdir", {"path": "archive"})]
    assert len(strip_post_completion_probes(mixed, goal, {"ticket_login"})) == 2


def test_capability_refusal_detector_and_nudge() -> None:
    assert looks_like_capability_refusal(
        "The available tool set lacks a directory creation tool."
    )
    assert looks_like_capability_refusal("当前没有可用工具，无法完成该操作")
    assert not looks_like_capability_refusal("已全部完成。")
    missing = missing_actions(
        "Copy a.txt into backup and create a new file notes.txt.",
        set(),
    )
    nudge = build_capability_contradiction_nudge(missing, {"cp", "mkdir", "ls"})
    assert nudge is not None and "cp" in nudge and "mkdir" in nudge
    assert build_capability_contradiction_nudge(missing, {"ls"}) is None


def test_goal_related_tool_fallback_names_fuel_tool() -> None:
    entries = [
        ("fillFuelTank", "Fill the vehicle's fuel tank with a specified amount."),
        ("displayCarStatus", "Display the current car status."),
        ("lockDoors", "Lock or unlock the doors."),
    ]
    goal = "Would you be able to increase my current fuel reserve to twice its size?"
    assert match_goal_related_tools(goal, entries) == ["fillFuelTank"]
    text = build_capability_refusal_fallback_nudge(["fillFuelTank"])
    assert text is not None and "fillFuelTank" in text
    assert build_capability_refusal_fallback_nudge([]) is None


def test_fuel_change_goal_requests_refuel_but_plain_query_does_not() -> None:
    assert "refuel" in _kinds(
        "Would you be able to increase my current fuel reserve to twice its size?"
    )
    assert "refuel" not in _kinds("Please check my current fuel level.")
    assert "refuel" in _kinds("帮我把油箱加满")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
