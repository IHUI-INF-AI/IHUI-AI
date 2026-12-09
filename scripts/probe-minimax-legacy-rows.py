# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""逐个试探 checkin_accounts 里其余 MiniMax 行的 refresh_token 是否还活着。

日志先行(每行独立 WAL key):换票 200 先把完整响应落盘,再决定是否写库。
只做「换票 + 只读 status 验证」,不写任何库;活票会打印出来供后续接线。
"""

from __future__ import annotations

import asyncio
import json
import sys
from datetime import UTC, datetime, timedelta

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

import httpx

from app.services import checkin_minimax, checkin_store, token_journal

TOKEN_URL = "https://account.minimax.cn/oauth2/token"
ROWS = [12, 22, 24, 49]


async def exchange(rt: str, extra: dict) -> tuple[int, dict]:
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
    async with httpx.AsyncClient(timeout=25) as client:
        resp = await client.post(TOKEN_URL, data=payload)
    try:
        body = resp.json()
    except Exception:
        body = {"raw": (resp.text or "")[:200]}
    return resp.status_code, body


async def verify(token: str, uid: str) -> tuple[int, str]:
    params = checkin_minimax.build_device_params(uid)
    q, h = checkin_minimax.sign_headers(checkin_minimax.PATH_SIGNIN_STATUS, params, "GET", None)
    h["Authorization"] = f"Bearer {token}"
    url = f"{checkin_minimax.MINIMAX_HOST_CN}{checkin_minimax.PATH_SIGNIN_STATUS}?{q}"
    async with httpx.AsyncClient(timeout=20) as cl:
        r = await cl.get(url, headers=h)
    return r.status_code, r.text[:200]


async def main() -> None:
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        accs = await conn.fetch(
            "select id, name, device_map from checkin_accounts"
            " where platform='minimax' and id = any($1::bigint[]) order by id",
            ROWS,
        )
    out = []
    for acc in accs:
        dm = acc["device_map"] or {}
        if isinstance(dm, str):
            dm = json.loads(dm)
        dm = dict(dm)
        rt = dm.get("refresh_token")
        uid = checkin_minimax.minimax_device_map_uid(dm) or ""
        item = {"id": acc["id"], "name": acc["name"], "uid": uid, "rt": token_journal.fingerprint(rt)}
        if not rt:
            item["result"] = "no_rt"
            out.append(item)
            continue
        key = f"minimax:legacy:{acc['id']}"
        with token_journal.file_lock(key) as got:
            if not got:
                item["result"] = "lock_busy"
                out.append(item)
                continue
            if token_journal.is_unknown(key):
                item["result"] = "unknown_outcome_replay_forbidden"
                out.append(item)
                continue
            token_journal.begin(key, provider="minimax", rt_fp=token_journal.fingerprint(rt))
            status, body = await exchange(rt, dm)
            if status < 400 and isinstance(body.get("access_token"), str):
                token_journal.commit_result(key, body)
                v_status, v_body = await verify(body["access_token"], uid)
                item["result"] = "alive"
                item["http_status"] = status
                item["expires_in"] = body.get("expires_in")
                item["rotated"] = body.get("refresh_token") != rt
                item["verify_http"] = v_status
                item["verify_body"] = v_body
            else:
                token_journal.mark_applied(key)
                item["result"] = "dead"
                item["http_status"] = status
                item["error"] = body.get("error")
                item["error_description"] = str(body.get("error_description") or "")[:80]
        out.append(item)
    print(json.dumps(out, ensure_ascii=False, indent=2))


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
