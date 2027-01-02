# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""静态 HTML / MCP Apps 字体统一回归锁（第 25 批）。"""

from __future__ import annotations

from app.core.static_html_fonts import (
    FONT_STACK,
    embedded_font_style_tag,
    ensure_font_style_tag,
    font_style_tag,
)
from app.services.ui_apps import TOOL_UI_MAP, render_ui
from app.tools import artifact_tools, chart_tools, report_tools


def test_font_style_tag_prefers_same_origin_and_falls_back_to_public_origin() -> None:
    tag = font_style_tag()
    assert 'data-ihui-fonts="v1"' in tag
    assert "@font-face" in tag
    assert "font-family:'HarmonyOS Sans SC'" in tag
    assert FONT_STACK in tag
    assert "kbd, kbd *" not in tag
    assert "font-weight:300" in tag
    for filename in (
        "HarmonyOS_SansSC_Light.woff2",
        "HarmonyOS_SansSC_Regular.gb2312-l12.woff2",
        "HarmonyOS_SansSC_Medium.gb2312-l1.woff2",
        "HarmonyOS_SansSC_Bold.gb2312-l1.woff2",
    ):
        assert f"/fonts/{filename}" in tag
        assert f"https://api.aizhs.top/fonts/{filename}" in tag


def test_embedded_font_style_tag_is_self_contained_woff2() -> None:
    tag = embedded_font_style_tag()
    assert 'data-ihui-fonts="v1"' in tag
    assert "data:font/woff2;base64," in tag
    assert tag.count("data:font/woff2;base64,") == 4
    assert "font-family:'HarmonyOS Sans SC'" in tag
    for weight in ("300", "400", "500", "600 800"):
        assert f"font-weight:{weight}" in tag
    assert "https://" not in tag
    assert "http://" not in tag


def test_mcp_app_shell_embeds_project_font_without_external_dependency() -> None:
    for uri in TOOL_UI_MAP.values():
        html = render_ui(uri)
        assert html is not None
        assert 'data-ihui-fonts="v1"' in html
        assert "data:font/woff2;base64," in html
        assert "https://" not in html
        assert "http://" not in html


def test_python_report_and_chart_html_include_font_face_and_project_stack() -> None:
    report = report_tools._render_html("测试报表", "2027-01", "摘要", [{"heading": "节", "items": ["条目"]}])
    assert 'data-ihui-fonts="v1"' in report
    assert "https://api.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2" in report
    assert f"font-family:{FONT_STACK}" in report

    chart = chart_tools._render_html("测试图表", {"xAxis": {"type": "category", "data": ["A"]}, "series": [{"type": "bar", "data": [1]}]})
    assert 'data-ihui-fonts="v1"' in chart
    assert f"font-family:{FONT_STACK}" in chart
    assert "font-family:'HarmonyOS Sans SC'" in chart

def test_ensure_font_style_tag_is_idempotent() -> None:
    raw = "<!doctype html><html><head><title>x</title></head><body>hi</body></html>"
    once = ensure_font_style_tag(raw)
    assert 'data-ihui-fonts="v1"' in once
    assert once.index('data-ihui-fonts="v1"') < once.index('<title>x</title>')
    assert ensure_font_style_tag(once) == once


def test_artifact_html_report_gets_project_fonts_injected() -> None:
    raw = "<!doctype html><html><head><title>报表</title></head><body>内容</body></html>"
    err, stored = artifact_tools._normalize_payload("html_report", raw)
    assert err is None
    assert stored is not None
    assert 'data-ihui-fonts="v1"' in stored
    assert "https://api.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2" in stored
