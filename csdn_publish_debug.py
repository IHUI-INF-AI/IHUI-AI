# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
import asyncio
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")

from playwright.async_api import async_playwright
from app.core.db import get_db_conn
from app.services.publish.credentials_crypto import decrypt
from app.services.publish.credential_compat import normalize_credentials
from app.services.publish.anti_risk import create_stealth_browser_context, human_click, human_pause
from app.services.publish.anti_risk.browser_factory import close_stealth_context
from app.services.publish.adapters.csdn import CsdnAdapter

OUT = Path(r"D:\DevEnv\ihui-prod\csdn_debug")
OUT.mkdir(exist_ok=True)
ARTICLE = json.loads(Path(r"C:\IHUI-AI\.ihui-agent\tmp\juejin_article.json").read_text(encoding="utf-8"))["text"]
lines = ARTICLE.split("\n")
body = []
started = False
for line in lines:
    s = line.strip()
    if not started and s == "背景":
        started = True
    if not started:
        continue
    if s.startswith("开启送礼物") or s.startswith("赞赏已升级") or s.startswith("发布于 "):
        break
    body.append(line.rstrip())
TEXT = "\n".join(body).strip()
while "\n\n\n" in TEXT:
    TEXT = TEXT.replace("\n\n\n", "\n\n")
TITLE = "AI热点日报：GPT-5语音实测"
MD = OUT / "debug_publish.md"
MD.write_text(TEXT, encoding="utf-8")


async def dump(page, name):
    data = await page.evaluate("""() => {
      const vis = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; };
      const buttons = [...document.querySelectorAll('button,[role=button],a')].filter(vis).map(e=>({text:(e.innerText||'').trim(),cls:e.className,disabled:!!e.disabled})).filter(x=>x.text);
      const dialogs = [...document.querySelectorAll('[class*="dialog"],[class*="modal"],[class*="publish"]')].filter(vis).map(e=>({cls:e.className,text:(e.innerText||'').trim().slice(0,800)}));
      return {url:location.href, title:document.title, buttons, dialogs,
              body:(document.body.innerText||'').slice(0,1200)};
    }""")
    (OUT / f"{name}.json").write_text(json.dumps(data, ensure_ascii=True, indent=2), encoding="utf-8")
    await page.screenshot(path=str(OUT / f"{name}.png"), full_page=True)
    print("DUMP", name, json.dumps(data, ensure_ascii=True)[:3000])


async def main():
    conn = await get_db_conn()
    try:
        row = await conn.fetchrow("SELECT id, platform, credentials_enc FROM publish_accounts WHERE id=12")
    finally:
        await conn.close()
    creds = normalize_credentials(row["platform"], decrypt(row["credentials_enc"]))
    adapter = CsdnAdapter()
    adapter.db_account_id = 12
    async with async_playwright() as p:
        browser, ctx = await create_stealth_browser_context(
            account_id="csdn_db12", platform="csdn", playwright_instance=p, headless=True
        )
        try:
            await ctx.add_cookies(adapter._cookies(creds))
            page = await ctx.new_page()
            await page.goto("https://editor.csdn.net/md/", wait_until="networkidle", timeout=60000)
            await page.wait_for_timeout(1500)
            await page.set_input_files("#import-markdown-file-input", str(MD))
            needle = re.sub(r"\s+", "", TEXT)[:24]
            await page.wait_for_function(
                """(needle) => { const ed=document.querySelector('.editor__inner'); if(!ed) return false; return (ed.innerText||'').replace(/\\s+/g,'').includes(needle); }""",
                arg=needle, timeout=20000,
            )
            await page.evaluate(
                """(t) => { const el=document.querySelector('input.article-bar__title'); if(!el) return false; const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; setter.call(el,t); el.dispatchEvent(new Event('input',{bubbles:true})); return el.value===t; }""",
                TITLE,
            )
            await human_pause(0.5, 1.0)
            await dump(page, "03_before_publish_click")
            # 点发布文章
            await human_click(page, 'button:has-text("发布文章")')
            await page.wait_for_timeout(4000)
            await dump(page, "04_after_publish_click")
            # 若出现确认弹层，点“发布”
            conf = page.locator('button:has-text("发布")')
            print("CONF_COUNT", await conf.count())
            for i in range(await conf.count()):
                el = conf.nth(i)
                try:
                    print("CONF", i, json.dumps(await el.inner_text(), ensure_ascii=True), await el.is_visible(), await el.is_enabled())
                except Exception:
                    pass
            # 找到可见且文案恰为“发布”的按钮
            buttons = await page.eval_on_selector_all("button,[role=button]", "els => els.filter(e => { const r=e.getBoundingClientRect(); const s=getComputedStyle(e); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'; }).map(e => (e.innerText||'').trim())")
            print("VISIBLE_BUTTONS", json.dumps(buttons, ensure_ascii=True))
            for text in ("发布", "确认发布", "确定"):
                if text in buttons:
                    await human_click(page, f'button:has-text("{text}")')
                    await page.wait_for_timeout(5000)
                    await dump(page, f"05_after_{text}")
                    break
        finally:
            await close_stealth_context(browser, ctx)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
