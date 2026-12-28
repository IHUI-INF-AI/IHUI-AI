# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""历史复核回补:把 verify_timeout 且平台可复核的失败,用平台后台证据复查一次。

只读平台 -> 命中则把记录翻成功(带证据),不命中保持失败并记录原因。
`--apply` 才写库,默认 dry-run。
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys
from datetime import UTC, datetime

sys.path.insert(0, r"C:\IHUI-AI\apps\ai-service")

DSN = "postgresql://ihui:ihui_dev_d6412937d5e397bc@127.0.0.1:5432/ihui"


async def main(apply: bool) -> None:
    import asyncpg

    from app.services.publish.credential_compat import normalize_credentials
    from app.services.publish.credentials_crypto import decrypt
    from app.services.publish.post_publish_verifier import verify_published
    from app.services.publish.scheduler import _VERIFIABLE_PLATFORMS

    conn = await asyncpg.connect(DSN)
    try:
        rows = await conn.fetch(
            """
            SELECT h.id, h.platform, h.platform_content_id, h.payload,
                   t.title, h.task_id
            FROM publish_history h
            LEFT JOIN publish_tasks t ON t.task_id = h.task_id
            WHERE NOT h.success AND COALESCE(h.error_kind,'') = 'verify_timeout'
              AND h.platform = ANY($1::text[])
            ORDER BY h.id
            """,
            list(_VERIFIABLE_PLATFORMS),
        )
        print(f"candidates={len(rows)} platforms={sorted(_VERIFIABLE_PLATFORMS)}")
        account_cache: dict[str, tuple[int, dict]] = {}
        out: list[dict] = []
        for r in rows:
            platform = r["platform"]
            title = (r["title"] or "").strip()
            cid = (r["platform_content_id"] or "").strip()
            if not title and not cid:
                print(f"[skip] id={r['id']} {platform}: no title/content_id")
                continue
            if platform not in account_cache:
                acc = await conn.fetchrow(
                    "SELECT id, credentials_enc FROM publish_accounts "
                    "WHERE platform=$1 AND status='active' ORDER BY id LIMIT 1",
                    platform,
                )
                if not acc:
                    print(f"[skip] id={r['id']} {platform}: no active account")
                    continue
                account_cache[platform] = (
                    acc["id"],
                    normalize_credentials(platform, decrypt(acc["credentials_enc"])),
                )
            db_id, creds = account_cache[platform]
            try:
                res = await asyncio.wait_for(
                    verify_published(platform, creds, cid, title, db_id), timeout=150
                )
            except Exception as e:  # noqa: BLE001
                res = {"passed": False, "issues": [f"{type(e).__name__}: {e}"]}
            line = {
                "id": r["id"],
                "platform": platform,
                "title": title[:50],
                "passed": bool(res.get("passed")),
                "found_url": res.get("found_url") or "",
                "found_id": res.get("found_note_id") or "",
                "issues": res.get("issues") or [],
            }
            out.append(line)
            print(json.dumps(line, ensure_ascii=False))

            if apply and res.get("passed"):
                payload = r["payload"] or {}
                if isinstance(payload, str):
                    try:
                        payload = json.loads(payload)
                    except Exception:
                        payload = {}
                payload = dict(payload or {})
                payload["verification"] = res
                payload["recovered_by"] = "history_backfill_verification"
                await conn.execute(
                    """
                    UPDATE publish_history
                       SET success = true,
                           error_message = NULL,
                           error_kind = NULL,
                           error_retryable = NULL,
                           published_url = COALESCE(NULLIF($2,''), published_url),
                           platform_content_id = COALESCE(NULLIF($3,''), platform_content_id),
                           payload = $4::jsonb,
                           verified_at = $5,
                           verification = $6::jsonb
                     WHERE id = $1
                    """,
                    r["id"],
                    res.get("found_url") or "",
                    res.get("found_note_id") or "",
                    json.dumps(payload, ensure_ascii=False, default=str),
                    datetime.now(UTC),
                    json.dumps(res, ensure_ascii=False, default=str),
                )
                print(f"[apply] id={r['id']} -> success")
            elif apply:
                await conn.execute(
                    "UPDATE publish_history SET verified_at=$2, verification=$3::jsonb WHERE id=$1",
                    r["id"],
                    datetime.now(UTC),
                    json.dumps(res, ensure_ascii=False, default=str),
                )
        ok = sum(1 for x in out if x["passed"])
        print(f"\nRESULT candidates={len(out)} passed={ok} applied={'yes' if apply else 'no'}")
    finally:
        await conn.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    asyncio.run(main(args.apply))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
