#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""回填 publish_history.error_kind / error_retryable(一次性 + 可重入)。

判据只有一份:直接 import 运行时的 `classify_failure_reason`,不在本脚本里
重写正则 —— 否则回填口径与线上统计立刻漂移。

用法:
    python scripts/backfill_publish_error_kind.py            # 只报分布(默认)
    python scripts/backfill_publish_error_kind.py --apply    # 真写库
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import traceback
from collections import Counter
from pathlib import Path

APP_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP_DIR))
OUT = Path(os.environ.get("BACKFILL_OUT", str(Path(os.environ.get("TEMP", "C:/Windows/Temp")) / "backfill_error_kind.json")))

from app.services.publish.scheduler import classify_failure_reason  # noqa: E402


def log(msg: str) -> None:
    """输出同时落文件:本仓 ai-service 的 structlog 会接管 stderr,单靠 print 会丢。"""
    try:
        print(msg, flush=True)
    except Exception:
        pass
    try:
        with OUT.open("a", encoding="utf-8") as fh:
            fh.write(msg + "\n")
    except Exception:
        pass

DSN = os.environ.get(
    "DATABASE_URL",
    "postgresql://ihui:ihui_dev_d6412937d5e397bc@127.0.0.1:5432/ihui",
)


async def main(apply: bool) -> int:
    try:
        import asyncpg
    except ImportError:
        log("asyncpg not installed")
        return 2

    conn = await asyncpg.connect(DSN)
    try:
        await conn.execute(
            "ALTER TABLE publish_history ADD COLUMN IF NOT EXISTS error_kind VARCHAR(48)"
        )
        await conn.execute(
            "ALTER TABLE publish_history ADD COLUMN IF NOT EXISTS error_retryable BOOLEAN"
        )
        rows = await conn.fetch(
            """
            SELECT id, platform, error_message, error_kind
            FROM publish_history
            WHERE success = FALSE
            ORDER BY id
            """
        )
        counter: Counter[str] = Counter()
        updates: list[tuple[str, bool, int]] = []
        for row in rows:
            kind, retryable = classify_failure_reason(row["error_message"])
            counter[kind] += 1
            if row["error_kind"] != kind:
                updates.append((kind, retryable, int(row["id"])))

        total = len(rows)
        log(f"failures={total} need_update={len(updates)}")
        for kind, n in counter.most_common():
            pct = (n / total * 100) if total else 0
            log(f"  {kind:22s} {n:3d}  {pct:5.1f}%")

        if apply and updates:
            await conn.executemany(
                "UPDATE publish_history SET error_kind=$1, error_retryable=$2 WHERE id=$3",
                updates,
            )
            log(f"APPLIED {len(updates)} rows")
        elif updates:
            log("dry-run: pass --apply to write")
        return 0
    finally:
        await conn.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    try:
        code = asyncio.run(main(args.apply))
    except Exception:
        log("FATAL\n" + traceback.format_exc())
        code = 1
    raise SystemExit(code)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
