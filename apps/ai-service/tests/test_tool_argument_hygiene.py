# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具参数卫生判据(2026-12-14 归一为六套工具的唯一判据)。

病史:registry 家族用 `is_blank_tool_value`、ops 家族自己写 `value is not None`,
于是模型传的 `definitionId="None"` 只在后者漏进去,`dispatchPayload` 里攒了
十几个 "None"(实测 9d7fa32f 那次运行的 metadata)。这组用例钉住两件事:
占位值必须被当成「没给」,而真实值(含 0 / False / 空串)不能被误伤。
"""

from __future__ import annotations

from app.core.tool_argument_hygiene import (
    EMPTY_UUID,
    is_blank_tool_value,
    is_placeholder_value,
    without_placeholders,
)


def test_placeholder_strings_are_blank() -> None:
    for token in ("None", "none", "NULL", "undefined", "nil", "NaN", "  none  "):
        assert is_blank_tool_value(token), token


def test_empty_uuid_is_blank() -> None:
    assert is_blank_tool_value(EMPTY_UUID)
    assert is_blank_tool_value(EMPTY_UUID.upper())


def test_empty_string_and_empty_containers_are_blank() -> None:
    for value in ("", "   ", [], {}, ()):
        assert is_blank_tool_value(value), repr(value)


def test_none_is_blank() -> None:
    assert is_blank_tool_value(None)


def test_real_values_survive() -> None:
    # 0 / False 是 falsy,但都是真给了值;误判会把 limit=0、dryRun=False 吃掉。
    for value in ("devops", "DevOps 工程师", 0, False, 1.5, ["a"], {"k": 1}, True):
        assert not is_blank_tool_value(value), repr(value)


def test_reference_predicate_keeps_empty_string() -> None:
    # 引用式判断只看「没给」:空串是显式给了空值,不当占位符(清空某段说明要用它)。
    assert is_placeholder_value("None")
    assert is_placeholder_value(None)
    assert not is_placeholder_value("")


def test_without_placeholders_strips_top_level_only() -> None:
    cleaned = without_placeholders(
        {"name": "None", "limit": 3, "nested": {"name": "None"}, "empty": ""}
    )
    # 顶层 None/占位串被摘掉;嵌套结构与空串原样保留(不递归、不深判)。
    assert cleaned == {"limit": 3, "nested": {"name": "None"}, "empty": ""}


def test_without_placeholders_handles_empty_input() -> None:
    assert without_placeholders(None) == {}
    assert without_placeholders({}) == {}


def test_master_family_arguments_are_cleaned_before_handler() -> None:
    """接线用例(2026-12-15):这个模块写好后曾**全仓零调用方** —— 造好没装车。

    现在入口在 `mcp_server._arguments_for_handler`:总管家族走
    `without_placeholders`(占位串当没给),其他工具仍只摘 null ——
    自由文本工具里 "None" 可能是真内容,不许被全局改写。
    """
    from app.services.mcp_server import _arguments_for_handler

    dirty = {"action": "run_list", "cursor": "None", "runStatus": "null", "limit": 50}
    assert _arguments_for_handler("agent_ops", dirty) == {"action": "run_list", "limit": 50}
    # 非总管工具:只摘 None,字符串 "None" 原样留着(它是入参内容,不是占位)。
    other = {**_arguments_for_handler("run_command", {"command": "None", "cwd": None})}
    assert other == {"command": "None"}

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
