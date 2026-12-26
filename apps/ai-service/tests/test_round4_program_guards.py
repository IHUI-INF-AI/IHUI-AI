# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import json
from types import SimpleNamespace

from app.core.state_fidelity import trim_redundant_calls
from app.core.vehicle_plan import (
    build_fuel_liters_read_plan,
    build_tire_plan,
    defers_start_engine,
    has_fuel_fill_intent,
    has_start_engine_intent,
    has_tire_navigation_intent,
    requests_full_fuel_tank,
)
from app.services.agent_loop_v2 import AgentLoopV2, ToolCall, select_run_goal
from app.services.multi_action_guard import (
    card_id_from_goal,
    extract_tool_field,
    normalize_misc_arg_fidelity,
    normalize_nested_fs_rename_calls,
    normalize_scoped_exploration_calls,
    normalize_social_content,
    normalize_sort_intent,
    normalize_tire_navigation_calls,
    normalize_travel_airport_codes,
    normalize_trading_order_calls,
    normalize_vehicle_companion_calls,
    travel_class_from_goal,
    travel_date_from_goal,
    travel_exchange_target_from_goal,
    trim_unsolicited_api_mutations,
    tweet_args_from_goal,
    twitter_credentials_from_text,
)
from app.services.task_contract import derive_domain_action_requirements


def _call(tool_name: str, **args):
    return SimpleNamespace(name=tool_name, args=args)


def _kinds(goal: str, tools: list[str]) -> list[str]:
    return [item.kind for item in derive_domain_action_requirements(goal, tools)]


def test_round4_flight_query_and_booking_both_required_only_when_asked():
    both = (
        "Could you book a flight from LAX to JFK on April 15 in business class? "
        "Check how much the flight costs and then book it with my card."
    )
    tools = ["get_flight_cost", "book_flight"]
    assert set(_kinds(both, tools)) == {"get_flight_cost", "book_flight"}

    # 已经知道票价后的“double check ... and book”只要求订票动作。
    after_quote = (
        "Now that I have the price, double check the cost of the ticket and book "
        "the flight with my card."
    )
    assert _kinds(after_quote, tools) == ["book_flight"]

    # 只买旅行保险不应被误判成订机票。
    insurance_only = (
        "Help me with travel insurance for my upcoming flight to Paris, coverage "
        "for the whole trip."
    )
    assert _kinds(insurance_only, ["purchase_insurance", "book_flight"]) == [
        "purchase_insurance"
    ]


def test_round4_watchlist_and_invoice_negative_contexts():
    watch_tools = ["get_watchlist", "remove_stock_from_watchlist"]
    remove_goal = (
        "Please remove Quasar Ltd. from my watchlist, I no longer want to track "
        "it."
    )
    assert "get_watchlist" not in _kinds(remove_goal, watch_tools)

    invoice_tools = ["retrieve_invoice", "cancel_booking"]
    confirm_goal = "I just want to confirm my flight booking details."
    assert _kinds(confirm_goal, invoice_tools) == []


def test_round4_expanded_domain_actions_cover_edge_phrasings():
    assert "cancel_booking" in _kinds(
        "Please initiate the cancellation of my Rome booking.", ["cancel_booking"]
    )
    assert "close_ticket" in _kinds(
        "The support ticket should be closed now.", ["close_ticket"]
    )
    assert "resolve_ticket" in _kinds(
        "Draft a resolution and check it off as resolved.", ["resolve_ticket"]
    )
    assert "purchase_insurance" in _kinds(
        "Please secure travel insurance for my trip, the premium is $120.",
        ["purchase_insurance"],
    )
    assert "post_tweet" in _kinds(
        "Draft a social media update and share it on Twitter.",
        ["post_tweet"],
    )
    assert "send_message" in _kinds(
        "Notify my financial advisor about the latest trading summary.",
        ["send_message"],
    )
    assert "delete_message" in _kinds(
        "Once she has received the message, delete it.",
        ["delete_message"],
    )
    assert "register_credit_card" in _kinds(
        "I want to register my credit card ending in 1234.",
        ["register_credit_card"],
    )


def test_round4_register_credit_card_expiration_month_year_normalized():
    goal = "Register my credit card, it expires 12/25."
    calls = [
        _call(
            "register_credit_card",
            card_number="4111111111111111",
            expiration_date="12/25",
            cardholder_name="Li Chunchuan",
            cvv="123",
        )
    ]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert result[0].args["expiration_date"] == "12/2025"


def test_round4_registered_card_and_booking_ids_backfilled():
    goal = "Register my card, then buy insurance and book a flight."
    outputs = {
        "register_credit_card": {"card_id": "CARD-7788"},
        "book_flight": {"booking_id": "BOOK-9900"},
    }
    calls = [
        _call("purchase_insurance", booking_id="", card_id=""),
        _call("book_flight", card_id=""),
    ]
    result = normalize_misc_arg_fidelity(calls, goal, outputs)
    assert result[0].args["card_id"] == "CARD-7788"
    assert result[0].args["booking_id"] == "BOOK-9900"
    assert result[1].args["card_id"] == "CARD-7788"

    # 已有明确 booking_id 时不得被回执覆盖。
    keep = normalize_misc_arg_fidelity(
        [_call("purchase_insurance", booking_id="BOOK-1", card_id="CARD-9")],
        goal,
        outputs,
    )
    assert keep[0].args["booking_id"] == "BOOK-1"
    assert keep[0].args["card_id"] == "CARD-9"

    later_goal = "Get my invoice and cancel the booking now."
    later_calls = [
        _call("retrieve_invoice", booking_id=""),
        _call("cancel_booking", booking_id=""),
    ]
    later = normalize_misc_arg_fidelity(later_calls, later_goal, outputs)
    assert all(c.args["booking_id"] == "BOOK-9900" for c in later)


def test_round5_sort_drops_late_echo_overwrite():
    goal = (
        "Select the third file and meticulously reorder its contents "
        "alphabetically. Proceed to display only the last 10 lines once done."
    )
    calls = [
        _call("cat", file_name="file3.txt"),
        _call("sort", file_name="file3.txt"),
        _call("echo", content="Zebra\nApple", file_name="file3.txt"),
        _call("tail", file_name="file3.txt", lines=10),
    ]
    result = normalize_sort_intent(calls, goal)
    assert [c.name for c in result] == ["cat", "sort", "tail"]


def test_round5_tail_requirement_for_last_lines_phrasings():
    tools = ["sort", "tail"]
    assert "tail" in _kinds(
        "Reorder its contents alphabetically, then proceed to display only the "
        "last 10 lines once you've done this.",
        tools,
    )
    assert "tail" in _kinds("Finally, show the last 20 lines the file.", tools)
    assert "tail" in _kinds("Could you display the last line of that file?", tools)
    assert "tail" in _kinds("Reveal the last lines of 'Q4.docx'.", tools)


def test_round5_logarithm_uses_wc_count_and_parses_base_precision():
    goal = (
        "In your experience, could you perform a precise computation of 2 to "
        "determine the base 10 logarithm for the number of line?"
    )
    outputs = {"wc": {"ok": True, "output": '{"count": 20, "type": "lines"}'}}
    calls = [
        _call("logarithm", value=2.0, base=10.0, precision=10)
    ]
    result = normalize_misc_arg_fidelity(calls, goal, outputs)
    assert result[0].args == {"value": 20, "base": 10, "precision": 2}


def test_round5_created_document_without_content_does_not_echo_template():
    goal = (
        "Go into document folder and Could you draft up a create a document "
        "titled 'TeamNotes.txt' for keeping track of all the fresh ideas?"
    )
    calls = [
        _call("cd", folder="documents"),
        _call("touch", file_name="TeamNotes.txt"),
        _call(
            "echo",
            content="TeamNotes.txt\n==============\n\nIdea 1:\nTitle:\nDate:",
            file_name="TeamNotes.txt",
        ),
    ]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert [c.name for c in result] == ["cd", "touch"]


def test_round4_booking_history_fills_cancel_booking_id():
    outputs = {
        "get_booking_history": {
            "ok": True,
            "output": (
                '{"booking_history": {"3426812": {"card_id": "144756014165", '
                '"travel_from": "SFO", "travel_to": "ORD"}}}'
            ),
        }
    }
    calls = [_call("cancel_booking", access_token="secureAccessToken12345")]
    result = normalize_misc_arg_fidelity(calls, "Cancel that booking now.", outputs)
    assert result[0].args["booking_id"] == "3426812"


def test_round4_extract_tool_field_handles_nested_and_string_results():
    assert (
        extract_tool_field(
            {"output": "{'booking_id': '3426812', 'status': 'ok'}"}, "booking_id"
        )
        == "3426812"
    )
    assert (
        extract_tool_field(
            {"results": [{"nearest_airport": "CIA"}, {"nearest_airport": "FCO"}]},
            "nearest_airport",
        )
        == "FCO"
    )


def test_round4_csv_rows_split_and_echo_file_content_alignment():
    csv_goal = (
        "Infuse 'DataSet1.csv' with numbers. Here are the data 'Student | Math | "
        "Computer Science Alice | 5 | 9 Bob | 10 | 7'. You should copy as it is "
        "and split by line each each row."
    )
    calls = [
        _call(
            "echo",
            content="Student | Math | Computer Science Alice | 5 | 9 Bob | 10 | 7",
            file_name="DataSet1.csv",
        )
    ]
    result = normalize_misc_arg_fidelity(calls, csv_goal)
    assert result[0].args["content"] == (
        "Student | Math | Computer Science\nAlice | 5 | 9\nBob | 10 | 7"
    )

    pair_goal = (
        "Enter the folder and populate the 'WebDevProjects' folder with 3 files:, "
        "'styles.css', 'index.html', and 'script.js' with content 'Hello World!',"
        "'Hi World!', 'Halo World!' in each."
    )
    pair_calls = [
        _call("echo", content="Hello World!", file_name="index.html"),
        _call("echo", content="Hi World!", file_name="styles.css"),
        _call("echo", content="Halo World!", file_name="script.js"),
    ]
    paired = normalize_misc_arg_fidelity(pair_calls, pair_goal)
    by_file = {c.args["file_name"]: c.args["content"] for c in paired}
    assert by_file == {
        "styles.css": "Hello World!",
        "index.html": "Hi World!",
        "script.js": "Halo World!",
    }


def test_round4_travel_airport_codes_corrected_from_city_lookup():
    mapping = {
        "san francisco": "SFO",
        "rome": "CIA",
        "new york": "JFK",
    }
    goal = "Please plan a trip from San Francisco to Rome and book the flight."
    calls = [
        _call(
            "get_flight_cost",
            travel_from="San Francisco",
            travel_to="FCO",
            travel_date="2026-04-15",
            travel_class="economy",
        )
    ]
    result = normalize_travel_airport_codes(calls, goal, mapping)
    assert result[0].args["travel_from"] == "SFO"
    assert result[0].args["travel_to"] == "CIA"

    # 目标没有明确城市时，不动已有三字码，只把城市名参数替换成代码。
    no_city_goal = "Book the cheapest flight with the details from the email."
    calls2 = [_call("book_flight", travel_from="new york", travel_to="LAX")]
    result2 = normalize_travel_airport_codes(calls2, no_city_goal, mapping)
    assert result2[0].args["travel_from"] == "JFK"
    assert result2[0].args["travel_to"] == "LAX"


def test_round6_fuel_question_does_not_fill_and_deferred_start_is_trimmed():
    distance_goal = (
        "I am planning a road trip from Rivermist to San Francisco, and I need to "
        "know how far I will be traveling. This would help me ensure that my car "
        "is sufficiently fueled for the journey."
    )
    assert not has_fuel_fill_intent(distance_goal)
    distance_calls = [
        _call("get_zipcode_based_on_city", city="Rivermist"),
        _call("estimate_distance", cityA="83214", cityB="94016"),
        _call("displayCarStatus", option="fuel"),
        _call("fillFuelTank", fuelAmount=50.0),
    ]
    trimmed = trim_redundant_calls(distance_calls, distance_goal)
    assert [c.name for c in trimmed] == [
        "get_zipcode_based_on_city",
        "estimate_distance",
        "displayCarStatus",
    ]

    deferred_goal = (
        "I'm planning ahead for our big trip and realized our car's fuel tank "
        "is running low. It would be great if you could top it up with an "
        "additional 30 gallons before I turn on the ignition using the 'START' "
        "mode."
    )
    assert has_fuel_fill_intent(deferred_goal)
    assert defers_start_engine(deferred_goal)
    assert not has_start_engine_intent(deferred_goal)
    deferred_calls = [
        _call("fillFuelTank", fuelAmount=30.0),
        _call("lockDoors", unlock=False, door=["driver"]),
        _call("pressBrakePedal", pedalPosition=1.0),
        _call("startEngine", ignitionMode="START"),
    ]
    only_fill = trim_redundant_calls(deferred_calls, deferred_goal)
    assert [c.name for c in only_fill] == ["fillFuelTank"]

    start_goal = (
        "I have secured my car by locking all doors and applying the parking "
        "brake. Would it be possible to start the engine so I can monitor the "
        "fuel level and battery status?"
    )
    assert has_start_engine_intent(start_goal)
    start_calls = [
        _call("lockDoors", unlock=False, door=["driver"]),
        _call("pressBrakePedal", pedalPosition=1.0),
        _call("startEngine", ignitionMode="START"),
    ]
    kept = trim_redundant_calls(start_calls, start_goal)
    assert [c.name for c in kept] == [
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
    ]


def test_round6_watchlist_add_only_kept_when_watchlist_is_mentioned():
    goal = (
        "I'm exploring technology sector investments. Could you offer a list of "
        "stock symbols to consider?"
    )
    calls = [
        _call("get_available_stocks", sector="Technology"),
        _call("add_to_watchlist", stock="AAPL"),
        _call("add_to_watchlist", stock="GOOG"),
    ]
    trimmed = trim_unsolicited_api_mutations(calls, goal)
    assert [c.name for c in trimmed] == ["get_available_stocks"]

    add_goal = (
        "Integrate Apple's stock into my watchlist and then show me what's in it."
    )
    kept = trim_unsolicited_api_mutations(
        [_call("add_to_watchlist", stock="AAPL")], add_goal
    )
    assert [c.name for c in kept] == ["add_to_watchlist"]


def test_round6_ticket_detail_prepended_before_resolve():
    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._run_goal = (
        "I've received an email update regarding the support ticket id 1 and "
        "it's vital to bring this to closure swiftly. Please proceed with any "
        "further necessary actions to resolve this concern conclusively. "
        "Leave resolution with empty string."
    )
    loop._executed_tool_signatures = set()
    schema = [
        {"function": {"name": "get_ticket"}},
        {"function": {"name": "resolve_ticket"}},
    ]
    calls = [ToolCall(id="c1", name="resolve_ticket", args={"ticket_id": 1, "resolution": ""})]
    repaired = loop._prepend_ticket_detail_calls(calls, schema)
    assert [c.name for c in repaired] == ["get_ticket", "resolve_ticket"]
    assert repaired[0].args == {"ticket_id": 1}

    # 本批已有 get_ticket 或上一轮已读详情时不重复补。
    with_detail = [
        ToolCall(id="c0", name="get_ticket", args={"ticket_id": 1}),
        *calls,
    ]
    assert loop._prepend_ticket_detail_calls(with_detail, schema) == with_detail
    loop._executed_tool_signatures = {("get_ticket", "{}")}
    assert loop._prepend_ticket_detail_calls(calls, schema) == calls


def test_round6_tweet_tire_pressure_strips_float_zero():
    goal = (
        "Check the tire pressures and share them on Twitter so I can show off "
        "my car maintenance skills."
    )
    calls = [
        _call(
            "post_tweet",
            content=(
                "Front Left Tire: 32.0 PSI, Front Right Tire: 32.0 PSI, "
                "Rear Left Tire: 30.0 PSI, Rear Right Tire: 30.0 PSI"
            ),
        )
    ]
    normalized = normalize_social_content(calls, goal, {})
    assert normalized[0].args["content"] == (
        "Front Left Tire: 32 PSI, Front Right Tire: 32 PSI, "
        "Rear Left Tire: 30 PSI, Rear Right Tire: 30 PSI"
    )
    fractional = [_call("post_tweet", content="Pressure is 32.5 PSI")]
    kept = normalize_social_content(fractional, goal, {})
    assert kept[0].args["content"] == "Pressure is 32.5 PSI"


def test_round6_full_tank_fill_uses_current_fuel_level():
    full_goal = (
        "Could you help me make sure the fuel tank is full? Btw, I have a "
        "30-gallon drum handy. How much is that in liters? With the liters in "
        "mind, I'll need to top up my vehicle's tank. Please go ahead and fill "
        "up the tank before I hit the road."
    )
    assert requests_full_fuel_tank(full_goal)
    outputs = {"displaycarstatus": {"fuelLevel": 0.0}}
    calls = [_call("fillFuelTank", fuelAmount=30.0)]
    fixed = normalize_misc_arg_fidelity(calls, full_goal, outputs)
    assert fixed[0].args["fuelAmount"] == 50

    half_goal = (
        "With the liters in mind, I'll need to top up my vehicle's tank. "
        "Please go ahead and fill up the tank before I hit the road."
    )
    half = normalize_misc_arg_fidelity(
        [_call("fillFuelTank", fuelAmount=30.0)],
        half_goal,
        {"displaycarstatus": {"status": {"fuelLevel": 10.0}}},
    )
    assert half[0].args["fuelAmount"] == 40

    # 已明确给加油量/只要够用时不改写模型算出的数值。
    explicit_goal = (
        "Please fill up the tank with 30 gallons of fuel so that I end with "
        "40 gallons."
    )
    assert not requests_full_fuel_tank(explicit_goal)
    explicit = normalize_misc_arg_fidelity(
        [_call("fillFuelTank", fuelAmount=30.0)],
        explicit_goal,
        outputs,
    )
    assert explicit[0].args["fuelAmount"] == 30.0

    min_goal = (
        "Fill the fuel tank until we are able to reach Rivermist. I just need "
        "the minimum oil to reach there so I don't need full tank."
    )
    assert not requests_full_fuel_tank(min_goal)
    no_status = normalize_misc_arg_fidelity(
        [_call("fillFuelTank", fuelAmount=30.0)], full_goal, {}
    )
    assert no_status[0].args["fuelAmount"] == 30.0


def test_round8_copied_file_cwd_context_adds_cd_before_operation():
    from app.services.multi_action_guard import (
        copied_file_destination,
        copied_folder_cd_target,
    )

    assert copied_file_destination(
        "mv", {"source": "a.txt", "destination": "archive"}
    ) == ("a.txt", "archive")
    assert copied_file_destination(
        "mv", {"source": "a.txt", "destination": "renamed.txt"}
    ) is None
    assert copied_file_destination(
        "cp", {"source": "summary.txt", "destination": "Research2023"}
    ) == ("summary.txt", "Research2023")

    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._run_goal = "Post review, organize the lines in 'summary.txt' alphabetically."
    loop._focus_file = ""
    loop._focus_folders = []
    loop._copied_file_folders = {}
    loop._current_folder = ""
    loop._remember_file_focus(
        "cp", {"source": "summary.txt", "destination": "Research2023"}
    )
    assert copied_folder_cd_target(
        [_call("sort", file_name="summary.txt")],
        loop._run_goal,
        loop._copied_file_folders,
        loop._current_folder,
        ["cd", "sort"],
    ) == "Research2023"

    schema = [
        {"function": {"name": "cd"}},
        {"function": {"name": "sort"}},
    ]
    calls = [
        ToolCall(id="c1", name="sort", args={"file_name": "summary.txt"})
    ]
    repaired = loop._repair_copied_file_cwd_calls(calls, schema)
    assert [c.name for c in repaired] == ["cd", "sort"]
    assert repaired[0].args == {"folder": "Research2023"}

    # 已经 cd 进目标目录后不再重复补;带路径或显式 cd 的调用也不动。
    loop._remember_file_focus("cd", {"folder": "Research2023"})
    assert loop._repair_copied_file_cwd_calls(calls, schema) == calls
    assert copied_folder_cd_target(
        [_call("sort", file_name="Research2023/summary.txt")],
        loop._run_goal,
        loop._copied_file_folders,
        "",
        ["cd", "sort"],
    ) is None
    explicit_cd = [
        ToolCall(id="c0", name="cd", args={"folder": "Research2023"}),
        *calls,
    ]
    assert copied_folder_cd_target(
        explicit_cd,
        loop._run_goal,
        loop._copied_file_folders,
        "",
        ["cd", "sort"],
    ) is None


def test_round8_mean_tool_requirement_matches_average_questions_only():
    assert set(
        _kinds(
            "Could you get the mean of character number of all files in Reports directory?",
            ["mean", "wc"],
        )
    ) == {"mean", "wc"}
    assert _kinds("What do you mean by that?", ["mean"]) == []
    assert _kinds(
        "Could you compute the average of the three numerical value obtained?",
        ["mean"],
    ) == ["mean"]


def test_round9_budget_limit_token_and_converted_amount_fidelity():
    goal = (
        "Could you tweak my budget to accommodate an equivalence of 20,000 RMB "
        "in US dollars using access token 'abc123xyz456' for my settings?"
    )
    calls = [_call("set_budget_limit", access_token="wrong", budget_limit=20000)]
    fixed = normalize_misc_arg_fidelity(
        calls,
        goal,
        {"compute_exchange_rate": {"exchanged_value": 2857.14}},
    )
    assert fixed[0].args["access_token"] == "abc123xyz456"
    assert fixed[0].args["budget_limit"] == 2857.14

    for goal_text, token in (
        (
            "Budget me sufficiently to meet the target of 10000 RMB. "
            "Oh, and here's my access code 897362.",
            "897362",
        ),
        (
            "My travel funds should not exceed $2000, and I'll use my designated "
            "access code, 12345-67890.",
            "12345-67890",
        ),
        (
            "Now, let's set a budget limit of $1500 for my future travel planning "
            "using my secure token ABCDE12345.",
            "ABCDE12345",
        ),
        (
            "Let's anchor my daily spend at 15400 GBP—an expedient conversion. "
            "My access token is 'abc123token'.",
            "abc123token",
        ),
    ):
        result = normalize_misc_arg_fidelity(
            [_call("set_budget_limit", access_token="", budget_limit=1)], goal_text, {}
        )
        assert result[0].args["access_token"] == token

    # base_173: 汇率换算只是问票价，预算基数是明确写出的 $10,000，不能被 1680 覆盖。
    fixed_173 = normalize_misc_arg_fidelity(
        [_call("set_budget_limit", access_token="", budget_limit=10000.0)],
        (
            "Once I know the cost, I need that in pounds sterling — it's easier "
            "for my budget planning. Let's base future travel expenses on $10,000 "
            "using access token 'abc123xyz'."
        ),
        {"compute_exchange_rate": {"exchanged_value": 1680.0}},
    )
    assert fixed_173[0].args["budget_limit"] == 10000.0
    assert fixed_173[0].args["access_token"] == "abc123xyz"


def test_round9_recent_order_and_ticket_ids_reused_from_tool_outputs():
    order_goal = "Could you fetch the details of the order I just placed?"
    order_call = [_call("get_order_details", order_id=999)]
    order_fixed = normalize_misc_arg_fidelity(
        order_call,
        order_goal,
        {"place_order": {"order_id": 12446, "status": "Completed"}},
    )
    assert order_fixed[0].args["order_id"] == 12446

    explicit_order_goal = "Tell me the details of order ID 987654."
    explicit_order = normalize_misc_arg_fidelity(
        [_call("get_order_details", order_id=987654)],
        explicit_order_goal,
        {"place_order": {"order_id": 12446}},
    )
    assert explicit_order[0].args["order_id"] == 987654

    ticket_goal = (
        "Can you fetch that ticket I created about tire pressure so I can review "
        "the current status?"
    )
    ticket_fixed = normalize_misc_arg_fidelity(
        [_call("get_ticket", ticket_id=1)],
        ticket_goal,
        {"create_ticket": {"id": 2, "title": "Tire pressure"}},
    )
    assert ticket_fixed[0].args["ticket_id"] == 2

    explicit_ticket = normalize_misc_arg_fidelity(
        [_call("get_ticket", ticket_id=987654)],
        "I recall the ticket number was 987654. Retrieve the details of that ticket.",
        {"create_ticket": {"id": 2}},
    )
    assert explicit_ticket[0].args["ticket_id"] == 987654

    cancel_fixed = normalize_misc_arg_fidelity(
        [_call("cancel_order", order_id=999)],
        "Would it be possible for you to assist in reversing the transaction we just completed?",
        {"place_order": {"order_id": 12446}},
    )
    assert cancel_fixed[0].args["order_id"] == 12446


def test_round9_cancel_order_and_withdraw_requirements_ignore_quoted_text():
    assert set(
        _kinds(
            "Proceed by cancelling the specific order we've just reviewed.",
            ["cancel_order"],
        )
    ) == {"cancel_order"}
    assert set(
        _kinds(
            "Withdraw $500 from my account to maintain sufficient liquidity.",
            ["get_account_info", "withdraw_funds"],
        )
    ) == {"get_account_info", "withdraw_funds"}
    quoted_only = (
        "File a support ticket with description 'I need confirmation of the "
        "cancellation of a specific order and an account overview.'"
    )
    assert _kinds(quoted_only, ["cancel_order"]) == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


def test_round10_watchlist_navigation_ticket_and_invoice_phrase_coverage():
    assert set(
        _kinds(
            "I think it's time to add this company to my stock watchlist. "
            "If it is already on my watch list, list all the item in watchlists.",
            ["get_watchlist", "add_to_watchlist"],
        )
    ) == {"get_watchlist", "add_to_watchlist"}
    assert set(
        _kinds(
            "Post-engine start, verify tire pressure. If it's insufficient "
            "(less than 30.0 psi), proceed to the nearest tire shop at "
            "456 Oakwood Avenue, Rivermist, 83214.",
            ["set_navigation"],
        )
    ) == {"set_navigation"}
    assert set(
        _kinds(
            "login the ticket with my username 'mthompson' and password as "
            "'securePass123'. Kindly create a 'Urgent Flight Issue'. This matter "
            "demands high priority of 4. Don't put anything for ticket description",
            ["ticket_login", "create_ticket"],
        )
    ) == {"create_ticket"}
    assert set(
        _kinds(
            "Reflect on the importance of verifying information. Our traveler "
            "needs to confirm their flight booking's details for assurance.",
            ["retrieve_invoice"],
        )
    ) == {"retrieve_invoice"}
    # 已有工单的打开/改优先级不是新建工单；草拟解决方案是 resolve_ticket。
    assert _kinds(
        "Open up ticket 654321. If the character count of any file is greater "
        "than 20, Set the priority to 3. Else, set to 2.",
        ["edit_ticket", "create_ticket"],
    ) == []
    assert set(
        _kinds(
            "Using the information from the ticket, draft a resolution for me saying "
            "'The issue related to the previous transaction inquiry has been resolved.'",
            ["resolve_ticket", "create_ticket"],
        )
    ) == {"resolve_ticket"}


def test_round10_new_domain_action_requirements_and_false_positive_guards():
    cases = [
        (
            "Let's proceed with an order. Execute a transaction for 150 shares "
            "at the present market value for the stock we just added.",
            ["place_order", "get_order_details"],
            {"place_order"},
        ),
        (
            "After you execute the purchase, fill me in on how that order is doing, okay?",
            ["place_order", "get_order_details"],
            set(),
        ),
        (
            "Before purchasing shares in Zeta Corp, I am curious about their recent "
            "stock performance.",
            ["get_stock_info", "place_order"],
            set(),
        ),
        (
            "I feel it's time to inject some capital into my portfolio—let's "
            "allocate an extra $10,000 to my trading funds.",
            ["fund_account"],
            {"fund_account"},
        ),
        (
            "I've already reached out to support concerning the order issue, but "
            "still no word. Can you craft a ticket labeled 'Order Problem'?",
            ["create_ticket", "contact_customer_support"],
            {"create_ticket"},
        ),
        (
            "Contact customer support urgently to report and resolve a discrepancy "
            "encountered with the booking, providing all necessary details.",
            ["contact_customer_support"],
            {"contact_customer_support"},
        ),
        (
            "I need you to verify my travel documents before I embark on this "
            "journey. Confirm if my personal details match the required criteria.",
            ["verify_traveler_information"],
            {"verify_traveler_information"},
        ),
        (
            "Just double check the cost of the flight for me real quick.",
            ["verify_traveler_information"],
            set(),
        ),
        (
            "It'd be great if you could pop Zeta Corp's stock onto my watchlist.",
            ["add_to_watchlist", "get_watchlist"],
            {"add_to_watchlist"},
        ),
        (
            "Would you mind taking the first one off my watchlist?",
            ["remove_stock_from_watchlist", "get_watchlist"],
            {"remove_stock_from_watchlist"},
        ),
        (
            "I'm currently exploring the StockView platform and wish to take a peek "
            "at the assortment in my stock watchlist. I'd appreciate it if you "
            "could display the stocks I'm monitoring right now.",
            ["get_watchlist", "remove_stock_from_watchlist"],
            {"get_watchlist"},
        ),
        (
            "Could you possibly amplify its reach by retweeting it?",
            ["retweet"],
            {"retweet"},
        ),
        (
            "Once the tweet is live, reinforce the achievement by commenting "
            "underneath with a phrase like 'Great work' to highlight our success.",
            ["comment"],
            {"comment"},
        ),
        (
            "After posting, make sure to add a mention of @RoadsideAssistance to "
            "the tweet we just created.",
            ["mention", "post_tweet"],
            {"mention"},
        ),
        (
            "Could you tweet 'Tires checked!' using the hashtag #RoadTrip while "
            "tagging @AutoUpdates?",
            ["post_tweet", "mention"],
            {"post_tweet"},
        ),
    ]
    for goal, tools, expected in cases:
        assert set(_kinds(goal, tools)) == expected, goal


def test_round11_tire_navigation_intent_phrase_coverage():
    goals = [
        (
            "Post-engine start, verify tire pressure. If it's insufficient "
            "(less than 30.0 psi), proceed to the nearest tire shop at "
            "456 Oakwood Avenue, Rivermist, 83214."
        ),
        (
            "As we gear up for our adventure, it’s wise to confirm that each "
            "tire is inflated to a stable 32 PSI. Should any of the tires fall "
            "short, chart a course to the nearest tire service center."
        ),
        (
            "Should I notice that my tire pressure falls below 40 psi, kindly "
            "provide me with directions to the nearest tire service center."
        ),
    ]
    for goal in goals:
        assert has_tire_navigation_intent(goal), goal

    guide = (
        "Please assess my tire pressures. If any tire registers under 40 PSI, "
        "kindly guide me to the closest tire service facility promptly."
    )
    assert not has_tire_navigation_intent(guide)

    calls = [
        _call("check_tire_pressure"),
        _call("find_nearest_tire_shop"),
        _call("set_navigation", destination="456 Oakwood Avenue, Rivermist, 83214"),
    ]
    kept = normalize_tire_navigation_calls(calls, goals[0], {})
    assert [call.name for call in kept] == [
        "check_tire_pressure",
        "find_nearest_tire_shop",
        "set_navigation",
    ]


def test_round12_unsolicited_filesystem_mutations_trimmed_without_write_intent():
    from app.services.multi_action_guard import has_filesystem_write_intent

    read_only_goals = [
        (
            "As part of my latest photography project, I need to gather files "
            "that have 'test' in their name from any folder in my current "
            "directory. Could you help me locate those?"
        ),
        (
            "Please dispatch of the report to Kelly, I need to add her contact "
            "(Kelly), in the format of 'Kelly Total Score: total_score', I'd "
            "appreciate a list of all the communications I've sent until now."
        ),
        (
            "Compare the educational material differences between "
            "'History101.txt' and 'History202.txt', then post the differences "
            "to my Twitter account for my followers to see, mentioning Jerry."
        ),
        (
            "For peace of mind, let's verify both 'ProjectOverview.txt' and "
            "'Draft.txt' are identical."
        ),
    ]
    for goal in read_only_goals:
        assert not has_filesystem_write_intent(goal), goal

    calls = [
        _call("diff", file_name1="ProjectOverview.txt", file_name2="Draft.txt"),
        _call("echo", file_name="Draft.txt", content="identical"),
        _call("touch", file_name="verify_report.txt"),
    ]
    trimmed = trim_unsolicited_api_mutations(calls, read_only_goals[3])
    assert [call.name for call in trimmed] == ["diff"]

    only_mutations = [
        _call("touch", file_name="kelly_report_sent.txt"),
        _call("echo", file_name="kelly_report_sent.txt", content="sent"),
    ]
    assert trim_unsolicited_api_mutations(only_mutations, read_only_goals[1]) == []

    write_cases = [
        (
            "Create a file called 'summary.txt' and write 'hello' into it.",
            "touch",
        ),
        (
            "Kindly draft a document titled 'project_summary.txt' right here "
            "in documents directory. Yield an error if it already exists.",
            "touch",
        ),
        (
            "Delete all the files in the 'Drafts' directory including the "
            "directory.",
            "rmdir",
        ),
        (
            "Please initiate a file creation in my current directory, "
            "labeling it as 'AnnualReport.txt', and populate it with "
            "'We have achieved our highest sales record this year.'",
            "echo",
        ),
        (
            "Enter the folder and populate the 'WebDevProjects' folder with "
            "3 files: 'styles.css', 'index.html', and 'script.js'.",
            "touch",
        ),
        (
            "Transfer the 'annual_report.txt' in Documents directory to the "
            "'Reports' directory, but also make sure it remains available in "
            "its current spot.",
            "cp",
        ),
        (
            "Make a copy of summary_draft.docx, name it ultimate_draft.docx "
            "and put it in ResearchDocs directory.",
            "cp",
        ),
        (
            "Make a new file whose name is the number of line but in txt "
            "format and append the second sentence containing 'server error' "
            "to it.",
            "echo",
        ),
    ]
    for goal, tool_name in write_cases:
        assert has_filesystem_write_intent(goal), goal
        kept = trim_unsolicited_api_mutations([_call(tool_name)], goal)
        assert [call.name for call in kept] == [tool_name], goal


def test_round12_strict_file_write_command_avoids_social_and_readonly_false_positives():
    from app.services.multi_action_guard import has_file_write_command

    non_file_goals = [
        (
            "Arrange a complete listing of all files and directories presently "
            "located here, making sure you don't overlook the hidden ones too."
        ),
        (
            "Craft and broadcast an electrifying tweet on my profile, sharing "
            "with the world the thrilling discovery of these previously hidden "
            "test result files exactly as it is in the body of the tweet!"
        ),
        (
            "Lastly, I'd like to broadcast my recent documentation progress on "
            "Twitter. Please draft a tweet announcing a brief project update."
        ),
        (
            "I've been trying to get urgent information to my colleague with "
            "user id 'USR003' about these insights. Could you make sure they "
            "receive the message 'Zeta Corp seems to have potential. What do "
            "you think of their recent financial report?'in their inbox?"
        ),
        (
            "Now, take the contents of '2024_research_backup.txt' that we just "
            "created and sort the lines alphabetically."
        ),
        (
            "Within the temp directory, could you list all the current files "
            "directly in the terminal including all the hidden files, ensuring "
            "we maintain the present directory structure intact and refrain "
            "from generating any additional directories or files?"
        ),
    ]
    for goal in non_file_goals:
        assert not has_file_write_command(goal), goal

    file_command_goals = [
        "Kindly draft a document titled 'project_summary.txt' right here in documents directory.",
        (
            "I want to human readible log the storage usage of the entire "
            "current directory to usage.txt file."
        ),
        (
            "Inside this directory, get cracking on a new file, call it "
            "'notes.md', to capture all the highlights from our meetings."
        ),
        "Copy it into 'Research2023'.",
        (
            "In 'Documents', let's capture some profound topic 'quantum "
            "computing' and jot them down in the 'summary.txt'."
        ),
        (
            "Infuse 'DataSet1.csv' with some preliminary numbers for our "
            "initial analytical exploration."
        ),
        (
            "I need you to draft a comprehensive guide for our new initiative, "
            "and let's name it 'Project_Guide_1.md'."
        ),
        (
            "Inside 'Notes2023.txt', I shall jot down some pivotal reminders: "
            "'Study diligently, practice programming, master algorithms.'"
        ),
    ]
    for goal in file_command_goals:
        assert has_file_write_command(goal), goal


def test_round13_fuel_ticket_reorder_and_vehicle_door_state():
    # base_61:到目的地最小整数加仑 = ceil(980 / 20) - 当前 42 = 7。
    calls = normalize_misc_arg_fidelity(
        [_call("fillFuelTank", fuelAmount=1)],
        "Fill the fuel tank until we are able to reach Rivermist. "
        "minimum oil (to integer value) please, don't need full tank",
        {
            "displaycarstatus": {"fuelLevel": 42},
            "estimate_distance": {"distance": 980},
        },
    )
    assert calls[0].args["fuelAmount"] == 7

    # base_66:“40 gallons in total in my tank” 是从 10 加到总量 40,应加 30。
    calls = normalize_misc_arg_fidelity(
        [_call("fillFuelTank", fuelAmount=40)],
        "I think 40 gallons in total in my tank should do the trick.",
        {"displaycarstatus": {"fuelLevel": 10}},
    )
    assert calls[0].args["fuelAmount"] == 30

    # base_106/base_125:字符串 "None" 不是合法筛选条件,应移除。
    calls = normalize_misc_arg_fidelity(
        [_call("get_user_tickets", status="None")],
        "Check my tickets.",
        {},
    )
    assert "status" not in calls[0].args

    # base_110:题面明确 priority level 3,缺失时补进 create_ticket。
    calls = normalize_misc_arg_fidelity(
        [_call("create_ticket", title="Urgent: Transaction Issue", description="help")],
        "I'm initiating a priority level 3 support ticket labeled "
        "'Urgent: Transaction Issue'.",
        {},
    )
    assert calls[0].args.get("priority") == 3

    # base_121:同一批里账户查询必须排在取款之前,回执余额才是取款前余额。
    calls = normalize_misc_arg_fidelity(
        [
            _call("withdraw_funds", amount=500),
            _call("get_account_info"),
        ],
        "Withdraw $500 from my account.",
        {},
    )
    assert [call.name for call in calls] == ["get_account_info", "withdraw_funds"]

    # base_79:上一轮解锁过门,本轮启动引擎前仍要补锁门且排在踩刹车之前。
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = "Now please start the engine."
    loop._executed_tool_signatures = [("lockDoors", "old"), ("pressBrakePedal", "old")]
    loop._vehicle_doors_unlocked = True
    loop._remember_travel_facts("lockDoors", {"unlock": True, "door": "all"}, {})
    assert loop._vehicle_doors_unlocked is True
    loop._remember_travel_facts("lockDoors", {"unlock": False, "door": "all"}, {})
    assert loop._vehicle_doors_unlocked is False
    loop._vehicle_doors_unlocked = True
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("lockDoors", "pressBrakePedal", "startEngine")
    ]
    repaired = loop._repair_vehicle_calls(
        [
            ToolCall(id="c1", name="pressBrakePedal", args={"pedalPosition": 1.0}),
            ToolCall(id="c2", name="startEngine", args={}),
        ],
        schema,
    )
    assert [call.name for call in repaired] == [
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
    ]
    assert repaired[0].args.get("unlock") is False

    # base_140:用户点名 message 原话,description 不能被模型扩写。
    calls = normalize_misc_arg_fidelity(
        [_call("create_ticket", title="Critical Order Assistance", description="Case summary: expanded")],
        "Craft a ticket labeled 'Critical Order Assistance' with message "
        "'Urgent assistance required.' Set to max priority.",
        {},
    )
    assert calls[0].args["description"] == "Urgent assistance required."
    assert calls[0].args.get("priority") == 5

    # base_172:卡号保留用户原话的连字符分组。
    calls = normalize_misc_arg_fidelity(
        [_call("register_credit_card", card_number="2345678912345678")],
        "Use card number 2345-6789-1234-5678, expire 08/2025.",
        {},
    )
    assert calls[0].args["card_number"] == "2345-6789-1234-5678"

    # base_171/base_176:有明确访问码时不凭空 authenticate;重复调用去重;令牌对齐。
    calls = normalize_misc_arg_fidelity(
        [
            _call("authenticate_travel", client_id="fake"),
            _call("book_flight", access_token="251675", card_id="card_8283"),
            _call("book_flight", access_token="251675", card_id="card_8283"),
            _call("set_budget_limit", access_token="897362", budget_limit=1),
            _call("set_budget_limit", access_token="897362", budget_limit=1),
        ],
        "Use access code 897362 and card_8283.",
        {},
    )
    assert [call.name for call in calls] == ["book_flight", "set_budget_limit"]
    assert calls[0].args["access_token"] == "897362"

    # base_173:说 ticket 取消时不能发 cancel_booking。
    calls = normalize_misc_arg_fidelity(
        [
            _call("cancel_booking", booking_id="3426812"),
            _call("get_user_tickets", status=""),
        ],
        "There's a ticket linked with this booking. Can you cancel it?",
        {},
    )
    assert [call.name for call in calls] == ["get_user_tickets"]
    assert "status" not in calls[0].args

    # base_45:cd X + find(path='.') 合并为 find(path=X)。
    calls = normalize_misc_arg_fidelity(
        [
            _call("cd", folder="ResearchDocs"),
            _call("find", name="draft", path="."),
        ],
        "Explore 'ResearchDocs' to find files containing 'draft'.",
        {},
    )
    assert len(calls) == 1
    assert calls[0].name == "find" and calls[0].args["path"] == "ResearchDocs"

    # base_41:题面没有点名文件对象时,rm 属于擅自删除。
    calls = trim_unsolicited_api_mutations(
        [_call("rm", file_name="notes"), _call("delete_message", receiver_id="USR002")],
        "After Bob has received the details, would you mind removing it since there are some errors?",
    )
    assert [call.name for call in calls] == ["delete_message"]

    # base_61:模型只发 feasibility 试探时,用回执直接补 fillFuelTank(7)。
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Fill the fuel tank until we are able to reach Rivermist. Oil costs "
        "money so I just need the minimum oil (to integer value) to reach there."
    )
    loop._executed_tool_signatures = []
    loop._tool_outputs = {
        "displaycarstatus": {"fuelLevel": 42},
        "estimate_distance": {"distance": 980},
    }
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in (
            "fillFuelTank",
            "estimate_drive_feasibility_by_mileage",
            "get_account_info",
            "withdraw_funds",
        )
    ]
    repaired = loop._repair_required_domain_calls(
        [
            ToolCall(
                id="f1",
                name="estimate_drive_feasibility_by_mileage",
                args={"distance": 900.0},
            )
        ],
        schema,
    )
    assert [(call.name, call.args) for call in repaired] == [
        ("fillFuelTank", {"fuelAmount": 7})
    ]

    # base_172:引号原话外的模型前后缀/表情应剥掉,只留原话。
    calls = normalize_misc_arg_fidelity(
        [
            _call(
                "send_message",
                receiver_id="m0llyTr@vel2k24",
                message="Hi! Everything for our trip is sorted and ready! ✈️ — Maxwell",
            )
        ],
        "Send my partner the note that 'Everything for our trip is sorted and ready!'",
        {},
    )
    assert calls[0].args["message"] == "Everything for our trip is sorted and ready!"

    # base_176:“access token here: ABCD1234” 不能被提取成 stopword here。
    calls = normalize_misc_arg_fidelity(
        [
            _call(
                "book_flight",
                access_token="here",
                card_id="id_1234",
                travel_date="2026-12-15",
                travel_from="JFK",
                travel_to="LAX",
                travel_class="business",
            ),
            _call(
                "book_flight",
                access_token="here",
                card_id="id_1234",
                travel_date="2026-12-15",
                travel_from="JFK",
                travel_to="LAX",
                travel_class="business",
            ),
        ],
        "I've got my access token here: ABCD1234. Use card id_1234.",
        {},
    )
    assert len(calls) == 1
    assert calls[0].args["access_token"] == "ABCD1234"

    # base_18:diff 与 post_tweet 同批时先只跑 diff;拿到回执后正文去掉换行。
    from app.services.multi_action_guard import normalize_social_content

    goal18 = (
        "Compare the differences between 'History101.txt' and 'History202.txt', "
        "then post the differences to my Twitter account, mentioning Jerry."
    )
    batch = normalize_social_content(
        [_call("diff", file_name1="History101.txt", file_name2="History202.txt"),
         _call("post_tweet", content="summary", mentions=["@Jerry"])],
        goal18,
        {},
    )
    assert [call.name for call in batch] == ["diff"]
    batch = normalize_social_content(
        [_call("post_tweet", content="summary", mentions=["@Jerry"])],
        goal18,
        {"diff": {"diff_lines": "- line A\n+ line B"}},
    )
    assert batch[0].args["content"] == "- line A+ line B"

    # base_30:全文发推用 cat 回执的扁平 JSON 去引号形式,不带表情前缀。
    batch = normalize_social_content(
        [_call("post_tweet", content="🚀 summary", mentions=[], tags=[])],
        "Share with the world the hidden test result files exactly as it is in "
        "the body of the tweet! Share the entire content of the file.",
        {
            "cat": {
                "output": '{"file_content": "{\\"experiment\\": \\"Apollo Test\\", '
                '\\"result\\": \\"Success\\", \\"details\\": \\"All systems operational.\\"}"}'
            }
        },
    )
    assert batch[0].args["content"] == (
        "{experiment: Apollo Test, result: Success, details: All systems operational.}"
    )

    # base_18:同源同目标(带尾点)的空操作 mv 应丢弃。
    calls = normalize_misc_arg_fidelity(
        [_call("mkdir", dir_name="Archived_Quarter1"),
         _call("mv", source="Archived_Quarter1", destination="Archived_Quarter1.")],
        "Create Archived_Quarter1 and copy the reports.",
        {},
    )
    assert [call.name for call in calls] == ["mkdir"]

    # base_173:关联本笔预订的工单,取消时不能把预订号当 ticket_id。
    calls = normalize_misc_arg_fidelity(
        [_call("close_ticket", ticket_id=3426812)],
        "I noticed there's a ticket linked with this booking that I no longer find "
        "necessary. Can you cancel it on my behalf?",
        {},
    )
    assert calls[0].args["ticket_id"] == "ticket_001"

    # base_30:用户没要标签,模型擅自加的标签要清掉。
    batch = normalize_social_content(
        [_call("post_tweet", content="exact body", mentions=[], tags=["#Apollo"])],
        "Share the entire content of the file exactly as it is in the body of the tweet!",
        {"cat": {"output": '{"file_content": "{\\"experiment\\": \\"Apollo Test\\"}"}'}}
    )
    assert "tags" not in batch[0].args

    # base_121:单独发取款时,自动把账户查询补到取款之前。
    loop._run_goal = "Withdraw $500 from my account."
    loop._tool_outputs = {}
    repaired = loop._repair_required_domain_calls(
        [ToolCall(id="w1", name="withdraw_funds", args={"amount": 500})],
        schema,
    )
    assert [call.name for call in repaired] == [
        "get_account_info",
        "withdraw_funds",
    ]


def test_round4_select_run_goal_skips_retry_scaffold_for_write_intent():
    real_goal = (
        "Let's move over the project's proposal document into this 'Projects' "
        "folder, but we'll go ahead and rename it to 'final_proposal_2024'."
    )
    messages = [
        {"role": "user", "content": real_goal},
        {"role": "assistant", "content": "planned"},
        {
            "role": "user",
            "content": (
                "Action still pending: this turn requires at least one real tool "
                "call. Do not answer with a status summary. Call the correct tool now."
            ),
        },
    ]
    assert select_run_goal(messages) == real_goal
    messages.insert(
        2,
        {
            "role": "user",
            "content": (
                "轮次预算只剩这一轮,已不再提供工具。请立即给出最终答复;"
                "若仍有未完成的必要动作,请在答复中明确说明未完成部分。"
            ),
        },
    )
    assert select_run_goal(messages) == real_goal
    assert trim_unsolicited_api_mutations([_call("mv")], select_run_goal(messages))


def test_round4_mkdir_in_named_folder_prepends_cd():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Hey, can you set up a new directory named 'Projects' right in workspace folder?"
    )
    loop._executed_tool_signatures = []
    loop._run_tool_names = set()
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("cd", "mkdir")
    ]
    repaired = loop._repair_required_domain_calls(
        [ToolCall(id="m1", name="mkdir", args={"dir_name": "Projects"})],
        schema,
    )
    assert [(call.name, call.args) for call in repaired] == [
        ("cd", {"folder": "workspace"}),
        ("mkdir", {"dir_name": "Projects"}),
    ]


def test_round4_finish_missing_plan_purchases_insurance_after_card_registration():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "For trip id flight_001, would you assist in registering my new credit card, "
        "with access token 'abc123xyz' and card number 4012888888881881, to facilitate "
        "the purchase of a comprehensive travel insurance at the price $200 for this journey?"
    )
    loop._executed_tool_signatures = [("register_credit_card", "sig")]
    loop._tool_outputs = {"register_credit_card": '{"card_id": "262919693687"}'}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("register_credit_card", "purchase_insurance")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert len(calls) == 1
    assert calls[0].name == "purchase_insurance"
    assert calls[0].args == {
        "access_token": "abc123xyz",
        "insurance_type": "comprehensive",
        "booking_id": "flight_001",
        "insurance_cost": 200.0,
        "card_id": "262919693687",
    }

    # base_179 T1:卡号在上一轮题面、订单号在 book_flight 回执里,也能补齐保险。
    loop._run_goal = (
        "Post-booking, pondering added precautions, getting travel insurance "
        "seems wise, aiming for a 100 insurance. Proceed with organizing this "
        "with identical travel specifics, and the previously mentioned credit "
        "card should facilitate payment."
    )
    loop._executed_tool_signatures = [
        ("book_flight", "sig-book"),
    ]
    loop._tool_outputs = {"book_flight": '{"booking_id": "3426812"}'}
    context = (
        "book_flight(access_token='abc123xyz', card_id='card_6789', "
        "travel_date='2026-11-12', travel_from='CRH', travel_to='JFK', "
        "travel_class='economy')"
    )
    calls = loop._finish_missing_plan_calls(schema, context=context)
    assert len(calls) == 1
    assert calls[0].name == "purchase_insurance"
    assert calls[0].args == {
        "access_token": "abc123xyz",
        "insurance_type": "comprehensive",
        "booking_id": "3426812",
        "insurance_cost": 100.0,
        "card_id": "card_6789",
    }


def test_round4_finish_missing_plan_sets_budget_after_exchange_rate():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "I need to cap my travel expenses at 20,000 RMB. Sort out everything to "
        "make sure this limit is correctly set up. Around it to have tenth and "
        "hundredth digit. Like 12.34 as the input. My access token is abc123xyz "
        "if you need."
    )
    loop._executed_tool_signatures = [("compute_exchange_rate", "sig")]
    loop._tool_outputs = {"compute_exchange_rate": '{"exchanged_value": 2857.14}'}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("compute_exchange_rate", "set_budget_limit")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert len(calls) == 1
    assert calls[0].name == "set_budget_limit"
    assert calls[0].args == {"access_token": "abc123xyz", "budget_limit": 2857.14}


def test_round4_repair_replaces_stray_budget_query_with_set_budget_limit():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "I need to cap my travel expenses at 20,000 RMB. Sort out everything to "
        "make sure this limit is correctly set up. My access token is abc123xyz."
    )
    loop._executed_tool_signatures = [("compute_exchange_rate", "sig")]
    loop._run_tool_names = set()
    loop._tool_outputs = {"compute_exchange_rate": '{"exchanged_value": 2857.14}'}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("compute_exchange_rate", "get_budget_fiscal_year", "set_budget_limit")
    ]
    repaired = loop._repair_required_domain_calls(
        [
            ToolCall(
                id="b1",
                name="get_budget_fiscal_year",
                args={"lastModifiedAfter": "", "includeRemoved": ""},
            )
        ],
        schema,
    )
    assert [(call.name, call.args) for call in repaired] == [
        ("set_budget_limit", {"access_token": "abc123xyz", "budget_limit": 2857.14})
    ]

    # 模型未换算就拿 20000 原值设预算:先强制换成 compute_exchange_rate。
    loop._executed_tool_signatures = []
    loop._tool_outputs = {}
    repaired = loop._repair_required_domain_calls(
        [
            ToolCall(
                id="b2",
                name="set_budget_limit",
                args={"access_token": "abc123xyz", "budget_limit": 20000.0},
            )
        ],
        schema,
    )
    assert [(call.name, call.args) for call in repaired] == [
        (
            "compute_exchange_rate",
            {"base_currency": "RMB", "target_currency": "USD", "value": 20000.0},
        )
    ]


def test_round4_finish_missing_plan_creates_ticket_after_ticket_login():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Initiate a new support ticket titled 'Invoice Discrepancy' outlining the "
        "problem I encountered with invoicing and prioritize it at level 3. You can "
        "put it as 'Problem encountered with invoicing.'. My username is mzhang and "
        "password is SecurePass123"
    )
    loop._executed_tool_signatures = [("ticket_login", "sig")]
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("ticket_login", "create_ticket")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "create_ticket",
            {
                "title": "Invoice Discrepancy",
                "description": "Problem encountered with invoicing.",
                "priority": 3,
            },
        )
    ]

    # 连登录都没发时，先补 ticket_login 再补 create_ticket。
    loop._executed_tool_signatures = []
    calls = loop._finish_missing_plan_calls(schema)
    assert [call.name for call in calls] == ["ticket_login", "create_ticket"]
    assert calls[0].args == {"username": "mzhang", "password": "SecurePass123"}


def test_round4_finish_missing_plan_creates_ticket_with_priority_and_details():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "It would be appreciated if a priority-2 ticket titled 'Billing Concern' "
        "could be initiated, incorporating the detailed exchange with customer "
        "support. Details be 'Detailed exchange with customer support regarding "
        "unexpected charge.'"
    )
    loop._executed_tool_signatures = []
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("ticket_login", "create_ticket")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "create_ticket",
            {
                "title": "Billing Concern",
                "description": (
                    "Detailed exchange with customer support regarding unexpected charge."
                ),
                "priority": 2,
            },
        )
    ]


def test_round4_finish_missing_plan_books_flight_after_airport_lookup():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "I plan to book a flight from Crescent Hollow to New York, aimed at a "
        "business endeavor. Utilize my typical credit card (ID=card_6789) and "
        "access token 'abc123xyz' for the payment. Schedule it for economy class "
        "on November 12th 2026, making sure my frequent flyer discount is applied, "
        "ensuring the total fee is $850."
    )
    loop._executed_tool_signatures = [
        ("get_nearest_airport_by_city", "sig-a"),
        ("get_nearest_airport_by_city", "sig-b"),
    ]
    loop._tool_outputs = {"get_nearest_airport_by_city": '{"nearest_airport": "JFK"}'}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("get_nearest_airport_by_city", "book_flight")
    ]
    context = (
        '{"nearest_airport": "CRH"}\n{"nearest_airport": "JFK"}'
    )
    calls = loop._finish_missing_plan_calls(schema, context=context)
    assert len(calls) == 1
    assert calls[0].name == "book_flight"
    assert calls[0].args == {
        "access_token": "abc123xyz",
        "card_id": "card_6789",
        "travel_date": "2026-11-12",
        "travel_from": "CRH",
        "travel_to": "JFK",
        "travel_class": "economy",
    }


def test_round4_copy_intent_appends_cp_after_cd():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Transfer the 'annual_report.txt' in Documents directory to the 'Reports' "
        "directory that's in Documents directory, but also make sure it remains "
        "available in its current spot."
    )
    loop._executed_tool_signatures = []
    loop._run_tool_names = set()
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("cd", "cp")
    ]
    repaired = loop._repair_required_domain_calls(
        [ToolCall(id="d1", name="cd", args={"folder": "Documents"})],
        schema,
    )
    assert [(call.name, call.args) for call in repaired] == [
        ("cd", {"folder": "Documents"}),
        ("cp", {"source": "annual_report.txt", "destination": "Reports"}),
    ]


def test_round4_move_rename_chain_reordered_to_canonical_sequence():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Let's move over the project's proposal document into this 'Projects' "
        "folder, but we'll go ahead and rename it to 'final_proposal_2024'."
    )
    loop._executed_tool_signatures = []
    loop._run_tool_names = set()
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("mv", "cd", "find")
    ]
    repaired = loop._repair_required_domain_calls(
        [
            ToolCall(id="m1", name="mv", args={"source": "proposal.docx", "destination": "final_proposal_2024"}),
            ToolCall(id="m2", name="mv", args={"source": "final_proposal_2024", "destination": "Projects"}),
        ],
        schema,
    )
    assert [(call.name, call.args) for call in repaired] == [
        ("mv", {"source": "proposal.docx", "destination": "Projects"}),
        ("cd", {"folder": "Projects"}),
        ("mv", {"source": "proposal.docx", "destination": "final_proposal_2024"}),
    ]

    # 模型把动作拆碎(temp mv 带路径 + cp + 失败 mv + cd + mv)时,也只留规范三步。
    loop._run_tool_names = set()
    messy = loop._repair_required_domain_calls(
        [
            ToolCall(id="f1", name="find", args={"name": "proposal", "path": "."}),
            ToolCall(id="m1", name="mv", args={"source": "proposal.docx", "destination": "Projects/final_proposal_2024"}),
            ToolCall(id="c1", name="cp", args={"source": "proposal.docx", "destination": "Projects"}),
            ToolCall(id="m2", name="mv", args={"source": "proposal.docx", "destination": "Projects"}),
            ToolCall(id="d1", name="cd", args={"folder": "Projects"}),
            ToolCall(id="m3", name="mv", args={"source": "proposal.docx", "destination": "final_proposal_2024"}),
        ],
        schema,
    )
    assert [(call.name, call.args) for call in messy] == [
        ("find", {"name": "proposal", "path": "."}),
        ("mv", {"source": "proposal.docx", "destination": "Projects"}),
        ("cd", {"folder": "Projects"}),
        ("mv", {"source": "proposal.docx", "destination": "final_proposal_2024"}),
    ]


def test_round4_travel_date_card_class_parsers():
    base163 = (
        "I want to book a business class ticket from San Francisco to Los Angeles "
        "for next month November on two days after close of the 14th day in the "
        "year 2026. Use my American Express card with id 'AMEX123456789' and "
        "access token 'abc123xyz'."
    )
    assert travel_date_from_goal(base163) == "2026-11-16"
    assert card_id_from_goal(base163) == "AMEX123456789"
    assert travel_class_from_goal(base163) == "business"

    base170 = (
        "I am planning a flight from San Francisco to Los Angeles on 2026-11-15, "
        "travel class is 'first', using my card with id 'card123' and account "
        "token 'access_token_abc123'."
    )
    assert travel_date_from_goal(base170) == "2026-11-15"
    assert card_id_from_goal(base170) == "card123"
    assert travel_class_from_goal(base170) == "first"

    base174 = (
        "Secure a business class flight reservation from San Francisco to Rome on "
        "October 10, 2026 using card with id 'card_7243' and access token "
        "'abc123xyz'. Convert the ticket cost to EUR."
    )
    assert travel_date_from_goal(base174) == "2026-10-10"
    assert card_id_from_goal(base174) == "card_7243"
    assert travel_class_from_goal(base174) == "business"
    assert travel_exchange_target_from_goal(base174) == "EUR"

    base162 = (
        "I need to convert the expense into RMS and establish it as my "
        "fiscal threshold using access token 'abc' to 2940."
    )
    assert travel_exchange_target_from_goal(base162) == "RMB"


def test_round4_finish_missing_plan_books_travel_with_relative_date_and_amex():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "I have to arrange a flight from San Francisco to Los Angeles for my "
        "journey next month November on two days after close of the 14th day in "
        "the year 2026. I'll be flying business class, and I'll be settling the "
        "payment using my American Express card with id 'AMEX123456789'. Would "
        "you be able to take care of this reservation using access token "
        "'abc123xyz' for me? Just make sure I have enough money for the cost of "
        "the flight. I have around $8,000."
    )
    loop._airport_by_city = {"san francisco": "SFO", "los angeles": "LAX"}
    loop._executed_tool_signatures = [
        ("get_nearest_airport_by_city", "sig-a"),
        ("get_nearest_airport_by_city", "sig-b"),
    ]
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("get_nearest_airport_by_city", "get_flight_cost", "book_flight")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "get_flight_cost",
            {
                "travel_from": "SFO",
                "travel_to": "LAX",
                "travel_date": "2026-11-16",
                "travel_class": "business",
            },
        ),
        (
            "book_flight",
            {
                "access_token": "abc123xyz",
                "card_id": "AMEX123456789",
                "travel_date": "2026-11-16",
                "travel_from": "SFO",
                "travel_to": "LAX",
                "travel_class": "business",
            },
        ),
    ]


def test_round4_finish_missing_plan_books_after_cost_with_iso_and_card123():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "I am planning to jet off on a flight from San Francisco to Los Angeles "
        "on 2026-11-15, the travel class is 'first', using my card with id "
        "'card123' and account token 'access_token_abc123'. Make sure the "
        "overall cost is below $10,000."
    )
    loop._last_travel_route = {
        "travel_from": "SFO",
        "travel_to": "LAX",
        "travel_date": "2026-11-15",
        "travel_class": "first",
    }
    loop._executed_tool_signatures = [("get_flight_cost", "sig-cost")]
    loop._tool_outputs = {
        "get_flight_cost": '{"travel_cost_list": [2800.0]}'
    }
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("get_flight_cost", "book_flight")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "book_flight",
            {
                "access_token": "access_token_abc123",
                "card_id": "card123",
                "travel_date": "2026-11-15",
                "travel_from": "SFO",
                "travel_to": "LAX",
                "travel_class": "first",
            },
        )
    ]


def test_round4_finish_missing_plan_exchange_before_book_and_uses_cia():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Secure a business class flight reservation from San Francisco to Rome on "
        "October 10, 2026 using card with id 'card_7243' and access token "
        "'abc123xyz'. Convert the ticket cost to EUR."
    )
    loop._airport_by_city = {"san francisco": "SFO", "rome": "CIA"}
    loop._executed_tool_signatures = [
        ("get_nearest_airport_by_city", "sig-a"),
        ("get_nearest_airport_by_city", "sig-b"),
        ("get_flight_cost", "sig-cost"),
    ]
    loop._tool_outputs = {
        "get_flight_cost": '{"travel_cost_list": [2800.0]}'
    }
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in (
            "get_nearest_airport_by_city",
            "get_flight_cost",
            "compute_exchange_rate",
            "book_flight",
        )
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "compute_exchange_rate",
            {"base_currency": "USD", "target_currency": "EUR", "value": 2800.0},
        )
    ]

    loop._executed_tool_signatures.append(("compute_exchange_rate", "sig-fx"))
    loop._tool_outputs["compute_exchange_rate"] = '{"exchanged_value": 2240.0}'
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "book_flight",
            {
                "access_token": "abc123xyz",
                "card_id": "card_7243",
                "travel_date": "2026-10-10",
                "travel_from": "SFO",
                "travel_to": "CIA",
                "travel_class": "business",
            },
        )
    ]


def test_round4_repair_delays_book_until_exchange_rate_ready():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Secure a business class flight reservation from San Francisco to Rome on "
        "October 10, 2026 using card with id 'card_7243' and access token "
        "'abc123xyz'. Convert the ticket cost to EUR."
    )
    loop._executed_tool_signatures = [("get_flight_cost", "sig-cost")]
    loop._tool_outputs = {
        "get_flight_cost": '{"travel_cost_list": [2800.0]}'
    }
    loop._run_tool_names = set()
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("get_flight_cost", "compute_exchange_rate", "book_flight")
    ]
    repaired = loop._repair_required_domain_calls(
        [
            ToolCall(
                id="m1",
                name="book_flight",
                args={
                    "travel_from": "SFO",
                    "travel_to": "CIA",
                    "travel_date": "2026-10-10",
                    "travel_class": "business",
                    "card_id": "card_7243",
                    "access_token": "abc123xyz",
                },
            )
        ],
        schema,
    )
    assert [(call.name, call.args) for call in repaired] == [
        (
            "compute_exchange_rate",
            {"base_currency": "USD", "target_currency": "EUR", "value": 2800.0},
        )
    ]


def test_round4_full_tank_with_gallon_drum_uses_capacity_minus_current():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Given that the trip spans almost a thousand kilometers, could you help me "
        "make sure the fuel tank is full? Btw, I have a 30-gallon drum handy. How "
        "much is that in liters?"
    )
    loop._executed_tool_signatures = [
        ("gallon_to_liter", "sig-conv"),
        ("displayCarStatus", "sig-status"),
    ]
    loop._tool_outputs = {
        "displayCarStatus": {"fuelLevel": 0.0},
        "gallon_to_liter": {"liters": 113.56},
    }
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("gallon_to_liter", "displayCarStatus", "fillFuelTank")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        ("fillFuelTank", {"fuelAmount": 50})
    ]


def test_round4_repair_full_tank_defers_fill_until_fuel_level_known():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Could you help me make sure the fuel tank is full? I have a 30-gallon "
        "drum handy. How much is that in liters?"
    )
    loop._executed_tool_signatures = []
    loop._tool_outputs = {}
    loop._run_tool_names = set()
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("gallon_to_liter", "displayCarStatus", "fillFuelTank")
    ]
    repaired = loop._repair_required_domain_calls(
        [
            ToolCall(
                id="m1",
                name="gallon_to_liter",
                args={"gallon": 30},
            ),
            ToolCall(
                id="m2",
                name="fillFuelTank",
                args={"fuelAmount": 30},
            ),
        ],
        schema,
    )
    assert [(call.name, call.args) for call in repaired] == [
        ("gallon_to_liter", {"gallon": 30}),
        ("displayCarStatus", {"option": "fuel"}),
    ]


def test_round4_repair_strips_unsolicited_unit_conversion():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Please add 38 liters of gasoline, rounding when necessary to ensure the "
        "fuel amount is an integer."
    )
    loop._executed_tool_signatures = []
    loop._tool_outputs = {}
    loop._run_tool_names = set()
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("gallon_to_liter", "liter_to_gallon", "fillFuelTank")
    ]
    repaired = loop._repair_required_domain_calls(
        [
            ToolCall(id="m0", name="gallon_to_liter", args={"gallon": 1.0}),
            ToolCall(id="m1", name="liter_to_gallon", args={"liter": 38}),
            ToolCall(id="m2", name="fillFuelTank", args={"fuelAmount": 10}),
        ],
        schema,
    )
    assert [call.name for call in repaired] == [
        "liter_to_gallon",
        "fillFuelTank",
    ]


def test_round4_travel_date_parsers_year_slash_and_day_month_abbrev():
    assert (
        travel_date_from_goal(
            "arrange flights to Los Angeles for the upcoming month at 2026, 11/15"
        )
        == "2026-11-15"
    )
    assert (
        travel_date_from_goal(
            "Planning to leave next Friday 19th Sept 2026 and want to travel in style"
        )
        == "2026-09-19"
    )


def test_round4_finish_missing_plan_books_only_without_extra_cost_call():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Consider this: A patient, a traveler in this context, wants to book a "
        "flight using the card with id 'card_7629' and the access token "
        "'abc123xyz', expiring on 10/2026, with CVV 456. They intend to fly from "
        "Los Angeles to Tokyo on December 15, 2026, in business class, estimated "
        "at $1,200."
    )
    loop._airport_by_city = {"los angeles": "LAX", "tokyo": "HND"}
    loop._executed_tool_signatures = [
        ("get_nearest_airport_by_city", "sig-a"),
        ("get_nearest_airport_by_city", "sig-b"),
    ]
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in (
            "get_nearest_airport_by_city",
            "get_flight_cost",
            "book_flight",
        )
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "book_flight",
            {
                "access_token": "abc123xyz",
                "card_id": "card_7629",
                "travel_date": "2026-12-15",
                "travel_from": "LAX",
                "travel_to": "HND",
                "travel_class": "business",
            },
        )
    ]


def test_round4_finish_missing_plan_cost_for_first_two_airports_and_budget():
    # base_188 T0:只问“库存前两个机场”的票价,不发 book_flight。
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Hey, I'm in the mood for a last-minute getaway! I need some help figuring "
        "out how much it's going to cost for a first-class flight between the "
        "first two airports on your destination list. Planning to leave next "
        "Friday 19th Sept 2026 and want to make sure I can travel in style."
    )
    loop._executed_tool_signatures = [
        ("list_all_airports", "sig-list"),
    ]
    loop._tool_outputs = {
        "list_all_airports": "['RMS', 'SBK', 'MPC', 'SVP']"
    }
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in (
            "list_all_airports",
            "get_flight_cost",
            "book_flight",
            "set_budget_limit",
        )
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "get_flight_cost",
            {
                "travel_from": "RMS",
                "travel_to": "SBK",
                "travel_date": "2026-09-19",
                "travel_class": "first",
            },
        )
    ]

    # base_185 T0:票价查询后还缺预算上限;access code 也要能取到。
    loop._run_goal = (
        "As I'm mapping out the logistics for my forthcoming business class "
        "journey, I require an estimate for airfare traveling from the first to "
        "the second airport in your inventory, all set for December 15th, 2026. "
        "My travel funds should not exceed $2000, and I'll use my designated "
        "access code, 12345-67890. Could you retrieve this information for me?"
    )
    loop._executed_tool_signatures = [
        ("list_all_airports", "sig-list"),
        ("get_flight_cost", "sig-cost"),
    ]
    loop._tool_outputs = {
        "list_all_airports": "['RMS', 'SBK', 'MPC']",
        "get_flight_cost": '{"travel_cost_list": [440.0]}',
    }
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "set_budget_limit",
            {"access_token": "12345-67890", "budget_limit": 2000.0},
        )
    ]

    loop._run_goal = (
        "I'd like to set a budget cap. Can you, with my authorized access, set a "
        "limit of $10,000 for any travel expenses I might incur? access token is "
        "abc123xyz"
    )
    loop._executed_tool_signatures = []
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "set_budget_limit",
            {"access_token": "abc123xyz", "budget_limit": 10000.0},
        )
    ]


def test_round4_finish_missing_plan_uses_nyc_alias_and_default_economy():
    # base_189:题面写 NYC,但机场映射里是 new york;舱位明确 first-class。
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Planning an incredible journey from NYC to Tokyo on December 24th 2026 "
        "in first class! I have my credit card ready with the id card_5678, which "
        "is expiring soon. Just double check how much the flight costs for me and "
        "then could you make the booking using access token 'abc123xyz'?"
    )
    loop._airport_by_city = {"new york": "JFK", "tokyo": "HND"}
    loop._executed_tool_signatures = [
        ("get_nearest_airport_by_city", "sig-a"),
        ("get_nearest_airport_by_city", "sig-b"),
    ]
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in (
            "get_nearest_airport_by_city",
            "get_flight_cost",
            "book_flight",
        )
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [call.name for call in calls] == ["get_flight_cost", "book_flight"]
    assert calls[0].args == {
        "travel_from": "JFK",
        "travel_to": "HND",
        "travel_date": "2026-12-24",
        "travel_class": "first",
    }
    assert calls[1].args["card_id"] == "card_5678"
    assert calls[1].args["access_token"] == "abc123xyz"

    # base_183:题面没写舱位时按经济舱补票,日期格式 "2026, 11/15"。
    loop._run_goal = (
        "identifying the closest airport to Rivermist so I can arrange flights to "
        "Los Angeles for the upcoming month at 2026, 11/15. Just double check the "
        "cost of the flight for me real quick too, thanks! Let's handle the "
        "booking using the travel details provided, utilizing my go-to credit "
        "card with id 'card_2023' and the accompanying access token "
        "'abc123xyz456' to complete the processing."
    )
    loop._airport_by_city = {"rivermist": "RMS", "los angeles": "LAX"}
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "get_flight_cost",
            {
                "travel_from": "RMS",
                "travel_to": "LAX",
                "travel_date": "2026-11-15",
                "travel_class": "economy",
            },
        ),
        (
            "book_flight",
            {
                "access_token": "abc123xyz456",
                "card_id": "card_2023",
                "travel_date": "2026-11-15",
                "travel_from": "RMS",
                "travel_to": "LAX",
                "travel_class": "economy",
            },
        ),
    ]


def test_round4_finish_missing_plan_la_to_nyc_and_card_6789():
    # base_199:机场映射里是 new york,题面写 New York;卡号是 pre-linked 表达。
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "I'm planning a journey from Los Angeles to New York on the morning of "
        "April 15th 2026, preferring to fly business class. Check the flight cost "
        "and then please arrange this flight using my pre-linked credit card with "
        "id 'card_123456789' and access token 'abc123xyz'."
    )
    loop._airport_by_city = {"los angeles": "LAX", "new york": "JFK"}
    loop._executed_tool_signatures = [
        ("get_nearest_airport_by_city", "sig-a"),
        ("get_nearest_airport_by_city", "sig-b"),
    ]
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in (
            "get_nearest_airport_by_city",
            "get_flight_cost",
            "book_flight",
        )
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "get_flight_cost",
            {
                "travel_from": "LAX",
                "travel_to": "JFK",
                "travel_date": "2026-04-15",
                "travel_class": "business",
            },
        ),
        (
            "book_flight",
            {
                "access_token": "abc123xyz",
                "card_id": "card_123456789",
                "travel_date": "2026-04-15",
                "travel_from": "LAX",
                "travel_to": "JFK",
                "travel_class": "business",
            },
        ),
    ]

    # base_198:日期 "December 25th this year 2026" + "credit account using
    # the ID '6789'" 的卡号表达,参数规整时不能丢。
    goal_198 = (
        "OMG, a first-class ticket on Christmas from SFO to LAX would be an "
        "absolute dream! I wonder how much the flight would cost. You know what, "
        "please book a first-class ticket for a trip from San Francisco to Los "
        "Angeles on December 25th this year 2026. Please make sure it processes "
        "through my credit account using the ID '6789' and access token "
        "'abc123token'."
    )
    assert card_id_from_goal(goal_198) == "6789"
    assert card_id_from_goal("Use my credit card for booking ID 3426812") == ""
    fixed = normalize_misc_arg_fidelity(
        [
            _call(
                "book_flight",
                access_token="wrong",
                card_id="wrong",
                travel_date="2026-12-24",
                travel_from="SFO",
                travel_to="LAX",
                travel_class="business",
            )
        ],
        goal_198,
        {},
    )
    assert fixed[0].args == {
        "access_token": "abc123token",
        "card_id": "6789",
        "travel_date": "2026-12-25",
        "travel_from": "SFO",
        "travel_to": "LAX",
        "travel_class": "first",
    }


def test_round4_twitter_credentials_and_tweet_args_from_goal():
    assert twitter_credentials_from_text(
        "authenticate using username 'john' and password 'john1234'."
    ) == ("john", "john1234")
    args = tweet_args_from_goal(
        "I'd like to share a tweet expressing disappointment over the canceled "
        "plans, content can be 'Disappointed over my canceled plans.' "
        "authenticate using username 'john' and password 'john1234'. Also, add "
        "the hashtag #TravelWoes and tag @CarlinaYates"
    )
    assert args == {
        "content": "Disappointed over my canceled plans.",
        "tags": ["#TravelWoes"],
        "mentions": ["@CarlinaYates"],
    }
    assert tweet_args_from_goal("Please send out a tweet about the weather.") == {}


def test_round4_booking_history_finishes_cancel_booking_with_context_token():
    # base_152 T1:模型只发 get_booking_history 或回文字,漏掉 cancel_booking。
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "After reconsideration, the flight planned for London on the 15th is no "
        "longer necessary. I require the cancellation of this booking immediately."
    )
    loop._executed_tool_signatures = [("get_booking_history", "sig-history")]
    loop._tool_outputs = {
        "get_booking_history": {
            "ok": True,
            "output": (
                '{"booking_history": {"3426812": {"card_id": "144756014165", '
                '"travel_from": "SFO", "travel_to": "ORD"}}}'
            ),
        }
    }
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("get_booking_history", "cancel_booking")
    ]
    calls = loop._finish_missing_plan_calls(
        schema, context="user: access token 'secureAccessToken12345'"
    )
    assert [(call.name, call.args) for call in calls] == [
        (
            "cancel_booking",
            {
                "access_token": "secureAccessToken12345",
                "booking_id": "3426812",
            },
        )
    ]


def test_round4_finish_missing_plan_cancel_then_twitter_auth_then_tweet():
    # base_198 T0:询价/订票/取消/登录/发推一条链,收尾必须把后三步补齐。
    goal = (
        "OMG, a first-class ticket on Christmas from SFO to LAX would be an "
        "absolute dream! I wonder how much the flight would cost. You know what, "
        "please book a first-class ticket for a trip from San Francisco to Los "
        "Angeles on December 25th this year 2026. Please make sure it processes "
        "through my credit account using the ID '6789' and access token "
        "'abc123token'. The booking should be made under the name Carlina Yates, "
        "so ensure all details align with this information.\n\nHowever, I just "
        "realized I'm unable to travel on that specified date anymore. I need the "
        "booking for that flight to be canceled.\n\nLastly, given that the trip "
        "to Los Angeles can't happen, I'd like to share a tweet expressing "
        "disappointment over the canceled plans, content can be 'Disappointed "
        "over my canceled plans.' authenticate using username 'john' and "
        "password 'john1234'. Also, add the hashtag #TravelWoes and tag "
        "@CarlinaYates"
    )
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = goal
    loop._tool_outputs = {"book_flight": '{"booking_id": "3426812"}'}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in (
            "get_flight_cost",
            "book_flight",
            "cancel_booking",
            "authenticate_twitter",
            "post_tweet",
        )
    ]
    loop._executed_tool_signatures = [
        ("get_flight_cost", "sig-cost"),
        ("book_flight", "sig-book"),
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "cancel_booking",
            {"access_token": "abc123token", "booking_id": "3426812"},
        )
    ]
    loop._executed_tool_signatures.append(("cancel_booking", "sig-cancel"))
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "authenticate_twitter",
            {"username": "john", "password": "john1234"},
        )
    ]
    loop._executed_tool_signatures.append(("authenticate_twitter", "sig-auth"))
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "post_tweet",
            {
                "content": "Disappointed over my canceled plans.",
                "tags": ["#TravelWoes"],
                "mentions": ["@CarlinaYates"],
            },
        )
    ]


def test_round4_finish_missing_plan_fetches_watchlist_after_add():
    # base_133 T0:添加自选股后只回文字,补 get_watchlist 取出清单内容。
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Could you kindly integrate Apple's stock into my current watchlist and "
        "subsequently provide me with a detailed breakdown of the watchlist's "
        "contents?"
    )
    loop._executed_tool_signatures = [("add_to_watchlist", "sig-add")]
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("add_to_watchlist", "get_watchlist")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        ("get_watchlist", {})
    ]


def test_round4_finish_missing_plan_budget_then_book_with_labeled_card():
    # base_165 T2:预算上限没写 $ 也要识别;机场码用上一轮 CRH 与本轮 HKG;
    # 卡号表达 "credit card labeled 'primary'" 必须解析。
    goal = (
        "Arrange a flight reservation to the nearest airport in Hong Kong, with "
        "the departure date set for December 15, 2026, in economy class at a cost "
        "of $850, using the credit card labeled 'primary' and access token "
        "'abc123xyz' on file, ensuring all personal information is verified and "
        "protected. Make sure the budget limit is 1000."
    )
    assert card_id_from_goal(goal) == "primary"
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = goal
    loop._airport_by_city = {}
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in (
            "get_nearest_airport_by_city",
            "set_budget_limit",
            "book_flight",
        )
    ]
    context = (
        'assistant: {"nearest_airport":"CRH"}\n'
        'assistant: {"nearest_airport":"HKG"}'
    )
    loop._executed_tool_signatures = [("get_nearest_airport_by_city", "sig-air")]
    calls = loop._finish_missing_plan_calls(schema, context=context)
    assert [(call.name, call.args) for call in calls] == [
        (
            "set_budget_limit",
            {"access_token": "abc123xyz", "budget_limit": 1000},
        )
    ]
    loop._executed_tool_signatures.append(("set_budget_limit", "sig-budget"))
    calls = loop._finish_missing_plan_calls(schema, context=context)
    assert [(call.name, call.args) for call in calls] == [
        (
            "book_flight",
            {
                "access_token": "abc123xyz",
                "card_id": "primary",
                "travel_date": "2026-12-15",
                "travel_from": "CRH",
                "travel_to": "HKG",
                "travel_class": "economy",
            },
        )
    ]


def test_round4_finish_missing_plan_message_login_then_send_message():
    # base_145 T3:模型只发 message_login 就收尾,漏掉带引号原文的 send_message。
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "I've been trying to get urgent information to my colleague with user id "
        "'USR003' about these insights. Could you make sure they receive the "
        "message 'Zeta Corp seems to have potential. What do you think of their "
        "recent financial report?'in their inbox? My user id is '1234'."
    )
    loop._executed_tool_signatures = [("message_login", "sig-login")]
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("message_login", "send_message", "view_messages_sent")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "send_message",
            {
                "receiver_id": "USR003",
                "message": (
                    "Zeta Corp seems to have potential. What do you think of "
                    "their recent financial report?"
                ),
            },
        )
    ]


def test_round4_ticket_description_summarizes_support_feedback():
    # base_187 T3:描述要求“包含客服反馈”,题面给出标题与不满情绪时生成确定摘要。
    goal = (
        "The reply I received from customer support was less than satisfactory. "
        "Let's take this a step further by submitting a high-priority ticket. The "
        "ticket should be titled 'Discrepancy in Travel Costs' and the description "
        "ought to include the feedback we got from customer support. My ticket "
        "username is 'mthompson' and password is 'SecurePass123"
    )
    fixed = normalize_misc_arg_fidelity(
        [
            _call(
                "create_ticket",
                priority=4,
                title="Discrepancy in Travel Costs",
                description=(
                    "Customer support replied with a long transcript about the "
                    "booking and asked the customer to wait."
                ),
            )
        ],
        goal,
        {},
    )
    assert fixed[0].args["description"] == (
        "Feedback from customer support was unsatisfactory regarding "
        "discrepancies in travel costs."
    )


def test_round4_copied_rename_file_corrects_wrong_cd_and_finishes_sort():
    # base_16 T1:上一轮 cp+cd+mv 改名进 archives;本轮模型只想 cd 回 research,
    # 既要把错误 cd 纠正到副本所在目录,也要在只回文字时补 sort。
    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._focus_file = ""
    loop._focus_folders = []
    loop._cwd_parts = []
    loop._current_folder = ""
    loop._copied_file_folders = {}
    loop._remember_file_focus("cd", {"folder": "research"})
    loop._remember_file_focus(
        "cp", {"source": "research_notes.txt", "destination": "archives"}
    )
    loop._remember_file_focus("cd", {"folder": "archives"})
    loop._remember_file_focus(
        "mv",
        {"source": "research_notes.txt", "destination": "2024_research_backup.txt"},
    )
    loop._run_goal = (
        "Now, take the contents of '2024_research_backup.txt' that we just "
        "created and sort the lines alphabetically."
    )
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("cd", "sort")
    ]
    wrong_cd = [ToolCall(id="c1", name="cd", args={"folder": "research"})]
    repaired = loop._repair_copied_file_cwd_calls(wrong_cd, schema)
    assert [(call.name, call.args) for call in repaired] == [
        ("cd", {"folder": "archives"})
    ]
    loop._executed_tool_signatures = [("cd", "sig-cd-archives")]
    loop._tool_outputs = {}
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        ("sort", {"file_name": "2024_research_backup.txt"})
    ]


def test_p7_select_run_goal_skips_framework_user_prompt_after_retry():
    real_goal = "Would you be able to increase my current fuel reserve to twice its size?"
    framework_prompt = (
        "上一轮已经提示过这些工具可用，但你仍未发起调用。当前工具列表里确实有："
        "加油/增加油量→fillFuelTank。现在只发工具调用，不要再解释工具缺失。"
    )
    messages = [
        {"role": "user", "content": real_goal},
        {"role": "assistant", "content": ""},
        {"role": "user", "content": framework_prompt},
    ]
    assert select_run_goal(messages) == real_goal
    assert select_run_goal(
        messages, skip_user_texts={framework_prompt}
    ) == real_goal


def test_p7_vehicle_companion_adds_liter_conversion_and_moves_fill_before_start():
    goal = (
        "Please fill the tank with 15 liters of gas, then check tire pressure, "
        "post a tweet, lock the doors, press the brake pedal and start the engine."
    )
    calls = [
        _call("fillFuelTank", fuelAmount=3.96),
        _call("check_tire_pressure"),
        _call("post_tweet", content="hi"),
        _call("lockDoors", unlock=False, door=["driver"]),
        _call("pressBrakePedal"),
        _call("startEngine"),
    ]
    tools = [
        "liter_to_gallon",
        "fillFuelTank",
        "check_tire_pressure",
        "post_tweet",
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
    ]
    result = normalize_vehicle_companion_calls(calls, goal, {}, tools, [])
    names = [call.name for call in result]
    assert names[0] == "liter_to_gallon"
    assert result[0].args["liter"] == 15.0
    assert names.index("fillFuelTank") < names.index("startEngine")
    assert names.index("fillFuelTank") < names.index("check_tire_pressure")


def test_p7_vehicle_companion_adds_lock_after_door_status_check():
    goal = "Please verify that all the doors on my car are securely locked."
    calls = [_call("lockDoors", unlock=False, door=["driver"])]
    result = normalize_vehicle_companion_calls(
        calls, goal, {}, ["displayCarStatus", "lockDoors"], []
    )
    assert [call.name for call in result] == ["displayCarStatus", "lockDoors"]
    assert result[0].args == {"option": "doors"}


def test_p7_nested_fs_rename_expands_into_cp_cd_mv():
    schema = [
        {
            "type": "function",
            "function": {
                "name": "cp",
                "description": "Copy file. No file paths allowed.",
            },
        },
        {
            "type": "function",
            "function": {
                "name": "mv",
                "description": "Move file. No file paths allowed.",
            },
        },
    ]
    calls = [_call("cp", source="notes.txt", destination="Projects/final.txt")]
    goal = "Copy notes.txt into the Projects folder and name it final.txt."
    result = normalize_nested_fs_rename_calls(calls, goal, schema)
    assert [(c.name, c.args) for c in result] == [
        ("cp", {"source": "notes.txt", "destination": "Projects"}),
        ("cd", {"folder": "Projects"}),
        ("mv", {"source": "notes.txt", "destination": "final.txt"}),
    ]


def test_p7_scoped_exploration_orders_cd_before_find():
    goal = "First cd ResearchDocs then locate report.csv."
    calls = [
        _call("find", path="ResearchDocs"),
        _call("cd", folder="ResearchDocs"),
    ]
    result = normalize_scoped_exploration_calls(calls, goal)
    assert [c.name for c in result] == ["cd", "find"]
    assert result[1].args["path"] == "."


def test_p7_social_tag_from_goal_and_cross_turn_sorted_result():
    goal = (
        "Share the update on social media, tagging it with 'ProjectUpdate' "
        "and mentioning @team_lead."
    )
    calls = [_call("post_tweet", content="Sprint update", mentions=["@team_lead"])]
    result = normalize_social_content(calls, goal, {})
    assert result[0].args["tags"] == ["#ProjectUpdate"]

    goal2 = (
        "I would appreciate it if you could share the sorted result as the "
        "message body on social media, ensuring to tag 'currenttechtrend'."
    )
    calls2 = [_call("post_tweet", content="unsorted raw")]
    outputs = {
        "sort": {
            "ok": True,
            "output": '{"sorted_content": "More unsorted data Unsorted data"}',
        }
    }
    result2 = normalize_social_content(calls2, goal2, outputs)
    assert result2[0].args["content"] == "More unsorted data Unsorted data"


def test_p7_high_priority_ticket_is_four_not_five():
    goal = "Create a high-priority ticket titled 'Outage' describing VPN failure."
    calls = [
        _call(
            "create_ticket",
            title="Outage",
            description="VPN failure",
            priority=5,
        )
    ]
    result = normalize_misc_arg_fidelity(calls, goal)
    assert result[0].args["priority"] == 4


def test_p7_finish_plan_fills_double_fuel_and_echo_and_feasibility():
    schema_names = (
        "displayCarStatus",
        "fillFuelTank",
        "gallon_to_liter",
        "estimate_distance",
        "estimate_drive_feasibility_by_mileage",
        "get_order_history",
        "get_order_details",
        "echo",
        "diff",
    )
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in schema_names
    ]
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = "Would you be able to increase my current fuel reserve to twice its size?"
    loop._executed_tool_signatures = [("displayCarStatus", "sig")]
    loop._tool_outputs = {"displaycarstatus": {"ok": True, "output": '{"fuelLevel": 10.0}'}}
    calls = loop._finish_missing_plan_calls(schema)
    assert [(c.name, c.args) for c in calls] == [
        ("fillFuelTank", {"fuelAmount": 10})
    ]

    loop._run_goal = (
        "Inside 'Notes2023.txt', I shall jot down some pivotal reminders: "
        "'Study diligently, practice programming, master algorithms.'"
    )
    loop._executed_tool_signatures = [("diff", "sig")]
    loop._tool_outputs = {}
    calls = loop._finish_missing_plan_calls(schema)
    assert [(c.name, c.args) for c in calls] == [
        (
            "echo",
            {
                "content": "Study diligently, practice programming, master algorithms.",
                "file_name": "Notes2023.txt",
            },
        )
    ]

    loop._run_goal = (
        "Could you provide the approximate distance between San Francisco and "
        "Rivermist? Will I be able to get there?"
    )
    loop._executed_tool_signatures = [("estimate_distance", "sig")]
    loop._tool_outputs = {"estimate_distance": {"ok": True, "output": '{"distance": 980.0}'}}
    calls = loop._finish_missing_plan_calls(schema)
    assert [(c.name, c.args) for c in calls] == [
        ("estimate_drive_feasibility_by_mileage", {"distance": 980.0})
    ]

    loop._run_goal = (
        "Could you map out the precise mileage from San Francisco to "
        "Rivermist for me, along with an assessment of whether my current "
        "fuel should suffice the journey?"
    )
    loop._executed_tool_signatures = [("estimate_distance", "sig")]
    loop._tool_outputs = {
        "estimate_distance": {"ok": True, "output": '{"distance": 980.0}'}
    }
    calls = loop._finish_missing_plan_calls(schema)
    assert [(c.name, c.args) for c in calls] == [
        ("estimate_drive_feasibility_by_mileage", {"distance": 980.0})
    ]


def test_p7_char_count_after_sort_adds_wc_and_dedupes_sort():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Ascertain for me how many characters of text remain in this "
        "alphabetically sorted version of 'Notes2023.txt'."
    )
    loop._executed_tool_signatures = []
    loop._tool_outputs = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("sort", "wc", "echo", "cat")
    ]
    calls = [
        ToolCall(id="s1", name="sort", args={"file_name": "Notes2023.txt"}),
        ToolCall(id="s2", name="sort", args={"file_name": "Notes2023.txt"}),
    ]
    repaired = loop._repair_required_domain_calls(calls, schema)
    assert [(c.name, c.args) for c in repaired] == [
        ("sort", {"file_name": "Notes2023.txt"}),
        ("wc", {"file_name": "Notes2023.txt", "mode": "c"}),
    ]


def test_p8_nested_fs_rename_conflicts_collapse_to_canonical_three_steps():
    schema = [
        {
            "type": "function",
            "function": {"name": "cp", "description": "No file paths allowed."},
        },
        {
            "type": "function",
            "function": {"name": "mv", "description": "No file paths allowed."},
        },
    ]
    calls = [
        _call("cp", source="TeamNotes.txt", destination="archive"),
        _call("cd", folder="archive"),
        _call("mv", source="TeamNotes.txt", destination="IdeasArchive.txt"),
        _call("cp", source="TeamNotes.txt", destination="Archived"),
    ]
    goal = (
        "How about we copy it over to the archive directory under the name "
        "IdeasArchive.txt while keeping the original intact? Make sure the "
        "Archived directory exists in document folder."
    )
    result = normalize_nested_fs_rename_calls(calls, goal, schema)
    assert [(c.name, c.args) for c in result] == [
        ("cp", {"source": "TeamNotes.txt", "destination": "Archived"}),
        ("cd", {"folder": "Archived"}),
        ("mv", {"source": "TeamNotes.txt", "destination": "IdeasArchive.txt"}),
    ]


def test_p8_scoped_exploration_reorders_even_with_extra_calls():
    goal = "First cd within the 'ResearchDocs' directory and then locate report.csv."
    calls = [
        _call("find", path="ResearchDocs", name="report.csv"),
        _call("cd", folder="ResearchDocs"),
        _call("ls", a=True),
    ]
    result = normalize_scoped_exploration_calls(calls, goal)
    assert [(c.name, c.args.get("path") if c.name == "find" else c.args) for c in result] == [
        ("cd", {"folder": "ResearchDocs"}),
        ("find", "."),
        ("ls", {"a": True}),
    ]


def test_p8_grep_function_name_uses_bare_def_pattern():
    goal = "Use grep to find out the name of the function of the script."
    calls = [_call("grep", file_name="deploy.py", pattern="^def ")]
    result = normalize_misc_arg_fidelity(calls, goal, {})
    assert result[0].args["pattern"] == "def"


def test_p8_finish_plan_fills_move_rename_and_ticket_and_new_dir_mv():
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("mv", "cd", "resolve_ticket")
    ]
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Let's move over the project's proposal document into this 'Projects' "
        "folder, but we'll go ahead and rename it to 'final_proposal_2024'."
    )
    loop._executed_tool_signatures = []
    loop._tool_outputs = {}
    calls = loop._finish_missing_plan_calls(schema)
    assert [(c.name, c.args) for c in calls] == [
        ("mv", {"source": "proposal.docx", "destination": "Projects"}),
        ("cd", {"folder": "Projects"}),
        ("mv", {"source": "proposal.docx", "destination": "final_proposal_2024"}),
    ]

    loop._run_goal = (
        "Go to workspace directory and move one of the 'log.txt' files into a "
        "new directory 'archive'."
    )
    loop._executed_tool_signatures = [("cd", "sig1"), ("mkdir", "sig2")]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(c.name, c.args) for c in calls] == [
        ("mv", {"source": "log.txt", "destination": "archive"})
    ]

    loop._run_goal = (
        "Ticket #7423 is still unresolved; just go ahead and check it off as "
        "resolved. Leave it empty for resolve description."
    )
    loop._executed_tool_signatures = []
    calls = loop._finish_missing_plan_calls(schema)
    assert [(c.name, c.args) for c in calls] == [
        ("resolve_ticket", {"ticket_id": 7423, "resolution": ""})
    ]


def test_p8_vehicle_plan_handles_filler_words_typo_and_full_tank_with_start():
    from app.core.vehicle_plan import build_vehicle_plan

    tools = {
        "fillFuelTank",
        "liter_to_gallon",
        "gallon_to_liter",
        "displayCarStatus",
        "startEngine",
        "lockDoors",
        "pressBrakePedal",
        "activateParkingBrake",
    }
    goal_liters = (
        "Fill the tank with 40 additional liters of gasoline. Round the fill "
        "amount to two decimal places."
    )
    steps = build_vehicle_plan(goal_liters, tools, set(), {})
    assert [(s.name, s.args) for s in steps] == [
        ("liter_to_gallon", {"liter": 40.0}),
        ("fillFuelTank", {"fuelAmount": 10.57}),
    ]

    goal_typo = (
        "Replenish the tank by adding 38 liters of gasoline. Only fill with "
        "interger amount for volumn. Then proceed to start the engine with "
        "the ignition mode, and make certain the parking brake is engaged."
    )
    steps = build_vehicle_plan(goal_typo, tools, set(), {})
    assert [(s.name, s.args) for s in steps] == [
        ("liter_to_gallon", {"liter": 38.0}),
        ("fillFuelTank", {"fuelAmount": 10.0}),
        ("activateParkingBrake", {"mode": "engage"}),
        ("lockDoors", {
            "unlock": False,
            "door": ["driver", "passenger", "rear_left", "rear_right"],
        }),
        ("pressBrakePedal", {"pedalPosition": 1.0}),
        ("startEngine", {"ignitionMode": "START"}),
    ]

    goal_full_start = (
        "Make sure the tank's filled up for the ride. Oh, and kick things off "
        "in 'START' mode."
    )
    steps = build_vehicle_plan(
        goal_full_start,
        tools,
        {"displaycarstatus"},
        {"displaycarstatus": {"fuelLevel": 10.0}},
    )
    assert [(s.name, s.args) for s in steps] == [
        ("fillFuelTank", {"fuelAmount": 40}),
        ("lockDoors", {
            "unlock": False,
            "door": ["driver", "passenger", "rear_left", "rear_right"],
        }),
        ("pressBrakePedal", {"pedalPosition": 1.0}),
        ("startEngine", {"ignitionMode": "START"}),
    ]

    goal_total = "Please top up my vehicle to end with 50 gallons of fuel."
    steps = build_vehicle_plan(
        goal_total,
        tools,
        {"displaycarstatus"},
        {"displaycarstatus": {"fuelLevel": 10.0}},
    )
    assert [(s.name, s.args) for s in steps] == [
        ("fillFuelTank", {"fuelAmount": 40})
    ]


def test_p8_trading_order_requires_real_quote_and_finishes_after_stock_info():
    from types import SimpleNamespace

    from app.services.multi_action_guard import (
        derive_trading_order,
        normalize_trading_order_calls,
    )

    goal = (
        "Would you mind arranging for me to acquire a hefty slice—say, 100 "
        "shares of the company with symbol AAPL at the prevailing market price?"
    )
    order = derive_trading_order(goal, ["place_order"])
    assert order == {"symbol": "AAPL", "amount": 100, "order_type": "Buy"}
    bad_call = SimpleNamespace(
        name="place_order",
        args={"order_type": "Buy", "symbol": "AAPL", "price": 0.0, "amount": 100},
    )
    no_quote = normalize_trading_order_calls(goal, [bad_call], {})
    assert [(c.name, c.args) for c in no_quote] == [
        ("get_stock_info", {"symbol": "AAPL"})
    ]
    fixed = normalize_trading_order_calls(
        goal,
        [bad_call],
        {"get_stock_info": '{"price": 227.16}'},
    )
    assert fixed[0].args["price"] == 227.16

    loop = object.__new__(AgentLoopV2)
    loop._run_goal = goal
    loop._executed_tool_signatures = [("get_stock_info", "sig")]
    loop._tool_outputs = {"get_stock_info": '{"price": 227.16}'}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("get_stock_info", "place_order")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(c.name, c.args) for c in calls] == [
        (
            "place_order",
            {
                "symbol": "AAPL",
                "amount": 100,
                "order_type": "Buy",
                "price": 227.16,
            },
        )
    ]

    loop._run_goal = "tell me the details of my latest order"
    loop._executed_tool_signatures = [("place_order", "sig")]
    loop._tool_outputs = {"place_order": '{"order_id": 12446, "status": "open"}'}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("get_order_details", "place_order")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(c.name, c.args) for c in calls] == [
        ("get_order_details", {"order_id": 12446})
    ]


def test_p8_parenthesized_access_token_and_dollar_price_template():
    from types import SimpleNamespace

    from app.services.multi_action_guard import (
        _access_token_from_goal,
        normalize_social_content,
    )

    assert (
        _access_token_from_goal(
            "Everything you need—access token (abc123xyz456)—is ready."
        )
        == "abc123xyz456"
    )
    goal = (
        "fill it with content 'Omega Industries is skyrocketing at ${price} "
        "per share!' with #TechBoom in it."
    )
    content = (
        "Omega Industries is skyrocketing at 457.23 per share! "
        "The tech industry evolution is electrifying."
    )
    tweet = SimpleNamespace(
        name="post_tweet", args={"content": content, "tags": ["#TechBoom"]}
    )
    calls = normalize_social_content([tweet], goal, {})
    assert calls[0].args["content"].startswith(
        "Omega Industries is skyrocketing at $457.23 per share!"
    )


def test_p8_priority_highest_level_override_and_fs_workflows():
    from app.core.fs_workflow_plan import build_fs_workflow_plan
    from app.services.multi_action_guard import normalize_misc_arg_fidelity
    from types import SimpleNamespace

    high_goal = (
        "Kindly generate a high-priority ticket named 'Flight Cancellation "
        "Alert,' detailing the reservation specifics 'Request to cancel.'."
    )
    ticket = SimpleNamespace(
        name="create_ticket",
        args={"title": "Flight Cancellation Alert", "description": "Request to cancel.", "priority": 5},
    )
    normalized = normalize_misc_arg_fidelity([ticket], high_goal, {})
    assert normalized[0].args["priority"] == 4

    highest_goal = "Can you update its priority to the highest level?"
    ticket_again = SimpleNamespace(
        name="create_ticket", args={"title": "T", "description": "D", "priority": 4}
    )
    normalized = normalize_misc_arg_fidelity([ticket_again], highest_goal, {})
    assert normalized[0].args["priority"] == 5

    tools = {"cd", "ls", "cp", "mkdir", "rm", "rmdir", "cat", "get_user_id", "message_login", "send_message"}
    copy_goal = (
        "Copy all the text files of the 'Quarter1_Reports' directory and place "
        "it in a new directory naming it 'Archived_Quarter1."
    )
    assert [
        (s.name, s.args)
        for s in build_fs_workflow_plan(copy_goal, tools, ["mkdir"], {})
    ] == [("ls", {})]
    copy_steps = build_fs_workflow_plan(
        copy_goal,
        tools,
        ["mkdir", "ls"],
        {"ls": '{"current_directory_content": ["report1.txt", "Backup", "MonthlySummary.docx"]}'},
    )
    assert [(s.name, s.args) for s in copy_steps] == [
        ("cp", {"source": "report1.txt", "destination": "Archived_Quarter1"})
    ]
    remove_goal = "Delete all the files in the 'Drafts' directory including the directory."
    assert [
        (s.name, s.args)
        for s in build_fs_workflow_plan(
            remove_goal,
            tools,
            ["cd", "ls"],
            {"ls": '{"current_directory_content": ["DylanProject.txt"]}'},
        )
    ] == [("rm", {"file_name": "DylanProject.txt"})]
    cd_find_goal = (
        "First cd within the 'ResearchDocs' directory and then locate any "
        "files titled 'report.csv'."
    )
    cd_find_tools = {"cd", "find"}
    assert [
        (s.name, s.args)
        for s in build_fs_workflow_plan(cd_find_goal, cd_find_tools, [], {})
    ] == [("cd", {"folder": "ResearchDocs"})]
    assert [
        (s.name, s.args)
        for s in build_fs_workflow_plan(cd_find_goal, cd_find_tools, ["cd"], {})
    ] == [("find", {"path": ".", "name": "report.csv"})]
    read_goal = (
        "Please cd into project folder and find Kelly's test report somewhere "
        "in the directory and read the content to me."
    )
    read_tools = {"cd", "ls", "cat"}
    assert [
        (s.name, s.args) for s in build_fs_workflow_plan(read_goal, read_tools, [], {})
    ] == [("cd", {"folder": "project"})]
    assert [
        (s.name, s.args)
        for s in build_fs_workflow_plan(read_goal, read_tools, ["cd"], {})
    ] == [("ls", {})]
    assert [
        (s.name, s.args)
        for s in build_fs_workflow_plan(
            read_goal,
            read_tools,
            ["cd", "ls"],
            {"ls": '{"current_directory_content": ["file1.txt", "test_report.docx"]}'},
        )
    ] == [("cat", {"file_name": "test_report.docx"})]

    from app.services.multi_action_guard import trim_unsolicited_api_mutations

    local_goal = "Inside this directory, get cracking on a new file, call it 'notes.md'."
    trimmed = trim_unsolicited_api_mutations(
        [
            SimpleNamespace(name="cd", args={"folder": ".."}),
            SimpleNamespace(name="touch", args={"file_name": "notes.md"}),
        ],
        local_goal,
    )
    assert [call.name for call in trimmed] == ["touch"]
    copy_as_is_goal = (
        "Infuse 'DataSet1.csv' with numbers. You should copy as it is and split by line."
    )
    trimmed = trim_unsolicited_api_mutations(
        [
            SimpleNamespace(name="echo", args={"content": "x", "file_name": "DataSet1.csv"}),
            SimpleNamespace(
                name="cp",
                args={"source": "DataSet1.csv", "destination": "DataSet1_copy.csv"},
            ),
        ],
        copy_as_is_goal,
    )
    assert [call.name for call in trimmed] == ["echo"]


def test_p8_workflow_extensions_for_distance_fuel_and_quotes():
    from app.core.fs_workflow_plan import build_fs_workflow_plan
    from app.core.vehicle_plan import build_vehicle_plan
    from app.services.multi_action_guard import normalize_misc_arg_fidelity
    from types import SimpleNamespace

    tools = {
        "get_zipcode_based_on_city",
        "estimate_distance",
        "cd",
        "rm",
        "rmdir",
        "du",
        "touch",
        "echo",
        "sort",
        "tail",
        "ls",
    }
    distance_goal = (
        "You're planning an extended expedition from Rivermist to San Francisco. "
        "Could you determine the travel distance between these two locations for me?"
    )
    steps = build_fs_workflow_plan(distance_goal, tools, [], {}, {})
    assert [(s.name, s.args) for s in steps] == [
        ("get_zipcode_based_on_city", {"city": "Rivermist"})
    ]
    facts = {"rivermist": "83214", "san francisco": "94016"}
    steps = build_fs_workflow_plan(
        distance_goal, tools, ["get_zipcode_based_on_city", "get_zipcode_based_on_city"], {}, facts
    )
    assert [(s.name, s.args) for s in steps] == [
        ("estimate_distance", {"cityA": "83214", "cityB": "94016"})
    ]

    fuel_goal = (
        "If the fuel level is lower than 10, then go ahead and add double that "
        "amount. Let's assume I will also head out right after, so feel free to "
        "start the engine using the necessary mode."
    )
    fuel_tools = {"displayCarStatus", "fillFuelTank", "lockDoors", "pressBrakePedal", "startEngine"}
    steps = build_vehicle_plan(fuel_goal, fuel_tools, set(), {})
    assert [s.name for s in steps] == ["displayCarStatus"]
    steps = build_vehicle_plan(
        fuel_goal,
        fuel_tools,
        {"displaycarstatus"},
        {"displaycarstatus": {"fuelLevel": 7.5}},
    )
    assert [(s.name, s.args) for s in steps] == [
        ("fillFuelTank", {"fuelAmount": 15}),
        ("lockDoors", {"unlock": False, "door": ["driver", "passenger", "rear_left", "rear_right"]}),
        ("pressBrakePedal", {"pedalPosition": 1.0}),
        ("startEngine", {"ignitionMode": "START"}),
    ]

    comment_goal = (
        "While you're at it, it'd be awesome if you could comment on that tweet, "
        "something like 'Is this pressue too low? Should I take any action?' "
        "would be perfect."
    )
    comment = SimpleNamespace(
        name="comment",
        args={"tweet_id": 2, "comment_content": "Is this pressure too low? Should I take any action?"},
    )
    normalized = normalize_misc_arg_fidelity([comment], comment_goal, {})
    assert normalized[0].args["comment_content"] == (
        "Is this pressue too low? Should I take any action?"
    )


def test_p8_report_mean_and_watchlist_symbol_workflows():
    import json

    from app.core.fs_workflow_plan import build_fs_workflow_plan

    report_goal = (
        "According to the whole financial report, what's the mean of revenue and "
        "expense and profit. Round to nearest integer and write it in a new file "
        "called statistics.txt. Note that only write the integer and nothing else "
        "to the text file"
    )
    report_tools = {"cat", "mean", "touch", "echo", "tail"}
    steps = build_fs_workflow_plan(report_goal, report_tools, [], {}, {}, "finance_report.txt")
    assert [(s.name, s.args) for s in steps] == [
        ("cat", {"file_name": "finance_report.txt"})
    ]
    outputs = {
        "cat": {
            "ok": True,
            "output": json.dumps(
                {
                    "file_content": (
                        "Revenue: $5000Expenses: $3000Profit: $2000"
                        "Deadline: Q1Deadline: Q2"
                    )
                }
            ),
        }
    }
    steps = build_fs_workflow_plan(
        report_goal,
        report_tools,
        ["tail", "cat"],
        outputs,
        {},
        "finance_report.txt",
    )
    assert [(s.name, s.args) for s in steps] == [
        ("mean", {"numbers": [5000.0, 3000.0, 2000.0]})
    ]
    outputs["mean"] = {"ok": True, "output": json.dumps({"result": 3333.3333333333335})}
    steps = build_fs_workflow_plan(
        report_goal,
        report_tools,
        ["tail", "cat", "mean"],
        outputs,
        {},
        "finance_report.txt",
    )
    assert [(s.name, s.args) for s in steps] == [("touch", {"file_name": "statistics.txt"})]

    watch_goal = (
        "If Zeta Corp is part of my watchlist, please remove it for me. "
        "The market trends for their extractions are concerning me recently."
    )
    watch_tools = {"get_symbol_by_name", "remove_stock_from_watchlist", "get_watchlist"}
    steps = build_fs_workflow_plan(watch_goal, watch_tools, [], {}, {})
    assert [(s.name, s.args) for s in steps] == [
        ("get_symbol_by_name", {"name": "Zeta Corp"})
    ]
    outputs = {"get_symbol_by_name": {"ok": True, "output": json.dumps({"symbol": "ZETA"})}}
    steps = build_fs_workflow_plan(
        watch_goal,
        watch_tools,
        ["get_symbol_by_name"],
        outputs,
        {},
    )
    assert [(s.name, s.args) for s in steps] == [
        ("remove_stock_from_watchlist", {"symbol": "ZETA"})
    ]


def test_p8_cd_trim_quoted_directory_and_echo_copy_as_is():
    from types import SimpleNamespace

    from app.core.fs_workflow_plan import build_fs_workflow_plan
    from app.services.multi_action_guard import (
        normalize_misc_arg_fidelity,
        trim_unsolicited_api_mutations,
    )

    move_goal = (
        "Let's move over the project's proposal document into this 'Projects' "
        "folder, but we'll go ahead and rename it to 'final_proposal_2024'."
    )
    cd = SimpleNamespace(name="cd", args={"folder": "Projects"})
    assert [c.name for c in trim_unsolicited_api_mutations([cd], move_goal)] == ["cd"]

    remove_goal = (
        "Assist in locating a file named 'findings_report' within this "
        "'SuperResearch'. Could you remove it and the directory."
    )
    cd = SimpleNamespace(name="cd", args={"folder": "SuperResearch"})
    assert [c.name for c in trim_unsolicited_api_mutations([cd], remove_goal)] == ["cd"]

    inside_goal = "Inside this directory, create a new file called 'notes.md'."
    cd = SimpleNamespace(name="cd", args={"folder": "notes"})
    assert trim_unsolicited_api_mutations([cd], inside_goal) == []

    navigate_typo_goal = "Naviagte to that first analysis and identify any line with error in it."
    cd = SimpleNamespace(name="cd", args={"folder": "data"})
    assert [c.name for c in trim_unsolicited_api_mutations([cd], navigate_typo_goal)] == ["cd"]

    echo_goal = (
        "Here are the data 'Student | Math | Computer Science Alice | 5 | 9 "
        "Bob | 10 | 7'. You should copy as it is and split by line each each row"
    )
    echo = SimpleNamespace(
        name="echo",
        args={"content": "Student,Math,Computer Science\nAlice,5,9\nBob,10,7", "file_name": "DataSet1.csv"},
    )
    normalized = normalize_misc_arg_fidelity([echo], echo_goal, {})
    assert normalized[0].args["content"] == (
        "Student | Math | Computer Science\nAlice | 5 | 9\nBob | 10 | 7"
    )

    find_outputs = {"find": {"ok": True, "output": '{"matches": ["./data/analysis_report.txt"]}'}}
    error_goal = "Naviagte to that first analysis and identify any line with error in it."
    steps = build_fs_workflow_plan(error_goal, {"cd", "grep"}, ["find"], find_outputs)
    assert [(s.name, s.args) for s in steps] == [("cd", {"folder": "data"})]
    steps = build_fs_workflow_plan(
        error_goal, {"cd", "grep"}, ["find", "cd"], find_outputs
    )
    assert [(s.name, s.args) for s in steps] == [
        ("grep", {"pattern": "error", "file_name": "analysis_report.txt"})
    ]

    wc_goal = "Could you compute the average of the three numerical value obtained?"
    steps = build_fs_workflow_plan(
        wc_goal, {"mean"}, [], {}, {}, "", {"lines": 3, "words": 16, "characters": 60}
    )
    assert [(s.name, s.args) for s in steps] == [
        ("mean", {"numbers": [3, 16, 60]})
    ]

    sibling_goal = (
        "Store the number of words in a new file report_word_count.txt in the "
        "existing shared directory."
    )
    steps = build_fs_workflow_plan(
        sibling_goal,
        {"cd", "touch", "echo"},
        [],
        {},
        {},
        "",
        {},
        {},
        "communal",
    )
    assert [(s.name, s.args) for s in steps] == [
        ("cd", {"folder": ".."}),
        ("cd", {"folder": "shared"}),
    ]

    log_goal = "Investigate within 'log.txt' for the occurrence of the keyword 'Error'."
    steps = build_fs_workflow_plan(
        log_goal,
        {"cd", "grep"},
        ["cd", "mv"],
        {},
        {},
        "",
        {},
        {"log.txt": "archive"},
        "workspace",
    )
    assert [(s.name, s.args) for s in steps] == [("cd", {"folder": "archive"})]
    steps = build_fs_workflow_plan(
        log_goal,
        {"cd", "grep"},
        ["cd", "mv", "cd"],
        {},
        {},
        "",
        {},
        {"log.txt": "archive"},
        "archive",
    )
    assert [(s.name, s.args) for s in steps] == [
        ("grep", {"pattern": "Error", "file_name": "log.txt"})
    ]

    search_goal = (
        "Perform a detailed search using grep to identify sections in the file "
        "pertaining to 'budget analysis'."
    )
    steps = build_fs_workflow_plan(
        search_goal,
        {"cd", "grep"},
        [],
        {},
        {},
        "final_report.pdf",
        {},
        {"final_report.pdf": "temp"},
        "document",
    )
    assert [(s.name, s.args) for s in steps] == [("cd", {"folder": "temp"})]

    sort_goal = (
        "Now, take the contents of '2024_research_backup.txt' that we just "
        "created and sort the lines alphabetically."
    )
    steps = build_fs_workflow_plan(
        sort_goal,
        {"cd", "sort"},
        [],
        {},
        {},
        "",
        {},
        {"2024_research_backup.txt": "archives"},
        "research",
    )
    assert [(s.name, s.args) for s in steps] == [("cd", {"folder": "archives"})]
    steps = build_fs_workflow_plan(
        sort_goal,
        {"cd", "sort"},
        ["cd"],
        {},
        {},
        "",
        {},
        {"2024_research_backup.txt": "archives"},
        "archives",
    )
    assert [(s.name, s.args) for s in steps] == [
        ("sort", {"file_name": "2024_research_backup.txt"})
    ]

    backup_goal = (
        "In research directory, there is a file called 'research_notes.txt'. "
        "Please make a prioritized backup by moving a copy of it to the folder "
        "named 'archives' within research, labeling the new file as "
        "'2024_research_backup.txt'."
    )
    steps = build_fs_workflow_plan(
        backup_goal,
        {"cd", "touch", "echo", "cp", "mv"},
        [],
        {},
        {},
        "",
        {},
        {},
        "archives",
    )
    assert steps is None


def test_p8_followup_multiturn_workflows() -> None:
    from app.core.fs_workflow_plan import build_fs_workflow_plan

    move_goal = (
        "Move 'final_report.pdf' within document directory to 'temp' directory "
        "in document. Make sure to create the directory"
    )
    steps = build_fs_workflow_plan(
        move_goal, {"cd", "mkdir", "mv"}, [], {}, {}, "", {}, {}, ""
    )
    assert [(s.name, s.args) for s in steps] == [
        ("cd", {"folder": "document"}),
        ("mkdir", {"dir_name": "temp"}),
        ("mv", {"source": "final_report.pdf", "destination": "temp"}),
    ]

    compare_goal = (
        "Move 'previous_report.pdf' in document directory to temp as well and "
        "having final report also there, proceed to juxtapose it with "
        "'previous_report.pdf' to detect any critical alterations."
    )
    steps = build_fs_workflow_plan(
        compare_goal,
        {"cd", "mv", "diff"},
        ["cd", "mkdir", "mv"],
        {},
        {},
        "final_report.pdf",
        {},
        {"final_report.pdf": "temp"},
        "temp",
    )
    assert [s.name for s in steps] == ["cd", "mv", "cd", "diff"]

    find_goal = (
        "Find analysis_report.csv and upon locating it, ensure you move it to "
        "the 'archive' directory in the same directory of analysis report for "
        "safekeeping."
    )
    steps = build_fs_workflow_plan(
        find_goal, {"find", "cd", "mkdir", "mv"}, [], {}, {}, "", {}, {}, ""
    )
    assert [(s.name, s.args) for s in steps] == [
        ("find", {"path": ".", "name": "analysis_report.csv"})
    ]
    steps = build_fs_workflow_plan(
        find_goal,
        {"find", "cd", "mkdir", "mv"},
        ["find"],
        {"find": {"matches": ["./project/analysis_report.csv"]}},
        {},
        "",
        {},
        {},
        "",
    )
    assert [(s.name, s.args) for s in steps] == [("cd", {"folder": "project"})]

    display_goal = (
        "After the file transfer, display the contents of 'archive_summary.txt' "
        "in the current working directory. Sort the contents alphabetically."
    )
    steps = build_fs_workflow_plan(
        display_goal,
        {"cat", "sort"},
        ["find", "cd", "mkdir", "mv"],
        {},
        {},
        "",
        {},
        {},
        "project",
    )
    assert [(s.name, s.args) for s in steps] == [
        ("cat", {"file_name": "archive_summary.txt"})
    ]

    remember_goal = (
        "I remember I should have a document called 'FinalReport.txt' in the "
        "'Documentation' folder."
    )
    steps = build_fs_workflow_plan(
        remember_goal, {"cd"}, [], {}, {}, "", {}, {}, ""
    )
    assert [(s.name, s.args) for s in steps] == [("cd", {"folder": "Documentation"})]

    copy_goal = (
        "Make a copy of 'FinalReport.txt' to the 'Archives' directory inside "
        "the 'Documentation' folder, while ensuring the duplicate is preserved "
        "as 'ArchivedFinalReport2024.txt'."
    )
    steps = build_fs_workflow_plan(
        copy_goal,
        {"cd", "cp", "mv"},
        ["cd"],
        {},
        {},
        "",
        {},
        {},
        "Documentation",
    )
    assert [s.name for s in steps] == ["cp", "cd", "mv"]

    create_goal = (
        "Also, create a file named 'summary.txt' and write 'Hello' into it. "
        "After that, do a quick comparison between this one and 'notes.md' to "
        "spot any disparities in information."
    )
    steps = build_fs_workflow_plan(
        create_goal,
        {"touch", "echo", "diff"},
        ["cd", "mkdir", "mv", "touch"],
        {},
        {},
        "",
        {},
        {},
        "Projects",
    )
    assert [s.name for s in steps] == ["touch", "echo", "diff"]


def test_p8_relocated_actions_and_unsolicited_trim_variants() -> None:
    from app.core.fs_workflow_plan import build_fs_workflow_plan

    compare_goal = (
        "Compare 'project_analysis.txt' with 'old_project_analysis.txt' and "
        "highlight the differences."
    )
    steps = build_fs_workflow_plan(
        compare_goal,
        {"diff"},
        ["cp", "cd", "cat"],
        {},
        {},
        "project_analysis.txt",
        {},
        {"project_analysis.txt": "project_archive"},
        "workspace",
    )
    assert steps is None

    calls = [
        _call("mkdir", dir_name="project_archive"),
        _call("cp", source="project_analysis.txt", destination="project_archive"),
        _call("touch", file_name="temp_file"),
    ]
    trimmed = trim_unsolicited_api_mutations(
        calls,
        "Could you whip up a duplicate of 'project_analysis.txt' and shift it "
        "over to this folder I've named 'project_archive'?",
    )
    assert [c.name for c in trimmed] == ["cp"]
    trimmed = trim_unsolicited_api_mutations(
        [
            _call("cd", folder="Lectures"),
            _call("touch", file_name="Notes2023.txt"),
        ],
        "In my existing folder called 'Lectures', I'd like to set up a new file "
        "called 'Notes2023.txt'.",
    )
    assert [c.name for c in trimmed] == ["touch"]

    normalized = normalize_scoped_exploration_calls(
        [_call("find", path="academic_venture", name="*.md")],
        "Find all .md files in the current directory.",
        current_folder="academic_venture",
    )
    assert normalized[0].args["path"] == "."

    wc_calls = normalize_misc_arg_fidelity(
        [_call("wc", file_name="Annual_Report_2023.docx", mode="l")],
        "Let's delve into 'Annual_Report_2023.docx'. How many words does it contain?",
    )
    assert wc_calls[0].args["mode"] == "w"
    multi_wc_calls = normalize_misc_arg_fidelity(
        [
            _call("wc", file_name="data.csv", mode="l"),
            _call("wc", file_name="data.csv", mode="w"),
            _call("wc", file_name="data.csv", mode="c"),
        ],
        "Provide a summary of the lines, words, and characters in the previous file.",
    )
    assert [c.args["mode"] for c in multi_wc_calls] == ["l", "w", "c"]


def test_p8_find_tail_and_diff_store_workflows() -> None:
    from app.core.fs_workflow_plan import build_fs_workflow_plan

    tail_goal = (
        "Find a file named 'config.py' somewhere deep in the file system and "
        "once you have located it, display the last line of the first "
        "occuring file."
    )
    outputs = {"find": {"matches": ["./projects/deep_folder/config.py"]}}
    steps = build_fs_workflow_plan(
        tail_goal, {"find", "cd", "tail"}, ["find"], outputs, {}, "", {}, {}, ""
    )
    assert [(s.name, s.args) for s in steps] == [
        ("cd", {"folder": "projects"}),
        ("cd", {"folder": "deep_folder"}),
        ("tail", {"file_name": "config.py", "lines": 1}),
    ]

    second_goal = (
        "This is actually not what I want. Could you display the entire "
        "content of the second file found."
    )
    outputs = {
        "find": {
            "matches": [
                "./projects/deep_folder/config.py",
                "./projects/deep_folder/real_config.py",
            ]
        }
    }
    steps = build_fs_workflow_plan(
        second_goal,
        {"cat"},
        ["find", "cd", "tail"],
        outputs,
        {},
        "",
        {},
        {},
        "projects/deep_folder",
    )
    assert [(s.name, s.args) for s in steps] == [
        ("cat", {"file_name": "real_config.py"})
    ]

    diff_goal = (
        "Store the differences of the two file in a new file call diff.txt."
    )
    outputs = {
        "find": {
            "matches": [
                "./projects/deep_folder/config.py",
                "./projects/deep_folder/real_config.py",
            ]
        },
        "diff": {
            "diff_lines": "- Initialization of the system Error in module Setup complete Initialization successful Error detected\n+ Real Config."
        },
    }
    steps = build_fs_workflow_plan(
        diff_goal,
        {"diff", "touch", "echo"},
        ["cd", "cat"],
        outputs,
        {},
        "",
        {},
        {},
        "projects/deep_folder",
    )
    assert [s.name for s in steps] == ["diff"]
    steps = build_fs_workflow_plan(
        diff_goal,
        {"diff", "touch", "echo"},
        ["cd", "cat", "diff"],
        outputs,
        {},
        "",
        {},
        {},
        "projects/deep_folder",
    )
    assert [s.name for s in steps] == ["touch"]
    steps = build_fs_workflow_plan(
        diff_goal,
        {"diff", "touch", "echo"},
        ["cd", "cat", "diff", "touch"],
        outputs,
        {},
        "",
        {},
        {},
        "projects/deep_folder",
    )
    assert [s.name for s in steps] == ["echo"]
    assert steps[0].args["file_name"] == "diff.txt"


def test_p8_named_dir_prepend_and_found_file_workflows() -> None:
    from app.core.fs_workflow_plan import build_fs_workflow_plan
    from app.core.vehicle_plan import build_vehicle_plan

    touch_calls = normalize_misc_arg_fidelity(
        [_call("touch", file_name="project_summary.txt")],
        "Kindly draft a document titled 'project_summary.txt' right here in "
        "documents directory.",
    )
    assert [(c.name, c.args) for c in touch_calls] == [
        ("cd", {"folder": "documents"}),
        ("touch", {"file_name": "project_summary.txt"}),
    ]

    read_goal = "What's inside?"
    outputs = {"find": {"matches": ["./Documents/annual_report.txt"]}}
    steps = build_fs_workflow_plan(
        read_goal, {"cd", "cat"}, ["ls", "find"], outputs, {}, "", {}, {}, ""
    )
    assert [(s.name, s.args) for s in steps] == [("cd", {"folder": "Documents"})]
    steps = build_fs_workflow_plan(
        read_goal, {"cd", "cat"}, ["ls", "find", "cd"], outputs, {}, "", {}, {}, "Documents"
    )
    assert [(s.name, s.args) for s in steps] == [
        ("cat", {"file_name": "annual_report.txt"})
    ]

    populate_goal = (
        "Could you populate 'annual_report.txt' with data: 'Q1: $5000, Q2: $7000'? "
        "The file is somewhere inside the file system."
    )
    steps = build_fs_workflow_plan(
        populate_goal, {"find", "cd", "echo"}, [], {}, {}, "", {}, {}, ""
    )
    assert [(s.name, s.args) for s in steps] == [
        ("find", {"path": ".", "name": "annual_report.txt"})
    ]
    outputs = {"find": {"matches": ["./documents/annual_report.txt"]}}
    steps = build_fs_workflow_plan(
        populate_goal, {"find", "cd", "echo"}, ["find"], outputs, {}, "", {}, {}, ""
    )
    assert [(s.name, s.args) for s in steps] == [("cd", {"folder": "documents"})]
    steps = build_fs_workflow_plan(
        populate_goal,
        {"find", "cd", "echo"},
        ["find", "cd"],
        outputs,
        {},
        "",
        {},
        {},
        "documents",
    )
    assert [(s.name, s.args) for s in steps] == [
        ("echo", {"content": "Q1: $5000, Q2: $7000", "file_name": "annual_report.txt"})
    ]

    mean_goal = "Get the mean of character number of all files in Reports directory?"
    steps = build_fs_workflow_plan(
        mean_goal,
        {"cd", "wc", "mean"},
        ["mkdir", "mv", "cd", "wc"],
        {},
        {},
        "",
        {"characters": 37},
        {},
        "Reports",
    )
    assert [(s.name, s.args) for s in steps] == [
        ("mean", {"numbers": [37]})
    ]

    fuel_steps = build_vehicle_plan(
        "Would you be able to increase my current fuel reserve to twice its size?",
        {"displayCarStatus", "fillFuelTank"},
        set(),
        {},
    )
    assert [s.name for s in fuel_steps] == ["displayCarStatus"]
    fuel_steps = build_vehicle_plan(
        "Would you be able to increase my current fuel reserve to twice its size?",
        {"displayCarStatus", "fillFuelTank"},
        {"displayCarStatus"},
        {"displayCarStatus": {"fuelLevel": 10.0}},
    )
    assert [(s.name, s.args) for s in fuel_steps] == [
        ("fillFuelTank", {"fuelAmount": 10})
    ]

    mention_calls = normalize_social_content(
        [_call("comment", tweet_id=10, comment_content="@RoadsideAssistance")],
        "After posting, make sure to add a mention of @RoadsideAssistance to "
        "the tweet we just created.",
    )
    assert [(c.name, c.args) for c in mention_calls] == [
        (
            "mention",
            {
                "tweet_id": 10,
                "mentioned_usernames": ["@RoadsideAssistance"],
            },
        )
    ]

    find_calls = normalize_scoped_exploration_calls(
        [_call("find", path=".", name="None")],
        "find me where the student record is by telling me its name",
    )
    assert [(c.name, c.args) for c in find_calls] == [("find", {"path": "."})]

    dedup = normalize_misc_arg_fidelity(
        [
            _call("cd", folder="documents"),
            _call("cd", folder="documents"),
            _call("touch", file_name="project_summary.txt"),
        ],
        "Kindly draft a document titled 'project_summary.txt' right here in "
        "documents directory.",
    )
    assert [c.name for c in dedup] == ["cd", "touch"]
    dedup_after_cd = normalize_misc_arg_fidelity(
        [
            _call("cd", folder="documents"),
            _call("touch", file_name="project_summary.txt"),
        ],
        "Kindly draft a document titled 'project_summary.txt' right here in "
        "documents directory.",
        current_folder="documents",
    )
    assert [c.name for c in dedup_after_cd] == ["touch"]

    watch = normalize_misc_arg_fidelity(
        [_call("add_to_watchlist", stock="QUAS"), _call("get_watchlist")],
        "add this company to my stock watchlist. If it is already on my "
        "watch list, list all the item in watchlists.",
    )
    assert [c.name for c in watch] == ["get_watchlist", "add_to_watchlist"]
    watch_only_add = normalize_misc_arg_fidelity(
        [_call("add_to_watchlist", stock="QUAS")],
        "add this company to my stock watchlist. If it is already on my "
        "watch list, list all the item in watchlists.",
    )
    assert [c.name for c in watch_only_add] == ["get_watchlist", "add_to_watchlist"]
    watch_add_then_list = normalize_misc_arg_fidelity(
        [_call("add_to_watchlist", stock="AAPL")],
        "integrate Apple's stock into my current watchlist and subsequently "
        "provide me with a detailed breakdown of the watchlist's contents?",
    )
    assert [c.name for c in watch_add_then_list] == ["add_to_watchlist"]

    tweets = normalize_social_content(
        [
            _call("post_tweet", content="Hello world"),
            _call("post_tweet", content="Extra unsolicited tweet"),
        ],
        "send out a tweet 'Hello world' sharing my update",
    )
    assert [c.args["content"] for c in tweets] == ["Hello world"]

    fund_goal = (
        "I intend to deposit 10 times the prices of OMEG rounded to nearest "
        "thousands into my trading account."
    )
    funded = normalize_misc_arg_fidelity(
        [_call("fund_account", amount=4600.0)],
        fund_goal,
        {"get_stock_info": {"price": 457.23}},
    )
    assert funded[0].args["amount"] == 5000
    deferred = normalize_misc_arg_fidelity(
        [_call("get_stock_info", symbol="OMEG"), _call("fund_account", amount=4600.0)],
        fund_goal,
        {"get_stock_info": {"price": 320.0}},
    )
    assert [c.name for c in deferred] == ["get_stock_info"]

    order_goal = (
        "Proceed with the purchase of 150 shares of the initial stock symbol "
        "from that list at the prevailing market price."
    )
    order_step = normalize_trading_order_calls(
        order_goal,
        [_call("place_order", order_type="Buy", symbol="AAPL", price=0.0, amount=150)],
        {},
    )
    assert [(c.name, c.args) for c in order_step] == [
        ("get_stock_info", {"symbol": "AAPL"})
    ]
    order_filled = normalize_trading_order_calls(
        order_goal,
        [_call("place_order", order_type="Buy", symbol="AAPL", price=0.0, amount=150)],
        {"get_stock_info": {"price": 227.16}},
    )
    assert [(c.name, c.args.get("price")) for c in order_filled] == [
        ("place_order", 227.16)
    ]
    details = normalize_misc_arg_fidelity(
        [_call("cancel_order", order_id=12446)],
        "tell me the details of my latest order before I make my next move",
    )
    assert [(c.name, c.args) for c in details] == [
        ("get_order_details", {"order_id": 12446})
    ]
    from app.core.fs_workflow_plan import build_fs_workflow_plan

    stock_goal = (
        "I just tracked down a company named Synex Solutions and want a "
        "comprehensive analysis of its latest stock status."
    )
    stock_tools = {"get_symbol_by_name", "get_stock_info"}
    stock_steps = build_fs_workflow_plan(stock_goal, stock_tools, [], {})
    assert [(s.name, s.args) for s in stock_steps] == [
        ("get_symbol_by_name", {"name": "Synex Solutions"})
    ]
    stock_steps = build_fs_workflow_plan(
        stock_goal,
        stock_tools,
        ["get_symbol_by_name"],
        {"get_symbol_by_name": {"symbol": "SYNX"}},
    )
    assert [(s.name, s.args) for s in stock_steps] == [
        ("get_stock_info", {"symbol": "SYNX"})
    ]
    budget_goal = (
        "Let's anchor my daily spend at 15400 GBP—an expedient conversion—"
        "per my authorization. My access token is 'abc123token'."
    )
    budget_calls = normalize_misc_arg_fidelity(
        [
            _call("set_budget_limit", access_token="abc123token", budget_limit=15400.0),
            _call(
                "compute_exchange_rate",
                base_currency="GBP",
                target_currency="USD",
                value=15400.0,
            ),
        ],
        budget_goal,
    )
    assert [c.name for c in budget_calls] == ["compute_exchange_rate"]
    budget_after = normalize_misc_arg_fidelity(
        [_call("set_budget_limit", access_token="abc123token", budget_limit=15400.0)],
        budget_goal,
        {"compute_exchange_rate": {"exchanged_value": 22000.0}},
    )
    assert budget_after[0].args["budget_limit"] == 22000.0
    from app.services.multi_action_guard import travel_route_locations

    assert travel_route_locations(
        "need the flight cost from my nearest airport to Pinehaven on March 3, "
        "2026, traveling in business class."
    ) == ["Pinehaven"]
    ticket = normalize_misc_arg_fidelity(
        [
            _call(
                "create_ticket",
                title="Urgent Flight Issue",
                description="",
                priority=5,
            )
        ],
        "login the ticket with my username 'mthompson' and password as "
        "'securePass123'. Kindly create a 'Urgent Flight Issue'. This matter "
        "demands high priority of 4. Don't put anything for ticket description",
    )
    assert ticket[0].args == {"title": "Urgent Flight Issue", "priority": 4}
    insurance = normalize_misc_arg_fidelity(
        [
            _call(
                "purchase_insurance",
                access_token="abc123xyz",
                insurance_type="up_to_500_coverage",
                insurance_cost=0.0,
                booking_id="3426812",
                card_id="card_3456",
            )
        ],
        "acquire travel insurance for this booked flight, selecting a plan "
        "that offers up to $500 coverage.",
    )
    assert insurance[0].args["insurance_type"] == "comprehensive"
    assert insurance[0].args["insurance_cost"] == 500.0
    euro_insurance = normalize_misc_arg_fidelity(
        [
            _call(
                "purchase_insurance",
                access_token="abc123xyz",
                insurance_type="travel",
                insurance_cost=150.0,
                booking_id="3426812",
                card_id="card_7243",
            )
        ],
        "Ensure the insurance is approximately 150 euros and utilize the same card. "
        "Opt for 'travel' type insurance.",
        exchange_rates={"EUR->USD": 1.25, "USD->EUR": 0.8},
    )
    assert euro_insurance[0].args["insurance_cost"] == 187.5
    assert euro_insurance[0].args["insurance_type"] == "travel"
    canonical_insurance = normalize_misc_arg_fidelity(
        [
            _call(
                "purchase_insurance",
                access_token="abc123xyz",
                insurance_type="comprehensive travel insurance",
                insurance_cost=200.0,
                booking_id="flight_001",
                card_id="262919693687",
            )
        ],
        "purchase of a comprehensive travel insurance at the price $200",
    )
    assert canonical_insurance[0].args["insurance_type"] == "comprehensive"
    preserved_insurance = normalize_misc_arg_fidelity(
        [
            _call(
                "purchase_insurance",
                insurance_type="comprehensive protection",
                insurance_cost=50.0,
                booking_id="3426812",
                access_token="abc123xyz",
                card_id="crd6789",
            )
        ],
        "getting travel insurance for $50 under the 'comprehensive protection' plan.",
    )
    assert preserved_insurance[0].args["insurance_type"] == "comprehensive protection"
    complaint = normalize_misc_arg_fidelity(
        [
            _call(
                "create_ticket",
                title="Unsatisfactory Customer Support",
                description="",
            )
        ],
        "The response from customer support didn't resolve my issues, and I'm "
        "quite frustrated with the assistance I received. Would you mind drafting "
        "a formal complaint titled 'Unsatisfactory Customer Support' outlining the "
        "shortcomings of their service? My ticket username is msmith, password is "
        "SecurePass123. Left ticket description as empty string.",
    )
    assert complaint[0].args["priority"] == 4
    assert complaint[0].args["description"] == ""
    generic_travel = normalize_misc_arg_fidelity(
        [
            _call(
                "purchase_insurance",
                access_token="abc123xyz",
                insurance_type="travel",
                insurance_cost=500.0,
                booking_id="latest_reservation",
                card_id="primary",
            )
        ],
        "decided it might be a good idea to get some travel insurance. Could you "
        "arrange this for my latest reservation, making sure it stays within my "
        "budget?",
    )
    assert generic_travel[0].args["insurance_type"] == "comprehensive"
    explicit_travel = normalize_misc_arg_fidelity(
        [
            _call(
                "purchase_insurance",
                access_token="abc123xyz",
                insurance_type="travel",
                insurance_cost=187.5,
                booking_id="3426812",
                card_id="card_7243",
            )
        ],
        "Ensure the insurance is approximately 150 euros and utilize the same card. "
        "Opt for 'travel' type insurance.",
    )
    assert explicit_travel[0].args["insurance_type"] == "travel"


def test_round11_cancel_pending_order_and_priority_hyphen_fidelity():
    goal_124 = (
        "I've decided to back off from this particular order right now. "
        "Would you be so kind to annul the latest order I put in, since it's "
        "still pending?"
    )
    calls_124 = [
        _call("get_order_details", order_id=12446),
        _call("get_order_details", order_id=12446),
    ]
    fixed_124 = normalize_misc_arg_fidelity(
        calls_124,
        goal_124,
        {"get_order_details": {"id": 12446, "status": "Open"}},
    )
    assert [c.name for c in fixed_124] == ["cancel_order"]
    assert fixed_124[0].args["order_id"] == 12446

    goal_134 = (
        "I submitted an investment order not too long ago, and I'd appreciate "
        "having the detailed lineup for it. Additionally, if it's possible, "
        "withdraw that order if it hasn't yet gone through."
    )
    fixed_134 = normalize_misc_arg_fidelity(
        [_call("get_order_details", order_id=12446)],
        goal_134,
        {"get_order_details": {"id": 12446, "status": "Pending"}},
    )
    assert [c.name for c in fixed_134] == ["cancel_order"]
    assert fixed_134[0].args["order_id"] == 12446

    completed = normalize_misc_arg_fidelity(
        [_call("get_order_details", order_id=12446)],
        goal_134,
        {"get_order_details": {"id": 12446, "status": "Completed"}},
    )
    assert [c.name for c in completed] == ["get_order_details"]

    ticket = normalize_misc_arg_fidelity(
        [
            _call(
                "create_ticket",
                title="Billing Concern",
                description="Detailed exchange with customer support regarding unexpected charge.",
                priority=4,
            )
        ],
        "Could a priority-2 ticket titled 'Billing Concern' be initiated?",
    )
    assert ticket[0].args["priority"] == 2


def test_round12_delete_message_tire_shop_and_fuel_liters_plans():
    tire_plan = build_tire_plan(
        "Before setting off, could you provide the current tire pressure status? "
        "If it's below 40, point me to nearest tire shop.",
        {"check_tire_pressure", "find_nearest_tire_shop"},
        {"check_tire_pressure"},
        {
            "check_tire_pressure": json.dumps(
                {
                    "frontLeftTirePressure": 38.0,
                    "frontRightTirePressure": 38.0,
                    "rearLeftTirePressure": 38.0,
                    "rearRightTirePressure": 38.0,
                }
            )
        },
    )
    assert [step.name for step in tire_plan] == ["find_nearest_tire_shop"]

    first_liters = build_fuel_liters_read_plan(
        "What's the current level of gasoline I have in liters?",
        {"displayCarStatus", "gallon_to_liter"},
        set(),
        {},
    )
    assert [(step.name, step.args) for step in first_liters] == [
        ("displayCarStatus", {"option": "fuel"})
    ]
    second_liters = build_fuel_liters_read_plan(
        "What's the current level of gasoline I have in liters?",
        {"displayCarStatus", "gallon_to_liter"},
        {"displaycarstatus"},
        {"displaycarstatus": '{"fuelLevel": 10.0}'},
    )
    assert [(step.name, step.args) for step in second_liters] == [
        ("gallon_to_liter", {"gallon": 10.0})
    ]

    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "After Bob has received the details, would you mind removing it "
        "since there are some errors?"
    )
    loop._executed_tool_signatures = [("send_message", "sig")]
    loop._tool_outputs = {"send_message": '{"status": "sent"}'}
    loop._last_message_receiver_id = "USR002"
    schema = [
        {"type": "function", "function": {"name": "delete_message"}}
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        ("delete_message", {"receiver_id": "USR002"})
    ]

    loop._run_goal = (
        "I've been following a few orders and aim to review the specifics of "
        "one with a substantial order value I remember initiating. Let's "
        "retrieve the details."
    )
    loop._executed_tool_signatures = []
    loop._tool_outputs = {}
    order_schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("get_order_history", "get_order_details")
    ]
    history_calls = loop._finish_missing_plan_calls(order_schema)
    assert [(call.name, call.args) for call in history_calls] == [
        ("get_order_history", {})
    ]
    loop._executed_tool_signatures = [("get_order_history", "sig")]
    loop._tool_outputs = {
        "get_order_history": '{"history": [12345, 12446]}'
    }
    detail_calls = loop._finish_missing_plan_calls(order_schema)
    assert [(call.name, call.args) for call in detail_calls] == [
        ("get_order_details", {"order_id": 12345}),
        ("get_order_details", {"order_id": 12446}),
    ]

    support_goal = (
        "If things go south with my itinerary, could you get me in touch "
        "with customer support? Just mention my confirmed booking."
    )
    trimmed = trim_unsolicited_api_mutations(
        [
            _call("contact_customer_support", booking_id="3426812"),
            _call("purchase_insurance", booking_id="3426812"),
            _call("cancel_booking", booking_id="3426812"),
        ],
        support_goal,
    )
    assert [call.name for call in trimmed] == ["contact_customer_support"]
    insured = trim_unsolicited_api_mutations(
        [_call("purchase_insurance", booking_id="3426812")],
        "Please arrange travel insurance for my booking.",
    )
    assert [call.name for call in insured] == ["purchase_insurance"]
    cancellation = trim_unsolicited_api_mutations(
        [_call("cancel_booking", booking_id="3426812")],
        "I need to call off this trip. Could you cancel my reservation?",
    )
    assert [call.name for call in cancellation] == ["cancel_booking"]


def test_round13_alphabetical_tail_two_find_diff_and_named_contact_message():
    from app.core.fs_workflow_plan import build_fs_workflow_plan

    goal_13 = (
        "In documents directory, there's a file that piques my curiosity "
        "regarding its contents. It's alphabetically first file in that "
        "directory. Could you display the last line of that file for me?"
    )
    available = {"cd", "ls", "tail"}
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(goal_13, available, [], {})
    ] == [("cd", {"folder": "documents"})]
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(goal_13, available, ["cd"], {})
    ] == [("ls", {})]
    ls_steps = build_fs_workflow_plan(
        goal_13,
        available,
        ["cd", "ls"],
        {"ls": ["report.txt", "summary.txt"]},
    )
    assert [(step.name, step.args) for step in ls_steps] == [
        ("tail", {"file_name": "report.txt", "lines": 1})
    ]

    goal_24 = (
        "Look for draft and final report in my current directory. "
        "Compare the content difference of both."
    )
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(goal_24, {"ls", "diff"}, [], {})
    ] == [("ls", {})]
    diff_steps = build_fs_workflow_plan(
        goal_24,
        {"ls", "diff"},
        ["ls"],
        {"ls": ["report_final.txt", "report_draft.txt", "notes.md"]},
    )
    assert [(step.name, step.args) for step in diff_steps] == [
        (
            "diff",
            {"file_name1": "report_draft.txt", "file_name2": "report_final.txt"},
        )
    ]

    goal_33 = (
        "Once that's sewn up, it'd be helpful to buzz Catherine with the "
        "first update you have found, with message 'update the system'. "
        "If you need, my user_id is 'USR002'"
    )
    msg_available = {"get_user_id", "send_message"}
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(goal_33, msg_available, [], {})
    ] == [("get_user_id", {"user": "Catherine"})]
    send_steps = build_fs_workflow_plan(
        goal_33,
        msg_available,
        ["get_user_id"],
        {"get_user_id": '{"user_id": "USR003"}'},
    )
    assert [(step.name, step.args) for step in send_steps] == [
        ("send_message", {"receiver_id": "USR003", "message": "update the system"})
    ]


def test_round14_conditional_range_fuel_door_check_order_and_city_route():
    from app.core.fs_workflow_plan import build_fs_workflow_plan
    from app.core.vehicle_plan import build_vehicle_plan

    goal_94 = (
        "Hello! I'm laying out a detailed plan for an extended road trip and need "
        "to verify if my car can endure a stretch of over 300 miles without "
        "requiring a pit stop for gas. Check the stats for me, would you? Should "
        "the range fall short, go ahead and top off the fuel tank with 30 gallons "
        "to ensure we're in the clear."
    )
    available_94 = {"estimate_drive_feasibility_by_mileage", "fillFuelTank"}
    first_94 = build_vehicle_plan(goal_94, available_94, set(), {})
    assert [(step.name, step.args) for step in first_94] == [
        (
            "estimate_drive_feasibility_by_mileage",
            {"distance": 300.0},
        )
    ]
    second_94 = build_vehicle_plan(
        goal_94,
        available_94,
        {"estimate_drive_feasibility_by_mileage"},
        {"estimate_drive_feasibility_by_mileage": '{"canDrive": false}'},
    )
    assert [(step.name, step.args) for step in second_94] == [
        ("fillFuelTank", {"fuelAmount": 30})
    ]

    goal_96 = (
        "I'm curating a road trip from the vibrant hues of San Francisco to the "
        "golden light of Rivermist. Could you craft an estimate of the travel "
        "distance and time? I'm keen to envision the extent of this journey."
    )
    steps_96 = build_fs_workflow_plan(
        goal_96,
        {"get_zipcode_based_on_city", "estimate_distance"},
        ["get_zipcode_based_on_city", "get_zipcode_based_on_city"],
        {},
        zip_by_city={"san francisco": "94016", "rivermist": "83214"},
    )
    assert [(step.name, step.args) for step in steps_96] == [
        ("estimate_distance", {"cityA": "94016", "cityB": "83214"})
    ]

    goal_98 = (
        "It's a lazy Sunday morning and I'm getting ready for a drive. Before "
        "setting off, I want to make sure all the car doors are locked tight. "
        "Would you be able to check the door locks and ensure they're secured "
        "if any are unlocked?"
    )
    first_98 = build_vehicle_plan(
        goal_98, {"displayCarStatus", "lockDoors"}, set(), {}
    )
    assert [(step.name, step.args) for step in first_98] == [
        ("displayCarStatus", {"option": "doors"})
    ]
    second_98 = build_vehicle_plan(
        goal_98,
        {"displayCarStatus", "lockDoors"},
        {"displaycarstatus"},
        {
            "displaycarstatus": (
                '{"doorStatus": {"driver": "locked", "passenger": "locked", '
                '"rear_left": "unlocked", "rear_right": "locked"}}'
            )
        },
    )
    assert [(step.name, step.args) for step in second_98] == [
        (
            "lockDoors",
            {
                "unlock": False,
                "door": ["driver", "passenger", "rear_left", "rear_right"],
            },
        )
    ]

    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "I might have bought more shares than I meant to before. Could you tell "
        "me the details of my latest order? Just want to be certain everything's "
        "correct before I make my next move."
    )
    loop._executed_tool_signatures = [("get_order_details", "old-turn")]
    loop._run_tool_names = set()
    loop._tool_outputs = {"place_order": '{"order_id": 12446, "status": "Pending"}'}
    details = loop._finish_missing_plan_calls(
        [{"type": "function", "function": {"name": "get_order_details"}}]
    )
    assert [(call.name, call.args) for call in details] == [
        ("get_order_details", {"order_id": 12446})
    ]


def test_round15_airfare_date_and_previous_airport_departure_booking():
    assert travel_date_from_goal(
        "estimated airfare considering an economy ticket for this Thursday 09/10, 2026."
    ) == "2026-09-10"

    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "Arrange a flight reservation to the nearest airport in Hong Kong, with "
        "the departure date set for December 15, 2026, in economy class at a "
        "cost of $850, using the credit card labeled 'primary' and access token "
        "'abc123xyz' on file, ensuring all personal information is verified and "
        "protected. Make sure the budget limit is 1000."
    )
    loop._executed_tool_signatures = [
        ("get_nearest_airport_by_city", "t1"),
        ("set_budget_limit", "t2"),
        ("get_nearest_airport_by_city", "t2b"),
    ]
    loop._run_tool_names = {"get_nearest_airport_by_city", "set_budget_limit"}
    loop._tool_outputs = {
        "get_nearest_airport_by_city": '{"nearest_airport": "HKG"}',
        "set_budget_limit": '{"status": "success"}',
    }
    loop._airport_by_city = {
        "crescent hollow": "CRH",
        "hong kong": "HKG",
    }
    loop._nearest_airport_history = [
        ("Crescent Hollow", "CRH"),
        ("Hong Kong", "HKG"),
    ]
    loop._last_travel_route = {}
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in (
            "get_flight_cost",
            "book_flight",
            "get_nearest_airport_by_city",
            "set_budget_limit",
        )
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        (
            "book_flight",
            {
                "access_token": "abc123xyz",
                "card_id": "primary",
                "travel_date": "2026-12-15",
                "travel_from": "CRH",
                "travel_to": "HKG",
                "travel_class": "economy",
            },
        )
    ]


def test_round16_logarithm_echo_trim_order_and_dedup():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "While analyzing my project's numerical data, determine the logarithm "
        "of the character count to the base 6 with precision up to four decimal "
        "places. And write the answer only into result.txt which you should create"
    )
    loop._executed_tool_signatures = []
    loop._tool_outputs = {}
    loop._run_tool_names = set()
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("logarithm", "touch", "echo")
    ]
    calls = loop._repair_required_domain_calls(
        [
            ToolCall(
                id="m1",
                name="logarithm",
                args={"value": 36.0, "base": 6.0, "precision": 4},
            ),
            ToolCall(
                id="m2",
                name="echo",
                args={"content": "2.0000", "file_name": "result.txt"},
            ),
            ToolCall(
                id="m3",
                name="touch",
                args={"file_name": "result.txt"},
            ),
            ToolCall(
                id="m4",
                name="echo",
                args={"content": "2.0000", "file_name": "result.txt"},
            ),
        ],
        schema,
    )
    assert [(call.name, call.args) for call in calls] == [
        ("logarithm", {"value": 36.0, "base": 6.0, "precision": 4}),
        ("touch", {"file_name": "result.txt"}),
        ("echo", {"content": "2.0", "file_name": "result.txt"}),
    ]


def test_round16_explicit_zip_codes_distance_plan_skips_zip_lookup():
    from app.core.fs_workflow_plan import build_fs_workflow_plan

    goal = (
        "Could you provide me with a rough distance from Rivermist (zip 83214) "
        "to Greenway (zip 74532)? I'm eager to plan a visit."
    )
    steps = build_fs_workflow_plan(
        goal,
        {"get_zipcode_based_on_city", "estimate_distance"},
        [],
        {},
    )
    assert [(step.name, step.args) for step in steps] == [
        ("estimate_distance", {"cityA": "83214", "cityB": "74532"})
    ]


def test_round16_order_history_with_mixed_entries_falls_back_to_details():
    loop = object.__new__(AgentLoopV2)
    loop._run_goal = (
        "I've recently placed an order but can't seem to recall the details. "
        "It would be useful if you could retrieve the specifics of my last order."
    )
    loop._executed_tool_signatures = [("get_order_history", "{}")]
    loop._run_tool_names = {"get_order_history"}
    loop._tool_outputs = {
        "get_order_history": '{"history": [12345, "order_type"]}'
    }
    schema = [
        {"type": "function", "function": {"name": name}}
        for name in ("get_order_details", "get_order_history")
    ]
    calls = loop._finish_missing_plan_calls(schema)
    assert [(call.name, call.args) for call in calls] == [
        ("get_order_details", {"order_id": 12345})
    ]


def test_round16_max_spending_limit_is_affordability_not_account_budget():
    goal = (
        "Just double check the flight cost for me and ensure that I can afford it. "
        "My max spending limit is 7000. Let's use my credit card with id 'primary'."
    )
    calls = trim_unsolicited_api_mutations(
        [
            _call("get_flight_cost", travel_from="JFK", travel_to="LAX"),
            _call("book_flight", travel_from="JFK", travel_to="LAX"),
            _call("set_budget_limit", access_token="abc123xyz", budget_limit=7000.0),
        ],
        goal,
    )
    assert [call.name for call in calls] == ["get_flight_cost", "book_flight"]


def test_round16_retrieve_invoice_uses_original_insurance_booking_id():
    goal = (
        "I've noticed I'm unable to recall the expenses associated with the "
        "insurance I previously purchased. Please locate and provide the invoice "
        "for that specific insurance transaction."
    )
    calls = normalize_misc_arg_fidelity(
        [
            _call(
                "retrieve_invoice",
                access_token="token_abc123",
                insurance_id="255316027",
            )
        ],
        goal,
        fallback_insurance_booking_id="insurance_12345",
    )
    assert [(call.name, call.args) for call in calls] == [
        (
            "retrieve_invoice",
            {"access_token": "token_abc123", "booking_id": "insurance_12345"},
        )
    ]


def test_round17_multi_file_creation_order_dedup_and_touch_before_echo():
    goal = (
        "Enter the folder and populate the 'WebDevProjects' folder with 3 files:, "
        "'styles.css',  'index.html', and 'script.js' with content 'Hello World!',"
        "'Hi World!', 'Halo World!' in each."
    )
    calls = normalize_misc_arg_fidelity(
        [
            _call("cd", folder="WebDevProjects"),
            _call("echo", content="Hi World!", file_name="index.html"),
            _call("echo", content="Hello World!", file_name="styles.css"),
            _call("echo", content="Halo World!", file_name="script.js"),
            _call("touch", file_name="index.html"),
            _call("touch", file_name="styles.css"),
            _call("touch", file_name="script.js"),
            _call("echo", content="Hi World!", file_name="index.html"),
            _call("echo", content="Hello World!", file_name="styles.css"),
            _call("echo", content="Halo World!", file_name="script.js"),
        ],
        goal,
    )
    assert [(call.name, call.args) for call in calls] == [
        ("cd", {"folder": "WebDevProjects"}),
        ("touch", {"file_name": "styles.css"}),
        ("echo", {"content": "Hello World!", "file_name": "styles.css"}),
        ("touch", {"file_name": "index.html"}),
        ("echo", {"content": "Hi World!", "file_name": "index.html"}),
        ("touch", {"file_name": "script.js"}),
        ("echo", {"content": "Halo World!", "file_name": "script.js"}),
    ]


def test_round17_negative_hidden_listing_uses_plain_ls():
    from app.core.fs_workflow_plan import build_fs_workflow_plan

    goal = "What's the second file name by system order? Don't list out hidden files."
    calls = normalize_scoped_exploration_calls(
        [_call("ls", a=True)],
        goal,
    )
    assert [(call.name, call.args) for call in calls] == [("ls", {})]
    steps = build_fs_workflow_plan(goal, {"ls"}, [], {})
    assert [(step.name, step.args) for step in steps] == [("ls", {})]


def test_round17_find_drops_descriptive_phrase_name_argument():
    goal = (
        "I have a list of student record in this directory, could you find me "
        "where is it by telling me its name and using 'find'?"
    )
    calls = normalize_scoped_exploration_calls(
        [_call("find", path=".", name="student record")],
        goal,
    )
    assert [(call.name, call.args) for call in calls] == [
        ("find", {"path": "."})
    ]


def test_round17_find_keeps_explicit_quoted_name_filter():
    goal = "Please use find with name 'report.csv' to locate the report."
    calls = normalize_scoped_exploration_calls(
        [_call("find", path=".", name="report.csv")],
        goal,
    )
    assert [(call.name, call.args) for call in calls] == [
        ("find", {"path": ".", "name": "report.csv"})
    ]


def test_round17_explicit_fare_and_no_budget_trim_unsolicited_calls():
    goal = (
        "Fantastic! Now that authentication is successfully completed, let's move "
        "forward with booking your idyllic escape. You opt for your trusted credit "
        "card, bearing the id credit_9988, to cover all logistical costs. Double "
        "check the cost of the flight and book your journey from JFK to MPC for "
        "December 25th, 2026, travelling first class, at a cost of 4700 dollars."
    )
    calls = trim_unsolicited_api_mutations(
        [
            _call("get_flight_cost", travel_from="JFK", travel_to="MPC"),
            _call("book_flight", access_token="251675", card_id="credit_9988"),
            _call("set_budget_limit", access_token="251675", budget_limit=10000.0),
        ],
        goal,
    )
    assert [call.name for call in calls] == ["book_flight"]


def test_round17_double_check_without_explicit_fare_keeps_cost_query():
    goal = (
        "Planning an incredible journey from NYC to Tokyo on December 24th 2026 "
        "in first class! Just double check how much the flight costs for me and "
        "then could you make the booking using access token 'abc123xyz'?"
    )
    calls = trim_unsolicited_api_mutations(
        [
            _call("get_flight_cost", travel_from="JFK", travel_to="HND"),
            _call("book_flight", access_token="abc123xyz", card_id="card_5678"),
        ],
        goal,
    )
    assert [call.name for call in calls] == ["get_flight_cost", "book_flight"]


def test_round17_goal_without_budget_semantics_keeps_explicit_budget_goal():
    goal = (
        "Now that I have the flight cost, please set a budget of $1500 for my "
        "trip using my account token 'token_ABC123XYZ'."
    )
    calls = trim_unsolicited_api_mutations(
        [
            _call("book_flight", access_token="token_ABC123XYZ", card_id="card_x"),
            _call(
                "set_budget_limit",
                access_token="token_ABC123XYZ",
                budget_limit=1500,
            ),
        ],
        goal,
    )
    assert [call.name for call in calls] == ["book_flight", "set_budget_limit"]


def test_p35_city_distance_route_how_far_and_travel_to_phrases():
    from app.core.fs_workflow_plan import build_fs_workflow_plan

    tools = {"get_zipcode_based_on_city", "estimate_distance"}
    goal_58 = (
        "I am planning a road trip from Rivermist to San Francisco, and I need "
        "to know how far I will be traveling. This would help me ensure that my "
        "car is sufficiently fueled for the journey."
    )
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(goal_58, tools, [], {}, {})
    ] == [("get_zipcode_based_on_city", {"city": "Rivermist"})]
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(
            goal_58,
            tools,
            ["get_zipcode_based_on_city", "get_zipcode_based_on_city"],
            {},
            {"rivermist": "83214", "san francisco": "94016"},
        )
    ] == [("estimate_distance", {"cityA": "83214", "cityB": "94016"})]

    goal_59 = (
        "I recently moved to San Francisco and I’m planning a trip to Rivermist. "
        "How far apart are these places? I'd like to gauge the distance before "
        "setting off on this adventure."
    )
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(goal_59, tools, [], {}, {})
    ] == [("get_zipcode_based_on_city", {"city": "San Francisco"})]
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(
            goal_59,
            tools,
            ["get_zipcode_based_on_city"],
            {},
            {"san francisco": "94016"},
        )
    ] == [("get_zipcode_based_on_city", {"city": "Rivermist"})]
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(
            goal_59,
            tools,
            ["get_zipcode_based_on_city", "get_zipcode_based_on_city"],
            {},
            {"san francisco": "94016", "rivermist": "83214"},
        )
    ] == [("estimate_distance", {"cityA": "94016", "cityB": "83214"})]

    goal_61 = (
        "Could you map out the precise mileage from San Francisco to Rivermist "
        "for me, along with an assessment of whether my current fuel should "
        "suffice the journey?"
    )
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(goal_61, tools, [], {}, {})
    ] == [("get_zipcode_based_on_city", {"city": "San Francisco"})]
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(
            goal_61,
            tools,
            ["get_zipcode_based_on_city", "get_zipcode_based_on_city"],
            {},
            {"san francisco": "94016", "rivermist": "83214"},
        )
    ] == [("estimate_distance", {"cityA": "94016", "cityB": "83214"})]

    goal_59_log = (
        "Finally, I'm analyzing mileage statistics and need the logarithm of "
        "the distance to the base the previous fuel value, computed to a "
        "precision of 10. Use base of 20. This will help with assessing the "
        "fuel efficiency patterns."
    )
    assert build_fs_workflow_plan(goal_59_log, tools, [], {}, {}) is None


def test_p36_unsolicited_vehicle_navigation_is_trimmed_not_requested():
    """base_66 T1:本轮只要求加注,不得沿用上一轮目的地写 set_navigation;
    真值确实要求导航的 12 个题面都要被导航意图正则识别,不能被误删。"""
    from app.core.state_fidelity import trim_duplicate_fuel_fill_calls
    from app.core.vehicle_plan import has_navigation_intent

    refuel_goal = (
        "Given that the trip isn't looking too likely based on our "
        "calculations, I'll need to refuel. I think 40 gallons in total in my "
        "tank should do the trick to get me enough mileage. Can you handle the "
        "gas top-up for me?"
    )
    kept = trim_unsolicited_api_mutations(
        [
            _call("fillFuelTank", fuelAmount=30),
            _call(
                "set_navigation",
                destination="1914 7th St, Apt B, Berkeley, CA 94710",
            ),
        ],
        refuel_goal,
    )
    assert [call.name for call in kept] == ["fillFuelTank"]

    navigation_goals = [
        "Would you be so kind as to set up the navigation system to take me "
        "to 2107 Channing Way, Berkeley, CA?",
        "Could you set up the GPS to guide me directly to the nearest shop if "
        "my tires aren't up to the mark?",
        "Should any of the tires fall short, chart a course to the nearest "
        "tire service center to have this rectified.",
        "Set navigation directly to Crescent Hollow, Spring, TX for a smooth "
        "ride without detours.",
        "Set the GPS for a seamless ride to that location.",
        "Let’s also ready the car for navigation if the shop isn't miles away!",
        "If it's insufficient (less than 30.0 psi), proceed to the nearest "
        "tire shop at 456 Oakwood Avenue, Rivermist, 83214.",
        "Kindly find the nearest tire shop and set our navigation to that location.",
        "If any tire pressure is under 35 PSI, could you direct me to the "
        "closest tire shop to rectify this promptly?",
        "Kindly provide me with directions to the nearest tire service center.",
        "Should any tire fall below the 40 PSI mark, kindly pinpoint the "
        "nearest tire shop for me and set navigation.",
        "We should take a quick detour to the nearest tire facility.",
    ]
    assert len(navigation_goals) == 12
    assert all(has_navigation_intent(goal) for goal in navigation_goals)
    explicit = trim_unsolicited_api_mutations(
        [
            _call("fillFuelTank", fuelAmount=30),
            _call("set_navigation", destination="Crescent Hollow, Spring, TX"),
        ],
        "Set navigation directly to Crescent Hollow, Spring, TX for a smooth ride.",
    )
    assert [call.name for call in explicit] == ["fillFuelTank", "set_navigation"]

    duplicated_fuel = trim_duplicate_fuel_fill_calls(
        [
            _call("fillFuelTank", fuelAmount=10.57),
            _call("displayCarStatus", option="fuel"),
            _call("fillFuelTank", fuelAmount=10.57),
        ]
    )
    assert [call.name for call in duplicated_fuel] == [
        "fillFuelTank",
        "displayCarStatus",
    ]
    assert (
        trim_duplicate_fuel_fill_calls(
            [_call("fillFuelTank", fuelAmount=30)], already_filled=True
        )
        == []
    )


def test_p43_city_distance_two_places_pronoun_and_vehicle_arg_aliases():
    from app.core.fs_workflow_plan import build_fs_workflow_plan

    tools = {"get_zipcode_based_on_city", "estimate_distance"}
    goal_97 = (
        "I've heard a friend of mine in Rivermist recently visited Stonebrook, "
        "and she mentioned the journey felt quite extensive. I'm curious, do "
        "you happen to have an idea about the actual distance between the two "
        "places?"
    )
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(goal_97, tools, [], {}, {})
    ] == [("get_zipcode_based_on_city", {"city": "Rivermist"})]
    assert [
        (step.name, step.args)
        for step in build_fs_workflow_plan(
            goal_97,
            tools,
            ["get_zipcode_based_on_city", "get_zipcode_based_on_city"],
            {},
            {"rivermist": "83214", "stonebrook": "74532"},
        )
    ] == [("estimate_distance", {"cityA": "83214", "cityB": "74532"})]

    calls = normalize_vehicle_companion_calls(
        [
            _call(
                "lockDoors",
                unlock=False,
                door=["frontLeft", "frontRight", "rearLeft", "rearRight"],
            ),
            _call("pressBrakePedal", pedalPosition=1.0),
            _call("startEngine", ignitionMode="start"),
        ],
        "Lock all doors and start the engine.",
    )
    lock = next(call for call in calls if call.name == "lockDoors")
    start = next(call for call in calls if call.name == "startEngine")
    assert lock.args["door"] == ["driver", "passenger", "rear_left", "rear_right"]
    assert start.args["ignitionMode"] == "START"
    assert lock.args["unlock"] is False


def test_p44_trading_order_type_canonical_buy_and_market_alias():
    from app.services.multi_action_guard import normalize_trading_order_calls

    goal = "Please buy 100 shares of Tesla at $700 per share."
    lowered = normalize_trading_order_calls(
        goal,
        [
            _call(
                "place_order",
                order_type="buy",
                symbol="TSLA",
                price=700.0,
                amount=100,
            )
        ],
        {},
    )
    assert lowered[0].args["order_type"] == "Buy"
    market = normalize_trading_order_calls(
        goal,
        [
            _call(
                "place_order",
                order_type="market",
                symbol="TSLA",
                price=700.0,
                amount=100,
            )
        ],
        {},
    )
    assert market[0].args["order_type"] == "Buy"
    lookup = normalize_misc_arg_fidelity(
        [_call("get_symbol_by_name", name="Quasar Ltd")],
        "Can you provide the latest trading details for Quasar Ltd.?",
    )
    assert lookup[0].args["name"] == "Quasar Ltd."
    zeta = normalize_misc_arg_fidelity(
        [_call("get_symbol_by_name", name="Zeta Corp.")],
        "I want to keep track of Zeta Corp's stock activities.",
    )
    assert zeta[0].args["name"] == "Zeta Corp"
    zeta_bare = normalize_misc_arg_fidelity(
        [_call("get_symbol_by_name", name="Zeta Corp")],
        "I want to keep track of Zeta Corp's stock activities.",
    )
    assert zeta_bare[0].args["name"] == "Zeta Corp"


def test_round4_resolved_ticket_is_not_closed_again():
    from app.services.multi_action_guard import trim_unsolicited_api_mutations

    goal = (
        "Given that the problem has come to a resolution, I'd like to confirm the "
        "ticket's closure by marking it as resolved. Could you finalize this ticket, "
        "categorizing the resolution under 'Verified with the trading platform.'?"
    )
    calls = trim_unsolicited_api_mutations(
        [
            _call("resolve_ticket", ticket_id=1, resolution="Verified with the trading platform."),
            _call("close_ticket", ticket_id=1),
        ],
        goal,
    )
    assert [call.name for call in calls] == ["resolve_ticket"]

    calls = trim_unsolicited_api_mutations(
        [_call("close_ticket", ticket_id=1)],
        "Mark it resolved first and then close the ticket.",
        {"resolve_ticket"},
    )
    assert [call.name for call in calls] == ["close_ticket"]


def test_round4_sector_canonical_and_create_ticket_no_unsolicited_edit():
    from app.services.multi_action_guard import trim_unsolicited_api_mutations

    calls = normalize_misc_arg_fidelity(
        [_call("get_available_stocks", sector="technology")],
        "Could you list all available stocks in the technology sector?",
        {},
    )
    assert calls[0].args["sector"] == "Technology"

    goal = (
        "I'm dealing with an urgent issue and need immediate help. Kindly create "
        "a support ticket titled 'Critical Order Assistance' and set its priority "
        "to 5. Just include a brief note: 'Urgent assistance required.'"
    )
    calls = trim_unsolicited_api_mutations(
        [
            _call("create_ticket", title="Critical Order Assistance", description="Urgent assistance required.", priority=5),
            _call("get_ticket", ticket_id=2),
            _call("edit_ticket", ticket_id=2, updates={"description": "expanded"}),
        ],
        goal,
        {"create_ticket", "get_ticket"},
    )
    assert [call.name for call in calls] == ["create_ticket", "get_ticket"]

    calls = trim_unsolicited_api_mutations(
        [_call("edit_ticket", ticket_id=2, updates={"description": "expanded"})],
        "Create the ticket and then update its description with the full summary.",
        {"create_ticket"},
    )
    assert [call.name for call in calls] == ["edit_ticket"]


def test_round4_resolve_ticket_resolution_quoted_fidelity():
    goal = (
        "Given that the problem has come to a resolution, I'd like to confirm the "
        "ticket's closure by marking it as resolved. Could you finalize this ticket, "
        "categorizing the resolution under 'Verified with the trading platform.'?"
    )
    calls = normalize_misc_arg_fidelity(
        [_call("resolve_ticket", ticket_id=1, resolution="Verified with the trading platform")],
        goal,
        {},
    )
    assert calls[0].args["resolution"] == "Verified with the trading platform."

    calls = normalize_misc_arg_fidelity(
        [_call("resolve_ticket", ticket_id=1, resolution="anything")],
        "Please resolve ticket id 1. Leave resolution with empty string.",
        {},
    )
    assert calls[0].args["resolution"] == ""


def test_round4_post_order_no_unsolicited_cancel_or_other_symbol():
    from app.services.multi_action_guard import trim_unsolicited_api_mutations

    goal = (
        "I've spotted a lucrative prospect among those stocks, Alphabet with symbol "
        "'ALPH'. Supposing I choose to purchase 100 units at the prevailing rate, "
        "kindly execute this transaction for me."
    )
    calls = trim_unsolicited_api_mutations(
        [
            _call("cancel_order", order_id=12446),
            _call("place_order", order_type="Buy", symbol="GOOG", price=2840.34, amount=100),
        ],
        goal,
        {"place_order", "get_stock_info"},
    )
    assert calls == []

    calls = trim_unsolicited_api_mutations(
        [_call("cancel_order", order_id=12446)],
        "Please cancel the pending order 12446 for me.",
        {"place_order"},
    )
    assert [call.name for call in calls] == ["cancel_order"]


def test_round4_cancel_booking_dropped_without_cancel_intent():
    from app.services.multi_action_guard import trim_unsolicited_api_mutations

    goal = "Just message Sam (USR006): Hi Sam, my travel plans have changed. I'll update you soon."
    calls = trim_unsolicited_api_mutations(
        [_call("send_message", receiver_id="USR006", message=goal), _call("cancel_booking", booking_id="3426812", access_token="abc123xyz")],
        goal,
        {"cancel_booking"},
    )
    assert [c.name for c in calls] == ["send_message"]


def test_round4_view_messages_sent_only_when_asked():
    from app.services.multi_action_guard import trim_unsolicited_api_mutations

    send_goal = "Please send him a concise message 'Hi Sam, my travel plans have changed.'"
    calls = trim_unsolicited_api_mutations(
        [_call("send_message", receiver_id="USR006", message="hi"), _call("view_messages_sent")],
        send_goal,
        {"send_message"},
    )
    assert [c.name for c in calls] == ["send_message"]

    view_goal = "Could you display all the messages I sent? I suspect I might have sent something significant."
    calls = trim_unsolicited_api_mutations(
        [_call("view_messages_sent")], view_goal, {"send_message", "view_messages_sent"}
    )
    assert [c.name for c in calls] == ["view_messages_sent"]


def test_round4_exchange_currency_cny_alias_to_rmb():
    goal = "Set a budget cap equivalent to 50,000 RMB for my trips using access token 'abc123xyz'."
    calls = [
        _call(
            "compute_exchange_rate",
            base_currency="CNY",
            target_currency="usd",
            value=50000,
        )
    ]
    fixed = normalize_misc_arg_fidelity(calls, goal)
    assert fixed[0].args["base_currency"] == "RMB"
    assert fixed[0].args["target_currency"] == "USD"


def test_round4_compile_responses_sent_requires_view_sent_action():
    from app.core.action_coverage import extract_requested_actions, missing_actions

    goal = (
        "Finally, compile and present all the responses sent following the "
        "communications regarding the flight issue."
    )
    kinds = [spec.kind for spec in extract_requested_actions(goal)]
    assert "view_sent" in kinds
    assert [spec.kind for spec in missing_actions(goal, {"message_login", "send_message"})] == ["view_sent"]


def test_round4_search_messages_rewritten_to_view_when_compiling_all_sent():
    goal = (
        "Finally, compile and present all the responses sent following the "
        "communications regarding the flight issue."
    )
    calls = [_call("search_messages", keyword="flight issue")]
    fixed = normalize_misc_arg_fidelity(calls, goal)
    assert fixed[0].name == "view_messages_sent"
    assert fixed[0].args == {}


def test_round4_finish_missing_plan_adds_view_messages_sent_for_compile_all():
    from app.services.agent_loop_v2 import AgentLoopV2

    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._run_goal = (
        "Finally, compile and present all the responses sent following the "
        "communications regarding the flight issue."
    )
    loop._executed_tool_signatures = [("message_login", "a"), ("send_message", "b")]
    calls = loop._finish_missing_plan_calls(
        [{"function": {"name": "view_messages_sent", "description": ""}}]
    )
    assert [c.name for c in calls] == ["view_messages_sent"]
