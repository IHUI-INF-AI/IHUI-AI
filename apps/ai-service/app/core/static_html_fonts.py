# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""AI-service 静态 HTML 与 MCP Apps 的项目统一字体单一真相源。

与 packages/shared/src/design/static-html-fonts.ts 同口径（HarmonyOS Sans SC，
Light 300 / Regular 400 / Medium 500 / Bold 600 800 四档完整官方字库）：
- 独立 HTML 文件（报表 / 图表 / 财务测算）：优先同源 /fonts，下载到本地打开时回退
  https://api.aizhs.top/fonts（带 CORS），两种打开方式都落到项目字体。
- MCP Apps：受 CSP font-src data: 约束且要求零外网依赖，按需把 woff2 内嵌为 base64。
"""

from __future__ import annotations

import base64
import re
from functools import lru_cache
from pathlib import Path

FONT_STACK = (
    "'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif"
)
REMOTE_FONT_ORIGIN = "https://api.aizhs.top/fonts"

# (相对字体文件名, font-weight 声明) —— 与 static-html-fonts.ts 的 IHUI_STATIC_FONT_FACES 同源
_FONT_FACES: tuple[tuple[str, str], ...] = (
    ("HarmonyOS_SansSC_Light.woff2", "300"),
    ("HarmonyOS_SansSC_Regular.gb2312-l12.woff2", "400"),
    ("HarmonyOS_SansSC_Medium.gb2312-l1.woff2", "500"),
    ("HarmonyOS_SansSC_Bold.gb2312-l1.woff2", "600 800"),
)
# MCP Apps 受单条响应体与内存预算约束：以完整 Regular 覆盖 300–500、完整 Bold 覆盖 600–800，
# 全字重区间都命中项目同族字库、不回退系统字体（仍保留完整官方字库字节，不做字符子集）。
_EMBEDDED_FACES: tuple[tuple[str, str], ...] = (
    ("HarmonyOS_SansSC_Regular.gb2312-l12.woff2", "300 500"),
    ("HarmonyOS_SansSC_Bold.gb2312-l1.woff2", "600 800"),
)


# kbd 快捷键徽标属于界面文字（浏览器/Tailwind 默认等宽），不列入排除，随正文统一项目字体；
# 代码块与图标字体保留原样。
_FONT_TEXT_SELECTOR = (
    'body :not(pre, pre *, code, code *, samp, samp *, tt, tt *, '
    'i[class], [class*="icon"], [class*="Icon"], .fa, .fas, .far, .fab, '
    '.material-icons, .material-symbols-outlined, script, style)'
)


def _font_override_css() -> str:
    """覆盖页面自带文字字体；保留代码块与图标字体，避免注入在 head 顶部被后续 CSS 反超。"""
    return (
        f"html,body{{font-family:{FONT_STACK} !important}}"
        f"{_FONT_TEXT_SELECTOR}{{font-family:{FONT_STACK} !important}}"
        f"svg text{{font-family:{FONT_STACK} !important}}"
    )


@lru_cache(maxsize=1)
def font_style_tag() -> str:
    """独立 HTML 字体样式标签：同源 /fonts 优先，带 CORS 的 api.aizhs.top/fonts 兜底。"""
    faces = []
    for filename, weight in _FONT_FACES:
        src = (
            f"url('/fonts/{filename}') format('woff2'),"
            f"url('{REMOTE_FONT_ORIGIN}/{filename}') format('woff2')"
        )
        faces.append(
            "@font-face{font-family:'HarmonyOS Sans SC';"
            f"src:{src};font-weight:{weight};font-style:normal;font-display:swap}}"
        )
    return (
        '<style data-ihui-fonts="v1">'
        + "".join(faces)
        + _font_override_css()
        + "</style>"
    )


def ensure_font_style_tag(html: str) -> str:
    """幂等注入独立 HTML 的字体样式（已有 data-ihui-fonts 标记则原样返回）。"""
    if not html or 'data-ihui-fonts="v1"' in html:
        return html
    tag = font_style_tag()
    if re.search(r"<head\b[^>]*>", html, flags=re.IGNORECASE):
        return re.sub(
            r"<head\b[^>]*>",
            lambda m: m.group(0) + tag,
            html,
            count=1,
            flags=re.IGNORECASE,
        )
    if re.search(r"<html\b[^>]*>", html, flags=re.IGNORECASE):
        return re.sub(
            r"<html\b[^>]*>",
            lambda m: m.group(0) + "<head>" + tag + "</head>",
            html,
            count=1,
            flags=re.IGNORECASE,
        )
    doctype = re.search(r"<!doctype[^>]*>", html, flags=re.IGNORECASE)
    if doctype:
        idx = doctype.end()
        return html[:idx] + "<head>" + tag + "</head>" + html[idx:]
    return tag + html


def _font_bytes(filename: str) -> bytes | None:
    apps_dir = Path(__file__).resolve().parents[3]
    for base in (
        apps_dir / "web" / "public" / "fonts",
        apps_dir / "api" / "src" / "assets" / "fonts",
    ):
        path = base / filename
        if path.is_file():
            return path.read_bytes()
    return None


@lru_cache(maxsize=1)
def embedded_font_style_tag() -> str:
    """MCP Apps 内嵌字体样式标签：woff2 转 base64，不产生任何外网请求。"""
    faces = []
    for filename, weight in _EMBEDDED_FACES:
        data = _font_bytes(filename)
        if not data:
            continue
        encoded = base64.b64encode(data).decode("ascii")
        faces.append(
            "@font-face{font-family:'HarmonyOS Sans SC';"
            f"src:url('data:font/woff2;base64,{encoded}') format('woff2');"
            f"font-weight:{weight};font-style:normal;font-display:swap}}"
        )
    return (
        '<style data-ihui-fonts="v1">'
        + "".join(faces)
        + _font_override_css()
        + "</style>"
    )