# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""MCP Apps 最小闭环的测试钉（2026-12-07）。

判据：
- 登记工具带 `_meta.ui.resourceUri` 且与 `TOOL_UI_MAP` 同源；
- 未登记工具 `meta is None`（不在每个工具上撒壳）；
- `ui://` 资源进清单、可读、MIME 是 `text/html;profile=mcp-app`；
- 协议面 `tool_view_for_principal` 带 `_meta`；
- HTML 不引用任何外网资源（企业内网无外网也能渲染）。

不连库、不启服务：只读模块级注册表与纯函数。
"""

from __future__ import annotations

import pytest

from app.routers import mcp_official
from app.services.mcp_server import mcp_server
from app.services.ui_apps import TOOL_UI_MAP, UI_APP_MIME, render_ui, ui_resource_meta


def _tool_map():
    return {t.name: t for t in mcp_server.list_tools(include_hidden_aliases=True)}


def test_registered_tools_declare_ui_meta() -> None:
    tools = _tool_map()
    for tool_name, uri in TOOL_UI_MAP.items():
        assert tool_name in tools, f"{tool_name} 不在工具注册表"
        meta = tools[tool_name].meta
        assert meta is not None, f"{tool_name} 缺 _meta"
        ui = meta["ui"]
        assert ui["resourceUri"] == uri
        assert ui["mimeType"] == UI_APP_MIME
        assert ui_resource_meta(tool_name) == meta


def test_plain_tool_has_no_ui_meta() -> None:
    tools = _tool_map()
    assert tools["read_file"].meta is None
    assert ui_resource_meta("read_file") is None


def test_ui_resources_are_listed_and_readable() -> None:
    resources = {r.uri: r for r in mcp_server.list_resources()}
    for uri in TOOL_UI_MAP.values():
        assert uri in resources, f"{uri} 未进资源清单"
        assert resources[uri].mime_type == UI_APP_MIME


@pytest.mark.asyncio
async def test_read_resource_returns_html_shell() -> None:
    result = await mcp_server.read_resource("ui://workbook-table")
    assert result["ok"] is True
    assert result["mimeType"] == UI_APP_MIME
    html = result["content"]
    assert isinstance(html, str)
    assert html.lstrip().startswith("<!doctype html>")
    assert "等待工具结果" in html


@pytest.mark.asyncio
async def test_unknown_ui_resource_is_structured_failure() -> None:
    result = await mcp_server.read_resource("ui://not-registered")
    assert result["ok"] is False
    assert result["content"] is None


def test_protocol_view_carries_meta() -> None:
    view = mcp_official.tool_view_for_principal(None)
    with_meta = {entry["name"]: entry["_meta"] for entry in view if "_meta" in entry}
    assert set(with_meta) == set(TOOL_UI_MAP)
    for tool_name, uri in TOOL_UI_MAP.items():
        assert with_meta[tool_name]["ui"]["resourceUri"] == uri


def test_html_has_no_external_dependency() -> None:
    for uri in TOOL_UI_MAP.values():
        html = render_ui(uri)
        assert html is not None
        assert "http://" not in html
        assert "https://" not in html
        assert "<script src=" not in html
        assert 'data-ihui-fonts="v1"' in html
        assert "data:font/woff2;base64," in html
        assert "font-family:'HarmonyOS Sans SC UI'" in html
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
