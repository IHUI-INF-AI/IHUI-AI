# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


"""工具描述质量基线(2026-12-15 立,缺口:12 个短描述 + 28 个必填参数无描述)。

四条底线,任何新增工具都必须满足(修完零违例,没有白名单):
1. name 非空且全局唯一;
2. description 非空且 ≥ 20 字符(短于此无法让模型区分工具用途);
3. input_schema 必须是 type=object;
4. required 里的每个参数都必须出现在 properties 且带 description
   (模型选参的唯一依据;BFCL 187 题 priority 传错值就是参数说明不足)。

可选参数不强制描述(参数名自明或带 default),但新增必填参数必须带。
"""

from __future__ import annotations

from app.services.mcp_server import _TOOLS

MIN_DESCRIPTION_CHARS = 20


def test_tool_names_unique_and_nonempty():
    names = [t.name for t in _TOOLS]
    assert all(names), "存在空名工具"
    assert len(names) == len(set(names)), f"工具名重复: {len(names) - len(set(names))} 个"


def test_every_tool_description_meets_min_length():
    weak = [
        (t.name, len((t.description or "").strip()))
        for t in _TOOLS
        if len((t.description or "").strip()) < MIN_DESCRIPTION_CHARS
    ]
    assert weak == [], f"描述过短或缺描述(需 ≥{MIN_DESCRIPTION_CHARS} 字符): {weak}"


def test_every_schema_is_object_type():
    bad = [
        t.name
        for t in _TOOLS
        if not isinstance(t.input_schema, dict) or t.input_schema.get("type") != "object"
    ]
    assert bad == [], f"input_schema 不是 object: {bad}"


def test_required_params_exist_and_have_description():
    missing_prop: list[str] = []
    missing_desc: list[str] = []
    for t in _TOOLS:
        schema = t.input_schema or {}
        props = schema.get("properties") or {}
        for pn in schema.get("required") or []:
            if pn not in props:
                missing_prop.append(f"{t.name}.{pn}")
                continue
            if not (props.get(pn) or {}).get("description"):
                missing_desc.append(f"{t.name}.{pn}")
    assert missing_prop == [], f"required 参数不在 properties 里: {missing_prop}"
    assert missing_desc == [], f"必填参数缺 description: {missing_desc}"


def test_enum_params_have_description():
    """枚举参数必须有 description 说明每个取值含义(2026-12-15 补)。

    枚举是模型最容易猜错的参数类型:只给 ["a","b","c"] 不给解释,模型只能按字面猜。
    本轮实测 22 个枚举参数无描述(含 review_pr.focus 的 security 档在 handler 支持、
    schema 却漏登,模型根本选不到该档),已全部补齐。
    """
    missing: list[str] = []
    for t in _TOOLS:
        props = (t.input_schema or {}).get("properties") or {}
        for pn, pv in props.items():
            if isinstance(pv, dict) and pv.get("enum"):
                if not (pv.get("description") or "").strip():
                    missing.append(f"{t.name}.{pn}")
    assert missing == [], f"枚举参数缺 description: {missing}"
