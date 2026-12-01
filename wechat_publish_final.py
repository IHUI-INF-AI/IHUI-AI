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

TITLE = "公众号发布能力验证"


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
        row = await conn.fetchrow("SELECT platform, credentials_enc FROM publish_accounts WHERE id=6")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="wechat_db6", platform="wechat", playwright_instance=p, headless=True, use_persistent=False,
        )
        try:
            await ctx.add_cookies(cookies_from_jar(creds))
            page = await ctx.new_page()
            await page.goto("https://mp.weixin.qq.com/", wait_until="domcontentloaded", timeout=60000)
            await asyncio.sleep(6)
            card = page.locator("div.weui-desktop-card").filter(has=page.locator(f'a.weui-desktop-publish__cover__title span:text-is("{TITLE}")')).first
            await card.hover()
            await asyncio.sleep(1)
            before = set(ctx.pages)
            await card.locator(".weui-desktop-card__action a.weui-desktop-icon20").nth(1).click()
            await asyncio.sleep(8)
            editor = [pg for pg in ctx.pages if pg not in before][0]
            print("EDIT_URL", editor.url, flush=True)
            edu = editor.locator(".education-dialog:visible")
            if await edu.count():
                btns = edu.locator("button:visible")
                for j in range(await btns.count()):
                    if "知道" in (await btns.nth(j).inner_text()).strip():
                        await btns.nth(j).click()
                        break
                await asyncio.sleep(2)
            await editor.locator("button.mass_send").click()
            await asyncio.sleep(4)

            for step in range(6):
                print("STEP", step, "URL", editor.url, flush=True)
                dialogs = editor.locator(".weui-desktop-dialog__wrp:visible")
                n = await dialogs.count()
                print("  DIALOGS", n, flush=True)
                if n == 0:
                    break
                d = dialogs.last
                txt = (await d.inner_text()).replace("\n", " ")
                print("  TXT", repr(txt[:1200]), flush=True)
                pushed = False
                if "无需声明并发表" in txt:
                    b = d.locator("button:has-text('无需声明并发表'):visible")
                    if await b.count():
                        print("  CLICK 无需声明并发表", flush=True)
                        await b.first.click()
                        pushed = True
                elif "继续发表" in txt:
                    b = d.locator("button:has-text('继续发表'):visible")
                    if await b.count():
                        print("  CLICK 继续发表", flush=True)
                        await b.first.click()
                        pushed = True
                elif "群发通知" in txt or "定时发表" in txt:
                    b = d.locator("button:visible").filter(has_text="发表")
                    count = await b.count()
                    print("  PUBLISH_BTN_COUNT", count, flush=True)
                    for j in range(count):
                        t = (await b.nth(j).inner_text()).strip()
                        cls = await b.nth(j).get_attribute("class") or ""
                        print("    CAND", j, repr(t), repr(cls), flush=True)
                    exact = d.locator("button:visible").filter(has_text="发表")
                    for j in range(await exact.count()):
                        if (await exact.nth(j).inner_text()).strip() == "发表":
                            print("  CLICK FINAL 发表", flush=True)
                            await exact.nth(j).click()
                            pushed = True
                            break
                elif any(k in txt for k in ("确定", "确认")):
                    b = d.locator("button:visible").filter(has_text="确定")
                    if await b.count():
                        print("  CLICK 确定", flush=True)
                        await b.first.click()
                        pushed = True
                if not pushed:
                    print("  NO_ACTION", flush=True)
                    break
                await asyncio.sleep(7)
                print("  AFTER CLICK URL", editor.url, flush=True)

            print("FINAL_URL", editor.url, flush=True)
            print("ALL_PAGES", [pg.url for pg in ctx.pages], flush=True)
            body = await editor.locator("body").inner_text()
            print("BODY_TAIL", repr(body[-1500:]), flush=True)
            await editor.screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\publish_final.png", full_page=True)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
