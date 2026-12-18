# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把 minimax:legacy:12 已落盘的换票结果写进 checkin_accounts#12 并启用,随后试一次真实 claim。

新票来自 WAL 结果文件(换票时已 fsync),不是重新换票 —— 不存在重放。
"""

from __future__ import annotations

import asyncio
import json
import sys
from datetime import UTC, datetime, timedelta

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

from app.services import checkin_minimax, checkin_store, token_journal

CHECKIN_ID = 12
KEY = "minimax:legacy:12"


async def main() -> None:
    res = token_journal.load_result(KEY)
    if not res:
        print(json.dumps({"error": "no_journal_result"}, ensure_ascii=False))
        return
    body = res.get("body") or {}
    token = body.get("access_token")
    new_rt = body.get("refresh_token")
    if not token or not new_rt:
        print(json.dumps({"error": "journal_body_incomplete"}, ensure_ascii=False))
        return
    exp_s = body.get("expires_in")
    exp = datetime.now(UTC) + timedelta(seconds=int(exp_s)) if isinstance(exp_s, (int, float)) else None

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
                   device_map = device_map || $3::jsonb,
                   updated_at=now()
             where id=$1::int
            """,
            CHECKIN_ID,
            checkin_store._encrypt_jwt(token),
            json.dumps(
                {
                    "refresh_token": new_rt,
                    "clientId": "mcode-public",
                    "expires_at": exp.isoformat().replace("+00:00", "Z") if exp else None,
                    "rotation_wal": True,
                    "rotation_wal_at": res.get("at"),
                },
                ensure_ascii=False,
            ),
        )
    token_journal.mark_applied(KEY)
    print(json.dumps({"applied_to": CHECKIN_ID, "uid": uid, "expires_at": exp.isoformat() if exp else None}, ensure_ascii=False))

    result = await checkin_minimax.minimax_checkin_account(
        "minimax:cn", token, dm, timeout=25.0
    )
    print(
        json.dumps(
            {
                "ok": result.get("ok"),
                "status": result.get("status"),
                "action": result.get("action"),
                "http_status": result.get("http_status"),
                "credits_delta": result.get("credits_delta"),
                "message": result.get("message"),
            },
            ensure_ascii=False,
        )
    )


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
