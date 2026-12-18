# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import asyncio
import json
import pathlib
import sys
from datetime import UTC, datetime

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

from app.services import checkin_scheduler, checkin_store

POOL_ID = "d5020663-5f79-4ab4-a16b-62fcc95413e1"
CHECKIN_ID = 47


async def main() -> None:
    base = pathlib.Path.home() / ".minimax/auth/prod/cn/mcode-public"
    backups = sorted(base.glob("auth.json*.bak"), key=lambda p: p.stat().st_mtime, reverse=True)
    if not backups:
        print(json.dumps({"ok": False, "error": "no_backups"}, ensure_ascii=False))
        return
    for index, path in enumerate(backups, 1):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            records = data.get("records") or {}
            rec = next(iter(records.values()))
        except Exception:
            continue
        if not rec.get("refreshToken"):
            continue
        refreshed = await checkin_scheduler.checkin_scheduler._refresh_minimax_token(rec)
        print(json.dumps({"try": index, "file": path.name, "ok": bool(refreshed)}, ensure_ascii=False), flush=True)
        if not refreshed:
            await asyncio.sleep(0.8)
            continue
        token = refreshed["access_token"]
        old_rt = rec["refreshToken"]
        new_rt = refreshed.get("refresh_token") or old_rt
        expires_in = refreshed.get("expires_in")
        now = int(datetime.now(UTC).timestamp())
        exp = datetime.fromtimestamp(now + int(expires_in), UTC) if isinstance(expires_in, (int, float)) else None
        rec["accessToken"] = token
        rec["refreshToken"] = new_rt
        if exp:
            rec["expiresAtMs"] = int(exp.timestamp() * 1000)
        current = base / "auth.json"
        current.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        pool = await checkin_store.get_shared_pool()
        async with pool.acquire() as conn:
            await conn.execute(
                """
                update ai_relay_account_pool
                   set token_enc=$2::bytea, refresh_token_enc=$3::bytea, token_expires_at=$4::timestamptz,
                       temp_unschedulable=false, health_status='healthy', last_refresh_at=now(), updated_at=now()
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
        print(json.dumps({"ok": True, "recovered_from": path.name, "expires_at": exp.isoformat() if exp else None}, ensure_ascii=False))
        return
    print(json.dumps({"ok": False, "error": "all_backups_invalid"}, ensure_ascii=False))


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
