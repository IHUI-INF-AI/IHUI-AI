# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type, no-any-return"

"""工具参数 schema 的闭包硬化（2026-12-03 立）。

只做一件事：凡是**声明了 properties 的对象**，若没显式写 additionalProperties，
就补 `false`。没有 properties 的对象（自由键值 map，如 run_command.env）保持原样，
避免把合法的动态键关死。

为什么只在模型装配面做，不改注册表：
    - 注册表那份还承担执行期 jsonschema 校验与 MCP 对外协议；全局收紧会改变
      既有客户端的兼容行为（多传一个键从“忽略”变成“拒绝”）。
    - 模型面收紧只影响模型看到的契约，执行期仍按原 schema 判，失效方向是
      “模型少传垃圾键”，不是“老调用突然失败”。

幂等：已写 false 的原样保留；显式 true 也尊重（说明该工具确实允许自由键）。
返回深拷贝，绝不回写入参。
"""

from __future__ import annotations

import copy
import json
import os
import re
from typing import Any

__all__ = [
    "close_object_schemas",
    "coerce_tool_arguments",
    "to_strict_schema",
    "validate_tool_arguments",
    "STRICT_TOOL_NAMES",
    "TOOL_EXAMPLES",
    "description_with_examples",
]

# 高频 40 枚：读/写/跑/搜/浏览器/桌面/交付/文档。只在这些工具上开 strict，
# 避免把长尾里带自由键 map 的工具一次性改成模型不会填的形状。
STRICT_TOOL_NAMES: tuple[str, ...] = (
    "read_file", "write_file", "file_edit", "run_command", "terminal",
    "list_files", "read_tool_output", "read_image", "file_search",
    "apply_patch_set", "resolve_conflict", "sandbox_session",
    "web_search", "search_web", "fetch_url", "image_search",
    "browser_navigate", "browser_screenshot", "browser_click_element",
    "browser_type_text", "browser_scroll", "browser_extract_dom",
    "browser_wait_for_element", "browser_get_attribute", "browser_switch_tab",
    "computer_screenshot_screen", "computer_mouse_click", "computer_keyboard_type",
    "computer_keyboard_press", "computer_keyboard_hotkey", "computer_active_window",
    "present_files", "generate_report", "generate_chart", "image_generation",
    "image_edit", "vision_analyze", "db_query", "git_operations", "schedule_task",
)

# 少量“参数怎么填”示例:只覆盖字段形状已核过、且模型最容易填错的高频工具。
# 示例不是执行数据,不会进入执行期校验;它只把 description 从“抽象说明”变成
# “照着填就能跑”,对免费池模型的小参数错(路径斜杠、artifact_id 当 token)最有效。
TOOL_EXAMPLES: dict[str, dict[str, Any]] = {
    "read_file": {"path": "C:/IHUI-AI/AGENTS.md", "offset": 0, "limit": 200},
    "list_files": {"path": "C:/IHUI-AI"},
    "file_search": {"query": "tool_schema", "path": "C:/IHUI-AI/apps/ai-service"},
    "web_search": {"query": "MCP 2026-07-28 Tasks 扩展"},
    "image_search": {"query": "长春 南湖公园 秋景"},
    "image_generation": {"prompt": "一只橘猫坐在窗台上,水彩画风"},
    "read_tool_output": {"artifact_id": "art_abc123", "offset": 0, "limit": 400},
    "read_image": {"file_path": "C:/tmp/screenshot.png"},
    "browser_navigate": {"url": "https://example.com"},
    "run_tool_plan": {
        "steps": [
            {"tool": "list_files", "arguments": {"path": "C:/IHUI-AI"}},
            {
                "tool": "read_file",
                "arguments": {"path": "C:/IHUI-AI/README.md", "offset": 0, "limit": 80},
            },
        ]
    },
}


def description_with_examples(name: str, description: str) -> str:
    """把示例拼进工具描述;没有登记示例的工具原样返回。

    2026-12-18:路由层 deferral 会把描述截成首行,只靠 mcp_server 的
    ``_CORE_TOOL_EXAMPLES`` 尾部拼示例到不了模型;这里补一条惰性回退,
    已含示例标记的描述不重复追加,避免双份。
    """
    if "示例参数:" in description or "调用示例：" in description:
        return description
    example = TOOL_EXAMPLES.get(name)
    if not example:
        try:
            from .mcp_server import _CORE_TOOL_EXAMPLES

            core_examples = _CORE_TOOL_EXAMPLES.get(name)
            example = core_examples[0] if core_examples else None
        except Exception:  # noqa: BLE001 - 示例回退失败不影响主描述
            example = None
    if not example:
        return description
    rendered = json.dumps(example, ensure_ascii=False, separators=(",", ":"))
    return f"{description}\n示例参数:{rendered}"

_NUM_RE = re.compile(r"^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$")
# 2026-12-09 补:弱模型偶尔把数值写成带表达式前缀的串("math:120000" / "=120000" /
# "calc:120000"),旧实现直接判非数字放行,脏串就落进业务状态。前缀词必须显式命中
# 才剥,不剥 "12:30" 这类时间串(冒号前不是前缀词,仍视为不可转换)。
_NUM_PREFIX_RE = re.compile(
    r"^(?:(?:math|calc|expr|eval|value|num|number)\s*[:=]|=)\s*", re.IGNORECASE
)

# 2026-12-09 补:模型把全角数字/符号原样抄回来("１２００００"、"１２，０００");
# 中文输入法下这是高频形态。只归一化"可无歧义转类型"的标点,不碰正文汉字。
_FULLWIDTH_TRANSLATION: dict[int, str] = {
    **{0xFF10 + i: str(i) for i in range(10)},
    ord("．"): ".",
    ord("，"): ",",
    ord("－"): "-",
    ord("＋"): "+",
    ord("＿"): "_",
    ord("　"): " ",
}

# "没有填"的字符串写法:strict 档下可选参数回 null 等价于没填。只认整串,
# 不做子串替换(否则 "null pointer" 这类正文会被误清)。
_NULLISH_STRINGS: frozenset[str] = frozenset(
    {"null", "none", "nil", "undefined", "n/a", "na", "nan"}
)

# 千分位分隔:1,200 / 1 200(全角空格已归一成半角)。只对纯数字串生效。
_THOUSANDS_RE = re.compile(r"^[+-]?\d{1,3}(?:[,\s]\d{3})+(?:\.\d+)?$")

# 中文布尔写法。只取整串、语义无歧义的四组,不做"NLP 猜测"。
_TRUE_WORDS: frozenset[str] = frozenset(
    {"是", "真", "开", "对", "有", "true", "1", "yes", "y", "on", "enable", "enabled"}
)
_FALSE_WORDS: frozenset[str] = frozenset(
    {"否", "假", "关", "错", "无", "false", "0", "no", "n", "off", "disable", "disabled"}
)


def _normalize_fullwidth(text: str) -> str:
    """全角数字/符号归一;只用于类型转换前的清洗,绝不回写字符串字段。"""
    return text.translate(_FULLWIDTH_TRANSLATION)

# properties / $defs 这类“名字 → 子 schema”的映射。
_MAP_KEYS = (
    "properties",
    "$defs",
    "definitions",
    "patternProperties",
    "dependentSchemas",
)
# 子 schema 列表。
_SEQ_KEYS = ("anyOf", "oneOf", "allOf", "prefixItems")
# 单个子 schema。
_NODE_KEYS = (
    "items",
    "additionalProperties",
    "not",
    "contains",
    "propertyNames",
    "if",
    "then",
    "else",
)


def close_object_schemas(schema: Any) -> Any:
    """返回闭包硬化后的深拷贝；非 dict 入参原样返回。"""
    if not isinstance(schema, dict):
        return schema
    out = copy.deepcopy(schema)
    _walk(out)
    return out


def _walk(node: Any) -> None:
    if isinstance(node, list):
        for item in node:
            _walk(item)
        return
    if not isinstance(node, dict):
        return

    props = node.get("properties")
    if isinstance(props, dict) and props and "additionalProperties" not in node:
        node["additionalProperties"] = False

    for key, value in list(node.items()):
        if key in _MAP_KEYS and isinstance(value, dict):
            for sub in value.values():
                _walk(sub)
        elif key in _SEQ_KEYS and isinstance(value, list):
            for sub in value:
                _walk(sub)
        elif key in _NODE_KEYS:
            _walk(value)


def _canonical_type_name(type_name: Any) -> Any:
    """兼容非标准/旧式工具 schema 的类型名（BFCL 与部分 Python 风格工具使用
    ``dict`` / ``float`` / ``tuple`` / ``String`` 等写法）。标准 JSON Schema
    名称原样返回；未知类型不猜，保持原值交给后续校验。"""
    if not isinstance(type_name, str):
        return type_name
    return {
        "string": "string", "str": "string",
        "integer": "integer", "int": "integer", "long": "integer",
        "number": "number", "float": "float", "double": "float",
        "boolean": "boolean", "bool": "boolean",
        "object": "object", "dict": "object", "hashmap": "object",
        "array": "array", "list": "array", "tuple": "array", "arraylist": "array",
        "null": "null",
    }.get(type_name.strip().lower(), type_name)


def _declares_string(spec: Any) -> bool:
    """schema 是否声明了 string 类型(含 anyOf/oneOf 分支)。

    用途:字符串字段的 "null" 可能是用户真要搜的词(比如搜 `null pointer`),不能
    当"没填"清掉;只有数字/布尔/对象这些字段里出现的 "null" 才是类型写错。
    """
    if not isinstance(spec, dict):
        return False
    declared = _canonical_type_name(spec.get("type"))
    if declared == "string":
        return True
    if isinstance(declared, list) and "string" in {
        _canonical_type_name(item) for item in declared
    }:
        return True
    for key in ("anyOf", "oneOf"):
        branches = spec.get(key)
        if isinstance(branches, list) and any(
            isinstance(branch, dict)
            and _canonical_type_name(branch.get("type")) == "string"
            for branch in branches
        ):
            return True
    return False


def coerce_tool_arguments(schema: Any, args: Any) -> Any:
    """按工具 schema 对模型入参做**保守类型纠偏**(2026-12-03 立)。

    只纠正“值本身可无歧义地变成声明类型”的情形，不补必填键、不删多余键、
    不猜枚举值；任何一步失败都保留原值。目标是让弱模型常见的
    `"5"` / `"true"` / JSON 字符串对象仍能跑通，而不是替模型编参数。
    """
    if not isinstance(args, dict) or not isinstance(schema, dict):
        return args
    props = schema.get("properties")
    if not isinstance(props, dict):
        return args
    out = dict(args)
    required = set(schema.get("required") or [])
    for key, spec in props.items():
        if key not in out:
            continue
        # strict 档把可选参数写成 nullable；模型回 null 等价于“没填”，执行前丢掉。
        # 2026-12-09 补:模型也会把 null 写成字符串 "null"/"None"/"undefined" ——
        # 只对**非字符串字段**按没填处理;字符串字段上的 "null" 可能是用户真要
        # 搜索的词,不能被清掉。
        if (
            isinstance(out[key], str)
            and out[key].strip().lower() in _NULLISH_STRINGS
            and not _declares_string(spec)
        ):
            if key in required:
                out[key] = None
            else:
                out.pop(key, None)
            continue
        if out[key] is None and key not in required:
            out.pop(key, None)
            continue
        out[key] = _coerce_value(spec, out[key])
    return out


def to_strict_schema(schema: Any) -> dict[str, Any] | None:
    """把工具 schema 转成 OpenAI strict 可接受的形状；不安全则返回 None。

    规则：对象的所有 property 都进 required；原来可选的 property 包成
    `anyOf: [原 schema, {type: null}]`。带 `$ref` 或自由键 map 的工具直接跳过，
    宁可不开 strict，也不把模型逼到“必须编一个键”的死角。
    """
    if not isinstance(schema, dict):
        return None
    out = close_object_schemas(schema)
    # 根级零参工具(browser_close_tab / todo_read 等):空 properties 本身没有
    # “必须编键”的风险,可以安全地开 strict;嵌套的自由键对象仍交给 _strictify 拒绝。
    if (
        out.get("type") == "object"
        and isinstance(out.get("properties"), dict)
        and not out["properties"]
        and out.get("additionalProperties") in (None, False)
    ):
        out["properties"] = {}
        out["required"] = []
        out["additionalProperties"] = False
        return out
    return out if _strictify(out) else None


def _is_nullable(spec: Any) -> bool:
    if not isinstance(spec, dict):
        return False
    if spec.get("type") == "null":
        return True
    # 2026-12-08 补:`_nullable_property` 生成的正是 `type: ["string", "null"]`
    # 这一形态,旧实现只认 `type == "null"` 与 anyOf/oneOf,漏了它 —— 于是
    # "已可空"的自检把 strictify 自己的产物判成不可空(校验层也就无法据此
    # 放宽可选字段,special_deduction_calc 的 6 个可选参数一直被 required 挡)。
    raw_type = spec.get("type")
    if isinstance(raw_type, list) and "null" in raw_type:
        return True
    for key in ("anyOf", "oneOf"):
        branches = spec.get(key)
        if isinstance(branches, list) and any(
            isinstance(b, dict) and b.get("type") == "null" for b in branches
        ):
            return True
    return False


def _strictify(node: Any) -> bool:
    if not isinstance(node, dict):
        return False
    if "$ref" in node:
        return False
    if "allOf" in node:
        return False

    props = node.get("properties")
    looks_object = node.get("type") == "object" or isinstance(props, dict)
    if looks_object:
        if not isinstance(props, dict) or not props:
            return False
        # 自由键 map（additionalProperties 是 schema 而不是 false）无法用 strict 表达。
        if isinstance(node.get("additionalProperties"), dict):
            return False
        original_required = set(node.get("required") or [])
        for key, spec in list(props.items()):
            if not _strictify(spec):
                return False
            if key not in original_required and not _is_nullable(spec):
                props[key] = {"anyOf": [spec, {"type": "null"}]}
        node["required"] = list(props.keys())
        node["additionalProperties"] = False
        return True

    node_type = _canonical_type_name(node.get("type"))
    if node_type == "array":
        items = node.get("items")
        if isinstance(items, dict):
            return _strictify(items)
        return True
    if node_type in ("string", "integer", "number", "float", "boolean", "null"):
        return True
    for key in ("anyOf", "oneOf"):
        branches = node.get(key)
        if isinstance(branches, list):
            return all(_strictify(branch) for branch in branches)
    return False


def _unwrap_free_matrix_cells(item_spec: Any, value: list[Any]) -> list[Any]:
    """二维表只声明到“每行是数组”、单元格无类型时,模型会把表写变形。

    2026-12-09 立,实测两种形态:
    - 整表多包一层:values=[[["姓名","分数"],["张三","90"]]](外层只 1 个元素,
      而它是“行数组的数组”);
    - 每格再包一层:values=[[["姓名"],["分数"]],[["张三"],[90]]],写进表格就是 ['姓名']。
    两种都要拆。判定严格贴着形状:整表包层要求外层恰 1 个元素且其内全是数组;
    格子包层要求每行每格都恰是长度 1 的数组。任一格不符就原样返回。
    """
    if not isinstance(item_spec, dict):
        return value
    if item_spec.get("type") != "array" or item_spec.get("items"):
        return value
    if not value:
        return value
    # 形态一:整表被多包一层。
    if (
        len(value) == 1
        and isinstance(value[0], list)
        and value[0]
        and all(isinstance(row, list) for row in value[0])
    ):
        value = value[0]
        if not value:
            return value
    # 形态二:每格被包成长度 1 的数组。
    for row in value:
        if not isinstance(row, list):
            return value
        for cell in row:
            if not (isinstance(cell, list) and len(cell) == 1):
                return value
    return [[cell[0] for cell in row] for row in value]


def _coerce_value(spec: Any, value: Any) -> Any:
    if not isinstance(spec, dict):
        return value
    # anyOf / oneOf：取第一个能无歧义命中的分支；都不命中保留原值。
    for union_key in ("anyOf", "oneOf"):
        branches = spec.get(union_key)
        if isinstance(branches, list):
            for branch in branches:
                coerced = _coerce_value(branch, value)
                if coerced is not value and coerced != value:
                    return coerced
                if _matches_type(branch, value):
                    return value
            return value

    declared = spec.get("type")
    types = declared if isinstance(declared, list) else [declared]
    types = [_canonical_type_name(t) for t in types if isinstance(t, str)]
    if not types:
        return value

    for type_name in types:
        if _matches_type({"type": type_name}, value):
            # 已是声明类型：只对 object/array 继续往内层纠偏。
            if type_name == "object" and isinstance(value, dict):
                return coerce_tool_arguments(spec, value)
            if type_name == "array" and isinstance(value, list):
                item_spec = spec.get("items")
                value = _unwrap_free_matrix_cells(item_spec, value)
                return [_coerce_value(item_spec, item) for item in value]
            return value

    for type_name in types:
        coerced = _try_cast(type_name, value, spec)
        if coerced is not _SENTINEL:
            return coerced
    return value


_SENTINEL = object()


def _try_cast(type_name: str, value: Any, spec: dict[str, Any]) -> Any:
    type_name = _canonical_type_name(type_name)
    # 2026-12-09 补:模型把标量写成单元素数组(["姓名"] / [120000])时,按声明类型拆到
    # 首元素再试一次。schema 已声明标量,长度 1 的包裹属无歧义写法;声明为 array 的
    # 参数不受影响(它在前面的 _matches_type 分支已命中,走不到这里)。
    if isinstance(value, list) and type_name != "array":
        if len(value) == 1:
            return _try_cast(type_name, value[0], spec)
        # 2026-12-24 补: schema 声明标量但模型返回「多维数值矩阵」时(典型如
        # `array<array<float>>` 被官方 schema 简化成 `items: float`),逐层
        # 把数值叶子换成声明类型;纯数值类型才做,任一叶子转不了就保留原值。
        if type_name in ("integer", "number", "float"):
            casted: list[Any] = []
            for item in value:
                sub = _try_cast(type_name, item, spec)
                if sub is _SENTINEL:
                    return _SENTINEL
                casted.append(sub)
            return casted
    if type_name == "integer":
        if isinstance(value, bool):
            return _SENTINEL
        if isinstance(value, int):
            return value
        if isinstance(value, float) and value.is_integer():
            return int(value)
        if isinstance(value, str):
            text = _NUM_PREFIX_RE.sub("", _normalize_fullwidth(value).strip()).strip()
            if _THOUSANDS_RE.match(text):
                text = text.replace(",", "").replace(" ", "")
            if _NUM_RE.match(text):
                number = float(text)
                if number.is_integer():
                    return int(number)
        return _SENTINEL
    if type_name in ("number", "float"):
        if isinstance(value, bool):
            return _SENTINEL
        if isinstance(value, (int, float)):
            return float(value)
        if isinstance(value, str):
            text = _NUM_PREFIX_RE.sub("", _normalize_fullwidth(value).strip()).strip()
            if _THOUSANDS_RE.match(text):
                text = text.replace(",", "").replace(" ", "")
            if _NUM_RE.match(text):
                return float(text)
        return _SENTINEL
    if type_name == "boolean":
        if isinstance(value, bool):
            return value
        if isinstance(value, int) and value in (0, 1):
            return bool(value)
        if isinstance(value, str):
            lowered = _normalize_fullwidth(value).strip().lower()
            if lowered in _TRUE_WORDS:
                return True
            if lowered in _FALSE_WORDS:
                return False
        return _SENTINEL
    if type_name == "string":
        if isinstance(value, str):
            return value
        if isinstance(value, bool):
            return "true" if value else "false"
        if isinstance(value, (int, float)):
            return str(value)
        return _SENTINEL
    if type_name == "object":
        if isinstance(value, dict):
            return coerce_tool_arguments(spec, value)
        if isinstance(value, str):
            try:
                parsed = json.loads(value)
            except (TypeError, ValueError):
                return _SENTINEL
            if isinstance(parsed, dict):
                return coerce_tool_arguments(spec, parsed)
        return _SENTINEL
    if type_name == "array":
        if isinstance(value, list):
            item_spec = spec.get("items")
            return [_coerce_value(item_spec, item) for item in value]
        if isinstance(value, str):
            try:
                parsed = json.loads(value)
            except (TypeError, ValueError):
                return _SENTINEL
            if isinstance(parsed, list):
                item_spec = spec.get("items")
                return [_coerce_value(item_spec, item) for item in parsed]
        return _SENTINEL
    return _SENTINEL


def _matches_type(spec: dict[str, Any], value: Any) -> bool:
    type_name = _canonical_type_name(spec.get("type"))
    if type_name == "string":
        return isinstance(value, str)
    if type_name == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if type_name == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if type_name == "float":
        return isinstance(value, float) and not isinstance(value, bool)
    if type_name == "boolean":
        return isinstance(value, bool)
    if type_name == "object":
        return isinstance(value, dict)
    if type_name == "array":
        return isinstance(value, list)
    if type_name == "null":
        return value is None
    return False


# 输出契约：只声明“每个工具都必然带”的最小公共面，额外的业务字段保持开放，
# 避免错误态缺字段时把正常失败误判成契约破坏。MCP tools/list 与执行后置校验同源。
TOOL_OUTPUT_SCHEMAS: dict[str, dict[str, Any]] = {
    name: {
        "type": "object",
        "properties": {
            "ok": {"type": "boolean"},
            "tool": {"type": "string"},
        },
        "required": ["ok", "tool"],
        "additionalProperties": True,
    }
    for name in (
        "read_file",
        "list_files",
        "file_search",
        "web_search",
        "image_search",
        "write_file",
        "file_edit",
        "run_command",
        "read_tool_output",
        "read_image",
        "image_generation",
        "vision_analyze",
        "db_query",
        "git_operations",
        "schedule_task",
        "browser_navigate",
        "browser_screenshot",
        "ask_user_question",
        "present_files",
        "generate_chart",
        "generate_report",
        # 业务动作面(2026-12-03 第二批):动作型工具共用 handler,结果必须能分辨工具身份。
        # 财务/人事五枚由 api_ops_common.api_request 统一补 tool;其余工具本身已带 tool。
        "finance_ledger_ops",
        "finance_tax_ops",
        "hr_lifecycle_ops",
        "hr_payout_ops",
        "hr_gap_ops",
        "ai_tutor",
        "search_knowledge",
        "hr_my_payroll",
        "hr_my_payroll_periods",
        "hr_my_attendance",
        "hr_my_leaves",
        "hr_payroll_calc",
        "hr_insurance_readiness",
        "parse_document",
        "extract_document_assets",
        "document_tables",
        "sheet_formula_eval",
        "sheet_formula_validate",
    )
}


def validate_tool_output(name: str, result: Any) -> str | None:
    """按输出契约做后置校验；没有登记契约的工具不判。返回错误串或 None。"""
    schema = TOOL_OUTPUT_SCHEMAS.get(name)
    if schema is None:
        return None
    try:
        from jsonschema import validate

        validate(instance=result, schema=schema)
    except Exception as exc:  # noqa: BLE001 - 契约失败要回填结构化错误
        return str(exc).splitlines()[0][:300]
    return None


def _example_value_for_spec(name: str, spec: Any) -> Any:
    """给一个字段生成"照着填就能过"的示例值。

    只用于错误体里的处方，不写回入参、不替模型做决定。优先用 schema 自带的
    default/examples，其次按字段名猜常见形状（月份/日期/路径/ID），最后按类型给
    最小合法值。猜错也不会执行，模型仍可按自己的业务值替换。
    """
    if not isinstance(spec, dict):
        return None
    for key in ("default", "example", "examples"):
        if key in spec:
            value = spec[key]
            if isinstance(value, list):
                return value[0] if value else None
            return value
    enum = spec.get("enum")
    if isinstance(enum, list) and enum:
        return enum[0]
    declared = spec.get("type")
    if isinstance(declared, list):
        declared = next((t for t in declared if t != "null"), None)
    declared = _canonical_type_name(declared)
    lowered = name.lower()
    if declared == "string":
        if "month" in lowered:
            return "2026-12"
        if "date" in lowered or lowered.endswith("day"):
            return "2026-12-11"
        if "path" in lowered or "file" in lowered:
            return "C:/tmp/example.txt"
        if "url" in lowered or "link" in lowered:
            return "https://example.com"
        if "email" in lowered:
            return "user@example.com"
        if lowered.endswith("id") or lowered == "id":
            return "id-1"
        if "query" in lowered or "keyword" in lowered:
            return "关键词"
        return "示例"
    if declared == "integer":
        return 1
    if declared == "number":
        return 1.0
    if declared == "float":
        return 1.0
    if declared == "boolean":
        return True
    if declared == "array":
        return []
    if declared == "object":
        return {}
    return None


def _argument_prescription(
    schema: dict[str, Any],
    arguments: dict[str, Any],
    error: Any,
    *,
    tool_name: str,
) -> dict[str, Any]:
    """把 jsonschema 的英文报错翻成"下一步怎么改"的中文处方（2026-12-11 立）。

    处方只描述最小修正，不替模型补业务值：
      - required 缺失 → 点名缺哪个键，并给一份只含该键的示例对象；
      - type 不符     → 点名字段、期望类型、实际类型，并给可替换示例；
      - 多余键        → 点名要删的键；
      - enum 不符     → 列出允许值。
    处方随错误体一起回灌，模型下一轮不必再从英文 message 里猜。
    """
    validator = str(getattr(error, "validator", "") or "")
    path = "$" + "".join(
        f"[{part}]" if isinstance(part, int) else f".{part}"
        for part in getattr(error, "absolute_path", [])
    )
    raw_props = schema.get("properties")
    props: dict[str, Any] = raw_props if isinstance(raw_props, dict) else {}
    tool_example = TOOL_EXAMPLES.get(tool_name) if tool_name else None
    if validator == "required":
        required = getattr(error, "validator_value", None)
        instance = getattr(error, "instance", None)
        missing = [
            str(key)
            for key in (required or [])
            if not isinstance(instance, dict) or key not in instance
        ]
        field = missing[0] if missing else ""
        example: dict[str, Any] = {}
        if isinstance(tool_example, dict):
            example.update({k: v for k, v in tool_example.items() if k in missing})
        for key in missing:
            if key not in example:
                example[key] = _example_value_for_spec(key, props.get(key))
        return {
            "action": "add_required",
            "field": field,
            "fields": missing,
            "example": example,
            "hint": (
                f"缺少必填参数 {', '.join(missing)}；按 example 补上后再调用一次。"
                if missing
                else "缺少必填参数；按工具 schema 的 required 列表补齐。"
            ),
        }
    if validator == "type":
        expected = getattr(error, "validator_value", None)
        got = getattr(error, "instance", None)
        field = path.split(".")[-1].split("[")[0] if path != "$" else ""
        return {
            "action": "fix_type",
            "field": field,
            "path": path,
            "expected": expected,
            "got": got,
            "example": _example_value_for_spec(field, props.get(field) or {"type": expected}),
            "hint": (
                f"字段 {path} 需要 {expected} 类型，当前是 {type(got).__name__}；"
                "按 example 换成正确类型，不要传字符串化的对象/数字。"
            ),
        }
    if validator == "additionalProperties":
        allowed_set = set(props)
        extras = [str(key) for key in arguments if key not in allowed_set and not str(key).startswith("__")]
        return {
            "action": "remove_extra",
            "fields": extras,
            "allowed": sorted(allowed_set),
            "hint": (
                f"删除未声明字段 {', '.join(extras)}；只保留 schema 允许的字段。"
                if extras
                else "删除 schema 未声明的额外字段。"
            ),
        }
    if validator == "enum":
        allowed = getattr(error, "validator_value", None)
        field = path.split(".")[-1].split("[")[0] if path != "$" else ""
        return {
            "action": "use_enum",
            "field": field,
            "path": path,
            "allowed": allowed if isinstance(allowed, list) else [],
            "example": (allowed[0] if isinstance(allowed, list) and allowed else None),
            "hint": f"字段 {path} 只能取枚举里的值：{allowed}。",
        }
    return {
        "action": "fix_value",
        "path": path,
        "expected": str(getattr(error, "validator", "") or ""),
        "got": getattr(error, "instance", None),
        "hint": f"按 {path} 的 schema 约束修正参数后再调用一次。",
    }


def is_tool_arg_validation_enabled() -> bool:
    """统一入口参数校验开关；TOOL_ARG_VALIDATION=off/0/false/no 时跳过。"""
    return os.environ.get("TOOL_ARG_VALIDATION", "on").strip().lower() not in (
        "off",
        "0",
        "false",
        "no",
    )


def validate_tool_arguments(
    schema: Any, arguments: dict[str, Any], *, tool_name: str = ""
) -> dict[str, Any] | None:
    """执行前做 JSON Schema 2020-12 参数校验，返回可重试的结构化错误。

    这不是“替模型改参数”，而是把参数错误从 handler 的 missing_argument /
    invalid_argument 提前到统一入口：模型能拿到 path/expected/got，下一轮可以
    自己修正。schema 本身不合法时跳过，不把工具挡在门外；schema 已由装配出口
    的 `_filter_admin_only_tool_defs` 做过结构校验。

    单一真相源（2026-12-10 下沉）：计划器多步入口、invoke_tool 内层调用、
    AgentLoopV2 主链直调三处共用本实现，不再各抄一份判据。
    """
    if not is_tool_arg_validation_enabled():
        return None
    if not isinstance(schema, dict):
        return None
    # 2026-12-06 修：宿主注入的键（`__user_id` / `__session_id` 等 `__` 前缀）不是
    # 模型传的参数，必须在 schema 校验前剥掉。此前一律送进 Draft202012Validator，
    # 而零参工具的 schema 是 `{properties:{}, additionalProperties:false}` —— 注入键
    # 被判 "Additional properties are not allowed"，于是 `hr_my_payroll_periods` /
    # `todo_read` / `terminal_list` / `browser_close_tab` / `computer_active_window` /
    # `edu_my_bills` 这 6 枚零参工具在 agent 直调路径上全部失败。更糟的是错误体
    # 缺 `tool` 字段，又被输出契约校验拦一次，最后报成"输出不符合 outputSchema"，
    # 把参数层问题伪装成契约层问题（`task-hr-payroll-periods` 的失败现场）。
    # 只剥 `__` 前缀：模型真传的额外键仍按 schema 拒。
    check_args = (
        {k: v for k, v in arguments.items() if not str(k).startswith("__")}
        if isinstance(arguments, dict)
        else arguments
    )
    # strict 面把"原可选"参数包成 nullable 并一并写进 required(OpenAI strict 档的
    # 硬要求)。模型少传这些键时,旧校验按 required 直接判红 —— 而它们的语义就是
    # "不传 = 用默认值",handler 本来也这么读。2026-12-08 实测:special_deduction_calc
    # 有 6 个可选字段,弱模型一个都没传,三轮全被 required 挡下,doom loop 中断。
    # 判据与 strictify 同源:该属性是 nullable ⇔ 它原本可选;原必填项 strictify
    # 不动它,所以这里也绝不放宽。只改校验用的 required 副本,不改入参。
    schema_for_check = schema
    props = schema.get("properties") if isinstance(schema, dict) else None
    req = schema.get("required") if isinstance(schema, dict) else None
    if isinstance(props, dict) and isinstance(req, list):
        relaxed = [
            key
            for key in req
            if key in check_args or not _is_nullable(props.get(key))
        ]
        if len(relaxed) != len(req):
            schema_for_check = {**schema, "required": relaxed}
    try:
        from jsonschema import Draft202012Validator
        from jsonschema.exceptions import ValidationError

        validator = Draft202012Validator(schema_for_check)
        errors = sorted(
            validator.iter_errors(check_args),
            key=lambda err: (list(err.absolute_path), err.message),
        )
    except Exception:  # noqa: BLE001 - 坏 schema 已在上层丢弃，这里只降级
        return None
    if not errors:
        return None
    first: ValidationError = errors[0]
    path = "$" + "".join(
        f"[{part}]" if isinstance(part, int) else f".{part}"
        for part in first.absolute_path
    )
    got: Any = arguments
    for part in first.absolute_path:
        if isinstance(got, dict):
            got = got.get(part)
        elif isinstance(got, list) and isinstance(part, int) and 0 <= part < len(got):
            got = got[part]
        else:
            got = None
            break
    return {
        "ok": False,
        "errorCode": "INVALID_ARGUMENTS",
        "error": f"参数校验失败: {path}: {first.message}",
        "path": path,
        "expected": str(first.validator),
        "got": got,
        "retryable": True,
        # 2026-12-11:处方随错误体一起回灌。模型拿到的不再只有英文 jsonschema
        # 报错，而是"缺哪个键/该换成什么类型/该删哪些键"的可执行下一步。
        "prescription": _argument_prescription(
            schema, arguments, first, tool_name=tool_name
        ),
        # 2026-12-06：补 tool 名。参数错误体也是工具输出，缺它就会被输出契约
        # （required 含 tool）再判一次 "输出不符合 outputSchema"，把参数问题说成契约问题。
        **({"tool": tool_name} if tool_name else {}),
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
