# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""多平台图文分发工具(2026-12-04 立)。

一条命令把一篇 markdown 长文分发到账号池里所有可用平台,并写 publish_history。

用法:
    python -m app.skills.content_engine.tools.distribute_article \
        --md /path/to/article.md --cover /path/to/cover.png \
        --platforms zhihu,csdn,juejin,bilibili --task-id pub-xxx

约定:
- md 第一行 `# 标题` 作为标题(去掉 # 前缀);
- --platforms 缺省 = zhihu,csdn,juejin,bilibili(当前账号池实测可用者);
- 小红书需要 3:4 竖图封面,且正文会被截到 1000 字;
- 任一平台失败不影响其他平台,最后输出 JSON 汇总;有失败时退出码 2。
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys
import uuid
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))

from app.core.db import get_db_conn
from app.services.publish.base_adapter import PublishContent, get_adapter
from app.services.publish.credentials_crypto import decrypt

PLATFORM_ACCOUNT_IDS = {
    "zhihu": 5,
    "wechat": 6,
    "bilibili": 7,
    "xiaohongshu": 8,
    "csdn": 12,
    "juejin": 13,
    "jianshu": 16,
}

DEFAULT_PLATFORMS = ["zhihu", "csdn", "juejin", "bilibili"]


def load_article(md_path: str) -> tuple[str, str]:
    raw = Path(md_path).read_text(encoding="utf-8").strip()
    lines = raw.split("\n")
    title = ""
    body_lines = lines
    if lines and lines[0].lstrip().startswith("#"):
        title = lines[0].lstrip("# ").strip()
        body_lines = lines[1:]
    body = "\n".join(body_lines).strip()
    return title, body


def build_content(fmt: str, title: str, body: str, cover: str | None) -> PublishContent:
    if fmt == "xiaohongshu":
        short = body.replace("**", "")
        return PublishContent(
            format="image",
            title=title[:20],
            text=short[:1000],
            cover_path=cover,
            images=[cover] if cover else [],
        )
    return PublishContent(
        format="md",
        title=title,
        text=body,
        cover_path=cover,
        images=[cover] if cover else [],
    )


async def distribute(md_path: str, cover: str | None, platforms: list[str], task_id: str) -> dict[str, Any]:
    title, body = load_article(md_path)
    if not title:
        raise SystemExit("article title not found: first line must be '# 标题'")

    conn = await get_db_conn()
    user_row = await conn.fetchrow(
        "SELECT user_id FROM publish_accounts WHERE id=$1",
        PLATFORM_ACCOUNT_IDS.get(platforms[0]) if platforms else None,
    )
    user_id = (user_row or {}).get("user_id") or "system"

    results = []
    for platform in platforms:
        account_id = PLATFORM_ACCOUNT_IDS.get(platform)
        if not account_id:
            results.append({"platform": platform, "success": False, "error": "unknown platform"})
            continue
        row = await conn.fetchrow(
            "SELECT credentials_enc FROM publish_accounts WHERE id=$1", account_id
        )
        if not row:
            results.append({"platform": platform, "success": False, "error": "no account"})
            continue
        creds = decrypt(row["credentials_enc"])
        adapter = get_adapter(platform)
        if not adapter:
            results.append({"platform": platform, "success": False, "error": "no adapter"})
            continue
        # 身份注入:适配器内部按 db_account_id 落画像目录/起浏览器,不注入会拿不到账号身份、
        # 甚至串到别的账号(判据 tests/test_adapter_identity_db_id_injected.py)。
        adapter.db_account_id = account_id
        content = build_content(platform, title, body, cover)
        try:
            res = await adapter.publish(content, creds, {})
            item = {
                "platform": platform,
                "success": res.success,
                "url": res.published_url,
                "content_id": res.platform_content_id,
                "error": (res.error_message or "")[:300] or None,
            }
        except Exception as e:  # noqa: BLE001 - 单平台异常不阻断整批
            item = {"platform": platform, "success": False, "error": f"{type(e).__name__}: {e}"[:300]}
        results.append(item)
        # 落库
        try:
            await conn.execute(
                """INSERT INTO publish_history
                   (task_id, user_id, platform, success, published_url, platform_content_id,
                    error_message, duration_ms, payload)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)""",
                task_id, str(user_id), platform, item["success"], item.get("url"),
                item.get("content_id"), item.get("error"), 0,
                json.dumps({"title": title, "flow": "distribute_article"}, ensure_ascii=False),
            )
        except Exception as e:  # noqa: BLE001
            print(f"[warn] publish_history insert failed for {platform}: {e}", file=sys.stderr)
        print(
            f"[{platform}] success={item['success']} url={item.get('url')} err={item.get('error')}",
            flush=True,
        )
    await conn.close()
    return {"title": title, "task_id": task_id, "results": results}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--md", required=True)
    ap.add_argument("--cover", default=None)
    ap.add_argument("--platforms", default=",".join(DEFAULT_PLATFORMS))
    ap.add_argument("--task-id", default=None)
    args = ap.parse_args()

    platforms = [p.strip() for p in args.platforms.split(",") if p.strip()]
    task_id = args.task_id or f"pub-{uuid.uuid4().hex[:12]}"
    summary = asyncio.run(distribute(args.md, args.cover, platforms, task_id))
    print(json.dumps(summary, ensure_ascii=False, indent=2), flush=True)
    return 0 if all(r["success"] for r in summary["results"]) else 2


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
