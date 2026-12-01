# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
import asyncio
import sys
import re

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")

from playwright.async_api import async_playwright
from app.core.db import get_db_conn
from app.services.publish.credentials_crypto import decrypt
from app.services.publish.credential_compat import normalize_credentials
from app.services.publish.anti_risk import create_stealth_browser_context
from app.services.publish.anti_risk.browser_factory import close_stealth_context

VIDEO = r"D:\DevEnv\ihui-prod\bilibili_test.mp4"
SHORT = "GPT-5语音延迟实测"
DESC = "GPT-5 Turbo 语音延迟实测约200ms，连续对话更自然。#人工智能 #AI工具"


def cookies_from_jar(creds):
    out = []
    for c in creds.get("__cookie_jar__") or []:
        if not isinstance(c, dict) or not c.get("name"):
            continue
        item = {"name": str(c["name"]), "value": str(c.get("value") or ""),
                "domain": str(c.get("domain") or ""), "path": str(c.get("path") or "/")}
        if c.get("expires") not in (None, ""):
            try:
                item["expires"] = float(c["expires"])
            except Exception:
                pass
        for key in ("httpOnly", "secure"):
            if c.get(key) is not None:
                item[key] = bool(c[key])
        if c.get("sameSite"):
            item["sameSite"] = str(c["sameSite"])
        out.append(item)
    return out


async def main():
    conn = await get_db_conn()
    try:
        row = await conn.fetchrow("SELECT platform, credentials_enc FROM publish_accounts WHERE id=14")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="shipinhao_db14", platform="shipinhao", playwright_instance=p, headless=True, use_persistent=False,
        )
        try:
            await ctx.add_cookies(cookies_from_jar(creds))
            page = await ctx.new_page()
            await page.goto("https://channels.weixin.qq.com/platform", wait_until="domcontentloaded", timeout=60000)
            await asyncio.sleep(7)
            await page.get_by_text("发表视频", exact=True).first.click()
            await asyncio.sleep(6)
            await page.locator("input[type=file]").first.set_input_files(VIDEO)
            await asyncio.sleep(25)
            await page.locator("input[placeholder*='填写短标题']:visible").first.fill(SHORT)
            editor = page.locator("div[contenteditable][data-placeholder='添加描述']").first
            await editor.click()
            await page.keyboard.insert_text(DESC)
            await asyncio.sleep(3)
            print("EDITOR_TEXT", repr(await editor.inner_text()), flush=True)

            pub = page.locator("button", has_text=re.compile("^发表$"))
            print("PUB_EXACT_COUNT", await pub.count(), flush=True)
            for i in range(await pub.count()):
                b = pub.nth(i)
                print("PUB", i, "VIS", await b.is_visible(), "BOX", await b.bounding_box(), "CLS", await b.get_attribute("class"), "OUT", (await b.evaluate("el=>el.outerHTML"))[:300], flush=True)

            # Shadow DOM inspection for dialogs and QR
            data = await page.evaluate(r"""
            () => {
              const out = {buttons: [], dialogs: [], qr: []};
              const walk = (root, depth) => {
                if (depth > 10) return;
                for (const el of root.querySelectorAll('*')) {
                  const text = (el.innerText || '').trim();
                  if (['直接发表','不再提醒','管理员本人验证','发表'].includes(text) && ['button','a','div'].includes(el.tagName.toLowerCase())) {
                    const cs = getComputedStyle(el);
                    out.buttons.push({tag: el.tagName.toLowerCase(), text, cls: el.className && el.className.toString(), display: cs.display, vis: cs.visibility, opacity: cs.opacity, rect: el.getBoundingClientRect().toJSON ? el.getBoundingClientRect().toJSON() : null});
                  }
                  const cls = (el.className && el.className.toString()) || '';
                  if ((cls.includes('dialog') || cls.includes('modal') || cls.includes('popover')) && el.children.length) {
                    const cs = getComputedStyle(el);
                    out.dialogs.push({tag: el.tagName.toLowerCase(), cls: cls.slice(0,100), display: cs.display, vis: cs.visibility, opacity: cs.opacity, text: text.slice(0,120), rect: el.getBoundingClientRect().toJSON ? el.getBoundingClientRect().toJSON() : null});
                  }
                  if (el.tagName.toLowerCase() === 'img' && (el.src || '').includes('qrcode')) {
                    out.qr.push({src: el.src.slice(0,300), w: el.width, h: el.height, rect: el.getBoundingClientRect().toJSON ? el.getBoundingClientRect().toJSON() : null, cls: cls});
                  }
                  if (el.shadowRoot) walk(el.shadowRoot, depth+1);
                }
              };
              walk(document, 0);
              return out;
            }
            """)
            print("SHADOW_BUTTONS", flush=True)
            for b in data["buttons"][:20]:
                print(b, flush=True)
            print("DIALOGS", len(data["dialogs"]), flush=True)
            for d in data["dialogs"][:20]:
                if d["text"]:
                    print(d, flush=True)
            print("QR", data["qr"], flush=True)

            # Try direct JS click on 直接发表 in shadow roots
            clicked = await page.evaluate(r"""
            () => {
              const found = [];
              const walk = (root) => {
                for (const el of root.querySelectorAll('button, a, div')) {
                  if ((el.innerText || '').trim() === '直接发表') {
                    found.push(el);
                  }
                  if (el.shadowRoot) walk(el.shadowRoot);
                }
              };
              walk(document);
              if (found.length) { found[0].click(); return found.length; }
              return 0;
            }
            """)
            print("JS_CLICK_DIRECT", clicked, flush=True)
            await asyncio.sleep(5)
            print("AFTER_JS_TEXT", repr((await page.evaluate("document.body.innerText"))[:1000]), flush=True)
            data2 = await page.evaluate(r"""
            () => {
              const out = [];
              const walk = (root) => {
                for (const el of root.querySelectorAll('*')) {
                  const text = (el.innerText || '').trim();
                  if (text && (text.includes('扫码') || text.includes('管理员') || text.includes('验证'))) {
                    const cs = getComputedStyle(el);
                    out.push({tag: el.tagName.toLowerCase(), text: text.slice(0,200), cls: (el.className && el.className.toString() || '').slice(0,80), display: cs.display, rect: el.getBoundingClientRect().toJSON ? el.getBoundingClientRect().toJSON() : null});
                  }
                  if (el.shadowRoot) walk(el.shadowRoot);
                }
              };
              walk(document);
              return out.slice(-20);
            }
            """)
            print("VERIFY_TEXTS", flush=True)
            for x in data2:
                print(x, flush=True)
            await page.evaluate("window.scrollTo(0,0)")
            await page.screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\shipinhao_top.png", full_page=False)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
