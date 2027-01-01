# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""MCP Apps 最小闭环（2026-12-07）。

对齐 MCP Apps 扩展（2026-01-26 稳定）：工具在 `_meta.ui.resourceUri` 里声明一个
`ui://` 资源，宿主读取该资源得到 HTML，在隔离 iframe 里渲染；工具结果通过
postMessage 或 `window.__IHUI_MCP_APP_DATA__` 注入。

设计约束
--------
- 不依赖外网 CDN：Office/企业内网环境常无外网，图表用纯 DOM 画。
- 只读渲染：HTML 不含任何工具调用能力，不引入 `allow-same-origin`。
- 资源是静态壳：同一份 HTML 服务多个工具，数据由调用方注入。
"""

from __future__ import annotations

from dataclasses import dataclass

from ..core.static_html_fonts import FONT_STACK, embedded_font_style_tag

UI_APP_MIME = "text/html;profile=mcp-app"


@dataclass(frozen=True)
class UiApp:
    uri: str
    name: str
    description: str
    kind: str
    html: str


_SHELL = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>__TITLE__</title>
__FONT_STYLE__
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 12px; font: 13px/1.5 __FONT_STACK__;
    color: #1f2328; background: #fff;
  }
  @media (prefers-color-scheme: dark) {
    body { color: #e6edf3; background: #0d1117; }
    th { background: #161b22 !important; }
    td, th { border-color: #30363d !important; }
    .card { background: #161b22 !important; border-color: #30363d !important; }
    .empty { color: #8b949e; }
  }
  h1 { font-size: 13px; font-weight: 600; margin: 0 0 10px; letter-spacing: .01em; }
  .wrap { overflow: auto; max-height: 70vh; }
  table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
  th, td { border: 1px solid #d0d7de; padding: 6px 8px; text-align: left; white-space: nowrap; }
  th { position: sticky; top: 0; background: #f6f8fa; font-weight: 600; }
  .card { border: 1px solid #d0d7de; border-radius: 10px; padding: 10px; margin-bottom: 8px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
  .grid img { width: 100%; height: 110px; object-fit: cover; border-radius: 8px; display: block; }
  .grid figure { margin: 0; }
  .grid figcaption { font-size: 11px; opacity: .75; margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bars { display: flex; align-items: flex-end; gap: 6px; height: 160px; padding-top: 8px; }
  .bar { flex: 1; min-width: 12px; border-radius: 4px 4px 0 0; background: #2f81f7; position: relative; }
  .bar span { position: absolute; top: -18px; left: 50%; transform: translateX(-50%); font-size: 10px; opacity: .8; white-space: nowrap; }
  .labels { display: flex; gap: 6px; margin-top: 6px; }
  .labels span { flex: 1; text-align: center; font-size: 10px; opacity: .7; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .empty { padding: 18px 8px; text-align: center; }
</style>
</head>
<body>
<h1>__TITLE__</h1>
<div id="root"><div class="empty">等待工具结果…</div></div>
<script>
(function () {
  var KIND = "__KIND__";
  var root = document.getElementById("root");

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];
    });
  }

  function pickTable(data) {
    if (!data || typeof data !== "object") return null;
    if (Array.isArray(data.headers) && Array.isArray(data.rows)) {
      return {headers: data.headers, rows: data.rows};
    }
    if (Array.isArray(data.values) && data.values.length) {
      return {headers: data.values[0], rows: data.values.slice(1)};
    }
    if (Array.isArray(data.sheets) && data.sheets.length && Array.isArray(data.sheets[0].values)) {
      var values = data.sheets[0].values;
      return {headers: values[0] || [], rows: values.slice(1)};
    }
    if (Array.isArray(data.range) && Array.isArray(data.range.values)) {
      var rv = data.range.values;
      return {headers: rv[0] || [], rows: rv.slice(1)};
    }
    return null;
  }

  function renderTable(data) {
    var table = pickTable(data);
    if (!table) return false;
    var html = ['<div class="wrap"><table><thead><tr>'];
    table.headers.forEach(function (h) { html.push("<th>" + esc(h) + "</th>"); });
    html.push("</tr></thead><tbody>");
    table.rows.forEach(function (row) {
      html.push("<tr>");
      (Array.isArray(row) ? row : [row]).forEach(function (cell) { html.push("<td>" + esc(cell) + "</td>"); });
      html.push("</tr>");
    });
    html.push("</tbody></table></div>");
    root.innerHTML = html.join("");
    return true;
  }

  function renderChart(data) {
    if (!data || typeof data !== "object") return false;
    if (typeof data.image_url === "string" || typeof data.url === "string") {
      root.innerHTML = '<div class="card"><img style="max-width:100%" src="' + esc(data.image_url || data.url) + '"></div>';
      return true;
    }
    var labels = data.labels || data.categories;
    var values = data.values || data.data;
    if (!Array.isArray(labels) || !Array.isArray(values) || !values.length) return false;
    var max = Math.max.apply(null, values.map(Number).filter(function (n) { return isFinite(n); }));
    if (!isFinite(max) || max <= 0) max = 1;
    var bars = ['<div class="bars">'];
    values.forEach(function (value) {
      var h = Math.max(2, Math.round((Number(value) || 0) / max * 140));
      bars.push('<div class="bar" style="height:' + h + 'px"><span>' + esc(value) + "</span></div>");
    });
    bars.push("</div><div class=\"labels\">");
    labels.forEach(function (label) { bars.push("<span>" + esc(label) + "</span>"); });
    bars.push("</div>");
    root.innerHTML = '<div class="card">' + bars.join("") + "</div>";
    return true;
  }

  function renderImages(data) {
    var items = data && (data.results || data.images || data.items);
    if (!Array.isArray(items) || !items.length) return false;
    var html = ['<div class="grid">'];
    items.slice(0, 24).forEach(function (item) {
      var url = typeof item === "string" ? item : (item.url || item.image_url || item.thumbnail);
      if (!url) return;
      var title = typeof item === "string" ? "" : (item.title || item.name || "");
      html.push('<figure><img loading="lazy" src="' + esc(url) + '" alt="' + esc(title) + '">' +
        (title ? "<figcaption>" + esc(title) + "</figcaption>" : "") + "</figure>");
    });
    html.push("</div>");
    root.innerHTML = html.join("");
    return true;
  }

  function render(data) {
    var ok = false;
    if (KIND === "workbook") ok = renderTable(data);
    else if (KIND === "chart") ok = renderChart(data);
    else if (KIND === "images") ok = renderImages(data);
    if (!ok) {
      var table = renderTable(data);
      if (!table) root.innerHTML = '<div class="empty">该结果没有可渲染的结构化数据</div>';
    }
  }

  window.addEventListener("message", function (event) {
    var payload = event && event.data;
    if (!payload) return;
    if (payload.type === "tool-result" || payload.type === "ui/notifications/tool-result") {
      render(payload.payload || payload.result || payload.data || payload);
    }
  });

  if (window.__IHUI_MCP_APP_DATA__) render(window.__IHUI_MCP_APP_DATA__);
})();
</script>
</body>
</html>
"""


def _html(title: str, kind: str) -> str:
    return (
        _SHELL.replace("__TITLE__", title)
        .replace("__KIND__", kind)
        .replace("__FONT_STACK__", FONT_STACK)
        .replace("__FONT_STYLE__", embedded_font_style_tag())
    )


UI_APPS: dict[str, UiApp] = {
    "ui://workbook-table": UiApp(
        uri="ui://workbook-table",
        name="表格预览",
        description="把 workbook_read_range 的结果渲染成可滚动表格。",
        kind="workbook",
        html=_html("表格预览", "workbook"),
    ),
    "ui://chart-view": UiApp(
        uri="ui://chart-view",
        name="图表预览",
        description="把 generate_chart 的结果渲染成柱状图或图片。",
        kind="chart",
        html=_html("图表预览", "chart"),
    ),
    "ui://image-results": UiApp(
        uri="ui://image-results",
        name="图片结果",
        description="把 image_search 的结果渲染成图片网格。",
        kind="images",
        html=_html("图片结果", "images"),
    ),
}

#: 工具名 → UI 资源。只登记“结果天然是结构化展示”的工具，不给每个工具都加壳。
TOOL_UI_MAP: dict[str, str] = {
    "workbook_read_range": "ui://workbook-table",
    "generate_chart": "ui://chart-view",
    "image_search": "ui://image-results",
}


def ui_resource_meta(tool_name: str) -> dict[str, object] | None:
    """工具 `_meta` 片段；未登记返回 None（不改变工具定义）。"""
    uri = TOOL_UI_MAP.get(tool_name)
    if not uri:
        return None
    return {"ui": {"resourceUri": uri, "mimeType": UI_APP_MIME}}


def ui_resources() -> list[UiApp]:
    return list(UI_APPS.values())


def render_ui(uri: str) -> str | None:
    app = UI_APPS.get(uri)
    return app.html if app else None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
