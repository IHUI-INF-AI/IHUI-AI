# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
import asyncio
import json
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
            captured = []

            async def on_resp(resp):
                if "appmsgpublish" in resp.url:
                    try:
                        captured.append(await resp.text())
                    except Exception:
                        pass

            page.on("response", on_resp)
            await page.goto("https://mp.weixin.qq.com/cgi-bin/appmsgpublish?sub=list&begin=0&count=10&token=1961234550&lang=zh_CN",
                            wait_until="domcontentloaded", timeout=60000)
            await asyncio.sleep(6)
            print("URL", page.url, flush=True)
            print("CAPTURED", len(captured), flush=True)
            for body in captured[:3]:
                try:
                    data = json.loads(body)
                except Exception:
                    continue
                pp = data.get("publish_page")
                if isinstance(pp, str):
                    pp = json.loads(pp)
                if not isinstance(pp, dict):
                    continue
                for rec in pp.get("publish_list") or []:
                    info = rec.get("publish_info")
                    if isinstance(info, str):
                        try:
                            info = json.loads(info)
                        except Exception:
                            continue
                    if not isinstance(info, dict):
                        continue
                    ex = info.get("appmsgex") or []
                    for item in ex:
                        t = item.get("title") or ""
                        if TITLE in t or not t:
                            print("PUB", json.dumps({
                                "title": t, "link": item.get("link"), "appmsgid": item.get("appmsgid"),
                                "update_time": item.get("update_time"), "create_time": item.get("create_time"),
                                "sent_status": info.get("sent_status"), "sent_info": info.get("sent_info"),
                                "sent_result": info.get("sent_result"), "publish_type": rec.get("publish_type"),
                            }, ensure_ascii=False), flush=True)
            # 页面文本
            body = await page.locator("body").inner_text()
            print("BODY_HEAD", repr(body[:1200]), flush=True)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
