import asyncio
import json
import sys

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

from app.services import checkin_store


def summarize(cookie: str) -> dict:
    pairs = []
    for part in (cookie or "").split(";"):
        p = part.strip()
        if not p or "=" not in p:
            continue
        k, v = p.split("=", 1)
        pairs.append((k.strip(), len(v.strip())))
    return {"len": len(cookie or ""), "keys": pairs}


async def main() -> None:
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "select id,name,owner_user_id from checkin_accounts where platform='doubao' and enabled order by id"
        )
    for row in rows:
        acc = await checkin_store.get_decrypted_jwt(row["id"], row["owner_user_id"])
        print(json.dumps({"id": row["id"], "name": row["name"], **summarize(acc["jwt"] if acc else "")}, ensure_ascii=False))


asyncio.run(main())
