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
from app.services.publish.adapters.juejin import JuejinAdapter

DRAFT = "https://juejin.cn/editor/drafts/7712246715227815986"
OUT = Path(r"D:\DevEnv\ihui-prod\juejin_debug")
OUT.mkdir(exist_ok=True)


async def snap(page, name):
    data = await page.evaluate("""() => {
      const vis = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
      const dropdowns = [...document.querySelectorAll('[class*="byte-select-dropdown"],[class*="dropdown"]')].filter(vis).map(el => ({cls: el.className, text: (el.innerText||'').trim().slice(0,1000), html: el.outerHTML.slice(0,1500)}));
      const taginputs = [...document.querySelectorAll('.publish-popup .tag-input')].map(el => ({text: (el.innerText||'').trim(), html: el.outerHTML.slice(0,1500)}));
      const chips = [...document.querySelectorAll('.publish-popup .tag-input [class*="tag"], .publish-popup [class*="tag-item"], .publish-popup [class*="selected"]')].filter(vis).map(el => ({cls: el.className, text: (el.innerText||'').trim()}));
      return {url: location.href, dropdowns, taginputs, chips,
              popup: (document.querySelector('[class*="publish-popup"]')?.innerText||'').slice(0,1500)};
    }""")
    (OUT / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    await page.screenshot(path=str(OUT / f"{name}.png"), full_page=True)
    print("SNAP", name, json.dumps(data, ensure_ascii=False)[:2500])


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
            # 标签输入
            tag_input = page.locator('.publish-popup .tag-input input').first
            print("TAG_INPUT", await tag_input.count())
            await tag_input.focus()
            await page.keyboard.type("人工智能", delay=80)
            await page.wait_for_timeout(2500)
            await snap(page, "04_tag_dropdown")
            # 点第一个含“人工智能”的下拉项
            opt = page.locator('[class*="byte-select-dropdown"] li:has-text("人工智能")').first
            print("OPT", await opt.count(), await opt.is_visible() if await opt.count() else None)
            if await opt.count():
                await opt.click()
                await page.wait_for_timeout(1500)
                await snap(page, "05_tag_selected")
            # 再点发布确认
            conf = page.locator('button:has-text("确定并发布")')
            print("CONF", await conf.count())
            if await conf.count():
                await conf.first.click()
                for i in range(16):
                    await page.wait_for_timeout(1000)
                    print("AFTER", i, page.url, "reqs", json.dumps(reqs[-5:], ensure_ascii=False))
                    if "/published" in page.url or any("publish" in u for u in reqs):
                        break
                await snap(page, "06_after_confirm")
            print("REQS", json.dumps(reqs[-30:], ensure_ascii=False))
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
