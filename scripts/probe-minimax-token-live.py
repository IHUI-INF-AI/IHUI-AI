# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""只读探针：给定 token 源（本地 auth.json 或号池行），打一次 signin/status。

用法: python probe-minimax-token-live.py --source local|pool
不写库、不刷新。
"""

from __future__ import annotations

import argparse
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
AUTH_JSON = r"C:\Users\Administrator\.minimax\auth\prod\cn\mcode-public\auth.json"


def local_token() -> str | None:
    try:
        with open(AUTH_JSON, "r", encoding="utf-8") as fh:
            j = json.load(fh)
    except Exception:
        return None
    recs = j.get("records") or {}
    for _k, v in recs.items():
        tok = v.get("accessToken")
        if isinstance(tok, str) and tok:
            return tok
    tok = j.get("accessToken")
    return tok if isinstance(tok, str) else None


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", choices=["local", "pool"], required=True)
    args = ap.parse_args()

    token = None
    if args.source == "local":
        token = local_token()
    else:
        pool = await checkin_store.get_shared_pool()
        async with pool.acquire() as conn:
            row = await conn.fetchrow(
                "select token_enc from ai_relay_account_pool where id=$1", POOL_ID
            )
        if row and row["token_enc"]:
            token = checkin_store._relay_decrypt(row["token_enc"])

    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        acc = await conn.fetchrow(
            "select device_map from checkin_accounts where id=$1", CHECKIN_ID
        )
    dm = acc["device_map"]
    if isinstance(dm, str):
        dm = json.loads(dm)
    dm = dict(dm or {})
    uid = checkin_minimax.minimax_device_map_uid(dm)

    print(json.dumps({"source": args.source, "token_head": (token or "")[:12], "uid": uid}, ensure_ascii=False))
    if not token:
        return

    async with httpx.AsyncClient(timeout=20) as client:
        status, data = await checkin_minimax._mm_request(
            checkin_minimax.PATH_SIGNIN_STATUS,
            token,
            uid or "",
            method="GET",
            host=checkin_minimax.minimax_host(dm),
            timeout=20.0,
            client=client,
            device_id=str(dm.get("device_id") or ""),
            uuid_str=str(dm.get("uuid") or ""),
        )
    brief = None
    if isinstance(data, dict):
        brief = {
            "code": data.get("code"),
            "message": str(data.get("message") or data.get("msg") or "")[:160],
            "days": checkin_minimax.parse_status_days(data),
        }
    print(json.dumps({"http_status": status, "body": brief}, ensure_ascii=False))


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
