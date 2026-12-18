# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import asyncio
import json
import sys
from datetime import UTC, datetime

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

import httpx
from app.services import checkin_store

POOL_ID = "d5020663-5f79-4ab4-a16b-62fcc95413e1"
CHECKIN_ID = 47


async def main() -> None:
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select id, token_enc, refresh_token_enc, extra_metadata from ai_relay_account_pool where id=$1",
            POOL_ID,
        )
    if row is None:
        print(json.dumps({"error": "pool_not_found"}, ensure_ascii=False))
        return
    extra = row["extra_metadata"]
    if isinstance(extra, str):
        extra = json.loads(extra)
    extra = extra or {}
    rt = checkin_store._relay_decrypt(row["refresh_token_enc"]) if row["refresh_token_enc"] else None
    if not rt:
        print(json.dumps({"error": "no_pool_refresh_token"}, ensure_ascii=False))
        return
    payload = {
        "grant_type": "refresh_token",
        "refresh_token": rt,
        "client_id": str(extra.get("clientId") or "mcode-public"),
    }
    scopes = extra.get("scopes")
    if isinstance(scopes, list) and scopes:
        payload["scope"] = " ".join(str(s) for s in scopes)
    if isinstance(extra.get("audience"), str):
        payload["audience"] = extra["audience"]
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.post("https://account.minimax.cn/oauth2/token", data=payload)
    print(json.dumps({"status": resp.status_code, "body_len": len(resp.text or "")}, ensure_ascii=False))
    if resp.status_code >= 400:
        # 只输出错误码，不回显 token
        try:
            body = resp.json()
            safe = {k: v for k, v in body.items() if k in {"error", "error_description", "code", "message"}}
        except Exception:
            safe = {}
        print(json.dumps({"ok": False, "error": safe}, ensure_ascii=False))
        return
    body = resp.json()
    token = body.get("access_token")
    new_rt = body.get("refresh_token") or rt
    if not token:
        print(json.dumps({"ok": False, "error": "no_access_token"}, ensure_ascii=False))
        return
    expires_in = body.get("expires_in")
    now = int(datetime.now(UTC).timestamp())
    exp = datetime.fromtimestamp(now + int(expires_in), UTC) if isinstance(expires_in, (int, float)) else None
    async with pool.acquire() as conn:
        await conn.execute(
            """
            update ai_relay_account_pool
               set token_enc=$2::bytea, refresh_token_enc=$3::bytea, token_expires_at=$4::timestamptz,
                   last_refresh_at=now(), updated_at=now()
             where id=$1::uuid
            """,
            POOL_ID,
            checkin_store._relay_encrypt(token).encode("utf-8"),
            checkin_store._relay_encrypt(new_rt).encode("utf-8"),
            exp,
        )
        await conn.execute(
            """
            update checkin_accounts
               set jwt_enc=$2::bytea,
                   device_map = device_map || $3::jsonb,
                   updated_at=now()
             where id=$4::int
            """,
            CHECKIN_ID,
            checkin_store._encrypt_jwt(token),
            json.dumps({
                "refresh_token": new_rt,
                "expires_at": exp.isoformat().replace("+00:00", "Z") if exp else None,
                "last_server_refresh_at": datetime.now(UTC).isoformat(),
            }, ensure_ascii=False),
            CHECKIN_ID,
        )
    print(json.dumps({
        "ok": True,
        "expires_in": expires_in,
        "expires_at": exp.isoformat() if exp else None,
        "refresh_rotated": new_rt != rt,
        "updated_pool": POOL_ID,
        "updated_checkin": CHECKIN_ID,
    }, ensure_ascii=False))


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
