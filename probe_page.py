# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""页面探针：python probe_page.py spec.json

{"platform":"baijiahao","account_id":17,"url":"https://..."}
"""
import asyncio
import json
import sys

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")

from playwright.async_api import async_playwright
from app.core.db import get_db_conn
from app.services.publish.credentials_crypto import decrypt
from app.services.publish.credential_compat import normalize_credentials
from app.services.publish.anti_risk import create_stealth_browser_context
from app.services.publish.anti_risk.browser_factory import close_stealth_context

from app.services.publish.adapters.baijiahao import BaijiahaoAdapter
from app.services.publish.adapters.netease import NeteaseAdapter
from app.services.publish.adapters.qq import QqAdapter

ADAPTERS = {
    "baijiahao": BaijiahaoAdapter,
    "netease": NeteaseAdapter,
    "qq": QqAdapter,
}


async def main():
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        spec = json.load(f)
    platform = spec["platform"]
    account_id = int(spec["account_id"])
    url = spec["url"]
    conn = await get_db_conn()
    try:
        row = await conn.fetchrow("SELECT platform, credentials_enc FROM publish_accounts WHERE id=$1", account_id)
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    adapter = ADAPTERS[platform]()
    cookies = adapter._cookies(creds)
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id=adapter._account_id(creds, adapter.primary_cookie),
            platform=platform, playwright_instance=p, headless=True, use_persistent=False,
        )
        try:
            await ctx.add_cookies(cookies)
            page = await ctx.new_page()
            resp = await page.goto(url, wait_until="domcontentloaded", timeout=60000)
            await asyncio.sleep(4)
            print("HTTP", resp.status if resp else None, "URL", page.url, flush=True)
            print("TITLE", await page.title(), flush=True)
            body = await page.locator("body").inner_text()
            print("BODY", json.dumps(body[:2500], ensure_ascii=True), flush=True)
            info = await page.evaluate("""() => {
              const vis = e => { const r=e.getBoundingClientRect(); const s=getComputedStyle(e); return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'; };
              const inputs=[...document.querySelectorAll('input,textarea,[contenteditable="true"]')].filter(vis).map(e=>({tag:e.tagName,type:e.type,cls:(typeof e.className==='string'?e.className:'').slice(0,120),ph:e.placeholder,id:e.id,val:(e.value||'').slice(0,40),html:e.outerHTML.slice(0,220)}));
              const buttons=[...document.querySelectorAll('button,[role=button],a')].filter(vis).map(e=>({tag:e.tagName,txt:(e.innerText||'').trim().slice(0,30),cls:(typeof e.className==='string'?e.className:'').slice(0,100)})).filter(x=>x.txt);
              return {inputs:inputs.slice(0,20),buttons:buttons.slice(0,40),iframes:[...document.querySelectorAll('iframe')].map(f=>f.src)};
            }""")
            print("INFO", json.dumps(info, ensure_ascii=True)[:4000], flush=True)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
