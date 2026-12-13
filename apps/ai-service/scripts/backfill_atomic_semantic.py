# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把历史语义记忆按「一条只讲一个事实」重新切分，并清掉纯空话（2026-12-13）。

背景：写入侧已经原子化（app/services/memory_noise.py 的 split_atomic_facts），
但库里上百条历史记忆仍是「1-3 句整段摘要」，一条里粘连多个事实 ——
检索命中后整段塞进上下文，既费 token 又把几件事混成一句。

**两条硬约束（dry-run 实测后加的，避免越改越糟）**：
1. 空话直接删，不拆 —— 否则「暂无可确认的长期用户信息」会被拆成两条噪音；
2. 拆出来的某段若被 60 字截断（末尾带 …），整条原样保留 ——
   宁可留一段长记忆，也不把「tool_search.py 的检索开关…」这种关键信息切掉。

做法：
- 读某用户全部语义记忆，逐条跑**同一份**判据（is_likely_empty_memory /
  split_atomic_facts，单一真相源，不在这里另写一套规则）；
- 新条目复用原条目的 embedding 向量，不调 embedding 网关：上百条外部调用既慢又
  可能失败，而拆分后的短句与原句语义高度重合，复用向量在检索上够用；
- 写入前把涉及的原行导出成 JSON 快照落到 .ihui-agent/tmp/，可回滚；
- 默认 dry-run，--apply 才写。

用法（cwd = apps/ai-service）：
    .venv/Scripts/python.exe scripts/backfill_atomic_semantic.py --user <uuid>
    .venv/Scripts/python.exe scripts/backfill_atomic_semantic.py --user <uuid> --apply
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from datetime import datetime
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(_ROOT))

from app.services.memory_noise import (  # noqa: E402
    is_likely_empty_memory,
    split_atomic_facts,
)
from app.services import memory_service as ms  # noqa: E402


async def _run(user: str, apply: bool, limit: int) -> int:
    pool = await ms._get_pool()  # noqa: SLF001 —— 运维脚本，直连同一连接池
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT id, user_id, content, embedding::text AS embedding_text,
                      importance_score, metadata
               FROM agent_memory_semantic
               WHERE user_id = $1
               ORDER BY created_at
               LIMIT $2""",
            user,
            limit,
        )

    deletes: list[dict] = []
    splits: list[dict] = []
    held = 0
    for row in rows:
        content = (row["content"] or "").strip()
        # 先拆再逐段判空，不要一上来整条判空就删：
        # 「用户偏好使用中文交流。暂无可确认的长期个人信息…」这种前半句是真话的条目，
        # 整条删会把「偏好中文交流」一起丢掉。
        facts = split_atomic_facts(content)
        if not facts:
            deletes.append({"row": row})
            continue
        # 拆出来的每一段也要过空话判据：否则「暂无可确认的长期用户信息；这段对话…」
        # 整条超 90 字判不出空，拆开就露出来了 —— 不拦的话等于把一条噪音变成两条。
        facts = [fact for fact in facts if not is_likely_empty_memory(fact)]
        if not facts:
            deletes.append({"row": row})
            continue
        if len(facts) == 1 and facts[0] == content:
            continue
        if any(fact.endswith("…") for fact in facts):
            held += 1
            continue
        splits.append({"row": row, "facts": facts})

    print(f"TOTAL {len(rows)}  删空话 {len(deletes)}  拆多条 {len(splits)}  "
          f"因截断保留原样 {held}  用户 {user}")

    for plan in deletes:
        print(f"\n[删除] [{str(plan['row']['id'])[:8]}] {plan['row']['content'][:90]}")
    for plan in splits:
        row = plan["row"]
        print(f"\n[拆分] [{str(row['id'])[:8]}] ({len(plan['facts'])} 条) {row['content'][:90]}")
        for fact in plan["facts"]:
            print(f"    -> {fact}")

    if not deletes and not splits:
        print("\n没有需要处理的条目")
        return 0
    if not apply:
        print("\nDRY-RUN（加 --apply 才写）")
        return 0

    backup_dir = _ROOT.parents[1] / ".ihui-agent" / "tmp"
    backup_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    backup_file = backup_dir / f"atomic-semantic-backup-{stamp}.json"
    backup_file.write_text(
        json.dumps(
            {
                "deletes": [
                    {
                        "id": str(p["row"]["id"]),
                        "content": p["row"]["content"],
                        "embedding": p["row"]["embedding_text"],
                        "importance_score": str(p["row"]["importance_score"]),
                        "metadata": p["row"]["metadata"],
                    }
                    for p in deletes
                ],
                "splits": [
                    {
                        "id": str(p["row"]["id"]),
                        "content": p["row"]["content"],
                        "embedding": p["row"]["embedding_text"],
                        "importance_score": str(p["row"]["importance_score"]),
                        "metadata": p["row"]["metadata"],
                        "facts": p["facts"],
                    }
                    for p in splits
                ],
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"\n备份已写 {backup_file}")

    ok = 0
    failed = 0

    for plan in deletes:
        try:
            async with pool.acquire() as conn:
                await conn.execute(
                    "DELETE FROM agent_memory_semantic WHERE id = $1", plan["row"]["id"]
                )
            ok += 1
        except Exception as exc:  # 单条失败不拖垮整批
            failed += 1
            print(f"✗ 删除 {plan['row']['id']} 失败：{exc}")

    for plan in splits:
        row = plan["row"]
        meta = row["metadata"]
        try:
            base_meta = json.loads(meta) if isinstance(meta, str) and meta.strip() else {}
        except json.JSONDecodeError:
            base_meta = {}
        base_meta["splitFrom"] = str(row["id"])
        base_meta["splitAt"] = stamp
        new_meta = json.dumps(base_meta, ensure_ascii=False)
        try:
            async with pool.acquire() as conn:
                async with conn.transaction():
                    for fact in plan["facts"]:
                        await conn.execute(
                            """INSERT INTO agent_memory_semantic
                                   (user_id, content, embedding, importance_score, metadata)
                               SELECT user_id, $2, embedding, $3, $4
                               FROM agent_memory_semantic WHERE id = $1""",
                            row["id"],
                            fact,
                            row["importance_score"],
                            new_meta,
                        )
                    await conn.execute(
                        "DELETE FROM agent_memory_semantic WHERE id = $1", row["id"]
                    )
            ok += 1
        except Exception as exc:
            failed += 1
            print(f"✗ 拆分 {row['id']} 失败：{exc}")

    print(f"\nAPPLY 完成：成功 {ok} 批 / 失败 {failed} 批")
    return 0 if failed == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="历史语义记忆原子化重构")
    parser.add_argument("--user", required=True, help="用户 uuid")
    parser.add_argument("--apply", action="store_true", help="真正写库（默认 dry-run）")
    parser.add_argument("--limit", type=int, default=500, help="最多扫描多少条")
    args = parser.parse_args()
    return asyncio.run(_run(args.user, args.apply, args.limit))


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
