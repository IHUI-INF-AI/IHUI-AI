# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
import asyncio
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
            await asyncio.sleep(18)
            await page.locator("input[placeholder*='填写短标题']:visible").first.fill(SHORT)

            info = await page.evaluate(r"""
            () => {
              const out = [];
              const walk = (root, depth) => {
                if (depth > 8) return;
                for (const el of root.querySelectorAll('*')) {
                  const tag = el.tagName.toLowerCase();
                  const attrs = {};
                  for (const a of el.attributes || []) attrs[a.name] = a.value.slice(0, 80);
                  const isEditable = el.isContentEditable || el.getAttribute('contenteditable') !== null;
                  const role = el.getAttribute && el.getAttribute('role');
                  if (isEditable || role === 'textbox' || tag === 'textarea' || (attrs.placeholder && attrs.placeholder.includes('描述')) || (attrs['data-placeholder'] && attrs['data-placeholder'].includes('描述'))) {
                    out.push({tag, attrs, cls: el.className && el.className.toString ? el.className.toString().slice(0,100) : '', text: (el.innerText||'').slice(0,60), depth});
                  }
                  if (el.shadowRoot) walk(el.shadowRoot, depth+1);
                }
              };
              walk(document, 0);
              return out;
            }
            """)
            print("EDITABLE_CANDIDATES", len(info), flush=True)
            for x in info[:30]:
                print(x, flush=True)

            pt = await page.evaluate(r"""
            () => {
              const el = document.elementFromPoint(900, 410);
              const chain = [];
              let n = el;
              while (n && chain.length < 8) {
                const attrs = {};
                for (const a of n.attributes || []) attrs[a.name] = a.value.slice(0, 80);
                chain.push({tag: n.tagName.toLowerCase(), attrs, cls: n.className && n.className.toString ? n.className.toString().slice(0,100) : '', text: (n.innerText||'').slice(0,80)});
                n = n.parentElement || (n.getRootNode && n.getRootNode().host);
              }
              return chain;
            }
            """)
            print("POINT_CHAIN", flush=True)
            for x in pt:
                print(x, flush=True)

            btns = await page.evaluate(r"""
            () => {
              const out = [];
              const walk = (root) => {
                for (const el of root.querySelectorAll('button, [role=button], a')) {
                  const text = (el.innerText || el.textContent || '').trim().replace(/\n/g, ' ');
                  if (text === '发表' || text.startsWith('发表')) {
                    out.push({tag: el.tagName.toLowerCase(), text, cls: el.className && el.className.toString ? el.className.toString() : '', disabled: el.disabled, ariaDisabled: el.getAttribute('aria-disabled'), title: el.getAttribute('title'), outer: el.outerHTML.slice(0, 500)});
                  }
                }
                for (const el of root.querySelectorAll('*')) if (el.shadowRoot) walk(el.shadowRoot);
              };
              walk(document);
              return out;
            }
            """)
            print("PUBLISH_BUTTONS", len(btns), flush=True)
            for b in btns:
                print(b, flush=True)

            texts = await page.evaluate(r"""
            () => {
              const out = [];
              const walk = (root) => {
                for (const el of root.querySelectorAll('*')) {
                  if (el.children.length === 0 && el.innerText && el.innerText.trim()) out.push(el.innerText.trim().slice(0,100));
                  if (el.shadowRoot) walk(el.shadowRoot);
                }
              };
              walk(document);
              return [...new Set(out)].slice(-80);
            }
            """)
            print("TEXTS", texts, flush=True)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
