# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把豆包桌面 Default 档案里发现的有效会话接入号池并立刻签到（一次性割接脚本）。"""
from __future__ import annotations
import asyncio, base64, hashlib, json, os, sqlite3, sys
import win32crypt
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv
load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")
from app.services import checkin_doubao, checkin_store, checkin_user_pool_bridge

BASE = r"C:\Users\Administrator\AppData\Local\Doubao\User Data"
OWNER = "30763d9f-a4c4-4f0c-84c3-16d6b8a67c35"

def load_jar():
    ls = json.load(open(os.path.join(BASE, "Local State"), encoding="utf-8"))
    key = win32crypt.CryptUnprotectData(base64.b64decode(ls["os_crypt"]["encrypted_key"])[5:], None, None, None, 0)[1]
    db = os.path.join(BASE, "Default", "Network", "Cookies")
    c = sqlite3.connect("file:" + db + "?immutable=1", uri=True)
    jar = {}
    for h, n, v in c.execute("select host_key,name,encrypted_value from cookies where host_key like '%doubao.com%'").fetchall():
        if not v: continue
        if v[:3] in (b"v10", b"v11"):
            pt = AESGCM(key).decrypt(v[3:15], v[15:], None)
            val = pt[32:].decode("utf-8","replace") if len(pt) > 32 else pt.decode("utf-8","replace")
        else:
            val = v.decode("utf-8","replace")
        jar[n] = val
    return jar

KEEP = ["sessionid","sessionid_ss","ttwid","uid_tt","uid_tt_ss","sid_tt","sid_guard","passport_csrf_token","passport_auth_status","odin_tt","multi_sids","d_ticket"]

async def main():
    jar = load_jar()
    token = "; ".join(f"{k}={jar[k]}" for k in KEEP if k in jar)
    uid = "auto:" + hashlib.md5(token.encode()).hexdigest()
    dm = {"uid": uid, "source": "desktop-default-profile", "web_uid": jar.get("uid_tt","")}
    name = "豆包Default档案 · " + (jar.get("uid_tt","")[:8] or "unknown")
    acc = await checkin_store.create_account(OWNER, name, token, dm, account_group="pool", platform="doubao")
    print("ACCOUNT", acc.get("id"), acc.get("name"), acc.get("enabled"))
    changed, new_dm = await checkin_user_pool_bridge.sync_upsert(
        owner_user_id=OWNER, account_id=acc["id"], platform="doubao",
        name=acc.get("name") or name, jwt=token, device_map=acc.get("device_map") or dm, enabled=bool(acc.get("enabled", True)),
    )
    if changed:
        await checkin_store.save_device_map(acc["id"], new_dm)
    res = await checkin_doubao.doubao_checkin_account(acc.get("name") or name, token, new_dm)
    print("RESULT", {k: res.get(k) for k in ("ok","status","action","code","http_status","message","credits","credits_delta")})
    rec = await checkin_store.insert_record(
        acc["id"], ok=res.get("ok"), action=res.get("action"), http_status=res.get("http_status"),
        code=str(res.get("code")) if res.get("code") is not None else None, message=res.get("message"),
        classified_error=json.dumps(res.get("classified_error"), ensure_ascii=False) if res.get("classified_error") else None,
        cooldown_until=None, credits=res.get("credits") if isinstance(res.get("credits"), int) else None,
        credits_delta=res.get("credits_delta") if isinstance(res.get("credits_delta"), int) else None,
    )
    print("RECORD", rec.get("id"), rec.get("ok"))

asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
