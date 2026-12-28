# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把 MiniMax 设备码授权得到的新 grant 写进 checkin_accounts#47(18643389808)并启用。

来源 = 本机 auth.json(刚由 scripts/minimax-device-login.py 兑换并原子落盘)。
落库后立刻用该 access token 打一次 signin/status 验证(不 claim 也不换票,零重放风险)。
"""

from __future__ import annotations

import asyncio
import json
import sys
from datetime import UTC, datetime
from pathlib import Path

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

from app.services import checkin_minimax, checkin_store

CHECKIN_ID = 47
AUTH_JSON = Path(r"C:\Users\Administrator\.minimax\auth\prod\cn\mcode-public\auth.json")


def _record() -> dict:
    data = json.loads(AUTH_JSON.read_text(encoding="utf-8"))
    records = data.get("records") or {}
    if not records:
        raise SystemExit("auth.json 无 records")
    return next(iter(records.values()))


async def main() -> None:
    rec = _record()
    token = rec.get("accessToken")
    rt = rec.get("refreshToken")
    exp_ms = rec.get("expiresAtMs")
    if not token or not rt:
        raise SystemExit("auth.json 缺 accessToken/refreshToken")
    exp = datetime.fromtimestamp(int(exp_ms) / 1000, tz=UTC) if exp_ms else None

    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        acc = await conn.fetchrow("select device_map from checkin_accounts where id=$1", CHECKIN_ID)
        dm = acc["device_map"] or {}
        if isinstance(dm, str):
            dm = json.loads(dm)
        dm = dict(dm)
        uid = checkin_minimax.minimax_device_map_uid(dm) or ""

    async with pool.acquire() as conn:
        await conn.execute(
            """
            update checkin_accounts
               set jwt_enc=$2::bytea, enabled=true,
                   device_map = (device_map || $3::jsonb) - 'reauth_needed' - 'reauth_rt',
                   updated_at=now()
             where id=$1::int
            """,
            CHECKIN_ID,
            checkin_store._encrypt_jwt(token),
            json.dumps(
                {
                    "refresh_token": rt,
                    "clientId": "mcode-public",
                    "expires_at": exp.isoformat().replace("+00:00", "Z") if exp else None,
                    "login_epoch": rec.get("loginEpoch"),
                    "generation": rec.get("generation"),
                    "checkin_only": True,
                    "manual": True,
                    "reauth_source": "device-code 2026-12-08",
                },
                ensure_ascii=False,
            ),
        )

    result = await checkin_minimax.minimax_checkin_account("18643389808", token, dm, timeout=25.0)
    print(
        json.dumps(
            {
                "applied_to": CHECKIN_ID,
                "uid": uid,
                "expires_at": exp.isoformat() if exp else None,
                "access_head": token[:12],
                "refresh_head": rt[:12],
                "checkin": {
                    "ok": result.get("ok"),
                    "status": result.get("status"),
                    "action": result.get("action"),
                    "http_status": result.get("http_status"),
                    "credits_delta": result.get("credits_delta"),
                    "message": result.get("message"),
                },
            },
            ensure_ascii=False,
        )
    )


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
