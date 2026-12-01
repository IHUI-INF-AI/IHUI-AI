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
from app.services.publish.anti_risk import create_stealth_browser_context, human_click
from app.services.publish.anti_risk.browser_factory import close_stealth_context
from app.services.publish.adapters.juejin import JuejinAdapter

DRAFT = "https://juejin.cn/editor/drafts/7712335392716341298"
OUT = Path(r"D:\DevEnv\ihui-prod\juejin_debug")


async def main():
    conn = await get_db_conn()
    try:
        row = await conn.fetchrow("SELECT id, platform, credentials_enc FROM publish_accounts WHERE id=13")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    adapter = JuejinAdapter()
    adapter.db_account_id = 13

    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="juejin_db13", platform="juejin", playwright_instance=p, headless=True
        )
        reqs = []
        try:
            await ctx.add_cookies(adapter._cookies(creds))
            page = await ctx.new_page()
            page.on("request", lambda r: reqs.append(r.url) if "publish" in r.url or "article" in r.url else None)
            await page.goto(DRAFT, wait_until="domcontentloaded", timeout=60000)
            await page.wait_for_timeout(4000)
            await page.locator('button:has-text("发布")').first.click()
            await page.wait_for_timeout(2500)
            state = await page.evaluate("""() => {
              const vis = el => { const r=el.getBoundingClientRect(); return r.width>0&&r.height>0; };
              const tags = [...document.querySelectorAll('.publish-popup .tag-input .byte-tag')].filter(vis).map(e => (e.innerText||'').trim());
              const cats = [...document.querySelectorAll('.publish-popup .category-list .item')].map(e => ({text:(e.innerText||'').trim(), cls:e.className}));
              const btn = [...document.querySelectorAll('button')].find(e => (e.innerText||'').trim()==='确定并发布' && vis(e));
              const r = btn ? btn.getBoundingClientRect() : null;
              return {tags, cats, confirm: r ? {x:r.x,y:r.y,w:r.width,h:r.height} : null, scrollY: window.scrollY,
                      popup: (document.querySelector('.publish-popup')?.innerText||'').slice(0,1000)};
            }""")
            print("STATE", json.dumps(state, ensure_ascii=False))
            await page.screenshot(path=str(OUT / "07_before_human_click.png"), full_page=True)

            # 先按适配器原样 human_click
            await human_click(page, 'button:has-text("确定并发布")')
            await page.wait_for_timeout(5000)
            print("AFTER_HUMAN", page.url, json.dumps(reqs[-10:], ensure_ascii=False))
            if not any("article/publish" in u for u in reqs):
                # 再按 Playwright 原生 click 复核
                print("TRY_NATIVE")
                await page.locator('button:has-text("确定并发布")').first.click()
                await page.wait_for_timeout(5000)
                print("AFTER_NATIVE", page.url, json.dumps(reqs[-10:], ensure_ascii=False))
            await page.screenshot(path=str(OUT / "08_after_click.png"), full_page=True)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
