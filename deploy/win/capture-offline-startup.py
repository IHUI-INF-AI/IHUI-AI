# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Render the desktop offline startup page with real guard state and capture it.

Run with the ai-service venv Python because Playwright is installed there.
"""
from __future__ import annotations

import html
import json
import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(r"D:\DevEnv\ihui-prod")
SOURCE = ROOT / "apps" / "desktop" / "src-tauri" / "offline" / "index.html"
GUARD = pathlib.Path(r"D:\DevEnv\state\production-guard.json")
OUT_HTML = pathlib.Path(r"D:\DevEnv\logs\offline-preview-real.html")
OUT_HTML_DARK = pathlib.Path(r"D:\DevEnv\logs\offline-preview-real-dark.html")
OUT_1440 = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1440.png")
OUT_1440_DARK = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1440-dark.png")
OUT_WIDE = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-wide.png")
OUT_SHORT = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1440-short.png")
OUT_NARROW = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1000.png")

SERVICES = [
    ("postgres", "数据库"),
    ("api", "接口服务"),
    ("web", "网页服务"),
    ("api-router", "接口路由"),
    ("web-router", "网页路由"),
    ("ai", "智能服务"),
    ("tunnel", "公网隧道"),
    ("deploy-loop", "自动部署"),
]


def esc(value: str) -> str:
    return html.escape(value, quote=True)


def service_row(name: str, detail: str, status: str) -> str:
    css = {"ok": "ok", "warn": "warn", "fail": "fail"}.get(status, "starting")
    return (
        f'<div class="service {css}"><span class="service-dot"></span>'
        f'<div class="service-body"><div class="service-name">{esc(name)}</div>'
        f'<div class="service-state">{esc(detail)}</div></div></div>'
    )


def build_page(theme: str) -> str:
    source = SOURCE.read_text(encoding="utf-8")
    state = json.loads(GUARD.read_text(encoding="utf-8"))
    checks = {item.get("key"): item for item in state.get("checks", [])}
    rows = []
    for key, fallback_name in SERVICES:
        item = checks.get(key)
        if item:
            rows.append(service_row(
                item.get("name") or fallback_name,
                item.get("detail") or "状态未知",
                item.get("status") or "starting",
            ))
        else:
            rows.append(service_row(fallback_name, "等待新一轮巡检", "starting"))
    summary = state.get("summary", {})
    ok = summary.get("ok", 0)
    total = summary.get("total", len(SERVICES)) or 1
    last = (state.get("lastCheckAt") or "")[11:19] or "刚刚"
    progress = min(100, int(ok * 100 / total))
    page = (
        source.replace("{{OFFLINE_THEME}}", theme)
        .replace("{{OFFLINE_STATE_TONE}}", "warn")
        .replace("{{OFFLINE_REASON_LABEL}}", "网络未就绪")
        .replace("{{OFFLINE_HEADING}}", "正在连接服务器")
        .replace("{{OFFLINE_DETAIL}}", "云端服务暂时不可达，可能仍在启动，或本机网络尚未就绪。")
        .replace("{{OFFLINE_NEXT_ACTION}}", "检查本机网络或代理，恢复后会自动进入工作区。")
        .replace("{{OFFLINE_RETRY_NOTE}}", "自动检测中；也可以立即重新检测")
        .replace("{{OFFLINE_SERVICE_ROWS}}", "".join(rows))
        .replace("{{OFFLINE_LAST_CHECK}}", last)
        .replace("{{OFFLINE_SUMMARY}}", f"{ok} / {total} 项正常")
        .replace("{{OFFLINE_PROGRESS_PERCENT}}", str(progress))
    )
    # Keep the preview stable: do not let the embedded refresh reload mid-capture.
    page = page.replace('<meta http-equiv="refresh" content="15" />', '')
    assert "{{" not in page, "preview has unreplaced placeholders"
    return page


def main() -> None:
    OUT_HTML.write_text(build_page("light"), encoding="utf-8")
    OUT_HTML_DARK.write_text(build_page("dark"), encoding="utf-8")
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for color_scheme, out_path, html_path in [
            ("light", OUT_1440, OUT_HTML),
            ("dark", OUT_1440_DARK, OUT_HTML_DARK),
        ]:
            page = browser.new_page(
                viewport={"width": 1440, "height": 960},
                device_scale_factor=1,
                color_scheme=color_scheme,
            )
            page.goto(html_path.as_uri())
            page.wait_for_timeout(800)
            body = page.inner_text("body").strip()
            print(f"BODY_HEAD[{color_scheme}]:", body[:160].replace("\n", " | "))
            page.screenshot(path=str(out_path), full_page=True)
            page.close()
        page = browser.new_page(viewport={"width": 2200, "height": 1300}, device_scale_factor=1)
        page.goto(OUT_HTML.as_uri())
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT_WIDE), full_page=True)
        page.close()
        page = browser.new_page(viewport={"width": 1440, "height": 720}, device_scale_factor=1)
        page.goto(OUT_HTML.as_uri())
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT_SHORT), full_page=True)
        page.close()
        page = browser.new_page(viewport={"width": 1000, "height": 579}, device_scale_factor=1)
        page.goto(OUT_HTML.as_uri())
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT_NARROW), full_page=True)
        browser.close()
    print("HTML:", OUT_HTML)
    print("HTML:", OUT_HTML_DARK)
    print("PNG:", OUT_1440)
    print("PNG:", OUT_1440_DARK)
    print("PNG:", OUT_WIDE)
    print("PNG:", OUT_SHORT)
    print("PNG:", OUT_NARROW)


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
