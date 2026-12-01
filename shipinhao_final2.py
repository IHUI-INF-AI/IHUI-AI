# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
import asyncio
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
SHORT = "GPT语音延迟实测"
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
            captured = []

            async def on_resp(resp):
                if "mmfinderassistant-bin/post" in resp.url:
                    try:
                        body = (await resp.text())[:1000]
                    except Exception:
                        body = ""
                    captured.append((resp.status, resp.request.method, resp.url.split("?")[0], body))

            page.on("response", on_resp)
            await page.goto("https://channels.weixin.qq.com/platform", wait_until="domcontentloaded", timeout=60000)
            await asyncio.sleep(7)
            await page.get_by_text("发表视频", exact=True).first.click()
            await asyncio.sleep(6)
            await page.locator("input[type=file]").first.set_input_files(VIDEO)
            print("FILE_SET", flush=True)
            await asyncio.sleep(25)
            await page.locator("input[placeholder*='填写短标题']:visible").first.fill(SHORT)
            await asyncio.sleep(2)
            editor = page.locator("div[contenteditable][data-placeholder='添加描述']").first
            await editor.click()
            await page.keyboard.insert_text(DESC)
            await asyncio.sleep(4)
            print("SHORT", await page.locator("input[placeholder*='填写短标题']:visible").first.input_value(), flush=True)
            for i in range(await page.locator("button:visible").count()):
                b = page.locator("button:visible").nth(i)
                print("BTN", i, repr((await b.inner_text()).strip()), await b.get_attribute("class"), flush=True)
            pub = page.locator("button:visible").filter(has_text=re.compile(r"^发表$"))
            print("PUB_CNT", await pub.count(), flush=True)
            if await pub.count():
                print("PUB_CLS", await pub.first.get_attribute("class"), flush=True)
                await pub.first.click(force=True)
                print("CLICKED", flush=True)
                await asyncio.sleep(8)
            print("AFTER_URL", page.url, flush=True)
            print("AFTER_BODY", repr((await page.evaluate("document.body.innerText"))[:1200]), flush=True)
            for txt in ("确认发表", "直接发表", "我知道了", "发表"):
                loc = page.get_by_text(txt, exact=True)
                print("TXT", txt, await loc.count(), flush=True)
                for j in range(await loc.count()):
                    print("  VIS", j, await loc.nth(j).is_visible(), flush=True)
            # 点击可见确认按钮
            for txt in ("确认发表", "直接发表", "我知道了"):
                loc = page.get_by_text(txt, exact=True)
                for j in range(await loc.count()):
                    if await loc.nth(j).is_visible():
                        try:
                            await loc.nth(j).click(timeout=5000)
                            print("CLICKED2", txt, j, flush=True)
                            await asyncio.sleep(6)
                            break
                        except Exception as e:
                            print("CLICK2_ERR", txt, j, repr(e)[:200], flush=True)
            await asyncio.sleep(6)
            print("FINAL_URL", page.url, flush=True)
            print("FINAL_BODY", repr((await page.evaluate("document.body.innerText"))[:2500]), flush=True)
            for st, method, url, body in captured:
                print("RESP", st, method, url, repr(body[:600]), flush=True)
            await page.screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\shipinhao_published.png", full_page=False)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
