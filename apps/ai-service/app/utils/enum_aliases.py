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

from typing import Any

__all__ = ["coerce_enum_value", "coerce_enum_args"]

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
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
