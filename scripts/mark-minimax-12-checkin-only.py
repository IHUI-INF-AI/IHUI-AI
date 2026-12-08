"""把 12 号行标成签到专用并启用(避免号池对账把它又关掉)。"""

from __future__ import annotations

import asyncio
import json
import sys

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

from app.services import checkin_store

PATCH = {"checkin_only": True, "manual": True, "reauth_needed": False}


async def main() -> None:
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            update checkin_accounts
               set enabled=true, device_map = device_map || $2::jsonb, updated_at=now()
             where id=$1::int
            """,
            12,
            json.dumps(PATCH, ensure_ascii=False),
        )
        row = await conn.fetchrow(
            "select id, enabled, device_map->>'checkin_only' c1 from checkin_accounts where id=12"
        )
    print(json.dumps(dict(row), ensure_ascii=False, default=str))


asyncio.run(main())
