# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
import asyncio
import sys
import time

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")

from playwright.async_api import async_playwright
from app.core.db import get_db_conn
from app.services.publish.credentials_crypto import decrypt
from app.services.publish.credential_compat import normalize_credentials
from app.services.publish.anti_risk import create_stealth_browser_context
from app.services.publish.anti_risk.browser_factory import close_stealth_context

TITLE = "公众号发布能力验证"
DEBUG = r"D:\DevEnv\ihui-prod\wechat_debug"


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


async def visible_dialog_text(page):
    d = page.locator(".weui-desktop-dialog__wrp:visible")
    if await d.count() == 0:
        return ""
    return (await d.last.inner_text()).replace("\n", " ")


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
                txt = await visible_dialog_text(editor)
                print("STEP", step, "URL", editor.url, "TXT", repr(txt[:900]), flush=True)
                if not txt:
                    break
                if "无需声明并发表" in txt:
                    b = editor.locator(".weui-desktop-dialog__wrp:visible").last.locator("button:has-text('无需声明并发表'):visible")
                    if await b.count():
                        await b.first.click()
                elif "继续发表" in txt:
                    b = editor.locator(".weui-desktop-dialog__wrp:visible").last.locator("button:has-text('继续发表'):visible")
                    if await b.count():
                        await b.first.click()
                elif "群发通知" in txt or "定时发表" in txt:
                    b = editor.locator(".weui-desktop-dialog__wrp:visible").last.locator("button:visible").filter(has_text="发表")
                    done = False
                    for j in range(await b.count()):
                        if (await b.nth(j).inner_text()).strip() == "发表":
                            await b.nth(j).click()
                            done = True
                            break
                    if not done:
                        break
                elif "微信验证" in txt:
                    print("QR_DIALOG_READY", flush=True)
                    dlg = editor.locator(".weui-desktop-dialog__wrp:visible").last.locator(".weui-desktop-dialog")
                    await dlg.screenshot(path=DEBUG + r"\verify_dialog.png")
                    print("QR_SAVED", flush=True)
                    break
                else:
                    break
                await asyncio.sleep(6)

            # 等待扫码验证并继续发表
            start = time.time()
            last_txt = ""
            while time.time() - start < 420:
                txt = await visible_dialog_text(editor)
                if txt != last_txt:
                    print("POLL", int(time.time() - start), "URL", editor.url, "TXT", repr(txt[:900]), flush=True)
                    last_txt = txt
                if not txt:
                    print("NO_DIALOG", flush=True)
                    break
                if "微信验证" in txt:
                    await asyncio.sleep(4)
                    continue
                if "继续发表" in txt:
                    b = editor.locator(".weui-desktop-dialog__wrp:visible").last.locator("button:has-text('继续发表'):visible")
                    if await b.count():
                        print("CLICK 继续发表 AFTER SCAN", flush=True)
                        await b.first.click()
                        await asyncio.sleep(8)
                        continue
                if "发表" in txt:
                    b = editor.locator(".weui-desktop-dialog__wrp:visible").last.locator("button:visible").filter(has_text="发表")
                    for j in range(await b.count()):
                        if (await b.nth(j).inner_text()).strip() == "发表":
                            print("CLICK 发表 AFTER SCAN", flush=True)
                            await b.nth(j).click()
                            await asyncio.sleep(8)
                            break
                await asyncio.sleep(4)

            await editor.screenshot(path=DEBUG + r"\qr_wait_final.png", full_page=True)
            body = await editor.locator("body").inner_text()
            print("FINAL_URL", editor.url, flush=True)
            print("FINAL_BODY_TAIL", repr(body[-1600:]), flush=True)
            print("PAGES", [pg.url for pg in ctx.pages], flush=True)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
