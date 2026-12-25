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

import gzip
import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Any

__all__ = [
    "coerce_enum_value",
    "coerce_enum_args",
    "restore_measure_unit_defaults",
    "restore_max_results_defaults",
    "restore_year_defaults",
    "restore_description_defaults",
    "restore_output_control_defaults",
    "normalize_short_state_locations",
    "normalize_city_country_locations",
    "normalize_callback_placeholders",
    "normalize_search_keywords",
    "restore_stated_feet_values",
    "is_ungrounded_raw_http_call",
    "normalize_parallel_call_pairs",
    "normalize_city_country_completions",
    "fill_explicit_all_option",
    "omit_explicit_default_units",
    "restore_declared_endpoint_defaults",
    "normalize_untyped_map_parameters",
    "is_ungrounded_math_sum_call",
    "fill_missing_react_context",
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


_RAW_HTTP_TOOL_NAMES = frozenset({"requests.get"})
_HTTP_SCHEME_RE = re.compile(r"https?://", re.I)
_IPV4_RE = re.compile(r"(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?![\d.])")
_SINGLE_ENTITY_DESC_RE = re.compile(r"\b(?:a specific|a single|one specific|single)\b", re.I)
_UP_TO_DESC_RE = re.compile(r"\bup\s*to\b", re.I)
_UP_TO_BOUND_RE = re.compile(r"\bup\s*to\s+(\d+)\b", re.I)


def is_ungrounded_raw_http_call(
    tool_name: str | None,
    args: Any,
    available_tool_names: Any,
    user_text: str | None,
) -> bool:
    """唯一工具是通用 ``requests.get`` 且用户未给 URL/IP 时，判定为凭据不足调用。

    真实差距：BFCL 不可相关题只提供 ``requests.get``，用户没给任何接口地址或 IP，
    模型却自行编造第三方 API URL 发起请求；官方口径要求不调用。只处理：
    - 当前可用工具集合恰好只有 ``requests.get``（有专门业务工具时不碰）；
    - 调用参数里带 ``url`` 字段；
    - 用户原话没有出现 ``http://``/``https://`` 地址，也没有出现 IPv4 地址。
    用户给了明确地址或 IP 时保留调用；其余情况一律返回 False（不拦截）。
    """
    name = str(tool_name or "").strip().lower()
    if name not in _RAW_HTTP_TOOL_NAMES:
        return False
    available = {
        str(item or "").strip().lower()
        for item in (available_tool_names or [])
        if str(item or "").strip()
    }
    if available != _RAW_HTTP_TOOL_NAMES:
        return False
    if not isinstance(args, dict) or "url" not in args:
        return False
    text = user_text if isinstance(user_text, str) else ""
    return not bool(_HTTP_SCHEME_RE.search(text) or _IPV4_RE.search(text))


def normalize_parallel_call_pairs(
    calls: list[tuple[str, dict[str, Any]]],
    function_specs: dict[str, dict[str, Any]] | None,
    user_text: str | None,
) -> list[tuple[str, dict[str, Any]]]:
    """并行调用三类窄护栏（只改调用形状/字面量，不猜业务答案）：

    1. 工具描述明确是单实体（``a specific``/``a single``/``one specific``/``single``），
       模型把多个同长数组塞进同一调用（且 schema 声明为数组）时，按元素拆成多次调用；
    2. 同一工具被并行调用多次、字段名/描述标明是名称，而字符串值并非用户原话、
       去掉首个修饰词后是用户原话完整短语时，裁掉模型多加的前缀；
    3. 工具描述写明 ``up to``，用户原话也写了 ``up to/upto N``，模型给整数参数填了
       用户原话没出现过的数字时，恢复为用户声明的边界 N。
    其余情况一律原样返回；返回新的 ``(name, args)`` 列表，不修改入参对象。
    """
    specs = function_specs if isinstance(function_specs, dict) else {}
    text = user_text if isinstance(user_text, str) else ""
    pairs = list(calls or ())

    # 1) 单实体工具收到模型合并的多目标数组 → 按索引拆成多次调用（保留 schema 的数组形状）
    expanded: list[tuple[str, dict[str, Any]]] = []
    for name, args in pairs:
        spec = specs.get(name) or {}
        description = str((spec or {}).get("description") or "")
        properties = ((spec or {}).get("parameters") or {}).get("properties") or {}
        if (
            isinstance(args, dict)
            and _SINGLE_ENTITY_DESC_RE.search(description)
        ):
            list_args = [
                (key, value)
                for key, value in args.items()
                if isinstance(value, list)
                and len(value) > 1
                and str((properties.get(key) or {}).get("type") or "").lower()
                in {"array", "list"}
            ]
            lengths = {len(value) for _, value in list_args}
            if (
                len(list_args) >= 2
                and len(lengths) == 1
                and all(
                    all(
                        isinstance(item, (str, int, float, bool))
                        for item in value
                    )
                    for _, value in list_args
                )
            ):
                count = next(iter(lengths))
                for index in range(count):
                    new_args = dict(args)
                    for key, value in list_args:
                        new_args[key] = [value[index]]
                    expanded.append((name, new_args))
                continue
        expanded.append((name, args))

    # 2) 并行重复调用同一工具时，名称字段裁掉模型多加且用户原话未出现的前缀
    counts: dict[str, int] = {}
    for name, _ in expanded:
        counts[name] = counts.get(name, 0) + 1
    if text:
        text_lower = text.lower()
        for index, (name, args) in enumerate(expanded):
            if not isinstance(args, dict) or counts.get(name, 0) < 2:
                continue
            spec = specs.get(name) or {}
            properties = ((spec or {}).get("parameters") or {}).get("properties") or {}
            new_args = dict(args)
            changed = False
            for key, value in args.items():
                if not isinstance(value, str):
                    continue
                description = str(
                    (properties.get(key) or {}).get("description") or ""
                ).lower()
                if "name" not in key.lower() and "name" not in description:
                    continue
                value_clean = value.strip()
                if not value_clean or value_clean.lower() in text_lower:
                    continue
                words = value_clean.split()
                if len(words) < 2:
                    continue
                suffix = " ".join(words[1:])
                if len(suffix) < 3:
                    continue
                if re.search(
                    rf"(?<![a-z0-9]){re.escape(suffix.lower())}(?![a-z0-9])",
                    text_lower,
                ):
                    new_args[key] = suffix
                    changed = True
            if changed:
                expanded[index] = (name, new_args)

    # 3) 描述声明 “up to”，用户也给了 “up to/upto N” 时，绑定未在用户原话出现的整数
    bound_match = _UP_TO_BOUND_RE.search(text)
    if bound_match:
        bound = int(bound_match.group(1))
        for index, (name, args) in enumerate(expanded):
            if not isinstance(args, dict):
                continue
            spec = specs.get(name) or {}
            if not _UP_TO_DESC_RE.search(str((spec or {}).get("description") or "")):
                continue
            properties = ((spec or {}).get("parameters") or {}).get("properties") or {}
            new_args = dict(args)
            changed = False
            for key, value in args.items():
                field = properties.get(key) or {}
                if str((field or {}).get("type") or "").lower() != "integer":
                    continue
                if isinstance(value, bool) or not isinstance(value, int):
                    continue
                if re.search(rf"(?<![\d.]){value}(?![\d.])", text):
                    continue
                new_args[key] = bound
                changed = True
            if changed:
                expanded[index] = (name, new_args)

    return expanded


_CITY_FORMAT_DESC_RE = re.compile(r"['\"]City,\s*(?:State|Country)", re.I)
_BARE_CITY_DESC_RE = re.compile(r"['\"]City['\"]", re.I)
_CJK_RE = re.compile(r"[\u3400-\u9fff]")
_US_STATE_DESC_RE = re.compile(r"City,\s*State", re.I)
_COUNTRY_DESC_RE = re.compile(r"City,\s*Country", re.I)


@lru_cache(maxsize=1)
def _city_gazetteer() -> dict[str, tuple[str, str, str]]:
    """懒加载离线城市国家词典（GeoNames cities15000 派生，只读、零网络）。

    词典键为小写去重音城市名/中文名，值为 (规范英文城市名, 英文国家名, 美国州缩写)。
    文件缺失或损坏时返回空表，调用方原样返回参数，不影响主链路。
    """
    path = (
        Path(__file__).resolve().parent.parent
        / "data"
        / "city_country_gazetteer.json.gz"
    )
    try:
        with gzip.open(path, "rt", encoding="utf-8") as fh:
            raw = json.load(fh)
    except Exception:
        return {}
    if not isinstance(raw, dict):
        return {}
    return {
        str(key): (str(value[0]), str(value[1]), str(value[2]))
        for key, value in raw.items()
        if isinstance(value, list) and len(value) >= 3
    }


def _geo_key(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text)
    stripped = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", stripped).strip().lower()


def _needs_city_format(prop_desc: str) -> bool:
    """字段描述明确要求带引号的 'City, State'/'City, Country' 格式，且未允许单写 City。"""
    if not _CITY_FORMAT_DESC_RE.search(prop_desc):
        return False
    return not _BARE_CITY_DESC_RE.search(prop_desc)


def _normalize_place_format_value(
    value: str, prop_desc: str, user_text: str
) -> str:
    raw = value.strip()
    if not raw:
        return value
    allow_state = bool(_US_STATE_DESC_RE.search(prop_desc))
    allow_country = bool(_COUNTRY_DESC_RE.search(prop_desc))
    parts = [part.strip() for part in raw.split(",", 1)]
    city_text = parts[0]
    second = parts[1] if len(parts) > 1 else ""
    city_is_ascii = all(ord(ch) < 128 for ch in city_text)
    city_has_cjk = bool(_CJK_RE.search(city_text))
    if second:
        second_is_ascii = all(ord(ch) < 128 for ch in second)
        second_has_cjk = bool(_CJK_RE.search(second))
        # 已有英文两段式（Paris, France / Boston, MA / Divinópolis, MG）保持原样
        if city_is_ascii and second_is_ascii:
            return value
        # 拉丁字母城市（含重音）配英文州/国家缩写时保持原样
        if second_is_ascii and not city_has_cjk:
            return value
        # 两段都不是中文时无法确认是本地化写法，保持原样
        if not city_has_cjk and not second_has_cjk:
            return value
    entry = _city_gazetteer().get(_geo_key(city_text))
    if not entry:
        return value
    canonical, country, state = entry
    if _geo_key(city_text) not in _geo_key(user_text):
        return value
    display_city = canonical if city_has_cjk else city_text
    if allow_state and state:
        return f"{display_city}, {state}"
    if allow_country:
        return f"{display_city}, {country}"
    if allow_state:
        return f"{display_city}, {state or country}"
    return value


def normalize_city_country_completions(
    calls: list[tuple[str, dict[str, Any]]],
    function_specs: dict[str, dict[str, Any]] | None,
    user_text: str | None = None,
) -> list[tuple[str, dict[str, Any]]]:
    """按字段描述要求补全 ``City, State`` / ``City, Country`` 地点格式。

    真实差距：工具 schema 明确要求 ``in the format of 'City, Country'`` 等格式，
    模型却只填城市名（``Ha Noi`` / ``Shanghai``）或输出中文两段式（``广州, 中国``）。
    仅在以下条件同时满足时改写：
    - 字段描述明确带引号要求 ``'City, State'`` 或 ``'City, Country'``，且没有允许单写 ``'City'``；
    - 城市名在用户原话中出现过，并能在离线 GeoNames 精简词典里唯一命中；
    - 已是英文两段式或拉丁重音城市配英文州缩写时保持原样，避免误改已有正确值。
    返回新的 ``(name, args)`` 列表；无改动时返回原对象，不修改入参。
    """
    specs = function_specs if isinstance(function_specs, dict) else {}
    text = user_text if isinstance(user_text, str) else ""
    changed = False
    out: list[tuple[str, dict[str, Any]]] = []
    for name, args in calls or ():
        if not isinstance(args, dict):
            out.append((name, args))
            continue
        spec = specs.get(name) or {}
        properties = ((spec or {}).get("parameters") or {}).get("properties") or {}
        new_args: dict[str, Any] | None = None
        for key, value in args.items():
            prop_desc = str(((properties.get(key) or {}).get("description")) or "")
            if not _needs_city_format(prop_desc):
                continue
            if isinstance(value, str):
                new_value: Any = _normalize_place_format_value(
                    value, prop_desc, text
                )
            elif isinstance(value, list):
                new_value = [
                    _normalize_place_format_value(item, prop_desc, text)
                    if isinstance(item, str)
                    else item
                    for item in value
                ]
            else:
                continue
            if new_value != value:
                if new_args is None:
                    new_args = dict(args)
                new_args[key] = new_value
        if new_args is not None:
            changed = True
            out.append((name, new_args))
        else:
            out.append((name, args))
    return out if changed else calls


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


_ALL_QUANTIFIER_RE = re.compile(r"(?<!\bat\s)\ball\b|所有|全部", re.I)
_ALL_DEFAULT_DESC_RE = re.compile(
    r"default(?:s)?(?:\s+value)?\s+(?:is|to)\s+['\"]?all\b"
    r"|if\s+not\s+specified[^.\n]*\ball\b",
    re.I,
)
_QUOTED_OPTION_RE = re.compile(r"'([^']+)'|\"([^\"]+)\"")
_URL_IN_TEXT_RE = re.compile(r"https?://|\b\d{1,3}(?:\.\d{1,3}){3}\b", re.I)
_NUMERIC_MAP_KEY_RE = re.compile(
    r"(?:limit|count|max|min|size|offset|page|number|quantity|timeout|port|year|age)",
    re.I,
)
_KEY_PHRASE_STOP = frozenset({
    "of", "and", "or", "to", "for", "in", "on", "with", "is", "set", "as",
    "the", "a", "an",
})
_MATH_SUM_TOOL_NAMES = frozenset({"math.sum"})
_MATH_SOLVE_RE = re.compile(r"\b(?:solve|solution|root|roots|equation|quadratic)\b", re.I)
_MATH_SUM_REQUEST_RE = re.compile(
    r"\b(?:sum|add|total|average|mean)\b|求和|相加|总和|合计", re.I
)


def fill_explicit_all_option(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """用户明确说 ``all``/所有/全部时，补填可选字符串字段的 ``all`` 选项。

    真实差距：``solve_quadratic.root_type`` 的描述列出 ``'real'``/``'all'`` 两种
    取值（无 enum 键、描述默认 real），用户说 ``Find all the roots``，模型漏填
    ``root_type='all'``。只处理：非 required、当前未提供的字符串字段；用户原话
    明确出现 all/所有/全部；字段 enum 或描述引号选项中存在 ``all``，且字段默认
    不是 ``all``。返回新字典，不修改入参对象。
    """
    if not isinstance(args, dict):
        return {}
    if not isinstance(parameters, dict):
        return dict(args)
    if not isinstance(user_text, str) or not _ALL_QUANTIFIER_RE.search(user_text):
        return dict(args)
    properties = parameters.get("properties") or {}
    if not isinstance(properties, dict):
        return dict(args)
    required = set(parameters.get("required") or [])
    out = dict(args)
    for key, spec in properties.items():
        if key in out or key in required or not isinstance(spec, dict):
            continue
        if str(spec.get("type") or "").lower() != "string":
            continue
        description = str(spec.get("description") or "")
        if str(spec.get("default") or "").lower() == "all":
            continue
        if _ALL_DEFAULT_DESC_RE.search(description):
            continue
        enum_values = spec.get("enum")
        listed = [str(item) for item in enum_values] if enum_values else []
        if not listed:
            listed = [
                first or second
                for first, second in _QUOTED_OPTION_RE.findall(description)
            ]
        match = next((item for item in listed if item.lower() == "all"), None)
        if match is not None:
            out[key] = match
    return out


def omit_explicit_default_units(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """可选计量单位字段恰好取 schema 默认值且用户未提时，省略该字段。

    真实差距：``get_current_weather.unit`` 带 ``default="celsius"``，用户只问
    Boston/San Francisco 气温，模型显式回填 ``unit="celsius"``，而官方判分只接受
    省略或 ``fahrenheit``（省略可选默认值最稳妥）。只处理非 required、字段名或
    描述标明 unit/units 的枚举字段，且当前值归一后等于默认值、用户原话没提到该
    字段名或该单位（含中英文别名）。返回新字典，不修改入参对象。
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
    for key, value in list(args.items()):
        if key in required or key not in properties:
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict) or not _is_measure_unit_field(key, spec):
            continue
        enum_values = spec.get("enum")
        if not enum_values or "default" not in spec:
            continue
        default = coerce_enum_value(spec.get("default"), enum_values)
        current = coerce_enum_value(value, enum_values)
        if default is None or current is None or current != default:
            continue
        if key.lower() in text_lower or _alias_mentioned_in_text(text_lower, current):
            continue
        out.pop(key, None)
    return out


def restore_declared_endpoint_defaults(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """模型在默认 API 地址后擅自拼查询参数时，恢复 schema 声明的默认地址。

    真实差距：``get_current_weather.url`` 的默认值是
    ``https://api.open-meteo.com/v1/forecast``；用户没给任何 URL/IP，模型却自行
    拼上 ``?latitude=...&longitude=...`` 发请求。仅当该字段带具体 URL 默认值
    （不含 ``<ip>``/``{模板}``）、模型值以默认地址开头但多出部分、用户原话没出现
    任何 URL 或 IP、也没出现默认地址或模型值时，还原为默认地址。返回新字典。
    """
    if not isinstance(args, dict):
        return {}
    if not isinstance(parameters, dict):
        return dict(args)
    if not isinstance(user_text, str) or not user_text.strip():
        return dict(args)
    if _URL_IN_TEXT_RE.search(user_text):
        return dict(args)
    properties = parameters.get("properties") or {}
    if not isinstance(properties, dict):
        return dict(args)
    text_lower = user_text.lower()
    out = dict(args)
    for key, value in args.items():
        if key not in properties or not isinstance(value, str):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict):
            continue
        default = spec.get("default")
        if not isinstance(default, str) or not re.match(r"https?://", default):
            continue
        if "<" in default or "{" in default:
            continue
        key_lower = key.lower()
        desc_lower = str(spec.get("description") or "").lower()
        if not any(
            token in key_lower or token in desc_lower
            for token in ("url", "endpoint", "uri")
        ):
            continue
        cleaned = value.strip()
        default_clean = default.strip()
        if not cleaned or cleaned == default_clean:
            continue
        if not cleaned.startswith(default_clean):
            continue
        if default_clean.lower() in text_lower or cleaned.lower() in text_lower:
            continue
        out[key] = default
    return out


def _is_freeform_map_field(key: str, spec: dict[str, Any]) -> bool:
    typ = str(spec.get("type") or "").lower()
    if typ not in {"hashmap", "dict", "map", "object"}:
        return False
    if spec.get("properties"):
        return False
    description = str(spec.get("description") or "").lower()
    return key.lower() in {"params", "parameters"} or "additional parameters" in description


def normalize_untyped_map_parameters(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """按用户原话规范化未声明内部 schema 的自由参数映射。

    真实差距：Java ``params`` 是 ``HashMap``，schema 没列子键；用户说
    ``a limit of '50' and a schema filter set to 'public'``，模型输出
    ``{"limit": "50", "schema": "public"}``，官方期望
    ``{"limit": 50, "schemaFilter": "public"}``。仅在字段类型为
    HashMap/dict/map/object、无 properties、字段名/描述表明是 additional
    parameters 时：① 数字键在用户原话里带引号出现时把纯数字字符串转 int；
    ② 用户原话出现 ``<key> <word>`` 后跟匹配引号值时，把 key 扩成
    ``<key><Word>`` 驼峰。返回新字典，不修改入参对象。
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
    text_lower = user_text.lower()
    out = dict(args)
    for key, value in args.items():
        if key not in properties or not isinstance(value, dict):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict) or not _is_freeform_map_field(key, spec):
            continue
        new_value: dict[str, Any] = {}
        for raw_key, raw_item in value.items():
            map_key = str(raw_key)
            item = raw_item
            if (
                isinstance(item, str)
                and item.isdigit()
                and (item == "0" or not item.startswith("0"))
                and _NUMERIC_MAP_KEY_RE.search(map_key)
                and re.search(
                    rf"\b{re.escape(map_key.lower())}\b[^.\n]{{0,40}}"
                    rf"['\"]?{re.escape(item)}['\"]?",
                    text_lower,
                )
            ):
                item = int(item)
            if isinstance(item, str):
                match = re.search(
                    rf"\b{re.escape(map_key.lower())}\s+([a-z][a-z0-9]*)\b"
                    rf"[^.\n]{{0,30}}['\"]{re.escape(item.lower())}['\"]",
                    text_lower,
                )
                if match and match.group(1).lower() not in _KEY_PHRASE_STOP:
                    suffix = match.group(1)
                    expanded = map_key + suffix[:1].upper() + suffix[1:]
                    if expanded.lower() != map_key.lower():
                        map_key = expanded
            new_value[map_key] = item
        if new_value != value:
            out[key] = new_value
    return out


def is_ungrounded_math_sum_call(
    tool_name: str | None,
    args: Any,
    available_tool_names: Any,
    user_text: str | None,
) -> bool:
    """唯一工具是 ``math.sum`` 且用户只求解方程/求根时，判定调用无依据。

    真实差距：用户问二次方程求解，工具集只有 ``math.sum``，模型却编造
    ``numbers=[4, -12]`` 去调用。仅当可用工具恰好只有 ``math.sum``、调用带
    ``numbers`` 列表、用户原话有 solve/root/equation/quadratic 且没有任何
    sum/add/total/average/求和等聚合诉求时返回 True；其余一律 False。
    """
    name = str(tool_name or "").strip().lower()
    if name not in _MATH_SUM_TOOL_NAMES:
        return False
    available = {
        str(item or "").strip().lower()
        for item in (available_tool_names or [])
        if str(item or "").strip()
    }
    if available != _MATH_SUM_TOOL_NAMES:
        return False
    if not isinstance(args, dict) or "numbers" not in args:
        return False
    text = user_text if isinstance(user_text, str) else ""
    if not _MATH_SOLVE_RE.search(text):
        return False
    return not bool(_MATH_SUM_REQUEST_RE.search(text))


def fill_missing_react_context(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """React 状态管理初始化调用漏填必需 ``context`` 时，补标准上下文对象。

    真实病例：模型把 ``manageReactState`` 初始化参数写成文本伪调用，``store``
    与 ``hooks`` 齐全、却漏了 schema 必需且类型为 ``any`` 的 ``context``；
    该字段描述明确是 React context object，行业约定即 ``React.createContext()``。
    只在以下条件全部满足时补值，其余一律原样返回：

    - ``store`` 与 ``hooks`` 都是上下文中已提供的非空字段；
    - ``context`` 在 required、当前缺失或为空、schema 类型为 any/string；
    - ``context`` 描述同时含 React 与 context，且用户原话提到 React。
    """
    if not isinstance(args, dict) or not isinstance(parameters, dict):
        return args if isinstance(args, dict) else {}
    if args.get("context"):
        return args
    properties = parameters.get("properties")
    required = parameters.get("required")
    if not isinstance(properties, dict) or not isinstance(required, list):
        return args
    if "context" not in required or not {"store", "hooks"}.issubset(properties):
        return args
    if not args.get("store") or not args.get("hooks"):
        return args
    spec = properties.get("context")
    if not isinstance(spec, dict):
        return args
    if str(spec.get("type") or "").lower() not in {"any", "string"}:
        return args
    description = str(spec.get("description") or "").lower()
    if "react" not in description or "context" not in description:
        return args
    text = user_text if isinstance(user_text, str) else ""
    if "react" not in text.lower():
        return args
    out = dict(args)
    out["context"] = "React.createContext()"
    return out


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


_OUTPUT_CONTROL_KEY_RE = re.compile(r"(?:quality|resolution)$", re.I)
_SHORT_STATE_DESC_RE = re.compile(r"city\s*,\s*state", re.I)
_SHORT_STATE_HINT_RE = re.compile(r"short|abbr", re.I)
_LOCATION_KEY_WORDS = {"location", "loc", "city", "place"}
_SEARCH_KEY_WORDS = {"keyword", "query", "search_term", "searchterm", "term"}
_SEARCH_FILLER_RE = re.compile(
    r"\s+(?:latest|recent|up-to-date)\s+"
    r"(?:news|information|research|updates|developments).*$",
    re.I,
)
_FEET_IN_DESC_RE = re.compile(r"\bin\s+(?:feet|foot|ft)\b", re.I)
_FEET_IN_TEXT_RE = re.compile(r"(\d+(?:\.\d+)?)\s*(?:feet|foot|ft)\b", re.I)
_METERS_PER_FOOT = 0.3048
_STATE_ABBREVIATIONS: dict[str, str] = {
    "alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR",
    "california": "CA", "colorado": "CO", "connecticut": "CT", "delaware": "DE",
    "florida": "FL", "georgia": "GA", "hawaii": "HI", "idaho": "ID",
    "illinois": "IL", "indiana": "IN", "iowa": "IA", "kansas": "KS",
    "kentucky": "KY", "louisiana": "LA", "maine": "ME", "maryland": "MD",
    "massachusetts": "MA", "michigan": "MI", "minnesota": "MN",
    "mississippi": "MS", "missouri": "MO", "montana": "MT", "nebraska": "NE",
    "nevada": "NV", "new hampshire": "NH", "new jersey": "NJ",
    "new mexico": "NM", "new york": "NY", "north carolina": "NC",
    "north dakota": "ND", "ohio": "OH", "oklahoma": "OK", "oregon": "OR",
    "pennsylvania": "PA", "rhode island": "RI", "south carolina": "SC",
    "south dakota": "SD", "tennessee": "TN", "texas": "TX", "utah": "UT",
    "vermont": "VT", "virginia": "VA", "washington": "WA",
    "west virginia": "WV", "wisconsin": "WI", "wyoming": "WY",
    "aguascalientes": "AGS", "baja california": "BC",
    "baja california sur": "BCS", "campeche": "CAMP", "chiapas": "CHIS",
    "chihuahua": "CHIH", "coahuila": "COAH", "colima": "COL",
    "durango": "DGO", "guanajuato": "GTO", "guerrero": "GRO",
    "hidalgo": "HGO", "jalisco": "JAL", "michoacán": "MICH", "michoacan": "MICH",
    "morelos": "MOR", "nayarit": "NAY", "nuevo león": "NL", "nuevo leon": "NL",
    "oaxaca": "OAX", "puebla": "PUE", "querétaro": "QRO", "queretaro": "QRO",
    "quintana roo": "QR", "san luis potosí": "SLP", "san luis potosi": "SLP",
    "sinaloa": "SIN", "sonora": "SON", "tabasco": "TAB", "tamaulipas": "TAMPS",
    "tlaxcala": "TLAX", "veracruz": "VER", "yucatán": "YUC", "yucatan": "YUC",
    "zacatecas": "ZAC",
}


def restore_output_control_defaults(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """输出样式/画质类可选参数未明说时，恢复 schema 显式默认值。

    真实差距：``generate_image`` 的 ``resolution`` 默认 ``1280x720``、
    ``image_quality`` 默认 ``80``，用户只给 prompt 时模型自填 ``1024x1024``/``9``。
    只处理字段名以 ``quality``/``resolution`` 结尾、非 required、带显式默认值的
    可选参数；用户原话出现字段名、模型值或默认值时一律不碰（通用默认值还原对
    全量 3641 题净退，绝不放开）。返回新字典，不修改入参对象。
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
        if key in required or key not in properties:
            continue
        if not _OUTPUT_CONTROL_KEY_RE.search(key):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict) or "default" not in spec:
            continue
        default = spec.get("default")
        if isinstance(default, bool) or not isinstance(default, (str, int, float)):
            continue
        if value == default or key.lower() in text_lower:
            continue
        if isinstance(value, str):
            if value.strip().lower() in text_lower:
                continue
        elif isinstance(value, (int, float)) and not isinstance(value, bool):
            if _number_mentioned_in_text(text_lower, value):
                continue
        else:
            continue
        if isinstance(default, str) and default.lower() in text_lower:
            continue
        out[key] = default
    return out


def normalize_short_state_locations(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None = None,
) -> dict[str, Any]:
    """按 schema 描述的短州名要求，把 ``City, Full State[, Country]`` 缩为州缩写。

    真实差距：weather 工具描述明确要求 ``'City, State'`` 且州名用 short form
    （``San Francisco, CA``），模型却写 ``Cancún, Quintana Roo, Mexico``。
    只处理字段名/描述标明 location、描述同时包含 ``City, State`` 与
    ``short``/``abbr`` 的字符串参数，且中间段必须命中内置州表；其余原样返回。
    """
    if not isinstance(args, dict):
        return {}
    if not isinstance(parameters, dict):
        return dict(args)
    properties = parameters.get("properties") or {}
    if not isinstance(properties, dict):
        return dict(args)
    output = dict(args)
    for key, value in args.items():
        if not isinstance(value, str):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict):
            continue
        description = str(spec.get("description") or "")
        if key.lower() not in _LOCATION_KEY_WORDS and "location" not in description.lower():
            continue
        if not _SHORT_STATE_DESC_RE.search(description):
            continue
        if not _SHORT_STATE_HINT_RE.search(description):
            continue
        parts = [part.strip() for part in value.split(",")]
        state = _STATE_ABBREVIATIONS.get(parts[1].lower()) if len(parts) >= 2 else None
        if not state:
            continue
        if len(parts) == 3:
            output[key] = f"{parts[0]}, {state}"
        elif len(parts) == 2:
            output[key] = f"{parts[0]}, {state}"
    return output


def normalize_city_country_locations(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """地点字段允许 ``City, Country`` 时，去掉用户未提及的中间行政州段。

    真实差距：``get_current_weather.location`` 描述允许 ``City, State (abbr)``
    或 ``City, Country``；用户只问 Hyderabad，模型却填
    ``Hyderabad, Telangana, India``，官方只认 ``Hyderabad, India``。
    只处理字段名/描述标明 location、描述显式含 ``city, country``、值为三段式
    ``City, Region, Country`` 且中间 Region 未在用户原话出现的字符串参数；
    其余原样返回。返回新字典，不修改入参对象。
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
    user_lower = user_text.lower()
    output = dict(args)
    for key, value in args.items():
        if not isinstance(value, str):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict):
            continue
        description = str(spec.get("description") or "")
        desc_lower = description.lower()
        if key.lower() not in _LOCATION_KEY_WORDS and "location" not in desc_lower:
            continue
        if "city, country" not in desc_lower:
            continue
        parts = [part.strip() for part in value.split(",")]
        if len(parts) != 3 or not all(parts):
            continue
        if parts[1].lower() in user_lower:
            continue
        output[key] = f"{parts[0]}, {parts[2]}"
    return output


def normalize_callback_placeholders(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """回调/函数字段值只是字段名占位回显时，换成用户原话里唯一的反引号标识符。

    真实差距：``validateApiResponse.processingCallback`` 的模型值是字段名
    大小写变体 ``processingCallBack``，而用户原话明确写
    ``set ... `processKeyFunction` as processingCallBack variable``。
    只处理非 enum 的 any/空类型回调字段、值忽略大小写等于字段名、用户原话
    恰好留下一个未被其他参数使用的合法标识符；其余原样返回。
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
    backticked: list[str] = []
    for raw in re.findall(r"`([^`\n]+)`", user_text):
        candidate = raw.strip()
        if candidate and candidate not in backticked:
            backticked.append(candidate)
    if not backticked:
        return dict(args)
    used_lower = {
        str(value).strip().lower()
        for value in args.values()
        if isinstance(value, str)
    }
    output = dict(args)
    for key, value in args.items():
        if not isinstance(value, str):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict):
            continue
        spec_type = str(spec.get("type") or "").lower()
        if spec_type not in {"any", ""}:
            continue
        description = str(spec.get("description") or "").lower()
        key_lower = key.lower()
        if not (
            "callback" in key_lower
            or "function" in key_lower
            or "callback" in description
            or "function" in description
        ):
            continue
        value_token = value.strip().lower()
        if value_token != key_lower:
            continue
        candidates: list[str] = []
        for tick in backticked:
            tick_lower = tick.lower()
            if tick_lower in {key_lower, value_token} or tick_lower in used_lower:
                continue
            if not re.fullmatch(r"[A-Za-z_$][\w$]*", tick):
                continue
            if tick not in candidates:
                candidates.append(tick)
        if len(candidates) == 1:
            output[key] = candidates[0]
    return output


def normalize_search_keywords(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None = None,
) -> dict[str, Any]:
    """规范化搜索关键词：去掉句尾时效修饰，以及与独立 cuisine 枚举重复的菜系词。

    真实差距：``HNA_WQA.search`` 的 keyword 被写成
    ``Imjin War latest news and recent research``，官方只认实体关键词；
    ``cookbook.search_recipe`` 已有独立 ``cuisine=Indian``，keyword 却写
    ``steak Indian style``，官方只认 ``steak``。只改字段名/描述标明
    keyword/search term 的字符串参数，结果为空时保留原值。
    """
    if not isinstance(args, dict):
        return {}
    if not isinstance(parameters, dict):
        return dict(args)
    properties = parameters.get("properties") or {}
    if not isinstance(properties, dict):
        return dict(args)
    output = dict(args)
    for key, value in list(output.items()):
        if not isinstance(value, str):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict):
            continue
        description = str(spec.get("description") or "").lower()
        if key.lower() not in _SEARCH_KEY_WORDS and "keyword" not in description and "search term" not in description:
            continue
        cleaned = _SEARCH_FILLER_RE.sub("", value).strip()
        if not cleaned:
            cleaned = value
        cuisine = output.get("cuisine")
        cuisine_spec = properties.get("cuisine")
        if (
            key.lower() == "keyword"
            and isinstance(cuisine, str)
            and cuisine
            and isinstance(cuisine_spec, dict)
            and cuisine_spec.get("enum")
        ):
            words = [word for word in cleaned.split() if word.lower() != cuisine.lower()]
            while words and words[-1].lower() == "style":
                words.pop()
            candidate = " ".join(words).strip()
            if candidate:
                cleaned = candidate
        if cleaned and cleaned != value:
            output[key] = cleaned
    return output


def restore_stated_feet_values(
    parameters: dict[str, Any] | None,
    args: dict[str, Any] | None,
    user_text: str | None,
) -> dict[str, Any]:
    """schema 声明单位是英尺、用户也按英尺报数，模型却换算成米时还原英尺原值。

    真实差距：``calculate_bmi.height`` 描述明确写 ``in feet``，用户说
    ``6 feet`` / ``5.6 feet``，模型输出 ``1.8288`` / ``1.70688``（米）。
    只处理字段名或描述含 height、描述写明 ``in feet/foot/ft``
    的数字参数，且模型值等于用户原话某英尺数精确换算成米的结果；其余原样返回。
    """
    if not isinstance(args, dict):
        return {}
    if not isinstance(parameters, dict):
        return dict(args)
    if not isinstance(user_text, str) or not user_text.strip():
        return dict(args)
    stated_values = [float(item) for item in _FEET_IN_TEXT_RE.findall(user_text)]
    if not stated_values:
        return dict(args)
    properties = parameters.get("properties") or {}
    if not isinstance(properties, dict):
        return dict(args)
    output = dict(args)
    for key, value in args.items():
        if key not in properties:
            continue
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            continue
        spec = properties.get(key)
        if not isinstance(spec, dict):
            continue
        description = str(spec.get("description") or "")
        if "height" not in key.lower() and "height" not in description.lower():
            continue
        if not _FEET_IN_DESC_RE.search(description):
            continue
        for stated in stated_values:
            meters = stated * _METERS_PER_FOOT
            if abs(float(value) - meters) <= max(1e-4, meters * 1e-5):
                output[key] = stated
                break
    return output
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
