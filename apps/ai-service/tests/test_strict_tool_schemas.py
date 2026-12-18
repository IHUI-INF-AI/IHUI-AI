# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""strict 工具面（B04，2026-12-07）。

三件事必须一起成立，缺一条就是「造好没装车」：

1. 注册表侧：每枚工具的 input_schema 都是 strict 合规形态（required 覆盖全部属性、
   additionalProperties 为 false、零参工具的 required 为空）。
2. 出口侧：`_drop_null_arguments` 把 strict 面允许的 null 摘掉，handler 读到的仍是
   「键不存在」，`.get(k, default)` 的默认值语义一点不变。
3. 请求侧：支持 strict 的 provider 在 tools[].function 上真的带上 `strict: true`。
"""

from __future__ import annotations

import os

import pytest

from app.providers.openai_provider import OpenAIProvider, _with_strict
from app.services.mcp_server import (
    _drop_null_arguments,
    _strictify_input_schemas,
    mcp_server,
)


def _is_strict_compliant(schema: dict) -> bool:
    props = schema.get("properties") or {}
    required = set(schema.get("required") or [])
    if schema.get("additionalProperties") is not False:
        return False
    if not props:
        return not required
    return required == set(props)


def test_全量工具都是_strict_合规形态() -> None:
    tools = mcp_server.list_tools()
    assert tools, "工具表为空，判据不成立"
    bad = [tool.name for tool in tools if not _is_strict_compliant(tool.input_schema or {})]
    assert bad == [], f"strict 不合规 {len(bad)} 枚: {bad[:10]}"


def test_可选参数改成可空而必填保持原类型() -> None:
    raw = {
        "type": "object",
        "properties": {
            "path": {"type": "string", "description": "路径"},
            "limit": {"type": "integer", "default": 20, "description": "条数"},
        },
        "required": ["path"],
        "additionalProperties": False,
    }
    from app.services.mcp_server import MCPTool

    out = _strictify_input_schemas([MCPTool(name="t", description="d", input_schema=raw)])[0]
    schema = out.input_schema
    assert schema["required"] == ["path", "limit"], "required 没补齐到全部属性"
    assert schema["properties"]["path"]["type"] == "string", "必填参数不该被改成可空"
    assert schema["properties"]["limit"]["type"] == ["integer", "null"], "可选参数应为可空"
    assert "20" in schema["properties"]["limit"]["description"], "默认值没写进描述"
    assert "default" not in schema["properties"]["limit"], "默认值应已从属性里摘走"


def test_枚举型可选参数把_null_并进枚举() -> None:
    raw = {
        "type": "object",
        "properties": {"mode": {"type": "string", "enum": ["a", "b"]}},
        "required": [],
        "additionalProperties": False,
    }
    from app.services.mcp_server import MCPTool

    out = _strictify_input_schemas([MCPTool(name="t2", description="d", input_schema=raw)])[0]
    prop = out.input_schema["properties"]["mode"]
    assert None in prop["enum"], "可空枚举必须把 null 并进 enum"
    assert prop["type"] == ["string", "null"]


def test_零参工具保持零参且合规() -> None:
    from app.services.mcp_server import MCPTool

    raw = {"type": "object", "properties": {}, "additionalProperties": False}
    out = _strictify_input_schemas([MCPTool(name="t3", description="d", input_schema=raw)])[0]
    assert out.input_schema["properties"] == {}
    assert out.input_schema.get("required") in (None, [])
    assert _is_strict_compliant(out.input_schema)


def test_出口摘掉顶层_null_但保留嵌套_null() -> None:
    args = {"a": None, "b": 1, "env": {"KEY": None, "OTHER": "v"}}
    out = _drop_null_arguments(args)
    assert "a" not in out, "顶层 null 必须摘掉（否则 .get(k, default) 拿到 None）"
    assert out["b"] == 1
    assert out["env"] == {"KEY": None, "OTHER": "v"}, "嵌套 null 是数据本身，不许动"


def test_无_null_时原样返回且不复制() -> None:
    args = {"a": 1, "b": 2}
    assert _drop_null_arguments(args) is args, "没有 null 时应原样返回，避免无谓复制"


def test_请求侧_给_function_打上_strict() -> None:
    tools = [
        {"type": "function", "function": {"name": "x", "parameters": {"type": "object"}}},
        {"type": "function", "function": {"name": "y", "strict": True, "parameters": {}}},
    ]
    out = _with_strict(tools)
    assert out[0]["function"]["strict"] is True
    assert out[1]["function"]["strict"] is True
    assert out[1] is tools[1], "已带 strict 的应原样返回，不重复打"


def test_strict_开关环境变量优先于_provider_能力() -> None:
    provider = OpenAIProvider(api_key="test")
    old = os.environ.pop("IHUI_TOOL_STRICT", None)
    try:
        assert provider._tool_strict_enabled() is True, "OpenAIProvider 默认应开"
        os.environ["IHUI_TOOL_STRICT"] = "0"
        assert provider._tool_strict_enabled() is False, "环境变量 0 应强关"
        os.environ["IHUI_TOOL_STRICT"] = "1"
        assert provider._tool_strict_enabled() is True
    finally:
        os.environ.pop("IHUI_TOOL_STRICT", None)
        if old is not None:
            os.environ["IHUI_TOOL_STRICT"] = old


@pytest.mark.parametrize(
    "schema",
    [
        {"type": "object", "properties": {}, "additionalProperties": False},
        {"type": "object", "properties": {"a": {"type": "string"}}, "required": [], "additionalProperties": True},
    ],
)
def test_判据本身能识别不合规形态(schema: dict) -> None:
    assert _is_strict_compliant(schema) is (schema.get("additionalProperties") is False)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
