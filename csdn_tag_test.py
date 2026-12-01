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
TEXT = "背景\n\n这是一篇用于 CSDN 发布标签链路验证的短文。\n\n如果这条链路正常，文章应在公开页可访问。"
MD = OUT / "debug_tag.md"
MD.write_text(TEXT, encoding="utf-8")
TITLE = "AI热点日报：GPT-5语音实测"


async def dump(page, name):
    info = await page.evaluate("""() => {
      const vis = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
      const inputs = [...document.querySelectorAll('input,textarea')].filter(vis).map(e=>({cls:e.className,ph:e.placeholder,value:e.value,type:e.type}));
      const dropdowns = [...document.querySelectorAll('[class*="dropdown"],[class*="suggest"],[class*="tag"]')].filter(vis).map(e=>({cls:e.className,text:(e.innerText||'').trim().slice(0,500)}));
      const dialogs = [...document.querySelectorAll('.modal__publish-article')].filter(vis).map(e=>({cls:e.className,text:(e.innerText||'').trim().slice(0,500)}));
      return {url:location.href, inputs, dropdowns, dialogs};
    }""")
    (OUT / f"{name}.json").write_text(json.dumps(info, ensure_ascii=True, indent=2), encoding="utf-8")
    await page.screenshot(path=str(OUT / f"{name}.png"), full_page=True)
    print("DUMP", name, json.dumps(info, ensure_ascii=True)[:3000], flush=True)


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
            recs = []

            async def on_resp(r):
                if any(k in r.url for k in ("bizapi", "blog-console-api", "passport.csdn.net", "mp.csdn.net/api", "csdn.net/v1/api")):
                    try:
                        body = await r.text()
                    except Exception:
                        body = ""
                    recs.append({"status": r.status, "url": r.url, "body": body[:800]})

            page.on("response", lambda r: asyncio.create_task(on_resp(r)))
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
            await page.wait_for_timeout(800)
            add_tag = page.locator(".modal__publish-article button:has-text('添加文章标签')").first
            print("ADD_TAG", await add_tag.count(), await add_tag.is_visible(), flush=True)
            await add_tag.click()
            await page.wait_for_timeout(600)
            await dump(page, "17_tag_input")
            # 找到可见标签输入框并输入
            input_sel = ".modal__publish-article input:visible"
            inputs = page.locator(input_sel)
            print("VISIBLE_INPUTS", await inputs.count(), flush=True)
            for i in range(await inputs.count()):
                it = inputs.nth(i)
                print("INPUT", i, await it.get_attribute("placeholder"), await it.get_attribute("class"), flush=True)
            tag_input = None
            for i in range(await inputs.count()):
                it = inputs.nth(i)
                ph = (await it.get_attribute("placeholder") or "")
                if "标签" in ph or "tag" in ph.lower():
                    tag_input = it
                    break
            if tag_input is None and await inputs.count():
                tag_input = inputs.last
            if tag_input is not None:
                await tag_input.click()
                await tag_input.fill("人工智能")
                await page.wait_for_timeout(1200)
                await dump(page, "18_tag_typed")
                # 点击下拉中的匹配项
                opts = page.locator(".modal__publish-article [class*='dropdown'] li:visible, .modal__publish-article [class*='suggest'] li:visible, .modal__publish-article [class*='tag'] li:visible")
                print("OPTIONS", await opts.count(), flush=True)
                chosen = False
                for i in range(await opts.count()):
                    txt = (await opts.nth(i).inner_text()).strip()
                    print("OPT", i, txt, flush=True)
                    if "人工智能" in txt or txt == "AI":
                        await opts.nth(i).click()
                        chosen = True
                        break
                if not chosen:
                    # 有些实现直接回车创建
                    await tag_input.press("Enter")
                    chosen = True
                await page.wait_for_timeout(800)
                await dump(page, "19_tag_selected")
            # 点击发布
            recs.clear()
            modal_pub = page.locator(".modal__publish-article button:has-text('发布文章')").last
            print("MODAL_PUB", await modal_pub.count(), await modal_pub.is_enabled(), flush=True)
            await modal_pub.click()
            await page.wait_for_timeout(8000)
            await dump(page, "20_after_publish")
            print("AFTER_URL", page.url, flush=True)
            print("RECS", json.dumps(recs[-10:], ensure_ascii=True)[:5000], flush=True)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
