# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from types import SimpleNamespace

from app.core.state_fidelity import trim_redundant_calls
from app.core.vehicle_plan import (
    defers_start_engine,
    has_fuel_fill_intent,
    has_start_engine_intent,
    has_tire_navigation_intent,
    requests_full_fuel_tank,
)
from app.services.agent_loop_v2 import AgentLoopV2, ToolCall
from app.services.multi_action_guard import (
    extract_tool_field,
    normalize_misc_arg_fidelity,
    normalize_social_content,
    normalize_sort_intent,
    normalize_tire_navigation_calls,
    normalize_travel_airport_codes,
    trim_unsolicited_api_mutations,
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
