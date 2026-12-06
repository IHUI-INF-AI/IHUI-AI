# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""`_validate_tool_arguments` 对宿主注入键与零参工具的处理（2026-12-06 立）。

为什么钉它：agent 装配把 `__user_id` / `__session_id` 这类宿主注入键塞进工具参数，
它们不是模型传的。此前一律送进 Draft202012Validator，而零参工具的 schema 是
`{"properties": {}, "additionalProperties": false}` —— 注入键被判
`Additional properties are not allowed`，于是 6 枚零参工具
（`browser_close_tab` / `computer_active_window` / `edu_my_bills` /
`hr_my_payroll_periods` / `terminal_list` / `todo_read`）在直调路径上全部失败；
错误体又缺 `tool` 字段，被输出契约再判一次，最终报成误导性的
"输出不符合 outputSchema"（`task-hr-payroll-periods` 的失败现场）。
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.routers.agents import _validate_tool_arguments  # noqa: E402

ZERO_ARG = {"type": "object", "properties": {}, "additionalProperties": False}


def test_host_injection_keys_are_stripped():
    """`__` 前缀的注入键不参与 schema 校验，零参工具不因注入而失败。"""
    assert _validate_tool_arguments(ZERO_ARG, {"__user_id": "u-1"}) is None
    assert (
        _validate_tool_arguments(
            ZERO_ARG, {"__user_id": "u-1", "__session_id": "s-1"}
        )
        is None
    )


def test_model_extra_keys_still_rejected():
    """模型真传的额外键必须照旧被拒：剥注入键不是放宽校验。"""
    err = _validate_tool_arguments(ZERO_ARG, {"periodMonth": "2026-10"})
    assert err is not None
    assert err["errorCode"] == "INVALID_ARGUMENTS"


def test_error_body_carries_tool_name():
    """参数错误体带上 tool 名，避免被输出契约误判成"输出不符合"。"""
    err = _validate_tool_arguments(
        ZERO_ARG, {"periodMonth": "2026-10"}, tool_name="hr_my_payroll_periods"
    )
    assert err is not None
    assert err["tool"] == "hr_my_payroll_periods"


def test_error_body_passes_output_contract():
    """带 tool 名的错误体能通过只要求 ok+tool 的输出契约。"""
    from app.services.tool_schema import validate_tool_output

    err = _validate_tool_arguments(
        ZERO_ARG, {"periodMonth": "2026-10"}, tool_name="hr_my_payroll_periods"
    )
    assert validate_tool_output("hr_my_payroll_periods", err) is None


def test_required_field_still_enforced():
    """必填字段缺失仍要拦下（剥注入键不改变必填语义）。"""
    schema = {
        "type": "object",
        "properties": {"periodMonth": {"type": "string"}},
        "required": ["periodMonth"],
        "additionalProperties": False,
    }
    err = _validate_tool_arguments(schema, {"__user_id": "u-1"})
    assert err is not None
    assert "periodMonth" in err["error"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
