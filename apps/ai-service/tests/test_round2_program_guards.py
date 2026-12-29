# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from types import SimpleNamespace

from app.services.multi_action_guard import (
    is_read_only_request,
    normalize_misc_arg_fidelity,
    normalize_tire_navigation_calls,
    trim_unsolicited_api_mutations,
)
from app.services.task_contract import derive_domain_action_requirements


def _call(name: str, **args):
    return SimpleNamespace(name=name, args=args)


def _names(calls):
    return [c.name for c in calls]


def test_read_only_guard_strips_unsolicited_api_mutations():
    goal = (
        "I have an unresolved matter that needs my attention. Fetch the details of "
        "the ticket with ID=1 related to my previous transaction inquiries, and let me "
        "know if further action is needed on my part."
    )
    assert is_read_only_request(goal)
    calls = [
        _call("get_ticket", ticket_id=1),
        _call("resolve_ticket", ticket_id=1, resolution="done"),
        _call("edit_ticket", ticket_id=1, updates={}),
    ]
    assert _names(trim_unsolicited_api_mutations(calls, goal)) == ["get_ticket"]

    goal2 = (
        "Review the order that I had placed, looking at its details, and let me "
        "know if it should be cancelled."
    )
    assert is_read_only_request(goal2)
    calls2 = [
        _call("get_order_history"),
        _call("get_order_details", order_id=1),
        _call("cancel_order", order_id=1),
    ]
    assert _names(trim_unsolicited_api_mutations(calls2, goal2)) == [
        "get_order_history",
        "get_order_details",
    ]


def test_read_only_guard_keeps_real_write_requests():
    goal = "Please cancel my order and send me a confirmation."
    assert not is_read_only_request(goal)
    calls = [_call("get_order_details", order_id=1), _call("cancel_order", order_id=1)]
    assert _names(trim_unsolicited_api_mutations(calls, goal)) == [
        "get_order_details",
        "cancel_order",
    ]


def test_ticket_description_trims_credentials_and_quoted_message():
    goal = (
        "I need you to lodge a complaint ticket labeled 'Platform Error' complete with "
        "a thorough explanation, I want this message 'Issue with a recent trading "
        "platform error following the cancellation of an AAPL order and a request "
        "for an account overview.'"
    )
    calls = [
        _call(
            "create_ticket",
            title="Platform Error",
            description=(
                "Issue with a recent trading platform error following the cancellation "
                "of an AAPL order and a request for an account overview. Extra detail."
            ),
        )
    ]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert result[0].args["description"] == (
        "Issue with a recent trading platform error following the cancellation "
        "of an AAPL order and a request for an account overview."
    )

    goal2 = (
        "Please create a priority level 2 ticket titled 'Urgent: Transaction Issue' "
        "with the description 'There is an issue with a recent transaction ... account "
        "summary.' My username is user123 and password is 12345 for the ticket login."
    )
    calls2 = [
        _call(
            "create_ticket",
            title="Urgent: Transaction Issue",
            description=(
                "There is an issue with a recent transaction ... account summary. "
                "My username is user123 and password is 12345 for the ticket login."
            ),
        )
    ]
    result2 = normalize_misc_arg_fidelity(calls2, goal2)
    assert "password" not in result2[0].args["description"].lower()
    assert result2[0].args["description"].endswith("account summary.")


def test_du_human_readable_drops_exact_point_zero_from_echo_bytes():
    goal = (
        "I want to human readible log the storage usage of the entire current "
        "directory to usage.txt file. The content of the file should be the number "
        "follwed by the word bytes and nothing else."
    )
    calls = [
        _call("du", human_readable=False),
        _call("echo", content="205.00 bytes", file_name="usage.txt"),
    ]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert result[0].args["human_readable"] is True
    assert result[1].args["content"] == "205 bytes"


def test_send_message_restores_terminal_period_from_escaped_quote():
    goal = (
        "Please send him a concise message 'Hi Sam, my travel plans have changed. "
        "I\\'ll update you soon'.'updating him."
    )
    calls = [
        _call(
            "send_message",
            receiver_id="USR006",
            message="Hi Sam, my travel plans have changed. I'll update you soon",
        )
    ]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert result[0].args["message"] == (
        "Hi Sam, my travel plans have changed. I'll update you soon."
    )


def test_send_message_does_not_add_period_to_short_command():
    goal = "Please send a message 'update the system' to the team."
    calls = [_call("send_message", receiver_id="team", message="update the system")]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert result[0].args["message"] == "update the system"


def test_send_message_restores_leading_contraction_inside_single_quotes():
    goal = (
        "Please send a note to my friend's user ID USR003 stating, "
        "'I've decided to drop those dipping stocks from my line-up.' "
        "My user id is 'USR002'."
    )
    calls = [
        _call(
            "send_message",
            receiver_id="USR003",
            message="ve decided to drop those dipping stocks from my line-up.",
        )
    ]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert result[0].args["message"] == (
        "I've decided to drop those dipping stocks from my line-up."
    )


def test_tire_navigation_guard_distinguishes_guide_me_and_real_navigation():
    guide_goal = (
        "Please assess my tire pressures. If any tire registers under 40 PSI, "
        "kindly guide me to the closest tire service facility promptly."
    )
    calls = [
        _call("check_tire_pressure"),
        _call("find_nearest_tire_shop"),
        _call("set_navigation", destination="456 Oakwood Avenue, Rivermist, 83214"),
    ]
    assert _names(normalize_tire_navigation_calls(calls, guide_goal, {})) == [
        "check_tire_pressure",
        "find_nearest_tire_shop",
    ]

    ready_goal = (
        "My tires need to be in top-notch condition. If any tire falls short of "
        "30.0 psi, go to the nearest service station. Let's also ready the car "
        "for navigation if the shop isn't miles away!"
    )
    calls2 = [
        _call("check_tire_pressure"),
        _call("find_nearest_tire_shop"),
        _call("set_navigation", destination="456 Oakwood Avenue, Rivermist"),
    ]
    assert _names(normalize_tire_navigation_calls(calls2, ready_goal, {})) == [
        "check_tire_pressure",
        "find_nearest_tire_shop",
    ]

    full_goal = "Set navigation directly to Crescent Hollow, Spring, TX for a smooth ride."
    calls3 = [
        _call("set_navigation", destination="456 Oakwood Avenue, Rivermist, 83214")
    ]
    outputs = {
        "find_nearest_tire_shop": {
            "shopLocation": "789 Pine Road, Cedarville, 12345"
        }
    }
    goal4 = (
        "My tire pressure is low; if under 30 psi, find the closest tire shop and "
        "set navigation to the shop."
    )
    calls4 = [_call("set_navigation", destination="789 Pine Road")]
    result4 = normalize_tire_navigation_calls(calls4, goal4, outputs)
    assert result4[0].args["destination"] == "789 Pine Road, Cedarville, 12345"
    assert _names(normalize_tire_navigation_calls(calls3, full_goal, outputs)) == [
        "set_navigation"
    ]


def test_domain_actions_cover_passive_cancel_tweet_and_tire_navigation():
    tools = [
        "cancel_booking",
        "post_tweet",
        "set_navigation",
        "check_tire_pressure",
        "find_nearest_tire_shop",
    ]
    passive = "I need the booking for that flight to be canceled."
    req = derive_domain_action_requirements(passive, tools)
    assert [r.kind for r in req] == ["cancel_booking"]

    tweet_goal = "I'd like to share a tweet expressing disappointment over the canceled plans."
    assert "post_tweet" in [r.kind for r in derive_domain_action_requirements(tweet_goal, tools)]

    negative = "When you post the tweet, add a supportive comment 'Cheers!'"
    assert "post_tweet" not in [
        r.kind for r in derive_domain_action_requirements(negative, tools)
    ]

    guide = "Please check tire pressure and guide me to the closest tire service."
    assert "set_navigation" not in [
        r.kind for r in derive_domain_action_requirements(guide, tools)
    ]
    direct = "If tire pressure is under 35 PSI, could you direct me to the closest tire shop?"
    assert "set_navigation" in [
        r.kind for r in derive_domain_action_requirements(direct, tools)
    ]
    conditional = (
        "If it is reachable, set navigation to '1914 7th St, Apt B, Berkeley, CA 94710'."
    )
    assert "set_navigation" not in [
        r.kind for r in derive_domain_action_requirements(conditional, tools)
    ]
    explicit = "Set navigation directly to Crescent Hollow, Spring, TX for a smooth ride."
    assert "set_navigation" in [
        r.kind for r in derive_domain_action_requirements(explicit, tools)
    ]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
