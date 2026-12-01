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

TITLE = "AI热点日报：GPT-5语音实测"
CONTENT = """OpenAI 推出 GPT-5 Turbo 更新，语音交互延迟明显下降。实测从提问到首字响应约 200 毫秒，连续对话不再频繁打断，整体体验接近真人语速。

这次更新重点在实时语音和多轮上下文。开发者可以通过 Responses API 接入，普通用户则能在官方客户端直接体验。对做客服、教育和内容创作的人来说，语音助手终于接近可用状态，不用再说一句等三秒。

实际测试里，长句打断、多人对话和环境噪声仍是主要挑战。移动端在弱网环境下偶尔出现首字延迟升高，桌面端表现更稳定。企业接入前建议先做小流量灰度，重点观察并发、首包延迟、失败重试和降级策略，再逐步放量。

价格方面，新版本按调用时长计费，轻量场景成本可控，高频客服场景需要提前估算预算。对个人开发者来说，先从一个具体场景跑通，再考虑大规模迁移，往往比一上来全量替换更稳。

后续值得关注的是多语言切换、情绪识别和端侧运行能力。如果这三项继续完善，语音助手会从演示工具真正变成生产力工具。"""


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
        row = await conn.fetchrow("SELECT platform, credentials_enc FROM publish_accounts WHERE id=23")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="toutiao_db23", platform="toutiao", playwright_instance=p, headless=True, use_persistent=False,
        )
        try:
            await ctx.add_cookies(cookies_from_jar(creds))
            page = await ctx.new_page()
            captured = []

            async def on_resp(resp):
                if any(k in resp.url for k in ("publish", "article", "create")):
                    try:
                        body = (await resp.text())[:1000]
                    except Exception:
                        body = ""
                    captured.append((resp.status, resp.request.method, resp.url, body))

            page.on("response", on_resp)
            await page.goto("https://mp.toutiao.com/profile_v4/graphic/publish", wait_until="domcontentloaded", timeout=60000)
            await asyncio.sleep(6)
            await page.locator('textarea[placeholder*="请输入文章标题"]').fill(TITLE)
            await page.locator('.ProseMirror').fill(CONTENT)
            await asyncio.sleep(8)
            try:
                await page.get_by_text("无封面", exact=True).first.click()
                await asyncio.sleep(2)
            except Exception:
                pass
            print("STEP1", flush=True)
            await page.locator("button.publish-btn-last").evaluate("el => el.click()")
            await asyncio.sleep(8)
            print("MID_BTN", repr((await page.locator("button.publish-btn-last").inner_text()).strip()), flush=True)
            print("MID_BODY", repr((await page.locator("body").inner_text())[-500:]), flush=True)
            btn = page.locator("button.publish-btn-last")
            print("BTN2", repr((await btn.inner_text()).strip()), flush=True)
            await btn.evaluate("el => el.click()")
            await asyncio.sleep(12)
            print("FINAL_URL", page.url, flush=True)
            print("FINAL_BODY", repr((await page.locator("body").inner_text())[-1500:]), flush=True)
            for st, method, url, body in captured:
                if st >= 400 or "publish" in url:
                    print("RESP", st, method, url[:300], repr(body[:600]), flush=True)
            await page.screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\toutiao_final.png", full_page=False)
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
