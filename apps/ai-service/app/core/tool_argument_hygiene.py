# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具参数卫生:把模型侧的占位值当「没给」处理(2026-12-14 立)。

病灶(实测证据):模型广告面把 input schema 转成 strict —— 所有字段必填、可选参数
改成可空。模型于是给每个字段都填一个值,不认识的字段就写**字符串** "None"
(也有 "null" / "undefined")。handler 把这些当真值之后:

- `agent_ops.dispatch` 的 `definitionId="None"` 先于 name 命中解析 ⇒ 总管明明
  点名了智能体,却落成 `AGENT_NOT_FOUND: 没有可见的定义 None`;
- `agent_runs.metadata.dispatchPayload` 存进十几个 "None",驾驶舱展开时糊成一片。

这里只做一件事:在 handler 的入口把占位值当「键不存在」,不动嵌套结构、不把
空串当占位(空串是合法的显式值,比如清空某段说明)。
"""

from __future__ import annotations

import json
import re
from collections.abc import Mapping
from typing import Any, Final

#: 模型把「没给」写成这些字符串时,语义上等于没给。统一小写后比较。
PLACEHOLDER_STRINGS: Final = frozenset({"none", "null", "undefined", "nan", "nil"})

#: 模型也会把「没选」写成全零 UUID;它同样不是一个引用。
EMPTY_UUID: Final = "00000000-0000-0000-0000-000000000000"


def is_placeholder_value(value: Any) -> bool:
    """True = 这个值应当被当成「键不存在」处理。"""
    if value is None:
        return True
    if isinstance(value, str):
        return value.strip().lower() in PLACEHOLDER_STRINGS
    return False


def is_blank_tool_value(value: Any) -> bool:
    """工具参数层面的「空」——占位值的超集:空串、空 UUID、空数组/对象都算没给。

    这是 `agent_registry` / `agent_ops` / `agent_teams` / `workspace_agents` /
    `subagent_roles` / `master_schedule` 六套工具**共用的唯一判据**(2026-12-14 归一)。
    此前 registry 家族用本函数、ops 家族自己写 `value is not None`,于是模型传的
    `definitionId="None"` 只在后者漏进去,`dispatchPayload` 里攒了十几个 "None"。
    """
    if value is None:
        return True
    if isinstance(value, str):
        text = value.strip()
        return not text or text.lower() in PLACEHOLDER_STRINGS or text.lower() == EMPTY_UUID
    if isinstance(value, (list, dict, tuple)):
        return not value
    return False


def without_placeholders(arguments: Mapping[str, Any] | None) -> dict[str, Any]:
    """去掉值为 None / 占位字符串的顶层键;不递归、不深拷。"""
    if not arguments:
        return {}
    return {key: value for key, value in arguments.items() if not is_placeholder_value(value)}


_BOOL_TRUE_WORDS: Final = frozenset({"true", "1", "yes", "y", "on"})
_BOOL_FALSE_WORDS: Final = frozenset({"false", "0", "no", "n", "off"})
_INT_RE: Final = re.compile(r"[+-]?\d+")
_NUMBER_RE: Final = re.compile(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?")


def coerce_schema_value(value: Any, prop: Mapping[str, Any] | None) -> Any:
    """按 JSON schema 属性把弱模型常见的「字符串化标量/JSON」还原成声明的类型。

    2026-12-20 总管链路实测同源：不同上游对 strict schema 的服从度不一，常见把
    `"7"` / `"true"` 当整数/布尔传，或把数组/对象写成 JSON 字符串。这里只做无损
    还原：能明确解析的才转换，解析不了原样返回交给下游校验报错，绝不猜值。
    嵌套对象里 schema 声明的字段收到占位串（"None" 等）时按「没给」剔除，避免
    dispatch steps/agents 里残留 definitionId="None" 抢先命中。
    """
    if not isinstance(prop, Mapping):
        return value
    typ = prop.get("type")
    if typ in ("integer", "number") and isinstance(value, str):
        text = value.strip()
        if not text:
            return value
        if typ == "integer" and _INT_RE.fullmatch(text):
            return int(text)
        if typ == "number" and _NUMBER_RE.fullmatch(text):
            try:
                return float(text)
            except ValueError:
                return value
        return value
    if typ == "boolean" and isinstance(value, str):
        low = value.strip().lower()
        if low in _BOOL_TRUE_WORDS:
            return True
        if low in _BOOL_FALSE_WORDS:
            return False
        return value
    if typ == "array":
        if isinstance(value, str):
            try:
                parsed = json.loads(value)
            except (TypeError, ValueError):
                return value
            if not isinstance(parsed, list):
                return value
            value = parsed
        if isinstance(value, list):
            item_prop = prop.get("items")
            if isinstance(item_prop, Mapping):
                return [coerce_schema_value(item, item_prop) for item in value]
        return value
    if typ == "object":
        if isinstance(value, str):
            try:
                parsed = json.loads(value)
            except (TypeError, ValueError):
                return value
            if not isinstance(parsed, dict):
                return value
            value = parsed
        if isinstance(value, dict) and isinstance(prop.get("properties"), Mapping):
            out: dict[str, Any] = {}
            for key, item in value.items():
                sub = prop["properties"].get(key)
                if isinstance(sub, Mapping):
                    if is_blank_tool_value(item):
                        continue
                    out[key] = coerce_schema_value(item, sub)
                else:
                    out[key] = item
            return out
        return value
    return value
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
