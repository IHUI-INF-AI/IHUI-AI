# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具入参保守类型纠偏用例（2026-12-03）。

只纠正可无歧义转换的类型，不补必填键、不删多余键、不猜枚举。
"""

from __future__ import annotations


def test_nested_numeric_matrix_cast_when_schema_simplifies_inner_type() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {
            "vertices": {"type": "array", "items": {"type": "float"}},
            "pivot": {"type": "array", "items": {"type": "float"}},
        },
    }
    out = coerce_tool_arguments(
        schema,
        {"vertices": [[10, 15], [20, 25]], "pivot": [12, 17]},
    )

    assert out == {
        "vertices": [[10.0, 15.0], [20.0, 25.0]],
        "pivot": [12.0, 17.0],
    }


def test_nested_numeric_matrix_with_non_numeric_leaf_unchanged() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"vertices": {"type": "array", "items": {"type": "float"}}},
    }
    args = {"vertices": [[10, "bad"], [20, 25]]}
    out = coerce_tool_arguments(schema, args)

    assert out == args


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


def test_single_element_cell_unwrapped_in_matrix() -> None:
    """2026-12-09 立:模型把二维表写深一层,单元格被包成长度 1 的数组。

    实测形态 values=[[["姓名"],["分数"]],[["张三"],[90]]],真实业务里若不拆包,
    写进表格的就是 ['姓名'] 而非 '姓名'(mt-sheet-01 两回合因此判失败)。
    """
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {
            "values": {
                "type": "array",
                "items": {"type": "array", "items": {"type": "string"}},
            }
        },
    }
    out = coerce_tool_arguments(
        schema, {"values": [[["姓名"], ["分数"]], [["张三"], [90]]]}
    )

    assert out == {"values": [["姓名", "分数"], ["张三", "90"]]}


def test_well_formed_matrix_untouched() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {
            "values": {
                "type": "array",
                "items": {"type": "array", "items": {"type": "string"}},
            }
        },
    }
    out = coerce_tool_arguments(schema, {"values": [["姓名", "分数"]]})

    assert out == {"values": [["姓名", "分数"]]}


def test_multi_element_array_is_not_unwrapped() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"tags": {"type": "array", "items": {"type": "string"}}},
    }
    out = coerce_tool_arguments(schema, {"tags": ["a", "b"]})

    assert out == {"tags": ["a", "b"]}


def test_free_matrix_cells_unwrapped_when_no_cell_type_declared() -> None:
    """values 只声明到“每行是数组”、没有单元格类型时,整表再包一层也拆。"""
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"values": {"type": "array", "items": {"type": "array"}}},
    }
    out = coerce_tool_arguments(
        schema, {"values": [[["姓名"], ["分数"]], [["张三"], [90]]]}
    )

    assert out == {"values": [["姓名", "分数"], ["张三", 90]]}


def test_free_matrix_partially_wrapped_left_alone() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"values": {"type": "array", "items": {"type": "array"}}},
    }
    out = coerce_tool_arguments(schema, {"values": [["姓名", ["分数"]]]})

    assert out == {"values": [["姓名", ["分数"]]]}


def test_free_matrix_whole_table_wrapped_once_is_unwrapped() -> None:
    """实测第二形态:整表被多包一层,外层恰 1 个元素且其内全是数组。"""
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"values": {"type": "array", "items": {"type": "array"}}},
    }
    out = coerce_tool_arguments(
        schema, {"values": [[["姓名", "分数"], ["张三", "90"]]]}
    )

    assert out == {"values": [["姓名", "分数"], ["张三", "90"]]}


def test_single_row_matrix_is_not_mistaken_for_wrapped_table() -> None:
    """1 行 2 列的合法表(外层 1 个元素但内层是标量)不得被当成整表包层。"""
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"values": {"type": "array", "items": {"type": "array"}}},
    }
    out = coerce_tool_arguments(schema, {"values": [["姓名", "分数"]]})

    assert out == {"values": [["姓名", "分数"]]}


def test_expression_prefixed_number_stripped() -> None:
    """2026-12-09 立:模型把数值写成 "math:120000",旧实现原样放行污染合同金额。"""
    from app.services.tool_schema import coerce_tool_arguments

    schema = {"type": "object", "properties": {"amount": {"type": "number"}}}
    out = coerce_tool_arguments(schema, {"amount": "math:120000"})

    assert out == {"amount": 120000.0}


def test_time_like_string_not_treated_as_prefixed_number() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {"type": "object", "properties": {"amount": {"type": "number"}}}
    out = coerce_tool_arguments(schema, {"amount": "12:30"})

    assert out == {"amount": "12:30"}


def test_fullwidth_digits_and_punctuation_normalized() -> None:
    """中文输入法把数字抄成全角:１２００００ / １２，０００。"""
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"amount": {"type": "integer"}, "ratio": {"type": "number"}},
    }
    out = coerce_tool_arguments(schema, {"amount": "１２００００", "ratio": "０．５"})

    assert out == {"amount": 120000, "ratio": 0.5}


def test_thousands_separator_numbers() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {"type": "object", "properties": {"amount": {"type": "integer"}}}
    out = coerce_tool_arguments(schema, {"amount": "1,200,000"})

    assert out == {"amount": 1200000}


def test_chinese_boolean_words() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"force": {"type": "boolean"}, "dry_run": {"type": "boolean"}},
    }
    out = coerce_tool_arguments(schema, {"force": "是", "dry_run": "否"})

    assert out == {"force": True, "dry_run": False}


def test_nullish_strings_dropped_when_optional() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"path": {"type": "string"}, "limit": {"type": "integer"}},
        "required": ["path"],
    }
    out = coerce_tool_arguments(schema, {"path": "a.md", "limit": "null"})

    assert out == {"path": "a.md"}


def test_nullish_string_kept_as_none_when_required() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"limit": {"type": "integer"}},
        "required": ["limit"],
    }
    out = coerce_tool_arguments(schema, {"limit": "None"})

    assert out == {"limit": None}


def test_string_field_null_word_not_dropped() -> None:
    """字符串字段上的 "null" 可能是用户真要搜的词,不得当"没填"清掉。"""
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"query": {"type": "string"}, "limit": {"type": "integer"}},
        "required": ["query"],
    }
    out = coerce_tool_arguments(schema, {"query": "null", "limit": "null"})

    assert out == {"query": "null"}


def test_string_field_text_not_rewritten() -> None:
    """字符串字段的正文不许被全角归一或 null 清理改写。"""
    from app.services.tool_schema import coerce_tool_arguments

    schema = {"type": "object", "properties": {"text": {"type": "string"}}}
    out = coerce_tool_arguments(schema, {"text": "１２点开会，null 指针"})

    assert out == {"text": "１２点开会，null 指针"}


async def test_tool_pack_coerces_inner_arguments_before_forwarding(monkeypatch) -> None:
    """总管经 tool_pack 转发时，内层入参也要按目标工具 schema 纠偏。

    此前纠偏只在 AgentLoop 直调工具处发生，工具包里的 arguments 若被弱模型写成
    字符串数字/布尔/JSON，目标 handler 会直接拿到字符串并参数校验失败。
    """
    from app.services import mcp_server as server_mod
    from app.services.mcp_server import MCPTool
    from app.services.master_tools.tool_pack import master_tool_pack

    captured: dict = {}

    async def fake_call_tool(name, arguments, **kwargs):
        captured.update(arguments)
        return {"ok": True}

    schema = {
        "type": "object",
        "properties": {
            "limit": {"anyOf": [{"type": "integer"}, {"type": "null"}]},
            "dryRun": {"type": "boolean"},
            "payload": {
                "type": "object",
                "properties": {"count": {"type": "integer"}},
            },
            "tags": {"type": "array", "items": {"type": "string"}},
        },
    }
    tool = MCPTool(name="__test_inner_coercion__", description="", input_schema=schema)
    monkeypatch.setattr(server_mod, "_TOOLS", [*server_mod._TOOLS, tool])
    monkeypatch.setattr(server_mod.mcp_server, "call_tool", fake_call_tool)

    out = await master_tool_pack.handle(
        {
            "action": "call",
            "pack": "all",
            "tool": tool.name,
            "arguments": {
                "limit": "5",
                "dryRun": "false",
                "payload": '{"count": "7"}',
                "tags": '["a", "b"]',
            },
        },
        user_id="test-user",
        user_role=1,
    )

    assert out.get("ok") is True
    assert captured["limit"] == 5
    assert captured["dryRun"] is False
    assert captured["payload"] == {"count": 7}
    assert captured["tags"] == ["a", "b"]


async def test_subagent_tool_pack_coerces_inner_arguments(monkeypatch) -> None:
    """下属智能体经 subagent_tools 转发时复用同一套内层参数纠偏。"""
    from app.services import mcp_server as server_mod
    from app.services.mcp_server import MCPTool
    from app.services.master_tools import subagent_pack
    from app.services.master_tools.subagent_pack import subagent_tool_pack

    captured: dict = {}

    async def fake_call_tool(name, arguments, **kwargs):
        captured.update(arguments)
        return {"ok": True}

    tool = MCPTool(
        name="__test_subagent_inner_coercion__",
        description="",
        input_schema={
            "type": "object",
            "properties": {"timeout": {"type": "integer"}, "force": {"type": "boolean"}},
        },
    )
    monkeypatch.setattr(server_mod, "_TOOLS", [*server_mod._TOOLS, tool])
    monkeypatch.setattr(subagent_pack, "ALLOWED_TOOLS", subagent_pack.ALLOWED_TOOLS | {tool.name})
    monkeypatch.setattr(server_mod.mcp_server, "call_tool", fake_call_tool)

    out = await subagent_tool_pack.handle(
        {
            "action": "call",
            "tool": tool.name,
            "arguments": {"timeout": "30", "force": "true"},
        },
        user_id="test-user",
        user_role=1,
    )

    assert out.get("ok") is True
    assert captured == {"timeout": 30, "force": True}

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

def test_legacy_schema_type_names_are_coerced() -> None:
    """BFCL 与部分 Python 风格 MCP 工具用 dict/float/tuple/String 等旧式类型名，
    应和标准 JSON Schema 的 object/number/array/string 同等纠偏。"""
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "dict",
        "properties": {
            "interval": {"type": "array", "items": {"type": "float"}},
            "label": {"type": "String"},
            "meta": {
                "type": "dict",
                "properties": {"ratio": {"type": "double"}, "ok": {"type": "Boolean"}},
            },
            "pair": {"type": "tuple", "items": {"type": "float"}},
        },
    }
    out = coerce_tool_arguments(
        schema,
        {
            "interval": [1, 3],
            "label": 123,
            "meta": {"ratio": "0.5", "ok": "true"},
            "pair": [2, 4],
        },
    )

    assert out == {
        "interval": [1.0, 3.0],
        "label": "123",
        "meta": {"ratio": 0.5, "ok": True},
        "pair": [2.0, 4.0],
    }


def test_conversation_normalizes_model_tool_arguments_before_execution_and_trace() -> None:
    """2026-12-28：模型把 agent_ops.run_summary 的 days 传成字符串 "30"，执行前统一纠偏。"""
    from app.services.conversation import _coerce_model_tool_arguments

    tools = [
        {
            "type": "function",
            "function": {
                "name": "agent_ops",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "action": {"type": "string"},
                        "days": {"type": "integer"},
                        "currentSession": {"type": "boolean"},
                    },
                },
            },
        }
    ]
    out = _coerce_model_tool_arguments(
        "agent_ops",
        {"action": "run_summary", "days": "30", "currentSession": "true"},
        tools,
    )

    assert out == {"action": "run_summary", "days": 30, "currentSession": True}


def test_conversation_keeps_unknown_tool_arguments_as_is() -> None:
    from app.services.conversation import _coerce_model_tool_arguments

    args = {"days": "30"}
    assert _coerce_model_tool_arguments("unknown_tool", args, []) is args


def test_conversation_normalizes_against_original_schema_when_prompt_schema_is_compacted() -> None:
    """总管工具面会瘦身掉 days 的 type；纠偏仍要按 mcp_server 原始 schema 还原成整数。"""
    from app.services.conversation import _coerce_model_tool_arguments

    compact_tools = [
        {
            "type": "function",
            "function": {
                "name": "agent_ops",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "action": {"type": "string", "enum": ["run_summary"]},
                        "days": {},
                    },
                },
            },
        }
    ]
    out = _coerce_model_tool_arguments(
        "agent_ops",
        {"action": "run_summary", "days": "30"},
        compact_tools,
    )

    assert out == {"action": "run_summary", "days": 30}

import pytest


def test_explicit_artifact_kind_only_matches_standalone_kind_tokens() -> None:
    from app.services.conversation import _explicit_artifact_kind_from_prompt

    assert (
        _explicit_artifact_kind_from_prompt("先搜表格工具，再整理成一份 doc 文档")
        == "doc"
    )
    assert (
        _explicit_artifact_kind_from_prompt("请用 sheet 交付物做一份预算表") == "sheet"
    )
    assert (
        _explicit_artifact_kind_from_prompt("请用 html_report 交付物写调研")
        == "html_report"
    )
    assert _explicit_artifact_kind_from_prompt("帮我看看这个文档") is None
    assert _explicit_artifact_kind_from_prompt("document_tables 是干嘛的") is None


@pytest.mark.asyncio
async def test_create_artifact_kind_mismatch_is_blocked_before_write() -> None:
    from app.services.conversation import _execute_tool_call_for_turn

    result, duration_ms = await _execute_tool_call_for_turn(
        "create_artifact",
        {
            "kind": "sheet",
            "title": "表格工具清单",
            "content": '{"columns":["a"],"rows":[["b"]]}',
        },
        user_input="先搜表格工具，再整理成一份 doc 文档，标题「表格工具清单」",
    )

    assert result["ok"] is False
    assert result["errorCode"] == "KIND_MISMATCH"
    assert "kind=doc" in result["message"]
    assert duration_ms == 0.0


def test_master_prompt_deliverable_detection_rejects_readonly_queries() -> None:
    from app.api.v1 import master_chat

    assert not master_chat._master_prompt_requests_deliverable(
        "请实际调用工具包查看总管可用的工具分类，重点整理和文档、表格、文件、搜索相关的工具有哪些，"
        "告诉我工具包名称、每类大概多少个工具，并列出至少 5 个具体工具名。"
    )
    assert not master_chat._master_prompt_requests_deliverable(
        "帮我看一下 create_artifact 这个工具的参数结构是怎么定义的，只查不调。"
    )
    assert not master_chat._master_prompt_requests_deliverable(
        "先查一下 create_artifact 这个工具的参数结构，我要看看 sheet 类型怎么给。"
    )
    assert master_chat._master_prompt_requests_deliverable(
        "请用 sheet 交付物做一份办公用品采购清单，标题「办公用品采购清单」。"
    )
    assert master_chat._master_prompt_requests_deliverable(
        "帮我写一份培训方案，标题「新人培训方案」。"
    )


def test_master_data_has_created_artifact_requires_artifact_id() -> None:
    from app.api.v1 import master_chat

    assert not master_chat._master_data_has_created_artifact(
        {
            "tool_calls": [
                {"tool": "create_artifact", "ok": True, "result": {"ok": True}}
            ]
        }
    )
    assert master_chat._master_data_has_created_artifact(
        {
            "tool_calls": [
                {
                    "tool": "create_artifact",
                    "ok": True,
                    "result": {"ok": True, "artifact": {"id": "artifact-1"}},
                }
            ]
        }
    )


@pytest.mark.asyncio
async def test_master_deliverable_recovery_passes_original_prompt_as_kind_guard(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.api.v1 import master_chat

    captured: dict[str, object] = {}

    async def fake_call_master_once(**kwargs: object) -> dict[str, object]:
        captured.update(kwargs)
        return {
            "tool_calls": [
                {
                    "tool": "create_artifact",
                    "ok": True,
                    "result": {"ok": True, "artifact": {"id": "artifact-1"}},
                }
            ],
            "final_response": "已生成办公用品采购清单。",
        }

    monkeypatch.setattr(master_chat, "_call_master_once", fake_call_master_once)
    prompt = "请用 sheet 交付物做一份办公用品采购清单，标题「办公用品采购清单」。"
    data: dict[str, object] = {"tool_calls": []}

    summary = await master_chat._recover_master_deliverable_if_needed(
        data,
        user_id="u1",
        prompt=prompt,
        system_prompt="",
        user_role=0,
        log_tag="test",
        model="m",
        timeout_s=10,
    )

    assert summary == "已生成办公用品采购清单。"
    assert captured["kind_guard_prompt"] == prompt
    assert captured["allowed_tools"] == ["create_artifact"]
    assert len(data["tool_calls"]) == 1
