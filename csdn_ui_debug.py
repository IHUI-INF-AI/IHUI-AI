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
from app.services.publish.adapters.csdn import CsdnAdapter

OUT = Path(r"D:\DevEnv\ihui-prod\csdn_debug")
OUT.mkdir(exist_ok=True)
MD = OUT / "debug_import.md"
MD.write_text("背景\n\nOpenAI推出GPT-5 Turbo更新，核心突破在于即时多模态应对引擎。\n\n这是一段用于 CSDN 导入链路验证的正文。", encoding="utf-8")


async def main():
    conn = await get_db_conn()
    try:
        row = await conn.fetchrow("SELECT id, platform, credentials_enc FROM publish_accounts WHERE id=12")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    adapter = CsdnAdapter()
    adapter.db_account_id = 12
    print("CRED_KEYS", sorted(creds.keys()))
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="csdn_db12", platform="csdn", playwright_instance=p, headless=True
        )
        try:
            await ctx.add_cookies(adapter._cookies(creds))
            page = await ctx.new_page()
            await page.goto("https://editor.csdn.net/md/", wait_until="networkidle", timeout=60000)
            await page.wait_for_timeout(2000)
            print("URL", page.url, "TITLE", json.dumps(await page.title(), ensure_ascii=True))
            await page.screenshot(path=str(OUT / "01_editor.png"), full_page=True)
            info = await page.evaluate("""() => {
              const q = s => [...document.querySelectorAll(s)].map(e => ({tag:e.tagName, id:e.id, cls:e.className, type:e.type, accept:e.accept, visible:(()=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0})()}));
              return {body:(document.body.innerText||'').slice(0,800), inputs:q('input'), editors:q('.editor__inner'), importInputs:q('#import-markdown-file-input')};
            }""")
            print("INFO", json.dumps(info, ensure_ascii=True)[:2500])
            import_selector = "#import-markdown-file-input"
            print("IMPORT_COUNT", await page.locator(import_selector).count())
            if await page.locator(import_selector).count():
                await page.set_input_files(import_selector, str(MD))
                await page.wait_for_timeout(5000)
                print("AFTER_IMPORT_URL", page.url)
                await page.screenshot(path=str(OUT / "02_after_import.png"), full_page=True)
                after = await page.evaluate("""() => {
                  const ed = document.querySelector('.editor__inner');
                  const title = document.querySelector('input.article-bar__title');
                  return {ed: ed ? (ed.innerText||'').slice(0,1000) : null,
                          title: title ? title.value : null,
                          body:(document.body.innerText||'').slice(0,1000)};
                }""")
                print("AFTER", json.dumps(after, ensure_ascii=True)[:2500])
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
