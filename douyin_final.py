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
TITLE = "AI热点日报 GPT-5语音实测"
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
        row = await conn.fetchrow("SELECT platform, credentials_enc FROM publish_accounts WHERE id=9")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="douyin_db9", platform="douyin", playwright_instance=p, headless=True, use_persistent=False,
        )
        try:
            await ctx.add_cookies(cookies_from_jar(creds))
            page = await ctx.new_page()
            captured = []

            async def on_resp(resp):
                if any(k in resp.url for k in ("publish", "create", "video")):
                    try:
                        body = (await resp.text())[:800]
                    except Exception:
                        body = ""
                    captured.append((resp.status, resp.request.method, resp.url, body))

            page.on("response", on_resp)
            await page.goto("https://creator.douyin.com/creator-micro/content/upload", wait_until="domcontentloaded", timeout=60000)
            await asyncio.sleep(6)
            async with page.expect_file_chooser(timeout=30000) as fc_info:
                await page.locator("button:has-text('上传视频')").first.click()
            fc = await fc_info.value
            await fc.set_files(VIDEO)
            await asyncio.sleep(25)
            print("AFTER_URL", page.url, flush=True)
            # 关闭引导
            for t in ("我知道了", "完成"):
                b = page.locator(f"button:has-text('{t}'):visible")
                if await b.count():
                    print("CLOSE", t, flush=True)
                    await b.first.click()
                    await asyncio.sleep(2)
            # 标题
            inp = page.locator("input[placeholder*='填写作品标题']:visible")
            print("TITLE_INPUT", await inp.count(), flush=True)
            if await inp.count():
                await inp.first.fill(TITLE)
            # 描述
            ed = page.locator("[contenteditable=true]:visible").first
            print("EDITOR", await ed.count(), flush=True)
            if await ed.count():
                await ed.click()
                await page.keyboard.press("Control+A")
                await page.keyboard.insert_text(DESC)
            await asyncio.sleep(4)
            body = await page.evaluate("document.body.innerText")
            print("BEFORE", repr(body[-900:]), flush=True)
            btn = page.locator("button:visible").filter(has_text="发布")
            exact = []
            for i in range(await btn.count()):
                if (await btn.nth(i).inner_text()).strip() == "发布":
                    exact.append(btn.nth(i))
            print("PUBLISH_EXACT", len(exact), flush=True)
            if exact:
                print("PUBLISH_DISABLED", await exact[0].is_disabled(), flush=True)
                await exact[0].click()
                await asyncio.sleep(10)
            print("AFTER_PUBLISH_URL", page.url, flush=True)
            print("AFTER_PUBLISH_BODY", repr((await page.evaluate("document.body.innerText"))[-1500:]), flush=True)
            for dlg in ("[role=dialog]:visible", ".semi-modal:visible", ".semi-modal-content:visible"):
                loc = page.locator(dlg)
                print("DLG", dlg, await loc.count(), flush=True)
                if await loc.count():
                    print("  TXT", repr((await loc.first.inner_text())[:1000]), flush=True)
            for st, method, url, b in captured:
                if st >= 400 or "publish" in url:
                    print("RESP", st, method, url[:300], repr(b[:500]), flush=True)
            await page.screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\douyin_after_publish.png", full_page=False)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
