# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")

from playwright.async_api import async_playwright
from app.core.db import get_db_conn
from app.services.publish.credentials_crypto import decrypt
from app.services.publish.credential_compat import normalize_credentials
from app.services.publish.anti_risk import create_stealth_browser_context
from app.services.publish.anti_risk.browser_factory import close_stealth_context
from app.services.publish.adapters.weibo import WeiboAdapter

OUT = Path(r"D:\DevEnv\ihui-prod\weibo_debug")
OUT.mkdir(exist_ok=True)


async def main():
    conn = await get_db_conn()
    try:
        row = await conn.fetchrow("SELECT id, platform, credentials_enc FROM publish_accounts WHERE id=11")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    adapter = WeiboAdapter()
    cookies = await adapter._web_cookies(creds)
    print("COOKIES", len(cookies), [c.get("name") for c in cookies[:15]], flush=True)
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="weibo_db11", platform="weibo", playwright_instance=p, headless=True,
            use_persistent=False,
        )
        page = None
        try:
            await ctx.add_cookies(cookies)
            page = await ctx.new_page()
            page.on("close", lambda: print("PAGE_CLOSE_EVENT", flush=True))
            page.on("pageerror", lambda e: print("PAGEERR", str(e)[:300], flush=True))
            page.on("console", lambda m: print("CONSOLE", m.type, m.text[:200], flush=True) if m.type in ("error", "warning") else None)
            await page.goto("https://weibo.com", wait_until="domcontentloaded", timeout=60000)
            print("URL1", page.url, flush=True)
            print("CLOSED1", page.is_closed(), flush=True)
            await page.wait_for_timeout(3000)
            print("URL2", page.url, "CLOSED2", page.is_closed(), flush=True)
            info = await page.evaluate("""() => {
              const vis = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
              const areas = [...document.querySelectorAll('textarea')].filter(vis).map(e=>({cls:e.className,ph:e.placeholder,id:e.id,rect:e.getBoundingClientRect().toJSON()}));
              const buttons = [...document.querySelectorAll('button,a,[role=button]')].filter(vis).map(e=>({text:(e.innerText||'').trim().slice(0,30),cls:e.className})).filter(x=>x.text);
              return {url:location.href, title:document.title, body:(document.body.innerText||'').slice(0,1200), areas, buttons};
            }""")
            print("INFO", json.dumps(info, ensure_ascii=True)[:4000], flush=True)
            await page.screenshot(path=str(OUT / "01_weibo.png"), full_page=True)
            areas = page.locator("textarea")
            print("AREAS", await areas.count(), flush=True)
            if await areas.count():
                await areas.first.fill("测试微博内容 AI热点日报")
                print("FILLED", flush=True)
                await page.wait_for_timeout(1000)
                print("AFTER_FILL_CLOSED", page.is_closed(), page.url, flush=True)
                await page.screenshot(path=str(OUT / "02_filled.png"), full_page=True)
                send = page.get_by_text("发送", exact=True)
                print("SEND", await send.count(), flush=True)
                if await send.count():
                    await send.first.click()
                    await page.wait_for_timeout(3000)
                    print("AFTER_SEND_CLOSED", page.is_closed(), page.url, flush=True)
                    await page.screenshot(path=str(OUT / "03_sent.png"), full_page=True)
        finally:
            if page is not None:
                try:
                    print("FINAL_CLOSED", page.is_closed(), flush=True)
                except Exception:
                    pass
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
