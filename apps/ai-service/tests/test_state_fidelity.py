# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具参数/多余动作守卫单测(2026-12-14 立)。"""

from __future__ import annotations

from dataclasses import dataclass

from app.core.state_fidelity import (
    drop_unfilled_required_calls,
    normalize_file_path_args,
    normalize_tool_args,
    trim_redundant_calls,
    trim_unrequested_calls,
)


@dataclass
class _Call:
    name: str
    args: dict


def _schema(name: str, properties: dict) -> list[dict]:
    return [
        {
            "type": "function",
            "function": {
                "name": name,
                "parameters": {"type": "object", "properties": properties},
            },
        }
    ]


def test_bool_string_and_scalar_array_are_coerced():
    calls = [
        _Call(
            "lockDoors",
            {"unlock": "false", "door": "driver"},
        )
    ]
    schema = _schema(
        "lockDoors",
        {
            "unlock": {"type": "boolean"},
            "door": {"type": "array"},
        },
    )
    normalized = normalize_tool_args(calls, schema)
    assert normalized[0].args["unlock"] is False
    assert normalized[0].args["door"] == ["driver"]


def test_enum_value_is_canonicalized():
    calls = [_Call("startEngine", {"ignitionMode": "start"})]
    schema = _schema("startEngine", {"ignitionMode": {"type": "string", "enum": ["START"]}})
    normalized = normalize_tool_args(calls, schema)
    assert normalized[0].args["ignitionMode"] == "START"


def test_receiver_id_is_uppercased():
    calls = [_Call("send_message", {"receiver_id": "usr002", "message": "x"})]
    normalized = normalize_tool_args(calls, [])
    assert normalized[0].args["receiver_id"] == "USR002"


def test_file_path_is_reduced_to_basename_for_file_tools():
    calls = [_Call("cat", {"file_name": "archive/report.txt"})]
    schema = _schema("cat", {"file_name": {"type": "string"}})
    normalized = normalize_file_path_args(calls, schema)
    assert normalized[0].args["file_name"] == "report.txt"


def test_cd_folder_is_not_reduced():
    calls = [_Call("cd", {"folder": "archive"})]
    normalized = normalize_file_path_args(calls, [])
    assert normalized[0].args["folder"] == "archive"


def test_mkdir_current_directory_name_only_reduces_to_basename():
    calls = [_Call("mkdir", {"dir_name": "/workspace/Projects"})]
    schema = _schema(
        "mkdir",
        {
            "dir_name": {
                "type": "string",
                "description": (
                    "The name of the new directory at current directory. "
                    "You can only create directory at current directory."
                ),
            }
        },
    )
    normalized = normalize_file_path_args(calls, schema)
    assert normalized[0].args["dir_name"] == "Projects"


def test_mkdir_path_capable_dir_name_is_kept():
    calls = [_Call("mkdir", {"dir_name": "archive/2026"})]
    schema = _schema(
        "mkdir",
        {
            "dir_name": {
                "type": "string",
                "description": "Directory path relative to workspace root.",
            }
        },
    )
    normalized = normalize_file_path_args(calls, schema)
    assert normalized[0].args["dir_name"] == "archive/2026"


def test_extra_calls_are_not_removed_after_official_replay():
    calls = [
        _Call("displayCarStatus", {"option": "climate"}),
        _Call("releaseBrakePedal", {"pedalPosition": 0.0}),
        _Call("startEngine", {"ignitionMode": "START"}),
    ]
    trimmed = trim_unrequested_calls(calls, "start the engine")
    assert [call.name for call in trimmed] == [
        "displayCarStatus",
        "releaseBrakePedal",
        "startEngine",
    ]


def test_requested_status_is_kept():
    calls = [
        _Call("startEngine", {"ignitionMode": "START"}),
        _Call("displayCarStatus", {"option": "climate"}),
    ]
    trimmed = trim_unrequested_calls(calls, "start the engine and check the AC temperature")
    assert [call.name for call in trimmed] == ["startEngine", "displayCarStatus"]


def test_two_named_files_are_both_kept():
    calls = [
        _Call("grep", {"file_name": "previous_report.pdf", "pattern": "x"}),
        _Call("grep", {"file_name": "final_report.pdf", "pattern": "x"}),
    ]
    trimmed = trim_unrequested_calls(
        calls,
        "Compare previous_report.pdf and final_report.pdf for changes.",
        focus_file="final_report.pdf",
    )
    assert len(trimmed) == 2


def test_listing_intent_keeps_ls():
    calls = [_Call("ls", {"a": False})]
    trimmed = trim_unrequested_calls(
        calls,
        "List the contents of the document directory.",
        focus_file="final_report.pdf",
    )
    assert [call.name for call in trimmed] == ["ls"]


def test_redundant_same_args_calls_are_deduped():
    calls = [
        _Call("echo", {"message": "hi"}),
        _Call("echo", {"message": "hi"}),
        _Call("sort", {"file_name": "a.txt"}),
    ]
    trimmed = trim_redundant_calls(calls, "print hi")
    assert [call.name for call in trimmed] == ["echo", "sort"]


def test_login_status_probe_dropped_only_with_substantive_action():
    calls = [
        _Call("message_get_login_status", {}),
        _Call("send_message", {"receiver_id": "USR002", "message": "x"}),
    ]
    trimmed = trim_redundant_calls(calls, "send a message")
    assert [call.name for call in trimmed] == ["send_message"]

    only_probe = [_Call("message_get_login_status", {})]
    assert len(trim_redundant_calls(only_probe, "check login status")) == 1


def test_release_brake_pedal_dropped_without_release_intent():
    calls = [
        _Call("pressBrakePedal", {"pedalPosition": 1.0}),
        _Call("releaseBrakePedal", {"pedalPosition": 0.0}),
        _Call("startEngine", {"ignitionMode": "START"}),
    ]
    trimmed = trim_redundant_calls(calls, "start the engine")
    assert [call.name for call in trimmed] == ["pressBrakePedal", "startEngine"]

    kept = trim_redundant_calls(calls, "press and then release the brake pedal")
    assert "releaseBrakePedal" in [call.name for call in kept]


def test_parking_brake_only_kept_when_requested_and_not_already():
    calls = [
        _Call("activateParkingBrake", {"mode": "engage"}),
        _Call("pressBrakePedal", {"pedalPosition": 1.0}),
        _Call("startEngine", {"ignitionMode": "START"}),
    ]
    unrequested = trim_redundant_calls(calls, "start the engine")
    assert "activateParkingBrake" not in [c.name for c in unrequested]

    requested = trim_redundant_calls(
        calls, "apply the parking brake and start the engine"
    )
    assert requested[0].name == "activateParkingBrake"

    already = trim_redundant_calls(
        calls, "I have already applied the parking brake, start the engine"
    )
    assert "activateParkingBrake" not in [c.name for c in already]


def test_sole_redundant_vehicle_call_is_removed_to_empty():
    """启动成功后下一轮单独发 releaseBrakePedal 必须删空,不能回退保留原批。"""
    release_only = [_Call("releaseBrakePedal", {"pedalPosition": 0.0})]
    assert trim_redundant_calls(release_only, "start the engine") == []

    parking_only = [_Call("activateParkingBrake", {"mode": "engage"})]
    assert trim_redundant_calls(parking_only, "start the engine") == []

    # 用户明确要求松开刹车时仍保留
    kept = trim_redundant_calls(release_only, "release the brake pedal")
    assert [call.name for call in kept] == ["releaseBrakePedal"]


def test_start_engine_prerequisites_moved_before_it():
    calls = [
        _Call("startEngine", {"ignitionMode": "START"}),
        _Call("post_tweet", {"content": "x"}),
        _Call("lockDoors", {"unlock": False, "door": ["driver"]}),
        _Call("pressBrakePedal", {"pedalPosition": 1.0}),
    ]
    trimmed = trim_redundant_calls(calls, "start the engine and tweet")
    assert [call.name for call in trimmed] == [
        "lockDoors",
        "pressBrakePedal",
        "startEngine",
        "post_tweet",
    ]


def test_cross_round_login_probe_is_dropped_after_auth() -> None:
    calls = [_Call("travel_get_login_status", {})]
    trimmed = trim_redundant_calls(
        calls,
        "Book a flight and check the login status.",
        executed_names={"authenticate_travel"},
    )
    assert trimmed == []
    # 还没有任何鉴权成功时，探针仍保留作为前置
    kept = trim_redundant_calls(
        calls,
        "Book a flight and check the login status.",
        executed_names=set(),
    )
    assert [call.name for call in kept] == ["travel_get_login_status"]


def test_cross_round_start_engine_repeat_and_late_prereqs_dropped() -> None:
    calls = [
        _Call("pressBrakePedal", {"pedalPosition": 1.0}),
        _Call("lockDoors", {"unlock": False, "door": ["driver"]}),
        _Call("startEngine", {"ignitionMode": "START"}),
    ]
    trimmed = trim_redundant_calls(
        calls,
        "start the engine",
        executed_names={"startEngine"},
    )
    assert trimmed == []
    # 解锁意图不受影响
    unlock = [_Call("lockDoors", {"unlock": True, "door": ["driver"]})]
    kept = trim_redundant_calls(unlock, "unlock the driver door", executed_names={"startEngine"})
    assert [call.name for call in kept] == ["lockDoors"]


def test_drop_unfilled_required_calls_filters_empty_placeholder_batch() -> None:
    schema = [
        {
            "type": "function",
            "function": {
                "name": "authenticate_travel",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "client_id": {"type": "string"},
                        "client_secret": {"type": "string"},
                    },
                    "required": ["client_id", "client_secret"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "verify_traveler_information",
                "parameters": {
                    "type": "object",
                    "properties": {"first_name": {"type": "string"}},
                    "required": ["first_name"],
                },
            },
        },
    ]
    calls = [
        _Call("verify_traveler_information", {"first_name": "Michael"}),
        _Call("authenticate_travel", {"client_id": "", "client_secret": ""}),
    ]
    filtered = drop_unfilled_required_calls(calls, schema)
    assert [call.name for call in filtered] == ["verify_traveler_information"]
    # 整批都是空占位时返回空表，不把空壳调用送进工具状态
    only_empty = [_Call("authenticate_travel", {"client_id": "", "client_secret": ""})]
    assert drop_unfilled_required_calls(only_empty, schema) == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
