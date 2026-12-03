# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具入参保守类型纠偏用例（2026-12-03）。

只纠正可无歧义转换的类型，不补必填键、不删多余键、不猜枚举。
"""

from __future__ import annotations


def test_string_number_to_integer_and_number() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {
            "limit": {"type": "integer"},
            "ratio": {"type": "number"},
        },
    }
    out = coerce_tool_arguments(schema, {"limit": "5", "ratio": "0.5"})

    assert out == {"limit": 5, "ratio": 0.5}


def test_boolean_strings_and_bits() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {
            "dry_run": {"type": "boolean"},
            "force": {"type": "boolean"},
            "pretty": {"type": "boolean"},
        },
    }
    out = coerce_tool_arguments(
        schema, {"dry_run": "true", "force": "0", "pretty": 1}
    )

    assert out == {"dry_run": True, "force": False, "pretty": True}


def test_json_string_object_and_array() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {
            "payload": {
                "type": "object",
                "properties": {"x": {"type": "integer"}},
            },
            "paths": {"type": "array", "items": {"type": "string"}},
        },
    }
    out = coerce_tool_arguments(
        schema, {"payload": '{"x": "7"}', "paths": '["a.md", "b.md"]'}
    )

    assert out == {"payload": {"x": 7}, "paths": ["a.md", "b.md"]}


def test_already_correct_values_untouched() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"path": {"type": "string"}, "limit": {"type": "integer"}},
    }
    args = {"path": "a.md", "limit": 3}
    out = coerce_tool_arguments(schema, args)

    assert out == args
    assert out is not args, "返回新 dict，避免调用方共享可变对象"


def test_extra_keys_kept_and_missing_keys_not_invented() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"path": {"type": "string"}, "limit": {"type": "integer"}},
        "required": ["path", "limit"],
    }
    out = coerce_tool_arguments(schema, {"path": "a.md", "extra": {"k": "v"}})

    assert out == {"path": "a.md", "extra": {"k": "v"}}


def test_invalid_string_is_left_alone() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {"type": "object", "properties": {"limit": {"type": "integer"}}}
    out = coerce_tool_arguments(schema, {"limit": "ten"})

    assert out == {"limit": "ten"}


def test_nullable_integer_from_string() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {
            "timeout": {"anyOf": [{"type": "integer"}, {"type": "null"}]},
        },
    }
    out = coerce_tool_arguments(schema, {"timeout": "30"})

    assert out == {"timeout": 30}


def test_number_to_string_for_string_field() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {"type": "object", "properties": {"id": {"type": "string"}}}
    out = coerce_tool_arguments(schema, {"id": 10086})

    assert out == {"id": "10086"}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
