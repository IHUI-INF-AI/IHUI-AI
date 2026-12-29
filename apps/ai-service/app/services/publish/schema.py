# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""发布账号表结构幂等补齐。

`publish_accounts` 旧库缺少 `last_verify_msg` / `extra` 等列时，账号清单和发布验收
工具会在 SQL 阶段直接报 UndefinedColumnError。这里集中维护账号表的增量列迁移，
路由、账号分组和 Agent 工具共用同一份 DDL，避免各自漏补。
"""
from __future__ import annotations

from typing import Any

_ACCOUNT_COLUMN_MIGRATIONS = (
    "ALTER TABLE publish_accounts ADD COLUMN IF NOT EXISTS display_name VARCHAR(255)",
    "ALTER TABLE publish_accounts ADD COLUMN IF NOT EXISTS last_verify_msg TEXT",
    "ALTER TABLE publish_accounts ADD COLUMN IF NOT EXISTS extra JSONB",
)


async def ensure_publish_account_columns(conn: Any) -> None:
    """幂等补齐发布账号表的新增列（只增列，不改写、不删除已有数据）。"""
    for ddl in _ACCOUNT_COLUMN_MIGRATIONS:
        await conn.execute(ddl)