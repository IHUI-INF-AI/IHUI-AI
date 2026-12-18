# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""MiniMax 安全轮换:日志先行(fsync)→ 换票 → 响应落盘 → 再写库 → 标已消费。

用途:验证号池行 d5020663 的 refresh_token 是否还能换出新票,并在成功时把
新票原子落到「号池行 + 签到行 47」两处。失败(400 invalid_grant)时不写任何东西。

用法:
  python minimax-rotate-safe.py            # 只换票并落盘结果,不写库
  python minimax-rotate-safe.py --apply    # 换票 + 写库 + 验证签到端点
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from datetime import UTC, datetime, timedelta

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

import httpx

from app.services import checkin_minimax, checkin_store, token_journal

POOL_ID = "d5020663-5f79-4ab4-a16b-62fcc95413e1"
CHECKIN_ID = 47
TOKEN_URL = "https://account.minimax.cn/oauth2/token"
JOURNAL_KEY = "minimax:grant:d5020663"


async def load_pool_row() -> tuple[str | None, str | None, dict]:
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "select token_enc, refresh_token_enc, extra_metadata from ai_relay_account_pool"
            " where id=$1",
            POOL_ID,
        )
    if row is None:
        return None, None, {}
    extra = row["extra_metadata"] or {}
    if isinstance(extra, str):
        extra = json.loads(extra)
    tok = checkin_store._relay_decrypt(row["token_enc"]) if row["token_enc"] else None
    rt = (
        checkin_store._relay_decrypt(row["refresh_token_enc"])
        if row["refresh_token_enc"]
        else None
    )
    return tok, rt, dict(extra)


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


def safe(body: dict) -> dict:
    return {
        k: v
        for k, v in (body or {}).items()
        if k in {"error", "error_description", "code", "message", "expires_in", "scope"}
    }


async def apply(new_token: str, new_rt: str, exp: datetime | None) -> None:
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            update ai_relay_account_pool
               set token_enc=$2::bytea, refresh_token_enc=$3::bytea,
                   token_expires_at=$4::timestamptz, last_refresh_at=now(),
                   last_error_message=null, refresh_failure_count=0,
                   cred_version=cred_version+1, updated_at=now()
             where id=$1::uuid
            """,
            POOL_ID,
            checkin_store._relay_encrypt(new_token).encode("utf-8"),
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
            checkin_store._encrypt_jwt(new_token),
            json.dumps(
                {
                    "refresh_token": new_rt,
                    "expires_at": exp.isoformat().replace("+00:00", "Z") if exp else None,
                    "last_server_refresh_at": datetime.now(UTC).isoformat(),
                    "rotation_wal": True,
                },
                ensure_ascii=False,
            ),
            CHECKIN_ID,
        )


async def verify(token: str) -> tuple[int, str]:
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        acc = await conn.fetchrow("select device_map from checkin_accounts where id=47")
    dm = acc["device_map"] or {}
    if isinstance(dm, str):
        dm = json.loads(dm)
    dm = dict(dm)
    uid = checkin_minimax.minimax_device_map_uid(dm) or ""
    params = checkin_minimax.build_device_params(
        uid, device_id=str(dm.get("device_id") or ""), uuid_str=str(dm.get("uuid") or "")
    )
    q, h = checkin_minimax.sign_headers(checkin_minimax.PATH_SIGNIN_STATUS, params, "GET", None)
    h["Authorization"] = f"Bearer {token}"
    url = f"{checkin_minimax.minimax_host(dm)}{checkin_minimax.PATH_SIGNIN_STATUS}?{q}"
    async with httpx.AsyncClient(timeout=20) as cl:
        r = await cl.get(url, headers=h)
    return r.status_code, r.text[:300]


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()

    _tok, rt, extra = await load_pool_row()
    if not rt:
        print(json.dumps({"error": "no_pool_rt"}, ensure_ascii=False))
        return

    key = JOURNAL_KEY
    # 已有未消费结果:先把它补写进库,绝不覆盖
    pending = token_journal.load_result(key)
    if pending:
        body = (pending or {}).get("body") or {}
        if body.get("access_token"):
            print(json.dumps({"recovered": True, "note": "先补写上一轮结果"}, ensure_ascii=False))
            if args.apply:
                exp_s = body.get("expires_in")
                exp = (
                    datetime.now(UTC) + timedelta(seconds=int(exp_s))
                    if isinstance(exp_s, (int, float))
                    else None
                )
                await apply(body["access_token"], body.get("refresh_token") or "", exp)
                token_journal.mark_applied(key)
            return

    with token_journal.file_lock(key) as got:
        if not got:
            print(json.dumps({"skipped": "lock_busy"}, ensure_ascii=False))
            return
        if token_journal.is_unknown(key):
            print(
                json.dumps(
                    {"skipped": "unknown_outcome_from_previous_attempt", "replay_forbidden": True},
                    ensure_ascii=False,
                )
            )
            return
        token_journal.begin(key, provider="minimax", rt_fp=token_journal.fingerprint(rt))
        status, body = await exchange(rt, extra)
        # 关键顺序:响应先落盘(fsync),再谈写库
        if status < 400 and isinstance(body.get("access_token"), str):
            token_journal.commit_result(key, body)
        print(
            json.dumps(
                {"http_status": status, "body": safe(body), "result_journaled": status < 400},
                ensure_ascii=False,
            )
        )
        if status >= 400 or not isinstance(body.get("access_token"), str):
            token_journal.mark_applied(key)  # 上游拒收:清 intent,不留未消费结果
            return
        if not args.apply:
            return
        exp_s = body.get("expires_in")
        exp = (
            datetime.now(UTC) + timedelta(seconds=int(exp_s))
            if isinstance(exp_s, (int, float))
            else None
        )
        await apply(body["access_token"], body.get("refresh_token") or rt, exp)
        token_journal.mark_applied(key)
        v_status, v_body = await verify(body["access_token"])
        print(json.dumps({"applied": True, "verify_http": v_status, "verify_body": v_body}, ensure_ascii=False))


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
