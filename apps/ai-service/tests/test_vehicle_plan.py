# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""车控/燃油显式计划单测(2026-12-14 立)。"""

from __future__ import annotations

from app.core.vehicle_plan import (
    already_locked,
    already_parking,
    build_fuel_conversion_plan,
    build_start_engine_plan,
    build_tire_plan,
    build_vehicle_plan,
)

VEHICLE_TOOLS = {
    "activateParkingBrake",
    "lockDoors",
    "pressBrakePedal",
    "startEngine",
    "displayCarStatus",
    "liter_to_gallon",
    "gallon_to_liter",
    "fillFuelTank",
}


def _names(steps):
    return [step.name for step in steps]


def test_start_engine_adds_lock_brake_start():
    goal = "Please start the engine and ensure all doors are securely locked."
    steps = build_start_engine_plan(goal, VEHICLE_TOOLS, set())
    assert _names(steps) == ["lockDoors", "pressBrakePedal", "startEngine"]
    assert steps[0].args["door"] == ["driver", "passenger", "rear_left", "rear_right"]
    assert steps[1].args["pedalPosition"] == 1.0
    assert steps[2].args["ignitionMode"] == "START"


def test_start_engine_respects_already_locked():
    goal = "I've already locked all doors. Now start the engine in START mode."
    assert already_locked(goal)
    steps = build_start_engine_plan(goal, VEHICLE_TOOLS, set())
    assert _names(steps) == ["pressBrakePedal", "startEngine"]


def test_start_engine_skips_when_executed():
    goal = "start the engine"
    steps = build_start_engine_plan(goal, VEHICLE_TOOLS, {"startEngine"})
    assert steps == []


def test_start_engine_with_parking_brake_intent():
    goal = "Lock all doors and engage the parking brake, then start the engine."
    steps = build_start_engine_plan(goal, VEHICLE_TOOLS, set())
    assert _names(steps) == [
        "activateParkingBrake",
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
    ]


def test_start_engine_skips_parking_when_already_applied():
    goal = "I have secured my car by locking all doors and applying the parking brake. Start the engine."
    assert already_parking(goal)
    steps = build_start_engine_plan(goal, VEHICLE_TOOLS, set())
    assert _names(steps) == ["pressBrakePedal", "startEngine"]


def test_start_engine_status_adds_climate():
    goal = "Start the engine and report the battery voltage, AC temperature and fan speed."
    steps = build_start_engine_plan(goal, VEHICLE_TOOLS, set())
    assert _names(steps) == [
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
        "displayCarStatus",
    ]
    assert steps[-1].args["option"] == "climate"


def test_fuel_liters_to_gallon_round_two_decimals():
    goal = "Fill 30 liters of gasoline into my vehicle, use 2 decimal digit for gallon amount."
    steps = build_fuel_conversion_plan(goal, VEHICLE_TOOLS, set())
    assert _names(steps) == ["liter_to_gallon", "fillFuelTank"]
    assert steps[0].args["liter"] == 30.0
    assert steps[1].args["fuelAmount"] == 7.93


def test_fuel_liters_to_gallon_integer_rounding():
    goal = "Add 38 liters and only fill with integer amount."
    steps = build_fuel_conversion_plan(goal, VEHICLE_TOOLS, set())
    assert steps[1].args["fuelAmount"] == 10


def test_gallon_to_liter_only():
    goal = "How much is 60 gallons of fuel in liters?"
    steps = build_fuel_conversion_plan(goal, VEHICLE_TOOLS, set())
    assert _names(steps) == ["gallon_to_liter"]
    assert steps[0].args["gallon"] == 60.0


def test_vehicle_plan_merges_fuel_and_start():
    goal = "Fill 40 liters, then start the engine with all doors locked."
    steps = build_vehicle_plan(goal, VEHICLE_TOOLS, set())
    assert _names(steps) == [
        "liter_to_gallon",
        "fillFuelTank",
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
    ]


def test_vehicle_plan_reuses_prior_gallon_and_starts_engine():
    goal = (
        "Initiate the engine, ensuring all doors are securely closed and the "
        "parking brake is engaged. Round it to nearest hundredth and fill that in."
    )
    outputs = {"liter_to_gallon": {"gallon": 43.85}}
    steps = build_vehicle_plan(
        goal, VEHICLE_TOOLS, {"liter_to_gallon"}, outputs
    )
    assert _names(steps) == [
        "fillFuelTank",
        "activateParkingBrake",
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
    ]
    assert steps[0].args["fuelAmount"] == 43.85


def test_no_intent_no_plan():
    assert build_vehicle_plan("list files", VEHICLE_TOOLS, set()) == []


def test_tire_plan_adds_shop_when_pressure_below_threshold():
    goal = (
        "Assess my tire pressures. If any tire registers under 40 PSI, promptly "
        "guide me to the closest tire service facility."
    )
    outputs = {
        "check_tire_pressure": {
            "frontLeftTirePressure": 35.0,
            "frontRightTirePressure": 34.0,
            "rearLeftTirePressure": 33.0,
            "rearRightTirePressure": 32.0,
        }
    }
    tools = {"check_tire_pressure", "find_nearest_tire_shop"}
    steps = build_tire_plan(goal, tools, {"check_tire_pressure"}, outputs)
    assert [step.name for step in steps] == ["find_nearest_tire_shop"]


def test_tire_plan_skips_shop_when_pressure_ok():
    goal = "Check tire pressure. If any tire is under 30 PSI, find the nearest tire shop."
    outputs = {"check_tire_pressure": {"frontLeftTirePressure": 35.0}}
    steps = build_tire_plan(
        goal,
        {"check_tire_pressure", "find_nearest_tire_shop"},
        {"check_tire_pressure"},
        outputs,
    )
    assert steps == []


def test_tire_plan_navigates_with_returned_shop_location():
    goal = (
        "Check tire pressure and navigate me to the closest tire shop if low."
    )
    outputs = {
        "check_tire_pressure": {"frontLeftTirePressure": 20.0},
        "find_nearest_tire_shop": {"shopLocation": "456 Oakwood Avenue"},
    }
    tools = {"check_tire_pressure", "find_nearest_tire_shop", "set_navigation"}
    steps = build_tire_plan(goal, tools, {"check_tire_pressure", "find_nearest_tire_shop"}, outputs)
    assert [step.name for step in steps] == ["set_navigation"]
    assert steps[0].args == {"destination": "456 Oakwood Avenue"}


def test_agent_loop_finish_plan_builds_vehicle_calls(monkeypatch):
    from app.services.agent_loop_v2 import AgentLoopV2

    # 补步编译器总开关默认关(见 core.env_flags.DEFAULTS),本用例测的是
    # 编译器本身的产出,需显式打开。
    monkeypatch.setenv("AGENT_PLAN_COMPILER", "on")
    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._run_goal = "Please start the engine and ensure all doors are securely locked."
    loop._executed_tool_signatures = []
    schema = [{"type": "function", "function": {"name": name}} for name in VEHICLE_TOOLS]
    calls = loop._finish_missing_plan_calls(schema)
    assert [call.name for call in calls] == [
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
    ]


def test_finish_plan_is_off_by_default(monkeypatch):
    """总开关默认关,但车控安全前置这类题面明确要求的高置信护栏仍生效。"""
    from app.services.agent_loop_v2 import AgentLoopV2

    monkeypatch.delenv("AGENT_PLAN_COMPILER", raising=False)
    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._run_goal = "Please start the engine and ensure all doors are securely locked."
    loop._executed_tool_signatures = []
    schema = [{"type": "function", "function": {"name": name}} for name in VEHICLE_TOOLS]
    calls = loop._finish_missing_plan_calls(schema)
    assert [call.name for call in calls] == [
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
    ]


def test_agent_loop_finish_plan_respects_executed_start():
    from app.services.agent_loop_v2 import AgentLoopV2

    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._run_goal = "start the engine"
    loop._executed_tool_signatures = [("startEngine", "{}")]
    schema = [{"type": "function", "function": {"name": name}} for name in VEHICLE_TOOLS]
    assert loop._finish_missing_plan_calls(schema) == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
