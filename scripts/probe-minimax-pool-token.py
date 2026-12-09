# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""只读探针：验证号池 MiniMax 行(d5020663)的 access token 在签到端点是否仍可用。

不写库、不刷新、不碰 refresh token —— 只发一次 GET signin/status。
"""

from __future__ import annotations

import asyncio
import json
import sys

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

import httpx

from app.services import checkin_store
from app.services import checkin_minimax

POOL_ID = "d5020663-5f79-4ab4-a16b-62fcc95413e1"
CHECKIN_ID = 47


async def main() -> None:
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select id, token_enc, refresh_token_enc, token_expires_at, extra_metadata"
            " from ai_relay_account_pool where id=$1",
            POOL_ID,
        )
        acc = await conn.fetchrow(
            "select id, device_map from checkin_accounts where id=$1", CHECKIN_ID
        )
    if row is None or acc is None:
        print(json.dumps({"error": "row_missing"}, ensure_ascii=False))
        return

    token = checkin_store._relay_decrypt(row["token_enc"]) if row["token_enc"] else None
    rt = (
        checkin_store._relay_decrypt(row["refresh_token_enc"])
        if row["refresh_token_enc"]
        else None
    )
    dm = acc["device_map"]
    if isinstance(dm, str):
        dm = json.loads(dm)
    dm = dict(dm or {})

    uid = checkin_minimax.minimax_device_map_uid(dm)
    print(
        json.dumps(
            {
                "token_present": bool(token),
                "token_head": (token or "")[:10],
                "rt_present": bool(rt),
                "rt_head": (rt or "")[:10],
                "pool_expires_at": str(row["token_expires_at"]),
                "checkin_uid": uid,
                "device_id_present": bool(dm.get("device_id")),
                "uuid_present": bool(dm.get("uuid")),
                "host": checkin_minimax.minimax_host(dm),
            },
            ensure_ascii=False,
        )
    )
    if not token or not uid:
        return

    status, data = await checkin_minimax._mm_request(
        checkin_minimax.PATH_SIGNIN_STATUS,
        token,
        uid,
        method="GET",
        host=checkin_minimax.minimax_host(dm),
        timeout=20.0,
        client=httpx.AsyncClient(timeout=20),
        device_id=str(dm.get("device_id") or ""),
        uuid_str=str(dm.get("uuid") or ""),
    )
    brief = None
    if isinstance(data, dict):
        brief = {
            "code": data.get("code"),
            "message": str(data.get("message") or data.get("msg") or "")[:120],
            "days_len": len((data.get("data") or {}).get("days") or [])
            if isinstance(data.get("data"), dict)
            else None,
        }
    print(json.dumps({"http_status": status, "body": brief}, ensure_ascii=False))


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
