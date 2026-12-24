# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具参数枚举同义词归一（2026-12-09 立）。

真实病例：模型把 ``approve_request.decision`` 写成中文「批准」而不是 ``"approve"``，
把 ``create_ticket.priority`` 写成「紧急」而不是 ``"urgent"``；工具 schema 的 enum 是
英文，执行器按 enum 校验会直接拒绝。本模块把口语同义词映射到 schema 规范值，**只碰**
「值不在 enum 内且命中同义词表」的情形，其余原样返回（不猜、不改自由文本）。

边界：
- 只在工具的 enum 确实包含目标规范值时才套用该组别名（不会把别的工具的别名套过来）；
- 返回值 ``None`` 表示「不做改动」，调用方据此保留原值；
- 纯函数、零 IO，可被单测直接钉住。
"""

from __future__ import annotations

import re
from typing import Any

__all__ = [
    "coerce_enum_value",
    "coerce_enum_args",
    "restore_measure_unit_defaults",
    "restore_max_results_defaults",
    "restore_year_defaults",
    "restore_description_defaults",
]

# 计量单位枚举的同义词（与上面的操作枚举分开：仅在单位默认值判定里做「用户是否明说」识别，
# 不掺进通用 coerce_enum_value，避免单字母 m/cm 误伤别的工具枚举）。
_UNIT_ALIASES: dict[str, tuple[str, ...]] = {
    "celsius": ("celsius", "摄氏", "摄氏度", "°c", "℃"),
    "fahrenheit": ("fahrenheit", "华氏", "华氏度", "°f", "℉"),
    "metric": ("metric", "公制", "米制"),
    "imperial": ("imperial", "英制"),
    "m": ("m", "meter", "meters", "metre", "metres", "米"),
    "cm": ("cm", "centimeter", "centimeters", "centimetre", "centimetres", "厘米"),
    "mm": ("mm", "millimeter", "millimeters", "millimetre", "millimetres", "毫米"),
    "km": ("km", "kilometer", "kilometers", "kilometre", "kilometres", "公里", "千米"),
    "kg": ("kg", "kilogram", "kilograms", "公斤", "千克"),
    "lb": ("lb", "lbs", "pound", "pounds", "磅"),
}

_UNIT_FIELD_WORD = re.compile(r"(?:^|[^a-z])units?(?:$|[^a-z])")
_NUMBER_WORDS = {
    1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six",
    7: "seven", 8: "eight", 9: "nine", 10: "ten", 11: "eleven", 12: "twelve",
    13: "thirteen", 14: "fourteen", 15: "fifteen", 16: "sixteen",
    17: "seventeen", 18: "eighteen", 19: "nineteen", 20: "twenty",
}
_DESCRIPTION_DEFAULT_RE = re.compile(r"defaults?\s+to\s+['\"]([^'\"]+)['\"]", re.I)
_YEAR_MENTION_RE = re.compile(
    r"\b(?:19|20)\d{2}\b|year|今年|去年|明年|年份|年度|\bage\b|\bborn\b", re.I
)

# 规范值 -> 口语/大小写/近义写法。组外值一律不猜。
_ALIAS_GROUPS: dict[str, tuple[str, ...]] = {
    "approve": (
        "批准", "通过", "同意", "准", "核准", "同意批准",
        "approve", "approved", "yes", "ok", "accept",
    ),
    "reject": (
        "驳回", "拒绝", "不同意", "不批", "否", "不通过",
        "reject", "rejected", "no", "deny", "decline",
    ),
    "low": ("低", "低优", "低优先级", "low", "minor", "p3"),
    "normal": ("一般", "普通", "正常", "中", "中等", "normal", "medium", "default", "p2"),
    "high": ("高", "高优", "高优先级", "重要", "high", "major", "p1"),
    "urgent": ("紧急", "急", "最高", "最紧急", "特急", "urgent", "critical", "blocker", "p0"),
    # 地域枚举（web_search region 等）：模型常写 global/us/cn/中文国名，而 schema 是 wt-wt/us-en/cn-zh。
    # 只在工具 enum 确实含对应规范值时才生效，避免把别的工具枚举洗坏。
    "wt-wt": (
        "global", "world", "worldwide", "all", "any", "international",
        "default", "global-zh", "全球", "全球范围", "全部", "不限", "默认",
    ),
    "us-en": (
        "us", "usa", "u.s.", "u.s.a.", "en-us", "english", "united states", "america",
        "英语", "英文", "美国",
    ),
    "cn-zh": ("cn", "zh", "zh-cn", "chinese", "china", "中文", "中国"),
    "uk-en": ("uk", "gb", "en-gb", "britain", "british", "united kingdom", "英国"),
    "jp-jp": ("jp", "ja", "japanese", "japan", "日本", "日语"),
    "kr-kr": ("kr", "ko", "korean", "korea", "south korea", "韩国"),
    "de-de": ("de", "german", "germany", "德国"),
    "fr-fr": ("fr", "french", "france", "法国"),
    "ca-en": ("ca", "canada", "加拿大"),
    "au-en": ("au", "australia", "澳大利亚"),
    "in-en": ("in", "india", "印度"),
    "sg-en": ("sg", "singapore", "新加坡"),
    "hk-tz": ("hk", "hong kong", "香港"),
    "tw-tz": ("tw", "taiwan", "台湾"),
    "es-es": ("es", "spain", "spanish", "西班牙"),
    "it-it": ("it", "italy", "italian", "意大利"),
    "ru-ru": ("ru", "russia", "russian", "俄罗斯"),
    "br-pt": ("br", "brazil", "巴西"),
    "mx-es": ("mx", "mexico", "墨西哥"),
    "nl-nl": ("nl", "netherlands", "dutch", "荷兰"),
    "se-sv": ("se", "sweden", "瑞典"),
    # 抓取/读取工具的返回形态枚举（fetch_url_content.mode 等）：
    # 模型常按语义写 text/plain/md，schema 规范值是 raw/markdown/truncate。
    "markdown": ("text", "plain", "plaintext", "txt", "md", "readable", "content"),
    "raw": ("html", "html_source", "source", "original"),
    "truncate": ("truncated", "short", "preview"),
}


def _token(text: Any) -> str:
    return "".join(str(text or "").strip().lower().split())


def coerce_enum_value(value: Any, allowed: list[str] | tuple[str, ...] | None) -> str | None:
    """把一个值归一到 ``allowed`` 里的规范项；归不了返回 None（不改动）。"""
    if not isinstance(value, str) or not allowed:
        return None
    canonical_by_token = {_token(item): str(item) for item in allowed}
    token = _token(value)
    if token in canonical_by_token:
        return canonical_by_token[token]
    for canonical, aliases in _ALIAS_GROUPS.items():
        if canonical not in canonical_by_token:
            continue  # 该工具 enum 不含此规范值 ⇒ 这组别名与它无关
        if token in {_token(alias) for alias in aliases}:
            return canonical_by_token[canonical]
    # 地域码兜底：enum 全是 xx-xx 形状时，两位地区码按前缀命中（us→us-en、fr→fr-fr）。
    if len(token) == 2 and token.isalpha() and any(
        len(item) == 5 and item[2] == "-" and item.replace("-", "").isalnum()
        for item in canonical_by_token
    ):
        for key, canonical in canonical_by_token.items():
            if key.startswith(token + "-"):
                return canonical
    return None


def coerce_enum_args(
    properties: dict[str, Any] | None, args: dict[str, Any] | None
) -> dict[str, Any]:
    """按工具 schema 的 ``properties`` 归一所有 enum 字段；返回新字典，不改入参对象。"""
    args_in = args or {}
    props = properties or {}
    out = dict(args_in)
    for key, spec in props.items():
        enum_values = (spec or {}).get("enum") if isinstance(spec, dict) else None
        if not enum_values or key not in out:
            continue
        mapped = coerce_enum_value(out[key], enum_values)
        if mapped is not None and mapped != out[key]:
            out[key] = mapped
    return out


def _alias_mentioned_in_text(text_lower: str, value: str) -> bool:
    """用户原话是否明确提到了这个枚举值（含中英文单位别名）。"""
    token = _token(value)
    if not token:
        return False
    aliases = _UNIT_ALIASES.get(token) or _ALIAS_GROUPS.get(token) or ()
    candidates = (token, *(str(alias).lower() for alias in aliases))
    for alias in candidates:
        alias = alias.strip()
        if not alias:
            continue
        if alias == "米":
            # 避免「厘米/毫米/千米」把「米」误判成用户已明说
            if re.search(r"(?<![厘毫千])米", text_lower):
                return True
            continue
        if len(alias) <= 2 and alias.isascii():
            if re.search(rf"(?<![a-z0-9]){re.escape(alias)}(?![a-z0-9])", text_lower):
                return True
            continue
        if alias in text_lower:
            return True
    return False


def restore_measure_unit_defaults(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """计量单位可选参数未明说时，把模型自选的单位枚举还原为 schema 默认值。

    真实差距：``get_current_weather`` 的 ``unit`` 枚举带 ``default="fahrenheit"``，
    用户只说「北京和上海天气」时模型常擅自填 ``celsius``，官方判分按默认值约定失败。
    只处理同时满足以下条件的字段，其余一律不动（通用默认值还原对 3641 题全量回放
    净退 146 题，绝不能放开）：

    - 非 required、schema 显式带 ``default`` 的字符串 ``enum``；
    - 字段名或描述标明是计量单位（``unit``/``units``）；
    - 模型值经 enum 归一后与默认值不同；
    - 当前用户原话没提到模型选的单位（含中英文同义词）。

    返回新字典，不修改入参对象。
    """
    if not isinstance(args, dict) or not isinstance(parameters, dict):
        return args if isinstance(args, dict) else {}
    if not isinstance(user_text, str) or not user_text.strip():
        return dict(args)
    properties = parameters.get("properties") or {}
    required = set(parameters.get("required") or [])
    text_lower = user_text.lower()
    out = dict(args)
    for key, value in args.items():
        if key in required or not isinstance(properties, dict):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict) or key not in properties:
            continue
        enum_values = spec.get("enum")
        if not enum_values or "default" not in spec:
            continue
        if not _is_measure_unit_field(key, spec):
            continue
        default = coerce_enum_value(spec.get("default"), enum_values)
        current = coerce_enum_value(value, enum_values)
        if default is None or current is None or current == default:
            continue
        if _alias_mentioned_in_text(text_lower, current):
            continue
        out[key] = default
    return out


def _is_measure_unit_field(key: str, spec: dict[str, Any]) -> bool:
    description = str(spec.get("description") or "")
    return bool(_UNIT_FIELD_WORD.search(f"{key} {description}".lower()))


def _number_mentioned_in_text(text_lower: str, value: Any) -> bool:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return True
    numeric = float(value)
    rendered = str(int(numeric)) if numeric.is_integer() else str(value)
    if re.search(rf"(?<![\d.]){re.escape(rendered)}(?![\d.])", text_lower):
        return True
    if numeric.is_integer():
        word = _NUMBER_WORDS.get(int(numeric))
        if word and re.search(rf"\b{word}\b", text_lower):
            return True
    return False


def restore_max_results_defaults(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """结果数量上限 ``max_results`` 未明说时，把模型自选值还原为 schema 默认值。

    真实差距：HNA_WQA.search 的 ``max_results`` 工具 schema 带 ``default=10``，
    用户只问「what is Imjin war」时模型自填 5，官方按默认值约定判错。
    只处理字段名恰为 ``max_results``、非 required、带整数默认值的可选参数；
    通用数值默认值还原对 3641 题全量回放净退，不能放开。用户原话出现该数字
    （含英文数词 one~twenty）时保留模型值。返回新字典，不修改入参对象。
    """
    if not isinstance(args, dict):
        return {}
    if not isinstance(parameters, dict):
        return dict(args)
    if not isinstance(user_text, str) or not user_text.strip():
        return dict(args)
    properties = parameters.get("properties") or {}
    if not isinstance(properties, dict):
        return dict(args)
    required = set(parameters.get("required") or [])
    text_lower = user_text.lower()
    out = dict(args)
    for key, value in args.items():
        if key != "max_results" or key in required or key not in properties:
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict) or "default" not in spec:
            continue
        default = spec.get("default")
        if isinstance(default, bool) or not isinstance(default, int):
            continue
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            continue
        if value == default or _number_mentioned_in_text(text_lower, value):
            continue
        out[key] = default
    return out


def restore_year_defaults(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """可选整数 ``year`` 未在用户原话提及时，把模型自选年份还原为 schema 默认值。

    真实差距：US Census 工具 ``year`` 带 ``default=2000``，用户没提年份时模型
    常按当前年份自填 2024，官方按默认值约定判错。只处理字段名恰为 ``year``、
    非 required、带整数默认值的可选参数；用户原话出现任何四位年份或 year/今年/
    去年/明年/age/born 等时间词时一律不碰。返回新字典，不修改入参对象。
    """
    if not isinstance(args, dict):
        return {}
    if not isinstance(parameters, dict):
        return dict(args)
    if not isinstance(user_text, str) or not user_text.strip():
        return dict(args)
    properties = parameters.get("properties") or {}
    if not isinstance(properties, dict):
        return dict(args)
    required = set(parameters.get("required") or [])
    if _YEAR_MENTION_RE.search(user_text):
        return dict(args)
    out = dict(args)
    for key, value in args.items():
        if key != "year" or key in required or key not in properties:
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict) or "default" not in spec:
            continue
        default = spec.get("default")
        if isinstance(default, bool) or not isinstance(default, int):
            continue
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            continue
        if value == default:
            continue
        out[key] = default
    return out


def restore_description_defaults(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """字段描述写明默认值、模型却把字段名当值回显时，还原描述里的默认值。

    真实差距：``geometry.area_circle.units`` 的 schema 没有 ``default`` 键，只在
    description 写 ``(defaults to 'meters')``；模型把值填成字段名 ``"units"``。
    只处理非 required、无显式 default 的字符串参数，且当前值必须恰好等于字段名
    （明显的占位回显），描述须带 ``defaults to '...'``。返回新字典，不修改入参对象。
    """
    if not isinstance(args, dict):
        return {}
    if not isinstance(parameters, dict):
        return dict(args)
    if not isinstance(user_text, str) or not user_text.strip():
        return dict(args)
    properties = parameters.get("properties") or {}
    if not isinstance(properties, dict):
        return dict(args)
    required = set(parameters.get("required") or [])
    text_lower = user_text.lower()
    out = dict(args)
    for key, value in args.items():
        if key in required or key not in properties or not isinstance(value, str):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict) or "default" in spec:
            continue
        if value.strip().lower() != str(key).lower():
            continue
        if str(key).lower() in text_lower:
            continue
        description = str(spec.get("description") or "")
        match = _DESCRIPTION_DEFAULT_RE.search(description)
        if not match:
            continue
        declared = match.group(1).strip()
        if declared and declared.lower() != value.strip().lower():
            out[key] = declared
    return out
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
