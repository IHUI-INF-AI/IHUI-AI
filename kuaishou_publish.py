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

VIDEO = r"D:\DevEnv\ihui-prod\bilibili_test.mp4"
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
        row = await conn.fetchrow("SELECT platform, credentials_enc FROM publish_accounts WHERE id=10")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        try:
            ctx = await browser.new_context(viewport={"width": 1440, "height": 900})
            await ctx.add_cookies(cookies_from_jar(creds))
            page = await ctx.new_page()
            captured = []

            async def on_resp(resp):
                if any(k in resp.url for k in ("publish", "submit", "article")):
                    try:
                        body = (await resp.text())[:800]
                    except Exception:
                        body = ""
                    captured.append((resp.status, resp.request.method, resp.url.split("?")[0], body))

            page.on("response", on_resp)
            await page.goto("https://cp.kuaishou.com/article/publish/video", wait_until="domcontentloaded", timeout=60000)
            await asyncio.sleep(7)
            await page.locator("input[type=file]").first.set_input_files(VIDEO)
            print("FILE_SET", flush=True)
            await asyncio.sleep(25)
            # 关闭新手引导
            removed = await page.evaluate("""() => {
                const p = document.querySelector('#react-joyride-portal');
                if (p) { p.remove(); return true; }
                return false;
            }""")
            print("JOYRIDE_REMOVED", removed, flush=True)
            await asyncio.sleep(2)
            editor = page.locator("[contenteditable=true]:visible").first
            await editor.click()
            await page.keyboard.insert_text(DESC)
            await asyncio.sleep(3)
            print("DESC", repr(await editor.inner_text()), flush=True)
            await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            await asyncio.sleep(3)
            els = page.locator("*").filter(has_text="发布")
            print("ALL_PUB", await els.count(), flush=True)
            # 只找 exact text 发布
            exact = page.get_by_text("发布", exact=True)
            print("EXACT", await exact.count(), flush=True)
            for i in range(await exact.count()):
                e = exact.nth(i)
                try:
                    box = await e.bounding_box()
                    tag = await e.evaluate("el=>el.tagName.toLowerCase()+'|'+(el.className&&el.className.toString?el.className.toString():'')")
                    print("P", i, "VIS", await e.is_visible(), "BOX", box, tag, flush=True)
                except Exception as ex:
                    print("PERR", i, repr(ex)[:100], flush=True)
            await page.screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\kuaishou_before_pub.png", full_page=False)
            # 点击底部发布（取 y 最大且可见者）
            candidates = []
            for i in range(await exact.count()):
                e = exact.nth(i)
                if await e.is_visible():
                    box = await e.bounding_box()
                    if box:
                        candidates.append((box["y"], e, box))
            if candidates:
                candidates.sort(key=lambda x: x[0])
                _, e, box = candidates[-1]
                print("CLICK_TARGET", box, flush=True)
                await e.click(force=True)
                print("CLICKED_PUB", flush=True)
            await asyncio.sleep(10)
            print("AFTER_URL", page.url, flush=True)
            print("AFTER_BODY", repr((await page.evaluate("document.body.innerText"))[:2000]), flush=True)
            for txt in ("确认发布", "确定", "发布"):
                loc = page.get_by_text(txt, exact=True)
                print("TXT", txt, await loc.count(), flush=True)
                for j in range(await loc.count()):
                    if await loc.nth(j).is_visible():
                        try:
                            await loc.nth(j).click(timeout=3000)
                            print("CLICK2", txt, j, flush=True)
                            await asyncio.sleep(5)
                        except Exception:
                            pass
            await asyncio.sleep(8)
            print("FINAL_URL", page.url, flush=True)
            print("FINAL_BODY", repr((await page.evaluate("document.body.innerText"))[:2500]), flush=True)
            for st, m, u, b in captured:
                print("RESP", st, m, u, repr(b[:500]), flush=True)
            await page.screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\kuaishou_after_pub.png", full_page=False)
        finally:
            await browser.close()


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
