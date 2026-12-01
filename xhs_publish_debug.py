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
from app.services.publish.adapters.xiaohongshu import XiaohongshuAdapter

OUT = Path(r"D:\DevEnv\ihui-prod\xhs_debug")
OUT.mkdir(exist_ok=True)
IMG = r"D:\DevEnv\ihui-prod\xhs_card.jpg"
TITLE = "GPT-5语音延迟200毫秒"
TEXT = "OpenAI推出GPT-5 Turbo更新，语音到语音延迟压到200毫秒以内，接近人类对话节奏。AI交互正在从指令式走向对话式。"


async def snap(page, name):
    info = await page.evaluate("""() => {
      const vis = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
      const buttons = [...document.querySelectorAll('button,[role=button],div[class*="btn"],a')].filter(vis).map(e=>({text:(e.innerText||'').trim().slice(0,40),cls:typeof e.className==='string'?e.className.slice(0,80):'',tag:e.tagName})).filter(x=>x.text);
      const inputs = [...document.querySelectorAll('input,textarea,[contenteditable=true]')].filter(vis).map(e=>({tag:e.tagName,cls:typeof e.className==='string'?e.className.slice(0,80):'',ph:e.placeholder,type:e.type,value:(e.value||'').slice(0,50)}));
      return {url:location.href,body:(document.body.innerText||'').slice(0,2500),buttons,inputs};
    }""")
    (OUT / f"{name}.json").write_text(json.dumps(info, ensure_ascii=True, indent=2), encoding="utf-8")
    await page.screenshot(path=str(OUT / f"{name}.png"), full_page=False)
    print("SNAP", name, json.dumps(info, ensure_ascii=True)[:4500], flush=True)


async def main():
    conn = await get_db_conn()
    try:
        row = await conn.fetchrow("SELECT id, platform, credentials_enc FROM publish_accounts WHERE id=8")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    adapter = XiaohongshuAdapter()
    cookies = adapter._cookies(creds)
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="xiaohongshu_db8", platform="xiaohongshu", playwright_instance=p, headless=True,
            use_persistent=False,
        )
        try:
            await ctx.add_cookies(cookies)
            page = await ctx.new_page()
            reqs = []
            page.on("request", lambda r: reqs.append((r.method, r.url, (r.post_data or "")[:150])) if r.method.upper() == "POST" and "xiaohongshu" in r.url else None)
            await page.goto("https://creator.xiaohongshu.com/publish/publish", wait_until="networkidle", timeout=60000)
            await asyncio.sleep(2)
            tabs = page.locator('div.creator-tab:has-text("上传图文"):not([aria-hidden="true"])')
            for i in range(min(await tabs.count(), 6)):
                tab = tabs.nth(i)
                box = await tab.bounding_box()
                if box and box.get("x", 0) > 250:
                    await tab.click()
                    print("TAB_CLICKED", i, flush=True)
                    await asyncio.sleep(1.2)
                    break
            file_input = page.locator('input[type="file"][accept*="image"]').first
            if await file_input.count() == 0:
                file_input = page.locator('input[type="file"]').first
            print("FILE_INPUT", await file_input.count(), flush=True)
            await file_input.set_input_files(IMG)
            await asyncio.sleep(5)
            guide_btn = page.locator("button.feature-guide__btn, .feature-guide__btn").first
            if await guide_btn.count() > 0 and await guide_btn.is_visible():
                await guide_btn.click()
                print("GUIDE_CLOSED", flush=True)
                await asyncio.sleep(0.5)
            await snap(page, "03_after_upload")
            # 标题
            title = page.locator('input[placeholder*="标题"], #title, .title-input input').first
            print("TITLE_COUNT", await title.count(), flush=True)
            if await title.count():
                await title.fill(TITLE)
                print("TITLE_FILLED", await title.input_value(), flush=True)
            # 正文
            ed = page.locator('div[contenteditable="true"], textarea[placeholder*="描述"], #desc').first
            print("ED_COUNT", await ed.count(), flush=True)
            if await ed.count():
                await ed.click()
                await page.keyboard.insert_text(TEXT)
                await asyncio.sleep(0.5)
            await snap(page, "04_before_publish")
            candidates = await page.evaluate("""() => {
              const vis = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
              return [...document.querySelectorAll('div,button,span')]
                .filter(vis)
                .filter(e => { const t=(e.innerText||'').trim(); return t==='发布' || t==='发 布'; })
                .map(e => ({tag:e.tagName, cls: typeof e.className==='string'?e.className:'', rect:e.getBoundingClientRect().toJSON(), html:e.outerHTML.slice(0,500)}));
            }""")
            print("CANDIDATES", json.dumps(candidates, ensure_ascii=True)[:3000], flush=True)
            pub = page.locator('div.btn-inner:text-is("发布"), div.btn-wrapper:text-is("发布"), button:text-is("发布")').first
            print("PUB_COUNT", await pub.count(), await pub.is_visible() if await pub.count() else None, flush=True)
            if await pub.count():
                await pub.click()
            else:
                print("COORD_CLICK", flush=True)
                await page.mouse.click(768, 816)
            if True:
                await asyncio.sleep(6)
                await snap(page, "05_after_publish")
                print("URL", page.url, flush=True)
                print("POSTS", json.dumps(reqs[-15:], ensure_ascii=True)[:4000], flush=True)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
