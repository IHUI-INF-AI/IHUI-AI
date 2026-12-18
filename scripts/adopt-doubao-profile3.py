# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把豆包 Profile 3（智汇AI5160）活跃会话接入号池；今日签到已在探针中完成，这里只落账。"""
from __future__ import annotations
import asyncio, base64, hashlib, json, sqlite3, sys
import win32crypt
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv
load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")
from app.services import checkin_store, checkin_user_pool_bridge

OWNER = "30763d9f-a4c4-4f0c-84c3-16d6b8a67c35"
ls = json.load(open(r"C:\Users\Administrator\AppData\Local\Doubao\User Data\Local State", encoding="utf-8"))
key = win32crypt.CryptUnprotectData(base64.b64decode(ls["os_crypt"]["encrypted_key"])[5:], None, None, None, 0)[1]
c = sqlite3.connect(r"file:C:\Windows\Temp\dbp3_cookies.db?immutable=1", uri=True)
jar = {}
for h, n, v in c.execute("select host_key,name,encrypted_value from cookies where host_key like '%doubao.com%'").fetchall():
    if not v: continue
    pt = AESGCM(key).decrypt(v[3:15], v[15:], None) if v[:3] in (b"v10", b"v11") else None
    jar[n] = (pt[32:].decode("utf-8","replace") if len(pt) > 32 else pt.decode("utf-8","replace")) if pt else v.decode("utf-8","replace")
KEEP = ["sessionid","sessionid_ss","ttwid","uid_tt","uid_tt_ss","sid_tt","sid_guard","passport_csrf_token","passport_auth_status","odin_tt","multi_sids","d_ticket"]
token = "; ".join(f"{k}={jar[k]}" for k in KEEP if k in jar)
uid = "auto:" + hashlib.md5(token.encode()).hexdigest()
dm = {"uid": uid, "source": "profile3-vss", "web_uid": jar.get("uid_tt",""), "profile_name": "智汇AI5160"}
name = "智汇AI5160 · " + jar.get("uid_tt","")[:8]

async def main():
    acc = await checkin_store.create_account(OWNER, name, token, dm, account_group="pool", platform="doubao")
    print("ACCOUNT", acc.get("id"), acc.get("name"))
    changed, new_dm = await checkin_user_pool_bridge.sync_upsert(
        owner_user_id=OWNER, account_id=acc["id"], platform="doubao", name=acc.get("name") or name,
        jwt=token, device_map=acc.get("device_map") or dm, enabled=True)
    if changed:
        await checkin_store.save_device_map(acc["id"], new_dm)
    rec = await checkin_store.insert_record(
        acc["id"], ok=True, action="claim_ok", http_status=200, code="0",
        message="签到成功(网页内发起,无客户端)", classified_error=None,
        cooldown_until=None, credits=5750, credits_delta=400)
    print("RECORD", rec.get("id"), rec.get("ok"))
asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
