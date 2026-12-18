# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from types import SimpleNamespace

from app.services.multi_action_guard import (
    normalize_misc_arg_fidelity,
    normalize_scoped_exploration_calls,
    normalize_social_content,
)
from app.services.task_contract import derive_domain_action_requirements


def _call(tool_name: str, **args):
    return SimpleNamespace(name=tool_name, args=args)


def _kinds(goal: str, tools: list[str]) -> list[str]:
    return [item.kind for item in derive_domain_action_requirements(goal, tools)]


def test_social_suffix_strips_registered_tags_and_mentions():
    goal = (
        "Could you find the price and fill it with content 'Omega Industries is "
        "skyrocketing at ${price} per share!' with #TechBoom in it, while "
        "highlighting @industryexperts."
    )
    calls = [
        _call(
            "post_tweet",
            content=(
                "Omega Industries is skyrocketing at $457.23 per share! "
                "#TechBoom @industryexperts"
            ),
            mentions=["@industryexperts"],
            tags=["#TechBoom"],
        )
    ]
    result = normalize_social_content(calls, goal, {})
    assert result[0].args["content"] == (
        "Omega Industries is skyrocketing at $457.23 per share!"
    )
    assert result[0].args["tags"] == ["#TechBoom"]
    assert result[0].args["mentions"] == ["@industryexperts"]


def test_social_message_body_flattens_newlines():
    goal = (
        "I would appreciate it if you could share the sorted result as the message "
        "body on social media, ensuring to tag 'currenttechtrend' and mention Julia."
    )
    calls = [
        _call(
            "post_tweet",
            content="Initial report content\nMore unsorted data\nUnsorted data",
            mentions=["Julia"],
            tags=["#currenttechtrend"],
        )
    ]
    result = normalize_social_content(calls, goal, {})
    assert result[0].args["content"] == (
        "Initial report content More unsorted data Unsorted data"
    )


def test_social_verbatim_diff_uses_diff_tool_output():
    goal = (
        "Please share the verbatim results of diff as the body of the post by "
        "posting a summary on my Twitter account."
    )
    diff_lines = "- old line\n+ new line"
    calls = [
        _call(
            "post_tweet",
            content="Diff of old.txt vs new.txt:\n- old line\n+ new line",
            mentions=[],
            tags=[],
        )
    ]
    result = normalize_social_content(
        calls, goal, {"diff": {"diff_lines": diff_lines}}
    )
    assert result[0].args["content"] == diff_lines


def test_scoped_exploration_merges_cd_and_find_without_changing_directory():
    goal = "Explore 'ResearchDocs' to find files or subdirectories containing 'draft'."
    calls = [
        _call("cd", folder="ResearchDocs"),
        _call("find", name="draft", path="."),
    ]
    result = normalize_scoped_exploration_calls(calls, goal)
    assert [c.name for c in result] == ["find"]
    assert result[0].args == {"name": "draft", "path": "ResearchDocs"}

    enter_goal = "Go into 'ResearchDocs' and find 'draft'."
    calls2 = [_call("cd", folder="ResearchDocs"), _call("find", name="draft", path=".")]
    result2 = normalize_scoped_exploration_calls(calls2, enter_goal)
    assert [c.name for c in result2] == ["cd", "find"]


def test_misc_exchange_currency_typo_autocorrected():
    goal = "I need to convert the expense into RMS using access token 'abc'."
    calls = [
        _call(
            "compute_exchange_rate",
            base_currency="USD",
            target_currency="RMS",
            value=420.0,
        )
    ]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert result[0].args["target_currency"] == "RMB"
    assert result[0].args["base_currency"] == "USD"


def test_misc_ticket_priority_only_dropped_without_goal_cue():
    goal = (
        "I need you to lodge a complaint ticket labeled 'Platform Error' complete "
        "with a thorough explanation for the support team to investigate."
    )
    calls = [_call("create_ticket", title="Platform Error", priority=3)]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert "priority" not in result[0].args

    goal2 = "Please create a priority level 2 ticket titled 'Urgent: Transaction Issue'."
    calls2 = [_call("create_ticket", title="Urgent: Transaction Issue", priority=2)]
    result2 = normalize_misc_arg_fidelity(calls2, goal2)
    assert result2[0].args["priority"] == 2


def test_domain_actions_new_patterns_cover_missing_truth_tools_without_false_hits():
    assert "get_account_info" in _kinds(
        "Furthermore, withdraw $500 from my account.", ["get_account_info", "withdraw_funds"]
    )
    assert "get_watchlist" in _kinds(
        "Integrate Apple's stock into my watchlist and give me a detailed breakdown "
        "of the watchlist's contents.",
        ["add_to_watchlist", "get_watchlist"],
    )
    assert "compute_exchange_rate" in _kinds(
        "Convert the ticket cost to EUR for an accurate reference.",
        ["compute_exchange_rate"],
    )
    assert "retrieve_invoice" in _kinds(
        "Following the booking, I have to ensure an invoice is issued.",
        ["retrieve_invoice"],
    )
    assert "book_flight" in _kinds(
        "Let's handle the booking using my card and access token.",
        ["book_flight"],
    )
    assert "set_budget_limit" in _kinds(
        "Make sure the budget limit is 1000.",
        ["set_budget_limit"],
    )
    assert "get_flight_cost" in _kinds(
        "Make sure I have enough money for the cost of the flight.",
        ["get_flight_cost"],
    )
    assert "get_account_info" not in _kinds(
        "I submitted an investment order and want details of the order.",
        ["get_account_info", "get_order_details"],
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
