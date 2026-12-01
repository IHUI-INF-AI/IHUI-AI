# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import asyncio,sys
sys.path.insert(0,r"D:\DevEnv\ihui-prod\apps\ai-service")
from playwright.async_api import async_playwright
from app.core.db import get_db_conn
from app.services.publish.credentials_crypto import decrypt
from app.services.publish.credential_compat import normalize_credentials
from app.services.publish.anti_risk import create_stealth_browser_context
from app.services.publish.anti_risk.browser_factory import close_stealth_context
def jar(c):
 out=[]
 for x in c.get("__cookie_jar__") or []:
  if not isinstance(x,dict) or not x.get("name"): continue
  d={k:x.get(k) for k in ("name","value","domain","path","secure","httpOnly","sameSite") if x.get(k) is not None}; d.setdefault("path","/"); d.setdefault("domain",""); out.append(d)
 return out
async def main():
 conn=await get_db_conn(); row=await conn.fetchrow("SELECT platform, credentials_enc FROM publish_accounts WHERE id=14"); await conn.close()
 creds=normalize_credentials(row["platform"],decrypt(row["credentials_enc"]))
 async with async_playwright() as p:
  b,c=await create_stealth_browser_context(account_id="shipinhao_db14",platform="shipinhao",playwright_instance=p,headless=True,use_persistent=False)
  try:
   await c.add_cookies(jar(creds)); page=await c.new_page(); await page.goto("https://channels.weixin.qq.com/platform",wait_until="domcontentloaded",timeout=60000); await asyncio.sleep(7)
   await page.get_by_text("发表视频",exact=True).first.click(); await asyncio.sleep(6)
   await page.locator("input[type=file]").first.set_input_files(r"D:\DevEnv\ihui-prod\bilibili_test.mp4")
   print("FILE_SET",flush=True); await asyncio.sleep(20)
   print("URL",page.url); print("BODY",repr((await page.evaluate("document.body.innerText"))[:2000]))
   for kind in ("input","textarea","[contenteditable=true]"):
    loc=page.locator(kind+":visible"); print(kind,await loc.count(),flush=True)
    for i in range(min(await loc.count(),10)):
     el=loc.nth(i); print(" ",i,"PH",repr(await el.get_attribute("placeholder")),"CLS",repr((await el.get_attribute("class") or "")[:80]),"VAL",repr((await el.input_value())[:50]) if kind=="input" else "",flush=True)
   for i in range(min(await page.locator("button:visible").count(),30)):
    bb=page.locator("button:visible").nth(i); t=(await bb.inner_text()).strip().replace("\n"," "); print("B",i,repr(t)[:100],"DIS",await bb.is_disabled(),flush=True)
   await page.screenshot(path=r"D:\DevEnv\ihui-prod\wechat_debug\shipinhao_uploaded.png",full_page=False)
  finally: await close_stealth_context(b,c)
asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
