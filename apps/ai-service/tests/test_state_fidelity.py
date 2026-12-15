# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具参数/多余动作守卫单测(2026-12-14 立)。"""

from __future__ import annotations

from dataclasses import dataclass

from app.core.state_fidelity import (
    normalize_file_path_args,
    normalize_tool_args,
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
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
