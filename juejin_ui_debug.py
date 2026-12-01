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


async def dump(page, name):
    data = await page.evaluate("""() => {
      const vis = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
      const btns = [...document.querySelectorAll('button,[role=button],a')].filter(vis).map(el => ({
        tag: el.tagName, text: (el.innerText||'').trim(), cls: el.className,
        disabled: !!el.disabled, aria: el.getAttribute('aria-disabled'),
        rect: (()=>{const r=el.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})()
      })).filter(x => x.text);
      const inputs = [...document.querySelectorAll('input,textarea,select')].filter(vis).map(el => ({
        tag: el.tagName, type: el.type, name: el.name, cls: el.className,
        placeholder: el.getAttribute('placeholder'), value: (el.value||'').slice(0,200),
        disabled: !!el.disabled, aria: el.getAttribute('aria-disabled')
      }));
      const popup = document.querySelector('[class*="publish-popup"]');
      const alerts = [...document.querySelectorAll('[class*="error"],[class*="toast"],[class*="message"],[class*="alert"]')]
        .filter(vis).map(el => (el.innerText||'').trim()).filter(Boolean).slice(0,30);
      return {url: location.href, title: document.title, buttons: btns, inputs,
              popup_text: popup ? (popup.innerText||'').trim().slice(0,2000) : null,
              popup_html: popup ? popup.outerHTML.slice(0,6000) : null,
              alerts};
    }""")
    (OUT / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    await page.screenshot(path=str(OUT / f"{name}.png"), full_page=True)
    print("DUMP", name, json.dumps({k: data[k] for k in ("url", "title", "alerts")}, ensure_ascii=False))
    print("BUTTONS", json.dumps(data["buttons"][:50], ensure_ascii=False))
    print("POPUP", json.dumps(data.get("popup_text"), ensure_ascii=False))
    print("INPUTS", json.dumps(data["inputs"], ensure_ascii=False))


async def main():
    conn = await get_db_conn()
    try:
        row = await conn.fetchrow("SELECT id, platform, credentials_enc FROM publish_accounts WHERE id=13")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    print("CRED_KEYS", sorted(creds.keys()))
    print("HAS_SESSION", bool(creds.get("sessionid")), "HAS_SIG", bool(creds.get("signatureId")))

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
            await page.wait_for_timeout(5000)
            await dump(page, "01_draft")
            # 打开弹层
            opener = page.locator('button:has-text("发布")').first
            print("OPENER", await opener.count(), await opener.is_visible())
            if await opener.count():
                await opener.click()
                await page.wait_for_timeout(3000)
                await dump(page, "02_popup")
                conf = page.locator('button:has-text("确定并发布")')
                print("CONFIRM", await conf.count())
                for i in range(await conf.count()):
                    el = conf.nth(i)
                    print("CONF", i, await el.is_visible(), await el.is_enabled(), await el.get_attribute("class"))
                if await conf.count():
                    await conf.first.click()
                    await page.wait_for_timeout(8000)
                    await dump(page, "03_after_confirm")
            print("REQS", json.dumps(reqs[-30:], ensure_ascii=False))
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
