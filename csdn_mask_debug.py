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
TEXT = "背景\n\n这是一篇用于 CSDN 发布遮罩链路验证的短文。\n\n如果这条链路正常，文章应在公开页可访问。"
MD = OUT / "debug_mask.md"
MD.write_text(TEXT, encoding="utf-8")
TITLE = "AI热点日报：GPT-5语音实测"


async def snap(page, name):
    data = await page.evaluate("""() => {
      const vis = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
      const masks = [...document.querySelectorAll('.mask, [class*="mask"]')].map(e=>({cls:e.className, style:getComputedStyle(e).cssText, rect:(()=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})(), parent:e.parentElement?.className, html:e.outerHTML.slice(0,300)}));
      const dialogs = [...document.querySelectorAll('[class*="dialog"],[class*="modal"]')].filter(vis).map(e=>({cls:e.className, text:(e.innerText||'').trim().slice(0,1000)}));
      const buttons = [...document.querySelectorAll('button,[role=button]')].filter(vis).map(e=>({text:(e.innerText||'').trim(),cls:e.className})).filter(x=>x.text);
      return {url:location.href, masks, dialogs, buttons, body:(document.body.innerText||'').slice(0,1000)};
    }""")
    (OUT / f"{name}.json").write_text(json.dumps(data, ensure_ascii=True, indent=2), encoding="utf-8")
    await page.screenshot(path=str(OUT / f"{name}.png"), full_page=True)
    print("SNAP", name, json.dumps(data, ensure_ascii=True)[:3000])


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
            await snap(page, "11_before_mask")
            # 移除所有 mask，再点发布（只做诊断，不改 DOM 内容）
            removed = await page.evaluate("""() => {
              let n=0;
              for (const el of [...document.querySelectorAll('.mask, [class*="mask"]')]) {
                const r=el.getBoundingClientRect();
                if (r.width>0 && r.height>0) { el.remove(); n++; }
              }
              return n;
            }""")
            print("REMOVED_MASKS", removed)
            await snap(page, "12_after_remove_mask")
            btn = page.locator("button.btn-publish").first
            print("BTN", await btn.count(), await btn.is_visible())
            if await btn.count():
                await btn.click()
                await page.wait_for_timeout(4000)
                await snap(page, "13_after_publish")
                print("AFTER_URL", page.url)
                buttons = await page.eval_on_selector_all("button", "els => els.filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;}).map(e=>(e.innerText||'').trim())")
                print("VISIBLE_BUTTONS", json.dumps(buttons, ensure_ascii=True))
                for text in ("发布", "确认发布", "确定"):
                    if text in buttons:
                        print("CLICK_CONFIRM", text)
                        await page.locator(f'button:has-text("{text}")').first.click()
                        await page.wait_for_timeout(6000)
                        await snap(page, f"14_after_{text}")
                        break
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
