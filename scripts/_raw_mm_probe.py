# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""打印 MiniMax 签到端点原始响应体（本地票 + 号池票各一次），只读。"""

from __future__ import annotations

import asyncio
import json
import sys

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

import httpx

from app.services import checkin_minimax, checkin_store

AUTH_JSON = r"C:\Users\Administrator\.minimax\auth\prod\cn\mcode-public\auth.json"
POOL_ID = "d5020663-5f79-4ab4-a16b-62fcc95413e1"


async def probe(token: str, dm: dict, uid: str, label: str) -> None:
    params = checkin_minimax.build_device_params(
        uid, device_id=str(dm.get("device_id") or ""), uuid_str=str(dm.get("uuid") or "")
    )
    q, h = checkin_minimax.sign_headers(checkin_minimax.PATH_SIGNIN_STATUS, params, "GET", None)
    h["Authorization"] = f"Bearer {token}"
    url = f"{checkin_minimax.minimax_host(dm)}{checkin_minimax.PATH_SIGNIN_STATUS}?{q}"
    async with httpx.AsyncClient(timeout=20) as cl:
        r = await cl.get(url, headers=h)
    print(f"[{label}] http={r.status_code} body={r.text[:400]}")


async def main() -> None:
    with open(AUTH_JSON, "r", encoding="utf-8") as fh:
        j = json.load(fh)
    recs = j.get("records") or {}
    local_tok = next(iter(recs.values()))["accessToken"]

    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as c:
        acc = await c.fetchrow("select device_map from checkin_accounts where id=47")
        row = await c.fetchrow("select token_enc from ai_relay_account_pool where id=$1", POOL_ID)
    dm = acc["device_map"] or {}
    if isinstance(dm, str):
        dm = json.loads(dm)
    dm = dict(dm)
    uid = checkin_minimax.minimax_device_map_uid(dm) or ""
    pool_tok = checkin_store._relay_decrypt(row["token_enc"]) if row["token_enc"] else None

    await probe(local_tok, dm, uid, "local")
    if pool_tok:
        await probe(pool_tok, dm, uid, "pool")


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
