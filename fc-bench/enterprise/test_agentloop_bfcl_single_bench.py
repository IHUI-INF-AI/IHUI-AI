"""BFCL v4 单轮脚本 Java/JS 字面量适配的离线测试(不连模型、不连网)。"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[1] / "apps" / "ai-service"))

if not (HERE.parent / ".deps" / "bfcl_eval").exists():
    pytest.skip("缺少 fc-bench/.deps/bfcl_eval", allow_module_level=True)

import agentloop_bfcl_single_bench as sb  # noqa: E402


def test_java_numeric_strings_are_restored_to_literals():
    assert sb._java_literal("50", {"type": "integer"}) == "50"
    assert sb._java_literal("50", {"type": "long"}) == "50L"
    assert sb._java_literal("2.5", {"type": "float"}) == "2.5f"
    assert sb._java_literal("2.5", {"type": "double"}) == "2.5"
    assert sb._java_literal(50, {"type": "integer"}) == "50"


def test_js_numeric_strings_are_restored_to_number_literals():
    assert sb._js_literal("50", {"type": "integer"}) == "50"
    assert sb._js_literal("2.5", {"type": "float"}) == "2.5"
    assert sb._js_literal("true", {"type": "boolean"}) == "true"
    assert sb._js_literal("false", {"type": "boolean"}) == "false"
    assert sb._js_literal("responseData", {"type": "dict"}) == "responseData"
    assert sb._js_literal({"a": 1}, {"type": "dict"}) == '{"a": 1}'


def test_agentloop_bfcl_single_prompt_profiles_are_additive():
    assert sb.PROMPT_PROFILES["contract"] == sb.SINGLE_TOOL_USE_SYSTEM_PROMPT
    assert sb.PROMPT_PROFILES["strict"] == sb.STRICT_TOOL_USE_SYSTEM_PROMPT
    assert sb.STRICT_TOOL_USE_SYSTEM_PROMPT.startswith(sb.SINGLE_TOOL_USE_SYSTEM_PROMPT)
    for marker in ("Relevance:", "Coverage:", "Parallel matching:", "Literal schema values:"):
        assert marker in sb.STRICT_TOOL_USE_SYSTEM_PROMPT


def test_non_numeric_strings_stay_unchanged_and_adapt_preserves_values():
    assert sb._java_literal("not-a-number", {"type": "integer"}) == "not-a-number"
    calls = [
        {
            "SQLCompletionAnalyzer.makeProposalsFromObject": {
                "object": "Customers",
                "useShortName": True,
                "limit": "50",
            }
        }
    ]
    functions = [
        {
            "name": "SQLCompletionAnalyzer.makeProposalsFromObject",
            "parameters": {
                "type": "object",
                "properties": {
                    "object": {"type": "string"},
                    "useShortName": {"type": "boolean"},
                    "limit": {"type": "integer"},
                },
            },
        }
    ]
    adapted = sb._adapt_calls_for_checker("simple_java", functions, calls)
    assert adapted == [
        {
            "SQLCompletionAnalyzer.makeProposalsFromObject": {
                "object": "Customers",
                "useShortName": "true",
                "limit": "50",
            }
        }
    ]

def test_production_arg_coercion_is_reused_before_scoring():
    item = {
        "function": [
            {
                "name": "calc",
                "parameters": {
                    "type": "dict",
                    "properties": {
                        "interval": {"type": "array", "items": {"type": "float"}}
                    },
                },
            }
        ]
    }
    out = sb._coerce_calls_for_scoring(item, [{"calc": {"interval": [1, 3]}}])
    assert out == [{"calc": {"interval": [1.0, 3.0]}}]
