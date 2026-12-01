# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
import asyncio
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")

from playwright.async_api import async_playwright
from app.core.db import get_db_conn
from app.services.publish.credentials_crypto import decrypt
from app.services.publish.credential_compat import normalize_credentials
from app.services.publish.anti_risk import create_stealth_browser_context, human_pause
from app.services.publish.anti_risk.browser_factory import close_stealth_context
from app.services.publish.adapters.csdn import CsdnAdapter

OUT = Path(r"D:\DevEnv\ihui-prod\csdn_debug")
OUT.mkdir(exist_ok=True)
TEXT = "背景\n\n这是一篇用于 CSDN 发布弹层链路验证的短文。\n\n如果这条链路正常，文章应在公开页可访问。"
MD = OUT / "debug_modal.md"
MD.write_text(TEXT, encoding="utf-8")
TITLE = "AI热点日报：GPT-5语音实测"


async def snap(page, name):
    data = await page.evaluate("""() => {
      const vis = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
      const dialogs = [...document.querySelectorAll('.modal,[class*="dialog"],[class*="modal"]')].filter(vis).map(e=>({cls:e.className, text:(e.innerText||'').trim().slice(0,1200)}));
      const buttons = [...document.querySelectorAll('button,[role=button]')].filter(vis).map(e=>({text:(e.innerText||'').trim(),cls:e.className,disabled:e.disabled}));
      return {url:location.href, dialogs, buttons, body:(document.body.innerText||'').slice(0,1500)};
    }""")
    (OUT / f"{name}.json").write_text(json.dumps(data, ensure_ascii=True, indent=2), encoding="utf-8")
    await page.screenshot(path=str(OUT / f"{name}.png"), full_page=True)
    print("SNAP", name, json.dumps(data, ensure_ascii=True)[:4000], flush=True)


async def main():
    conn = await get_db_conn()
    try:
        row = await conn.fetchrow("SELECT id, platform, credentials_enc FROM publish_accounts WHERE id=12")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    adapter = CsdnAdapter()
    adapter.db_account_id = 12
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="csdn_db12", platform="csdn", playwright_instance=p, headless=True
        )
        try:
            await ctx.add_cookies(adapter._cookies(creds))
            page = await ctx.new_page()
            reqs, resps = [], []
            page.on("request", lambda r: reqs.append((r.method, r.url, r.resource_type)))
            page.on("response", lambda r: resps.append((r.status, r.url)))
            page.on("pageerror", lambda e: print("PAGEERR", str(e)[:300], flush=True))
            await page.goto("https://editor.csdn.net/md/", wait_until="networkidle", timeout=60000)
            await page.set_input_files("#import-markdown-file-input", str(MD))
            await page.wait_for_function(
                """(needle) => { const ed=document.querySelector('.editor__inner'); if(!ed) return false; return (ed.innerText||'').replace(/\\s+/g,'').includes(needle); }""",
                arg=re.sub(r"\s+", "", TEXT)[:20], timeout=20000,
            )
            await page.evaluate(
                """(t) => { const el=document.querySelector('input.article-bar__title'); if(!el) return false; const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; setter.call(el,t); el.dispatchEvent(new Event('input',{bubbles:true})); return el.value===t; }""",
                TITLE,
            )
            await human_pause(0.5, 1)
            await page.locator("button.btn-publish").first.click()
            await page.wait_for_selector(".modal__publish-article", state="visible", timeout=10000)
            await page.wait_for_timeout(1000)
            await snap(page, "15_modal_open")
            # 点击弹层内的发布文章
            modal_pub = page.locator(".modal__publish-article button:has-text('发布文章')").last
            print("MODAL_PUB", await modal_pub.count(), await modal_pub.is_visible(), await modal_pub.is_enabled(), flush=True)
            reqs.clear(); resps.clear()
            await modal_pub.click()
            await page.wait_for_timeout(6000)
            await snap(page, "16_after_modal_publish")
            print("AFTER_URL", page.url, flush=True)
            print("PUB_REQS", json.dumps([x for x in reqs if "csdn.net" in x[1]][-25:], ensure_ascii=True), flush=True)
            print("PUB_RESPS", json.dumps([x for x in resps if "csdn.net" in x[1]][-25:], ensure_ascii=True), flush=True)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
