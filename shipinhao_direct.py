# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
import asyncio
import base64
import re
import sys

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

            def js_click_text(text):
                return page.evaluate(r"""
                (target) => {
                  const found = [];
                  const walk = (root) => {
                    for (const el of root.querySelectorAll('*')) {
                      if ((el.innerText || '').trim() === target) found.push(el);
                      if (el.shadowRoot) walk(el.shadowRoot);
                    }
                  };
                  walk(document);
                  for (const el of found) {
                    try { el.click(); } catch (e) {}
                  }
                  return found.length;
                }
                """, text)

            print("DIRECT_N", await js_click_text("直接发表"), flush=True)
            await asyncio.sleep(6)
            state = await page.evaluate(r"""
            () => {
              const out = {visible: [], qr: [], buttons: []};
              const walk = (root) => {
                for (const el of root.querySelectorAll('*')) {
                  const text = (el.innerText || '').trim();
                  const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : {width:0,height:0};
                  const cs = getComputedStyle(el);
                  if (text && rect.width > 5 && rect.height > 5 && cs.display !== 'none' && cs.visibility !== 'hidden') {
                    out.visible.push({tag: el.tagName.toLowerCase(), text: text.slice(0,160), cls: (el.className && el.className.toString() || '').slice(0,80)});
                  }
                  if (el.tagName.toLowerCase() === 'img' && (el.src || '').startsWith('data:image')) {
                    out.qr.push({src: el.src.slice(0,60), len: el.src.length, w: el.width, h: el.height, rect: rect.toJSON ? rect.toJSON() : null, cls: el.className && el.className.toString()});
                  }
                  if (el.tagName.toLowerCase() === 'button') {
                    out.buttons.push({text, cls: (el.className && el.className.toString() || ''), rect: rect.toJSON ? rect.toJSON() : null});
                  }
                  if (el.shadowRoot) walk(el.shadowRoot);
                }
              };
              walk(document);
              return {visible: out.visible.slice(-80), qr: out.qr, buttons: out.buttons.slice(-30)};
            }
            """)
            print("QR", state["qr"], flush=True)
            print("BUTTONS", flush=True)
            for b in state["buttons"]:
                if b["text"]:
                    print(b, flush=True)
            print("VISIBLE_TEXTS", flush=True)
            for v in state["visible"][-60:]:
                if any(k in v["text"] for k in ("发表", "验证", "扫码", "管理员", "不能", "权限", "删除", "保存")):
                    print(v, flush=True)

            # Save base64 QR if present
            for q in state["qr"]:
                if q["len"] > 5000:
                    pass
            # full src from matching locator
            imgs = page.locator("img[src^='data:image']")
            cnt = await imgs.count()
            print("DATA_IMG_CNT", cnt, flush=True)
            for i in range(cnt):
                try:
                    src = await imgs.nth(i).evaluate("el => el.src")
                    box = await imgs.nth(i).bounding_box()
                    print("DATA_IMG", i, len(src), box, flush=True)
                    if box and box["width"] > 100 and box["height"] > 100:
                        await imgs.nth(i).screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\shipinhao_qr.png")
                        print("QR_SCREENSHOT_SAVED", flush=True)
                        break
                except Exception as e:
                    print("DATA_IMG_ERR", i, repr(e)[:200], flush=True)
            await page.evaluate("window.scrollTo(0,0)")
            await page.screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\shipinhao_verify_page.png", full_page=False)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
