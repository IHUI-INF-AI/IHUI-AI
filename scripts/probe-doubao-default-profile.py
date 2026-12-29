# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""临时探针：解密豆包 Default 桌面档案 cookie，只读打 detail。"""
from __future__ import annotations
import asyncio, base64, json, os, sqlite3, sys
import win32crypt
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv
load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")
from app.services import checkin_doubao, checkin_store

BASE = r"C:\Users\Administrator\AppData\Local\Doubao\User Data"

def load_cookies():
    ls = json.load(open(os.path.join(BASE, "Local State"), encoding="utf-8"))
    key = win32crypt.CryptUnprotectData(base64.b64decode(ls["os_crypt"]["encrypted_key"])[5:], None, None, None, 0)[1]
    db = os.path.join(BASE, "Default", "Network", "Cookies")
    c = sqlite3.connect("file:" + db + "?immutable=1", uri=True)
    rows = c.execute("select host_key,name,encrypted_value from cookies where host_key like '%doubao.com%'").fetchall()
    jar = {}
    for h, n, v in rows:
        if not v:
            continue
        if v[:3] in (b"v10", b"v11"):
            pt = AESGCM(key).decrypt(v[3:15], v[15:], None)
            val = pt[32:].decode("utf-8", "replace") if len(pt) > 32 else pt.decode("utf-8", "replace")
        else:
            val = v.decode("utf-8", "replace")
        jar[n] = val
    return jar

def header_of(jar):
    keep = ["sessionid","sessionid_ss","ttwid","uid_tt","uid_tt_ss","sid_tt","sid_guard","passport_csrf_token","passport_auth_status","odin_tt","multi_sids","d_ticket"]
    parts = [f"{k}={jar[k]}" for k in keep if k in jar]
    return "; ".join(parts)

async def main():
    jar = load_cookies()
    token = header_of(jar)
    print("cookie_len", len(token), "sessionid_head", jar.get("sessionid","")[:10], "uid_tt", jar.get("uid_tt","")[:12])
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow("select id, device_map from checkin_accounts where id=59")
    raw = row["device_map"] or {}
    dm = dict(json.loads(raw) if isinstance(raw, str) else raw)
    dm["uid"] = jar.get("uid_tt") or dm.get("uid")
    ok, checked, credits, msg = await checkin_doubao.doubao_probe_status("default-profile", token, dm)
    print("PROBE ok=", ok, "checked=", checked, "credits=", credits, "msg=", msg)
    async with pool.acquire() as conn:
        hit = await conn.fetchrow("select id,name,enabled from checkin_accounts where platform='doubao' and (device_map->>'uid' like $1 or name like $1)", "%"+jar.get("uid_tt","")[:8]+"%")
    print("DB_HIT", dict(hit) if hit else None)

asyncio.run(main())

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
