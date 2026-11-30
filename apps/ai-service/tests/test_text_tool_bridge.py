"""doubao_web 文本工具协议桥的解析单测（2026-11-30）。"""

from __future__ import annotations

import json

from app.core.llm_gateway import (
    _parse_text_tool_calls,
    _text_tool_messages,
)

ALLOWED = {"agent_registry", "create_artifact"}


def test_marker_block_parsed_and_stripped() -> None:
    text = (
        "我先查一下。\n"
        "[[TOOL_CALL]]"
        '{"name":"agent_registry","arguments":{"action":"list"}}'
        "[[/TOOL_CALL]]"
    )
    cleaned, calls = _parse_text_tool_calls(text, ALLOWED)
    assert cleaned == "我先查一下。"
    assert len(calls) == 1
    assert calls[0]["type"] == "function"
    assert calls[0]["function"]["name"] == "agent_registry"
    assert json.loads(calls[0]["function"]["arguments"]) == {"action": "list"}


def test_fenced_and_raw_json_are_supported() -> None:
    fenced = '```tool_call\n{"name":"create_artifact","arguments":{"kind":"doc"}}\n```'
    cleaned, calls = _parse_text_tool_calls(fenced, ALLOWED)
    assert cleaned == ""
    assert calls[0]["function"]["name"] == "create_artifact"

    raw = '{"name":"agent_registry","arguments":{"action":"list"}}'
    cleaned, calls = _parse_text_tool_calls(raw, ALLOWED)
    assert cleaned == ""
    assert calls[0]["function"]["name"] == "agent_registry"


def test_unknown_tool_and_plain_answer_are_ignored() -> None:
    cleaned, calls = _parse_text_tool_calls(
        '[[TOOL_CALL]]{"name":"rm_rf","arguments":{}}[[/TOOL_CALL]]',
        ALLOWED,
    )
    assert calls == []
    assert "rm_rf" in cleaned

    plain, calls = _parse_text_tool_calls("正常回答，不需要工具。", ALLOWED)
    assert plain == "正常回答，不需要工具。"
    assert calls == []


def test_tool_call_label_with_fenced_yaml_is_parsed() -> None:
    text = (
        "TOOL_CALL\n"
        "```\n"
        "name: agent_registry\n"
        'arguments: {"action": "list", "limit": 20}\n'
        "```\n"
    )
    cleaned, calls = _parse_text_tool_calls(text, ALLOWED)
    assert cleaned == ""
    assert calls[0]["function"]["name"] == "agent_registry"
    assert json.loads(calls[0]["function"]["arguments"]) == {"action": "list", "limit": 20}


def test_unlabelled_fence_with_yaml_is_parsed_only_for_known_tools() -> None:
    text = "```\nname: create_artifact\narguments: {\"kind\":\"doc\"}\n```"
    cleaned, calls = _parse_text_tool_calls(text, ALLOWED)
    assert cleaned == ""
    assert calls[0]["function"]["name"] == "create_artifact"

    plain = "```\nname: rm_rf\narguments: {}\n```"
    cleaned, calls = _parse_text_tool_calls(plain, ALLOWED)
    assert calls == []
    assert "rm_rf" in cleaned


def test_native_tool_messages_are_converted_for_text_protocol() -> None:
    messages = [
        {"role": "system", "content": "你是总管"},
        {
            "role": "assistant",
            "content": "",
            "tool_calls": [
                {
                    "id": "call_1",
                    "type": "function",
                    "function": {"name": "agent_registry", "arguments": "{}"},
                }
            ],
        },
        {"role": "tool", "tool_call_id": "call_1", "name": "agent_registry", "content": '{"ok":true}'},
    ]
    converted = _text_tool_messages(
        messages,
        [{"type": "function", "function": {"name": "agent_registry", "parameters": {"type": "object"}}}],
    )
    assert "工具调用协议" in converted[0]["content"]
    assert converted[1]["content"] == "[已发起工具调用：agent_registry]"
    assert converted[2]["role"] == "user"
    assert converted[2]["content"].startswith("[工具结果：agent_registry]")
