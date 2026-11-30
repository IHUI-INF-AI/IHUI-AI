# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Render the desktop offline startup page with real guard state and capture it.

Run with the ai-service venv Python because Playwright is installed there.
"""
from __future__ import annotations

import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(r"D:\DevEnv\ihui-prod")
SOURCE = ROOT / "apps" / "desktop" / "src-tauri" / "offline" / "index.html"
OUT_HTML = pathlib.Path(r"D:\DevEnv\logs\offline-preview-real.html")
OUT_HTML_DARK = pathlib.Path(r"D:\DevEnv\logs\offline-preview-real-dark.html")
OUT_1440 = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1440.png")
OUT_1440_DARK = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1440-dark.png")
OUT_WIDE = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-wide.png")
OUT_SHORT = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1440-short.png")
OUT_NARROW = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1000.png")
OUT_1920 = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1920.png")
OUT_1280 = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1280.png")


def build_page(theme: str) -> str:
    source = SOURCE.read_text(encoding="utf-8")
    page = (
        source.replace("{{OFFLINE_THEME}}", theme)
        .replace("{{OFFLINE_STATE_TONE}}", "warn")
        .replace("{{OFFLINE_REASON_LABEL}}", "暂时无法连接")
        .replace("{{OFFLINE_HEADING}}", "正在恢复服务")
        .replace(
            "{{OFFLINE_DETAIL}}",
            "云端服务暂时不可用，系统正在自动恢复，请稍候。",
        )
        .replace("{{OFFLINE_RETRY_NOTE}}", "每 15 秒自动重试，也可以立即重新连接")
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
        page.close()
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.goto(OUT_HTML.as_uri())
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT_1920), full_page=True)
        page.close()
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page.goto(OUT_HTML.as_uri())
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT_1280), full_page=True)
        browser.close()
    print("HTML:", OUT_HTML)
    print("HTML:", OUT_HTML_DARK)
    print("PNG:", OUT_1440)
    print("PNG:", OUT_1440_DARK)
    print("PNG:", OUT_WIDE)
    print("PNG:", OUT_SHORT)
    print("PNG:", OUT_NARROW)
    print("PNG:", OUT_1920)
    print("PNG:", OUT_1280)


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
