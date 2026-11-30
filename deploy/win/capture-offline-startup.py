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
OUT_1440 = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-1440.png")
OUT_WIDE = pathlib.Path(r"D:\DevEnv\logs\offline-startup-real-wide.png")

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


def build_page() -> str:
    source = SOURCE.read_text(encoding="utf-8")
    state = json.loads(GUARD.read_text(encoding="utf-8"))
    checks = {item.get("key"): item for item in state.get("checks", [])}
    rows = []
    for key, fallback_name in SERVICES:
        item = checks.get(key)
        if item:
            rows.append(service_row(item.get("name") or fallback_name, item.get("detail") or "状态未知", item.get("status") or "starting"))
        else:
            rows.append(service_row(fallback_name, "等待新一轮巡检", "starting"))
    summary = state.get("summary", {})
    ok = summary.get("ok", 0)
    total = summary.get("total", len(SERVICES))
    last = (state.get("lastCheckAt") or "")[11:19] or "刚刚"
    page = (
        source.replace("{{OFFLINE_REASON_LABEL}}", "网络未就绪")
        .replace("{{OFFLINE_HEADING}}", "项目正在启动")
        .replace("{{OFFLINE_DETAIL}}", "项目服务尚未就绪,或本机网络尚未连通;页面会自动重试,恢复后自动进入工作区。")
        .replace("{{OFFLINE_RETRY_NOTE}}", "每 30 秒自动检测一次;也可以点此立即检测,恢复后自动进入工作区")
        .replace("{{OFFLINE_SERVICE_ROWS}}", "".join(rows))
        .replace("{{OFFLINE_LAST_CHECK}}", last)
        .replace("{{OFFLINE_SUMMARY}}", f"{ok} / {total} 项正常")
    )
    # Keep the preview stable: do not let the embedded refresh reload mid-capture.
    page = page.replace('<meta http-equiv="refresh" content="15" />', "")
    return page


def main() -> None:
    OUT_HTML.write_text(build_page(), encoding="utf-8")
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1440, "height": 960}, device_scale_factor=1)
        page.goto(OUT_HTML.as_uri())
        page.wait_for_timeout(800)
        body = page.inner_text("body").strip()
        print("BODY_HEAD:", body[:160].replace("\n", " | "))
        page.screenshot(path=str(OUT_1440), full_page=True)
        page.set_viewport_size({"width": 2200, "height": 1300})
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT_WIDE), full_page=True)
        browser.close()
    print("HTML:", OUT_HTML)
    print("PNG:", OUT_1440)
    print("PNG:", OUT_WIDE)


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
