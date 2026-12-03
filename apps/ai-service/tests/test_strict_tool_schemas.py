# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""W3-1 strict 工具面判据：全量真实 schema 可转换、开关关闭零差异、null 收敛闭环。"""

from __future__ import annotations

import copy

import pytest

from app.providers.openai_provider import OpenAIProvider
from app.services import mcp_server
from app.services.tool_schema_adapter import (
    is_strict_schema,
    strip_null_args,
    to_strict_schema,
    to_strict_tools,
)


def _sample_schema() -> dict:
    return {
        "type": "object",
        "properties": {
            "query": {"type": "string", "description": "检索词"},
            "limit": {"type": "integer", "minimum": 1, "default": 5},
            "filter": {
                "type": "object",
                "properties": {
                    "lang": {"type": "string"},
                    "since": {"type": "string", "description": "起始日期"},
                },
                "required": ["lang"],
            },
        },
        "required": ["query", "filter"],
    }


def test_all_real_tool_schemas_convert_to_strict():
    tools = mcp_server.mcp_server.list_tools()
    assert len(tools) >= 150, f"工具数异常: {len(tools)}"
    for tool in tools:
        strict = to_strict_schema(tool.input_schema)
        assert is_strict_schema(strict), f"{tool.name} 未通过 strict 判据: {strict}"
        properties = strict.get("properties")
        if isinstance(properties, dict) and properties:
            assert set(strict["required"]) == set(properties), tool.name
            assert strict["additionalProperties"] is False, tool.name


def test_optional_becomes_nullable_and_description_kept():
    strict = to_strict_schema(_sample_schema())
    assert set(strict["required"]) == {"query", "limit", "filter"}
    assert strict["properties"]["query"]["type"] == "string"
    limit = strict["properties"]["limit"]
    assert any(branch.get("type") == "null" for branch in limit["anyOf"])
    nested = strict["properties"]["filter"]["properties"]
    assert set(strict["properties"]["filter"]["required"]) == {"lang", "since"}
    assert any(branch.get("type") == "null" for branch in nested["since"]["anyOf"])
    assert nested["since"]["description"] == "起始日期", "可选参数的说明必须提到 anyOf 外层"
    assert limit["anyOf"][0]["minimum"] == 1, "校验类关键字应在转换里保留（只是不参与上游 strict）"
    assert "default" not in strict["properties"]["limit"], "default 必须剥掉"


def test_strict_conversion_is_idempotent():
    once = to_strict_schema(_sample_schema())
    twice = to_strict_schema(copy.deepcopy(once))
    assert twice == once


def test_to_strict_tools_marks_flag_and_does_not_mutate_input():
    tools = [
        {
            "type": "function",
            "function": {
                "name": "demo",
                "description": "demo",
                "parameters": _sample_schema(),
            },
        }
    ]
    snapshot = copy.deepcopy(tools)
    converted = to_strict_tools(tools)
    assert tools == snapshot, "入参被修改"
    assert converted[0]["function"]["strict"] is True
    assert set(converted[0]["function"]["parameters"]["required"]) == {"query", "limit", "filter"}


def test_strip_null_args_schema_aware():
    schema = {
        "type": "object",
        "properties": {
            "query": {"type": "string"},
            "note": {"anyOf": [{"type": "string"}, {"type": "null"}], "description": "可空备注"},
            "extra": {
                "type": "object",
                "properties": {"flag": {"type": "boolean"}},
                "required": ["flag"],
            },
        },
        "required": ["query"],
    }
    cleaned = strip_null_args(
        {"query": "x", "note": None, "extra": {"flag": None}, "unknown": None},
        schema,
    )
    assert cleaned == {"query": "x", "note": None, "extra": {}}


def test_strip_null_args_without_schema_is_top_level_only():
    assert strip_null_args({"a": None, "nested": {"b": None}}) == {"nested": {"b": None}}


def test_openai_payload_strict_off_is_passthrough(monkeypatch):
    monkeypatch.delenv("IHUI_STRICT_TOOLS", raising=False)
    tools = [{"type": "function", "function": {"name": "demo", "parameters": _sample_schema()}}]
    payload = OpenAIProvider(api_key="test")._build_payload(
        [{"role": "user", "content": "hi"}], "gpt-4o", tools=tools, stream=False
    )
    assert payload["tools"] == tools
    assert "strict" not in payload["tools"][0]["function"]


def test_openai_payload_strict_on_converts(monkeypatch):
    monkeypatch.setenv("IHUI_STRICT_TOOLS", "1")
    tools = [{"type": "function", "function": {"name": "demo", "parameters": _sample_schema()}}]
    payload = OpenAIProvider(api_key="test")._build_payload(
        [{"role": "user", "content": "hi"}], "gpt-4o", tools=tools, stream=False
    )
    function = payload["tools"][0]["function"]
    assert function["strict"] is True
    assert set(function["parameters"]["required"]) == {"query", "limit", "filter"}


@pytest.mark.asyncio
async def test_call_tool_strips_null_before_handler(monkeypatch):
    monkeypatch.setenv("IHUI_STRICT_TOOLS", "1")
    seen: dict = {}

    async def handler(arguments):
        seen.update(arguments)
        return {"ok": True}

    probe = mcp_server.MCPTool(
        name="__strict_probe__",
        description="strict 收敛探针",
        input_schema={
            "type": "object",
            "properties": {
                "query": {"type": "string"},
                "note": {"type": "string"},
            },
            "required": ["query"],
        },
    )
    mcp_server._TOOLS.append(probe)
    mcp_server._TOOL_HANDLERS[probe.name] = handler
    try:
        result = await mcp_server.mcp_server.call_tool(
            probe.name, {"query": "x", "note": None, "unused": None}
        )
        # 验收：可选参数完全不传也必须成功（不因 strict 的 required 化被挡）
        result_without_optional = await mcp_server.mcp_server.call_tool(
            probe.name, {"query": "y"}
        )
    finally:
        mcp_server._TOOLS.remove(probe)
        mcp_server._TOOL_HANDLERS.pop(probe.name, None)

    assert result["ok"] is True
    assert result_without_optional["ok"] is True
    assert seen["query"] == "y"
    assert "note" not in seen, "可空字段被误删"
    assert "unused" not in seen, "非 schema 字段的 null 应被收敛掉"


@pytest.mark.asyncio
async def test_call_tool_keeps_null_when_switch_off(monkeypatch):
    """开关关闭路径必须逐字不变：null 原样进 handler。"""
    monkeypatch.delenv("IHUI_STRICT_TOOLS", raising=False)
    seen: dict = {}

    async def handler(arguments):
        seen.update(arguments)
        return {"ok": True}

    probe = mcp_server.MCPTool(
        name="__strict_probe_off__",
        description="strict 关闭探针",
        input_schema={
            "type": "object",
            "properties": {"query": {"type": "string"}, "note": {"type": "string"}},
            "required": ["query"],
        },
    )
    mcp_server._TOOLS.append(probe)
    mcp_server._TOOL_HANDLERS[probe.name] = handler
    try:
        result = await mcp_server.mcp_server.call_tool(
            probe.name, {"query": "x", "note": None}
        )
    finally:
        mcp_server._TOOLS.remove(probe)
        mcp_server._TOOL_HANDLERS.pop(probe.name, None)

    assert result["ok"] is True
    assert seen["note"] is None, "关闭开关时不得收敛 null"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
