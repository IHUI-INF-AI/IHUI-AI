# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""doubao_web 文本工具协议桥的解析单测（2026-11-30）。"""

from __future__ import annotations

import json

from app.core.llm_gateway import (
    _build_text_tool_protocol,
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


def test_bare_tool_call_with_open_close_labels_and_yaml_without_colons_is_parsed() -> None:
    """2026-11-30 深度内测：豆包会输出裸 TOOL_CALL + 无代码块 + 无冒号 YAML。

    这种块若不解析，会把工具调用原文当成最终答复返回给用户。这里钉住
    「name 空格值 + arguments 换行 + JSON」这一实际形态。
    """
    text = (
        "TOOL_CALL\n"
        "name master_memory\n"
        "arguments\n"
        "{\n"
        '  "action": "memory_search",\n'
        '  "scope": "user",\n'
        '  "query": "豆包链路"\n'
        "}\n"
        "TOOL_CALL"
    )
    cleaned, calls = _parse_text_tool_calls(text, {"master_memory"})
    assert cleaned == ""
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "master_memory"
    assert json.loads(calls[0]["function"]["arguments"]) == {
        "action": "memory_search",
        "scope": "user",
        "query": "豆包链路",
    }


def test_bare_tool_call_with_yaml_arguments_without_braces_is_parsed() -> None:
    """2026-11-30 复测：豆包把 arguments 写成纯 YAML 映射，没有 JSON 花括号。"""
    text = (
        "TOOL_CALL\n"
        "name: master_memory\n"
        "arguments:\n"
        "  action: memory_search\n"
        "  scope: user\n"
        "  query: 豆包链路\n"
        "TOOL_CALL"
    )
    cleaned, calls = _parse_text_tool_calls(text, {"master_memory"})
    assert cleaned == ""
    assert calls[0]["function"]["name"] == "master_memory"
    assert json.loads(calls[0]["function"]["arguments"]) == {
        "action": "memory_search",
        "scope": "user",
        "query": "豆包链路",
    }


def test_bare_tool_call_with_colons_is_parsed() -> None:
    text = (
        "TOOL_CALL\n"
        "name: agent_registry\n"
        'arguments: {"action": "list", "limit": 20}\n'
        "TOOL_CALL"
    )
    cleaned, calls = _parse_text_tool_calls(text, ALLOWED)
    assert cleaned == ""
    assert calls[0]["function"]["name"] == "agent_registry"
    assert json.loads(calls[0]["function"]["arguments"]) == {"action": "list", "limit": 20}


def test_bare_tool_call_preserves_text_before_and_after() -> None:
    text = (
        "先查一下。\n"
        "TOOL_CALL\n"
        "name agent_registry\n"
        "arguments\n"
        '{"action": "list"}\n'
        "TOOL_CALL\n"
        "查完再答。"
    )
    cleaned, calls = _parse_text_tool_calls(text, ALLOWED)
    assert "TOOL_CALL" not in cleaned
    assert "先查一下。" in cleaned
    assert "查完再答。" in cleaned
    assert calls[0]["function"]["name"] == "agent_registry"


def test_unlabelled_fence_with_yaml_is_parsed_only_for_known_tools() -> None:
    text = "```\nname: create_artifact\narguments: {\"kind\":\"doc\"}\n```"
    cleaned, calls = _parse_text_tool_calls(text, ALLOWED)
    assert cleaned == ""
    assert calls[0]["function"]["name"] == "create_artifact"

    plain = "```\nname: rm_rf\narguments: {}\n```"
    cleaned, calls = _parse_text_tool_calls(plain, ALLOWED)
    assert calls == []
    assert "rm_rf" in cleaned


def test_memory_search_tool_result_gets_human_readable_summary() -> None:
    payload = {
        "ok": True,
        "action": "memory_search",
        "data": {
            "items": [
                {
                    "entry": {"content": "总管内测：两步记忆链可用"},
                    "score": 0.5164,
                }
            ]
        },
    }
    converted = _text_tool_messages(
        [
            {"role": "system", "content": "你是总管"},
            {
                "role": "tool",
                "tool_call_id": "call_1",
                "name": "master_memory",
                "content": json.dumps(payload, ensure_ascii=False),
            },
        ],
        [{"type": "function", "function": {"name": "master_memory", "parameters": {"type": "object"}}}],
    )
    assert "摘要：ok=true，action=memory_search，items=1" in converted[1]["content"]
    assert "1.总管内测：两步记忆链可用，score=0.5164" in converted[1]["content"]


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


def test_text_protocol_skips_host_helper_tools() -> None:
    protocol = _build_text_tool_protocol(
        [
            {
                "type": "function",
                "function": {"name": "read_file", "parameters": {"type": "object"}},
            },
            {
                "type": "function",
                "function": {"name": "write_file", "parameters": {"type": "object"}},
            },
            {
                "type": "function",
                "function": {"name": "get_tool_schema", "parameters": {"type": "object"}},
            },
            {
                "type": "function",
                "function": {"name": "read_tool_output", "parameters": {"type": "object"}},
            },
            {
                "type": "function",
                "function": {"name": "get_context_remaining", "parameters": {"type": "object"}},
            },
        ]
    )
    assert '"name":"read_file"' in protocol
    assert '"name":"write_file"' in protocol
    assert '"name":"get_tool_schema"' not in protocol
    assert '"name":"read_tool_output"' not in protocol
    assert '"name":"get_context_remaining"' not in protocol
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
