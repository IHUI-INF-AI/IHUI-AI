# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import asyncio
import json
import sys

sys.path.insert(0, r"D:\DevEnv\ihui-prod\apps\ai-service")
from dotenv import load_dotenv

load_dotenv(r"D:\DevEnv\ihui-prod\apps\ai-service\.env")

import httpx
from app.services import checkin_qoder, checkin_store


def summarize(body: str) -> dict:
    try:
        data = json.loads(body)
    except Exception:
        return {"parse": False, "body": body[:300]}
    campaigns = data.get("data", {}).get("campaigns") if isinstance(data.get("data"), dict) else None
    if campaigns is None:
        campaigns = data.get("campaigns")
    if not isinstance(campaigns, list):
        campaigns = []
    return {
        "parse": True,
        "code": data.get("code"),
        "msg": data.get("msg") or data.get("message"),
        "campaigns": [
            {
                "code": c.get("campaignCode") or c.get("campaign_code") or c.get("code"),
                "status": c.get("status"),
                "claimable": c.get("claimable"),
                "rewards": c.get("rewards") or c.get("reward"),
            }
            for c in campaigns
            if isinstance(c, dict)
        ],
    }


async def main() -> None:
    account_id = int(sys.argv[1]) if len(sys.argv) > 1 else 5
    source_id = int(sys.argv[2]) if len(sys.argv) > 2 else account_id
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        account = await conn.fetchrow(
            "select id,owner_user_id,name from checkin_accounts where id=$1", account_id
        )
        source = await conn.fetchrow(
            "select device_map from checkin_accounts where id=$1", source_id
        )
    decrypted = await checkin_store.get_decrypted_jwt(account_id, account["owner_user_id"])
    device_map = dict(decrypted.get("device_map") or {})
    source_map = source["device_map"]
    if isinstance(source_map, str):
        source_map = json.loads(source_map)
    device_map["cosy"] = (source_map or {}).get("cosy")
    headers = {
        "accept": "application/json",
        "user-agent": checkin_qoder._USER_AGENT,
        **checkin_qoder.build_cosy_headers(device_map),
        "authorization": f"Bearer {decrypted['jwt']}",
    }
    async with httpx.AsyncClient(timeout=20, trust_env=True) as client:
        for base in checkin_qoder.QODER_BASES:
            try:
                resp = await client.get(base + checkin_qoder.PATH_CAMPAIGNS, headers=headers)
                print(json.dumps({"account": account_id, "base": base, "status": resp.status_code, **summarize(resp.text)}, ensure_ascii=False))
            except Exception as exc:
                print(json.dumps({"account": account_id, "base": base, "error": f"{type(exc).__name__}: {exc}"}, ensure_ascii=False))


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
