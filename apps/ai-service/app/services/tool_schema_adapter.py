# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Anthropic 原生 tools 格式适配层(纯函数,无 I/O)。

CLI 侧 function calling 下发的 tools schema 是 OpenAI 格式:
    [{type: "function", function: {name, description, parameters: {...}}}]

Anthropic Messages API 需要的 tools 格式:
    [{name, description, input_schema: {...}}]

响应侧 Anthropic 的工具调用是 content block:
    {type: "tool_use", id, name, input}

OpenAI 风格是 tool_calls:
    [{id, type: "function", function: {name, arguments: "<json str>"}}]

本模块提供双向纯函数转换,供 AnthropicProvider 请求组装 / 响应解析复用,
SSE 层统一以 OpenAI 风格 tool-call 事件下发。
"""

from __future__ import annotations

import copy
import json
from typing import Any

# Anthropic 模型前缀(与 llm_gateway._PREFIX_TO_PROVIDER_CODE 的
# "anthropic/" / "claude-" / "claude" 映射保持一致)
_ANTHROPIC_MODEL_PREFIXES = ("claude-", "anthropic/")


def is_anthropic_model(model: str | None, provider_code: str | None = None) -> bool:
    """判定目标模型/provider 是否为 Anthropic(claude 系列)。

    Args:
        model: 模型名(可含厂商前缀,如 anthropic/claude-3-5-sonnet)。
        provider_code: 可选的 provider 编码(ai_model_config.provider_code),
            显式传入 "anthropic" 时直接判定为 True(优先于模型名启发)。

    Returns:
        True 表示走 Anthropic 原生 tools 适配路径。
    """
    if provider_code and provider_code.lower() == "anthropic":
        return True
    m = (model or "").lower().strip()
    if not m:
        return False
    if m.startswith(_ANTHROPIC_MODEL_PREFIXES):
        return True
    # 无前缀裸模型名(如 claude-3-5-sonnet-20241022),claude 后必须紧跟
    # "-" 或结尾,避免误匹配 claudette-x 之类
    if m.startswith("claude"):
        rest = m[len("claude"):]
        return rest == "" or rest[0] in "-/._0123456789"
    return False


def openai_tools_to_anthropic(
    tools: list[dict[str, Any]] | None,
) -> list[dict[str, Any]] | None:
    """OpenAI function calling tools → Anthropic tools(input_schema 格式)。

    - function 类型:{type, function:{name, description, parameters}} →
      {name, description, input_schema};input_schema 深拷贝自 parameters,
      递归保留全部嵌套字段(properties/required/items/anyOf/$defs 等)。
    - 非 function 类型(如 Anthropic 原生 computer use block)深拷贝透传。
    - 深拷贝语义:返回结果与入参不共享任何引用,调用方修改互不影响。

    Args:
        tools: OpenAI 格式 tools 列表,None 或空列表返回 None(无工具可传)。

    Returns:
        Anthropic 格式 tools 列表,或 None。
    """
    if not tools:
        return None
    converted: list[dict[str, Any]] = []
    for t in tools:
        if not isinstance(t, dict):
            continue
        fn = t.get("function")
        if t.get("type") == "function" and isinstance(fn, dict):
            converted.append({
                "name": fn.get("name"),
                "description": fn.get("description", ""),
                "input_schema": copy.deepcopy(
                    fn.get("parameters", {"type": "object", "properties": {}})
                ),
            })
        else:
            converted.append(copy.deepcopy(t))
    return converted


def anthropic_tool_choice_from_openai(
    tool_choice: Any,
) -> dict[str, Any] | str | None:
    """OpenAI tool_choice → Anthropic tool_choice 格式。

    Anthropic API 要求对象形态;OpenAI 允许字符串或对象,转换规则:
    - "auto"       → {"type": "auto"}
    - "none"       → None(Anthropic 无 none,直接不带 tool_choice 即默认不强制)
    - "required"   → {"type": "any"}
    - {"type": "function", "function": {"name": X}} → {"type": "tool", "name": X}
    - 已是 Anthropic 形态的 dict({"type": "auto"/"any"/"tool"}) → 深拷贝透传
    - 其他非法值 → None(不带,交给 API 默认行为)

    Returns:
        Anthropic 格式的 tool_choice dict,或 None。
    """
    if tool_choice is None:
        return None
    if isinstance(tool_choice, str):
        s = tool_choice.strip().lower()
        if s == "auto":
            return {"type": "auto"}
        if s == "required":
            return {"type": "any"}
        # "none" 与无法识别的字符串 → 不带 tool_choice
        return None
    if isinstance(tool_choice, dict):
        t = tool_choice.get("type")
        if t in ("auto", "any", "tool"):
            return copy.deepcopy(tool_choice)
        if t == "function":
            fn = tool_choice.get("function")
            if isinstance(fn, dict) and fn.get("name"):
                return {"type": "tool", "name": fn.get("name")}
        if "name" in tool_choice:
            # 已是 {type: "tool", name} 缺 type 等残缺形态,补全
            return {"type": "tool", "name": tool_choice.get("name")}
    return None


def anthropic_response_to_openai(
    response: dict[str, Any] | list[dict[str, Any]] | None,
) -> list[dict[str, Any]]:
    """Anthropic 响应中的 tool_use content block → OpenAI tool_calls 形态。

    支持三种输入:
    - 完整 Messages API 响应 dict:{"content": [{type: "tool_use", ...}, ...]}
    - content blocks 列表:[{type: "tool_use", id, name, input}, ...]
    - 单个 tool_use block dict:{type: "tool_use", id, name, input}

    转换规则(OpenAI tool_calls 形态,供 SSE 层统一以 OpenAI 风格
    tool-call 事件下发):
    - id: 透传 block.id(缺失时空串)
    - type: "function"
    - function.name: 透传 block.name
    - function.arguments: json.dumps(block.input)(ensure_ascii=False)

    Args:
        response: Anthropic 响应 dict / content blocks 列表 / 单个 tool_use block。

    Returns:
        OpenAI 风格 tool_calls 列表(无 tool_use 时为空列表)。
    """
    if response is None:
        return []
    blocks: Any
    if isinstance(response, dict):
        if response.get("type") == "tool_use":
            blocks = [response]
        else:
            content = response.get("content")
            blocks = content if isinstance(content, list) else []
    elif isinstance(response, list):
        blocks = response
    else:
        return []

    tool_calls: list[dict[str, Any]] = []
    for block in blocks:
        if isinstance(block, dict) and block.get("type") == "tool_use":
            tool_calls.append({
                "id": block.get("id") or "",
                "type": "function",
                "function": {
                    "name": block.get("name") or "",
                    "arguments": json.dumps(block.get("input") or {}, ensure_ascii=False),
                },
            })
    return tool_calls


# ---------------------------------------------------------------------------
# OpenAI strict tools 适配（2026-12-01，W3-1）
#
# 用途：把「可选参数」的宽松 schema 转成 OpenAI strict 可接受的封闭 schema，
# 再把模型按 strict 规范显式回传的 null 还原成「未传」。
#
# 纪律：
# - 纯函数，不读环境、不发请求；开不开由调用方（openai_provider）按
#   IHUI_STRICT_TOOLS 决定，默认关，关闭路径逐字不变。
# - 只做格式转换，不改工具真实语义；真实参数校验仍用原始 schema。
# - 可选字段必须给模型一个「不填」的合法写法，所以包成 anyOf[原schema, null]，
#   而不是简单塞进 required（否则模型会编一个值出来）。
# ---------------------------------------------------------------------------

STRICT_TOOLS_ENV = "IHUI_STRICT_TOOLS"

# OpenAI strict（structured outputs）不接受校验类/注释类关键字，遇到就剥掉；
# 剥掉只影响上游校验强度，不影响我们自己的 jsonschema 校验（那是原始 schema 的活）。
_STRICT_UNSUPPORTED_KEYS = frozenset(
    {
        "$schema",
        "$id",
        "default",
        "examples",
        "example",
        "deprecated",
        "readOnly",
        "writeOnly",
    }
)


def strict_tools_enabled() -> bool:
    """strict 工具面总开关：IHUI_STRICT_TOOLS=1/true/on/yes 时开，默认关。"""
    import os

    return os.environ.get(STRICT_TOOLS_ENV, "").strip().lower() in {"1", "true", "on", "yes"}


def _schema_allows_null(schema: Any) -> bool:
    """判断一个 JSON schema 是否本来就允许 null（含 nullable/anyOf 分支）。"""
    if not isinstance(schema, dict):
        return False
    if schema.get("nullable") is True:
        return True
    kind = schema.get("type")
    if kind == "null":
        return True
    if isinstance(kind, list) and "null" in kind:
        return True
    for key in ("anyOf", "oneOf"):
        branches = schema.get(key)
        if isinstance(branches, list) and any(_schema_allows_null(item) for item in branches):
            return True
    return False


def _make_nullable(schema: dict[str, Any]) -> dict[str, Any]:
    """可选字段 → anyOf[原schema, null]，描述提到外层，模型仍能读到参数说明。"""
    wrapped: dict[str, Any] = {
        "anyOf": [copy.deepcopy(schema), {"type": "null"}],
    }
    description = schema.get("description")
    if isinstance(description, str) and description:
        wrapped["description"] = description
    return wrapped


def _strict_node(schema: Any) -> dict[str, Any]:
    """把一个 schema 节点递归封闭化（对象全 required + additionalProperties=false）。"""
    if not isinstance(schema, dict) or not schema:
        return {}

    nullable = schema.get("nullable") is True
    out: dict[str, Any] = {}
    for key, value in schema.items():
        if key in _STRICT_UNSUPPORTED_KEYS or key == "nullable":
            continue
        if key in ("anyOf", "oneOf", "allOf") and isinstance(value, list):
            out[key] = [_strict_node(item) for item in value]
        elif key == "items" and isinstance(value, dict):
            out[key] = _strict_node(value)
        elif key == "prefixItems" and isinstance(value, list):
            out[key] = [_strict_node(item) for item in value]
        elif key in ("$defs", "definitions") and isinstance(value, dict):
            # OpenAI 认 $defs；旧写法 definitions 一并搬过去（$ref 的 #/definitions/
            # 前缀由调用方 schema 自带，若真出现再单独处理，不在本轮猜改引用）。
            out["$defs"] = {name: _strict_node(sub) for name, sub in value.items()}
        else:
            out[key] = copy.deepcopy(value)

    properties = schema.get("properties")
    if isinstance(properties, dict):
        required = set(schema.get("required") or [])
        new_properties: dict[str, Any] = {}
        for name, prop_schema in properties.items():
            child = _strict_node(prop_schema if isinstance(prop_schema, dict) else {})
            if name not in required and not _schema_allows_null(child):
                child = _make_nullable(child)
            new_properties[name] = child
        out["properties"] = new_properties
        out["required"] = list(new_properties)
        out["additionalProperties"] = False
        out.setdefault("type", "object")

    if nullable and not _schema_allows_null(out):
        kind = out.get("type")
        if isinstance(kind, str) and kind != "null":
            out["type"] = [kind, "null"]
        elif isinstance(kind, list):
            out["type"] = [*kind, "null"]
        elif "anyOf" in out:
            out["anyOf"] = [*out["anyOf"], {"type": "null"}]
    return out


def to_strict_schema(schema: dict[str, Any] | None) -> dict[str, Any]:
    """工具参数 schema → OpenAI strict 兼容 schema（纯函数，不修改入参）。"""
    if not isinstance(schema, dict) or not schema:
        return {"type": "object", "properties": {}, "required": [], "additionalProperties": False}
    return _strict_node(schema)


def to_strict_tools(tools: list[dict[str, Any]] | None) -> list[dict[str, Any]] | None:
    """OpenAI tools 列表 → strict 版（function.strict=true，参数全封闭）。"""
    if not tools:
        return tools
    converted: list[dict[str, Any]] = []
    for tool in tools:
        if not isinstance(tool, dict) or tool.get("type") != "function":
            converted.append(copy.deepcopy(tool))
            continue
        function = tool.get("function")
        if not isinstance(function, dict):
            converted.append(copy.deepcopy(tool))
            continue
        new_function = copy.deepcopy(function)
        new_function["parameters"] = to_strict_schema(function.get("parameters"))
        new_function["strict"] = True
        converted.append({**copy.deepcopy(tool), "function": new_function})
    return converted


def is_strict_schema(schema: Any) -> bool:
    """递归判据：对象全 required、封闭、嵌套同样满足；null 分支视为合法终态。"""
    if not isinstance(schema, dict):
        return False
    kind = schema.get("type")
    if kind == "null":
        return True
    for key in ("anyOf", "oneOf", "allOf"):
        branches = schema.get(key)
        if isinstance(branches, list):
            if not all(is_strict_schema(item) for item in branches):
                return False
    properties = schema.get("properties")
    if isinstance(properties, dict):
        if schema.get("additionalProperties") is not False:
            return False
        required = set(schema.get("required") or [])
        if required != set(properties):
            return False
        return all(is_strict_schema(item) for item in properties.values())
    items = schema.get("items")
    if isinstance(items, dict):
        return is_strict_schema(items)
    return True


def _strip_value(value: Any, schema: Any) -> Any:
    """按 schema 递归去掉 null；没有 schema 可依据时原样保留。"""
    if not isinstance(schema, dict):
        return value
    if isinstance(value, dict):
        if isinstance(schema.get("properties"), dict) or isinstance(
            schema.get("additionalProperties"), dict
        ):
            return strip_null_args(value, schema)
        return value
    if isinstance(value, list):
        items = schema.get("items")
        if isinstance(items, dict):
            return [_strip_value(item, items) for item in value]
    return value


def strip_null_args(
    arguments: dict[str, Any] | None,
    schema: dict[str, Any] | None = None,
) -> dict[str, Any] | None:
    """把模型按 strict 规范回传的 null 还原成「未传」。

    - 给了原始 schema 时按参数判：schema 本身允许 null 的字段保留 null（真语义），
      其余 null 一律去掉；对象/数组按对应子 schema 递归。
    - 没给 schema 时只去顶层 null（保守路径）。
    """
    if not isinstance(arguments, dict):
        return arguments
    if not isinstance(schema, dict):
        return {key: value for key, value in arguments.items() if value is not None}

    properties = schema.get("properties")
    properties = properties if isinstance(properties, dict) else {}
    additional = schema.get("additionalProperties")
    cleaned: dict[str, Any] = {}
    for key, value in arguments.items():
        prop_schema = properties.get(key)
        if value is None:
            if isinstance(prop_schema, dict) and _schema_allows_null(prop_schema):
                cleaned[key] = None
            continue
        if isinstance(prop_schema, dict):
            cleaned[key] = _strip_value(value, prop_schema)
        elif isinstance(additional, dict):
            cleaned[key] = _strip_value(value, additional)
        else:
            cleaned[key] = value
    return cleaned

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
