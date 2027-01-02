# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="attr-defined"

"""签到助手数据层(Phase1b,2026-10-03 立)。

为 checkin_engine(签到引擎)提供服务端持久化:
- checkin_accounts   账号表(jwt 经 Fernet 加密落库,任何接口都不回吐明文)
- checkin_records    签到记录(引擎结构化 dict 的落库投影)
- checkin_error_counts 冷却计数(Server / Client 两类独立累积,与桌面端语义一致)

设计:
- 复用共享 asyncpg 连接池(app.core.db_pool.get_shared_pool),不自建池
- 建表幂等(CREATE TABLE IF NOT EXISTS),仓库 ai-service 侧无 migrations 目录,
  故建表内聚在 ensure_tables(),由 lifespan / scheduler.start() 调用(fail-open)
- Fernet 密钥:环境变量 CHECKIN_FERNET_KEY(base64,32 字节)优先;
  未设置则落盘 data/checkin_fernet_key(首次生成,重启后可解密历史密文),
  与 publish/credentials_crypto.py 的密钥管理策略对齐
"""

from __future__ import annotations

import base64
import hashlib
import json
import os
import re
import secrets
import sys
import uuid
from collections.abc import Callable, Mapping
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final
from zoneinfo import ZoneInfo

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.core.db_pool import get_shared_pool
from app.core.cred_key_ring import credential_aes_keys
from app.core.logging import get_logger
from app.services.checkin_engine import (
    extract_display_name,
    extract_user_id,
    get_jwt_exp,
    uuid_shaped_name,
)
from app.services.checkin_minimax import minimax_device_map_uid
from app.services.checkin_qoder import qoder_device_map_uid, qoder_extract_uid, qoder_session_expiry
from app.services.checkin_workbuddy import (
    workbuddy_device_map_uid,
    workbuddy_extract_uid,
)

if TYPE_CHECKING:
    # 只为标注 ensure_tables_conn 的连接参数而引;本文件有 `from __future__ import
    # annotations`,该注解在运行时不求值 ⇒ 不新增任何导入期代价。asyncpg 未发布
    # py.typed(AGENTS §3 例外①:第三方库无类型声明),所以这里标**真名**而不是 Any。
    import asyncpg

logger = get_logger(__name__)

# 引擎的 get_jwt_exp 是上游平移的**无类型**函数(mypy strict 下直接调用报
# no-untyped-call,routers/checkin.py:54 的存量同因)。untyped callable 可赋给
# 精确签名,给调用点钉上真类型:jwt_exp 要进列表响应,返回值不能渗 Any。
_get_jwt_exp: Callable[[str], tuple[datetime | None, float | None]] = get_jwt_exp

_KEY_ENV = "CHECKIN_FERNET_KEY"
# 轮换期旧密钥(逗号分隔的 Fernet key),**仅用于解密**历史密文,绝不用于加密。
_LEGACY_ENV = "CHECKIN_FERNET_KEY_LEGACY"

# 密钥文件路径**锚定到服务根**,不跟 cwd 走 —— 与 publish/credentials_crypto.py
# 同一处修正(静默失效第 8 例):原实现 os.path.join("data", ...) 是相对路径,
# 换个启动目录就读到另一个文件,文件不存在时还会**静默新建一把**,等于把历史密文
# 全作废且零报错。本机实测:data/checkin_fernet_key(mtime 10-18 19:18)与
# apps/ai-service/data/checkin_fernet_key(mtime 10-18 10:27)是两把不同的密钥。
_SERVICE_ROOT = Path(__file__).resolve().parents[2]
_KEY_FILE = str(_SERVICE_ROOT / "data" / "checkin_fernet_key")

# 旧 cwd 相对位置:只读、永不写入;存在的历史密钥进解密环。
_LEGACY_KEY_FILES = ("data/checkin_fernet_key",)

# 同名冲突时的平台后缀(同一手机号在 TRAE/WorkBuddy/Qoder 各有一个账号 ⇒
# 展示名撞唯一约束 (owner_user_id, name);自愈退化带平台名保可区分)。
_PLATFORM_LABELS: Final[dict[str, str]] = {
    "trae": "TRAE",
    "workbuddy": "WorkBuddy",
    "qoder": "Qoder",
    "minimax": "MiniMax",
    "doubao": "豆包",
    "raccoon": "小浣熊",
    "zcode": "ZCode",
    "loomy": "Loomy",
    "qwenwork": "千问办公",
    "codearts": "华为云码道",
}

# O64 号池↔签到同步:同步账号的固定系统 owner。调度器 list_enabled_accounts
# 全表遍历 enabled ⇒ 这些账号自动进入每日签到窗口;用户态 API 全部按
# require_request_user_id 过滤(真实用户 id 不可能等于该值)⇒ 用户 UI 零感知。
POOL_SYNC_OWNER: Final = "system:relay-pool"

# ---------------------------------------------------------------------------
# 建表 SQL(幂等)
# ---------------------------------------------------------------------------

_CREATE_ACCOUNTS_SQL = """
CREATE TABLE IF NOT EXISTS checkin_accounts (
    id            bigserial PRIMARY KEY,
    owner_user_id text NOT NULL,
    name          text NOT NULL,
    jwt_enc       bytea NOT NULL,
    device_map    jsonb NOT NULL DEFAULT '{}'::jsonb,
    enabled       boolean NOT NULL DEFAULT true,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now(),
    UNIQUE (owner_user_id, name)
)
"""

_CREATE_RECORDS_SQL = """
CREATE TABLE IF NOT EXISTS checkin_records (
    id               bigserial PRIMARY KEY,
    account_id       bigint NOT NULL REFERENCES checkin_accounts(id) ON DELETE CASCADE,
    ok               boolean,
    action           text,
    http_status      int,
    code             text,
    message          text,
    classified_error text,
    cooldown_until   timestamptz,
    credits          int,
    credits_delta    int,
    created_at       timestamptz NOT NULL DEFAULT now()
)
"""

_CREATE_ERROR_COUNTS_SQL = """
CREATE TABLE IF NOT EXISTS checkin_error_counts (
    account_id    bigint PRIMARY KEY REFERENCES checkin_accounts(id) ON DELETE CASCADE,
    server_errors int NOT NULL DEFAULT 0,
    client_errors int NOT NULL DEFAULT 0
)
"""

# WP-B 后端半(2026-10-09)积分每日快照:每账号每天一行,remaining 为当日查得的
# 余额(gained 从 checkin_records 按日聚合,不在此冗余存亦行,落列便于单表出序列)。
_CREATE_CREDITS_DAILY_SQL = """
CREATE TABLE IF NOT EXISTS checkin_credits_daily (
    account_id    bigint NOT NULL REFERENCES checkin_accounts(id) ON DELETE CASCADE,
    owner_user_id text NOT NULL,
    day           date NOT NULL,
    remaining     int,
    gained        int NOT NULL DEFAULT 0,
    updated_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, day)
)
"""

_CREATE_INDEXES_SQL = """
CREATE INDEX IF NOT EXISTS idx_checkin_records_account_created
    ON checkin_records (account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkin_records_cooldown
    ON checkin_records (cooldown_until)
    WHERE cooldown_until IS NOT NULL;
"""

# Phase1d(2026-10-08)加列:账号分组。PG 里 group 是保留字,列名用 account_group;
# ADD COLUMN IF NOT EXISTS 幂等,存量表在 ensure_tables_conn 里补齐(ensure_tables
# 与 CI 裸连接两条建表路径共用该函数,一处加列两边生效)。
_ALTER_ACCOUNTS_GROUP_SQL = """
ALTER TABLE checkin_accounts
    ADD COLUMN IF NOT EXISTS account_group text NOT NULL DEFAULT ''
"""

# 平台化(2026-10-10):'trae'(存量默认)| 'qoder'。ADD COLUMN IF NOT EXISTS 幂等,
# 与 account_group 加列同一配方(ensure_tables 与 CI 裸连接两条路径共用)。
# qoder 账号:jwt_enc 存 accessToken,refresh_token / expires_at / Cosy-* 设备头
# 存 device_map(复用 jsonb,不另加列)—— 引擎见 checkin_qoder.py。
_ALTER_ACCOUNTS_PLATFORM_SQL = """
ALTER TABLE checkin_accounts
    ADD COLUMN IF NOT EXISTS platform text NOT NULL DEFAULT 'trae'
"""

# 账号去重(2026-10-17 李总报障「名不一样但实际是一个号」):identity_key 存
# 平台侧真实身份 uid(见 derive_account_identity),与展示名解耦 —— 唯一约束
# 只有 (owner_user_id, name) 时换个名就能把同一账号重复录入(旧 UUID 名账号
# 自愈改名后再重新捕获是最常见形态)。身份派生不出的行保持 ''(部分唯一索引
# 不覆盖,行为退回旧的名字约束,不影响录入)。
_ALTER_ACCOUNTS_IDENTITY_SQL = """
ALTER TABLE checkin_accounts
    ADD COLUMN IF NOT EXISTS identity_key text NOT NULL DEFAULT ''
"""

_CREATE_IDENTITY_INDEX_SQL = """
CREATE UNIQUE INDEX IF NOT EXISTS uq_checkin_accounts_identity
    ON checkin_accounts (owner_user_id, platform, identity_key)
    WHERE identity_key <> ''
"""

_ensure_failed = False


async def _ensure_checkin_columns(conn: asyncpg.Connection) -> None:
    """只给真正缺列的老表补 ALTER,已有列不再碰 AccessExclusive 锁。

    pg_dump 备份期间每张表都持 ACCESS SHARE 锁,``ADD COLUMN IF NOT EXISTS``
    即使列已存在也会请求 AccessExclusive 并排在备份后面超时,导致签到调度器
    启动永远卡在 ensure_tables(后台每 60s 重试仍撞同一把锁)。先查
    information_schema,缺哪列才 ALTER,既幂等又不阻塞正常启动。
    """
    rows = await conn.fetch(
        """
        SELECT column_name
          FROM information_schema.columns
         WHERE table_schema = current_schema()
           AND table_name = 'checkin_accounts'
        """
    )
    existing = {r["column_name"] for r in rows}
    alters = (
        ("account_group", _ALTER_ACCOUNTS_GROUP_SQL),
        ("platform", _ALTER_ACCOUNTS_PLATFORM_SQL),
        ("identity_key", _ALTER_ACCOUNTS_IDENTITY_SQL),
    )
    for column, sql in alters:
        if column not in existing:
            await conn.execute(sql)


async def ensure_tables_conn(conn: asyncpg.Connection) -> None:
    """在给定连接上幂等建表(四张表 + account_group 幂等加列 + 查询索引)。

    四张表 = 签到三表(accounts / records / error_counts)+ 积分每日快照表
    (checkin_credits_daily,WP-B 后端半)。

    与 ensure_tables 的区别:不经过共享连接池。CI 的 ensure 步骤在同一进程里
    连续多次 asyncio.run(前者各自持有已关闭 loop 的残留池),共享池的跨 loop
    回收路径在 CI 环境下出现过"步骤退出 0 但表未落库"的静默失配(2026-10-03
    实测,run 37090730137);裸连接路径无此耦合,并允许调用方自验。
    """
    global _ensure_failed
    await conn.execute(_CREATE_ACCOUNTS_SQL)
    await conn.execute(_CREATE_RECORDS_SQL)
    await conn.execute(_CREATE_ERROR_COUNTS_SQL)
    await conn.execute(_CREATE_CREDITS_DAILY_SQL)
    await _ensure_checkin_columns(conn)
    await conn.execute(_CREATE_IDENTITY_INDEX_SQL)
    await conn.execute(_CREATE_INDEXES_SQL)
    _ensure_failed = False


async def ensure_tables() -> None:
    """幂等建表(三张表 + account_group/platform/identity_key 幂等加列 + 查询索引)。

    建表后跑一次存量身份补键与重复账号归并(见 backfill_identity_and_dedup,
    幂等且失败不抛 —— 迁移是增强,不得阻断建表与启动)。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        await ensure_tables_conn(conn)
    await backfill_identity_and_dedup()


_DEAD_DISABLED_GC_AFTER_DAYS: Final = 7


async def backfill_identity_and_dedup() -> None:
    """存量身份补键 + 重复账号归并(ensure_tables 每次启动调用,幂等)。

    顺序敏感:先在 Python 侧算好身份、就地归并重复组,**之后**才落
    identity_key —— 反过来先落键,重复组第二行 UPDATE 就撞部分唯一索引
    (uq_checkin_accounts_identity)。分组时必须带上「已带键行」(前次启动
    补过键的存量):唯一索引只保证它们组内唯一,与本次补键行之间仍可能成组。

    归并规则(同一 owner + platform + 身份 uid 的多行):
    - 保留最小 id(签到记录 / 冷却历史的挂靠点);凭证与设备态取 updated_at
      最新一行(最新捕获),展示名保保留行(列表自愈兜底);
    - 重复行的 records 就地并到保留行再删行(error_counts / credits_daily
      随行级联,快照诊断序列少一段可接受);
    - 密文解不开或派生不出身份的行保持 identity_key='',不参与去重
      (坏密文留给用户重录,不阻塞其余账号)。

    迁移是增强:任何失败只记 warning 下次启动重试,绝不抛出阻断启动。
    """
    try:
        pool = await get_shared_pool()
        backfilled = 0
        merged = 0
        async with pool.acquire() as conn:
            legacy = await conn.fetch(
                """
                SELECT id, owner_user_id, platform, jwt_enc, device_map,
                       enabled, updated_at
                FROM checkin_accounts
                WHERE identity_key = ''
                ORDER BY id
                """
            )
            # id → (owner, platform, key);派生失败/密文不可解的行不进表(保持 '')
            derived_map: dict[int, tuple[str, str, str]] = {}
            purge_ids: list[int] = []
            now = datetime.now(UTC)
            for r in legacy:
                try:
                    jwt = _decrypt_jwt(r["jwt_enc"])
                except Exception as e:  # noqa: BLE001 — 单账号坏密文不得阻断迁移
                    dm = r["device_map"]
                    if isinstance(dm, str):
                        try:
                            dm = json.loads(dm or "{}")
                        except ValueError:
                            dm = {}
                    anchored = bool(
                        isinstance(dm, dict)
                        and (dm.get("pool_account_id") or dm.get("pool_deleted_at"))
                    )
                    updated_at = r["updated_at"]
                    if isinstance(updated_at, datetime):
                        if updated_at.tzinfo is None:
                            updated_at = updated_at.replace(tzinfo=UTC)
                        stale = (now - updated_at) >= timedelta(
                            days=_DEAD_DISABLED_GC_AFTER_DAYS
                        )
                    else:
                        stale = False
                    # 停用 + 密文永久不可解 + 非号池锚点 + 超过宽限期 = 永远不可能
                    # 再签到的历史垃圾行(如旧密钥遗失前留下的手工号):自动物理清理,
                    # 不让它们每次启动都刷「密文不可解」告警占着账号表。仍在宽限期
                    # 内/带号池墓碑锚点的停用行只降低日志级别,不误删。
                    if not r["enabled"] and not anchored and stale:
                        purge_ids.append(int(r["id"]))
                        continue
                    if not r["enabled"]:
                        logger.debug(
                            "[checkin_store] 停用账号 %s 密文不可解,跳过身份补键(保留/宽限期): %s",
                            r["id"],
                            e,
                        )
                        continue
                    logger.warning(
                        "[checkin_store] 账号 %s 密文不可解,跳过身份补键(需重录凭证): %s",
                        r["id"],
                        e,
                    )
                    continue
                dm = r["device_map"]
                if isinstance(dm, str):
                    try:
                        dm = json.loads(dm or "{}")
                    except ValueError:
                        dm = {}
                key = derive_account_identity(r["platform"], jwt, dm or {}) or ""
                if key:
                    derived_map[r["id"]] = (r["owner_user_id"], r["platform"], key)
            if purge_ids:
                await conn.execute(
                    "DELETE FROM checkin_accounts WHERE id = ANY($1::bigint[])",
                    purge_ids,
                )
                logger.info(
                    "[checkin_store] 已清理停用且密文永久不可解的陈旧账号 %s(超过 %s 天宽限期)",
                    purge_ids,
                    _DEAD_DISABLED_GC_AFTER_DAYS,
                )

            keyed = await conn.fetch(
                """
                SELECT id, owner_user_id, platform, identity_key
                FROM checkin_accounts
                WHERE identity_key <> ''
                """
            )
            groups: dict[tuple[str, str, str], list[int]] = {
                (r["owner_user_id"], r["platform"], r["identity_key"]): [r["id"]] for r in keyed
            }
            for aid, gk in derived_map.items():
                groups.setdefault(gk, []).append(aid)

            for gk, ids in groups.items():
                if len(ids) <= 1:
                    continue
                keep = min(ids)
                dup_ids = [i for i in ids if i != keep]
                fresh = await conn.fetchrow(
                    """
                    SELECT id, jwt_enc, device_map
                    FROM checkin_accounts
                    WHERE id = ANY($1::bigint[])
                    ORDER BY updated_at DESC
                    LIMIT 1
                    """,
                    ids,
                )
                if fresh is not None and fresh["id"] != keep:
                    dm = fresh["device_map"]
                    if not isinstance(dm, str):
                        dm = json.dumps(dm or {}, ensure_ascii=False)
                    await conn.execute(
                        """
                        UPDATE checkin_accounts
                        SET jwt_enc = $2, device_map = $3::jsonb, updated_at = now()
                        WHERE id = $1
                        """,
                        keep,
                        fresh["jwt_enc"],
                        dm,
                    )
                for dup_id in dup_ids:
                    await conn.execute(
                        "UPDATE checkin_records SET account_id = $2 WHERE account_id = $1",
                        dup_id,
                        keep,
                    )
                    await conn.execute("DELETE FROM checkin_accounts WHERE id = $1", dup_id)
                    derived_map.pop(dup_id, None)
                merged += len(dup_ids)
                logger.info(
                    "[checkin_store] 重复账号归并 platform=%s identity=%s 保留 id=%s 删除 %s",
                    gk[1],
                    gk[2],
                    keep,
                    dup_ids,
                )

            # 重复已清,落键不会撞唯一索引;WHERE identity_key='' 防并发窗口重复写
            for aid, (_owner, _platform, key) in derived_map.items():
                await conn.execute(
                    "UPDATE checkin_accounts SET identity_key = $2 WHERE id = $1 AND identity_key = ''",
                    aid,
                    key,
                )
                backfilled += 1

            # 同一 pool_account_id 只允许挂一条签到账号:历史跨 owner 重复会让
            # _find_pool_account(LIMIT 1) 一直选中旧坏行,号池状态/凭证都推错对象。
            pool_rows = await conn.fetch(
                """
                SELECT id, jwt_enc, device_map, updated_at
                FROM checkin_accounts
                WHERE COALESCE(device_map->>'pool_account_id', '') <> ''
                """
            )
            by_pool: dict[str, list[Any]] = {}
            for pr in pool_rows:
                dm = pr["device_map"]
                if isinstance(dm, str):
                    try:
                        dm = json.loads(dm or "{}")
                    except ValueError:
                        dm = {}
                pid = str((dm or {}).get("pool_account_id") or "").strip()
                if pid:
                    by_pool.setdefault(pid, []).append(pr)
            pool_merged = 0
            for pid, rows in by_pool.items():
                if len(rows) <= 1:
                    continue

                def _rank(r: Any) -> tuple[int, float, int]:
                    try:
                        _decrypt_jwt(r["jwt_enc"])
                        readable = 0
                    except Exception:  # noqa: BLE001 —— 坏密文排最后
                        readable = 1
                    ts = r["updated_at"].timestamp() if getattr(r["updated_at"], "timestamp", None) else 0.0
                    return (readable, -ts, int(r["id"]))

                keep_row = min(rows, key=_rank)
                keep = int(keep_row["id"])
                for dup in rows:
                    dup_id = int(dup["id"])
                    if dup_id == keep:
                        continue
                    await conn.execute(
                        "UPDATE checkin_records SET account_id = $2 WHERE account_id = $1",
                        dup_id,
                        keep,
                    )
                    await conn.execute("DELETE FROM checkin_accounts WHERE id = $1", dup_id)
                    pool_merged += 1
                logger.info(
                    "[checkin_store] 同 pool_account_id 重复归并 pool=%s 保留 id=%s 删除 %s",
                    pid,
                    keep,
                    [int(r["id"]) for r in rows if int(r["id"]) != keep],
                )

            # 池删除墓碑是 apply_pool_state 写下的硬状态:仍在启用态说明被旧路径/并发
            # 重新翻起过;启动时收敛回 disabled,避免调度器反复撞死凭证并刷告警。
            tombstone_fixed = await conn.execute(
                """
                UPDATE checkin_accounts
                SET enabled = false, updated_at = now()
                WHERE enabled = true
                  AND COALESCE(device_map->>'pool_deleted_at', '') <> ''
                """
            )
            if tombstone_fixed and not str(tombstone_fixed).strip().endswith(" 0"):
                logger.info("[checkin_store] 已收回被重新启用的池删除墓碑账号: %s", tombstone_fixed)

            # 号池侧已停用/已删除、签到侧仍 enabled 的历史行同理收回(只动非手工/非签到专用行),
            # 让重启后的状态与号池对齐,不再把死凭证留在调度队列里刷告警。
            try:
                pool_table = await conn.fetchval("SELECT to_regclass('public.ai_relay_account_pool')")
                if pool_table:
                    pool_disabled_fixed = await conn.execute(
                        """
                        UPDATE checkin_accounts a
                        SET enabled = false, updated_at = now()
                        WHERE a.enabled = true
                          AND COALESCE(a.device_map->>'pool_account_id', '') <> ''
                          AND COALESCE(a.device_map->>'checkin_only', '') NOT IN ('true', '1')
                          AND COALESCE(a.device_map->>'manual', '') NOT IN ('true', '1')
                          AND NOT EXISTS (
                              SELECT 1 FROM ai_relay_account_pool p
                              WHERE p.id::text = a.device_map->>'pool_account_id'
                                AND p.is_enabled = true
                          )
                        """
                    )
                    if pool_disabled_fixed and not str(pool_disabled_fixed).strip().endswith(" 0"):
                        logger.info(
                            "[checkin_store] 已按号池状态收回停用/删除账号: %s",
                            pool_disabled_fixed,
                        )
            except Exception as e:  # noqa: BLE001 —— 号池表缺失/结构差异不阻断启动
                logger.warning("[checkin_store] 按号池状态收敛签到启用态跳过: %s", e)
            merged += pool_merged
        if backfilled or merged:
            logger.info("[checkin_store] 身份补键 %s 行,重复账号归并 %s 行", backfilled, merged)
    except Exception as e:  # noqa: BLE001 — 迁移失败不阻断启动
        logger.warning("[checkin_store] 存量身份补键/去重失败(下次启动重试): %s", e)


# ---------------------------------------------------------------------------
# Fernet 加解密
# ---------------------------------------------------------------------------

_fernet: Fernet | None = None
_legacy_fernets: list[Fernet] = []
_fernet_source: str = ""
# Fernet 在 cryptography 新版本里没有可用的 `_signing_key` 属性(且 private 属性
# 本就不保证稳定)。用构造时的原始 key 算指纹来比较两把 Fernet 是否同钥，
# 避免“env 与 key 文件同时存在且同钥”时直接抛 AttributeError 把所有密文判死。
_FERNET_FINGERPRINTS: dict[int, str] = {}
# 用于云端密钥托管:记住每个 Fernet 实例对应的原始 key 文本(非凭据,仅密钥本体)
_FERNET_KEY_TEXTS: dict[int, str] = {}


def _fernet_key_fp(raw: bytes | str) -> str:
    raw_b = raw.strip() if isinstance(raw, bytes) else raw.strip().encode("utf-8")
    try:
        material = base64.urlsafe_b64decode(raw_b)
    except Exception:  # noqa: BLE001 —— 非法 key 仍给稳定摘要，调用方已先由 Fernet 校验
        material = raw_b
    return hashlib.sha256(material).hexdigest()


def _register_fernet(f: Fernet, raw: bytes | str) -> Fernet:
    _FERNET_FINGERPRINTS[id(f)] = _fernet_key_fp(raw)
    _FERNET_KEY_TEXTS[id(f)] = raw.decode("ascii") if isinstance(raw, bytes) else raw
    return f


def _fernet_same(a: Fernet, b: Fernet) -> bool:
    fa = _FERNET_FINGERPRINTS.get(id(a))
    fb = _FERNET_FINGERPRINTS.get(id(b))
    if fa is None or fb is None:
        return a is b
    return fa == fb


# ---------------------------------------------------------------------------
# 云端密钥托管（2026-12-28 立，对齐 publish/credentials_crypto 的托管面）
#
# 立因：2026-12-17 密钥文件被重建过一把（换启动目录/换钥），旧密文 26 行从此解不开，
# 「密文解不开」静默多日没人知道；Fernet 主密钥一丢没有找回路径。这里用同源
# CREDENTIALS_ENCRYPTION_KEY 派生 KEK，把主密钥与解密环里的历史密钥加密后存进数据库；
# 换机/丢文件/换目录时启动自动从库里恢复同一把钥，不再静默生成新钥把历史密文全校作废。
# ---------------------------------------------------------------------------

_KEY_BACKUP_TABLE = "checkin_fernet_key_backups"
_KEY_BACKUP_KEK_ENV = "CREDENTIALS_ENCRYPTION_KEY"
_KEY_BACKUP_IV_LEN = 12


def _db_key_backup_enabled() -> bool:
    """云端托管开关：测试进程默认关闭，生产可用显式环境变量强制开关。"""
    flag = os.environ.get("CHECKIN_KEY_BACKUP_ENABLED", "").strip().lower()
    if flag in ("0", "false", "off", "no"):
        return False
    if flag in ("1", "true", "on", "yes"):
        return True
    return "pytest" not in sys.modules


def _key_backup_runtime_value(name: str) -> str:
    raw = os.environ.get(name, "").strip()
    if raw:
        return raw
    if name == _KEY_BACKUP_KEK_ENV:
        try:
            from app.core.config import settings

            return str(getattr(settings, "credentials_encryption_key", "") or "").strip()
        except Exception:  # noqa: BLE001
            pass
    try:
        from dotenv import dotenv_values

        values = dotenv_values(str(_SERVICE_ROOT / ".env"))
        return str(values.get(name) or "").strip()
    except Exception:  # noqa: BLE001
        return ""


def _key_backup_dsn() -> str:
    raw = os.environ.get("DATABASE_URL", "").strip()
    if raw:
        return raw
    try:
        from app.core.config import settings

        return str(getattr(settings, "database_url", "") or "").strip()
    except Exception:  # noqa: BLE001
        return ""


def _escrow_kek() -> bytes | None:
    raw = _key_backup_runtime_value(_KEY_BACKUP_KEK_ENV)
    if not raw:
        return None
    return hashlib.sha256(b"ihui:checkin-fernet-key-escrow:v1:" + raw.encode("utf-8")).digest()


def _wrap_key_for_cloud(key_text: str) -> str | None:
    kek = _escrow_kek()
    if kek is None:
        return None
    nonce = os.urandom(_KEY_BACKUP_IV_LEN)
    ct = AESGCM(kek).encrypt(nonce, key_text.encode("ascii"), None)
    return base64.b64encode(nonce + ct).decode("ascii")


def _unwrap_key_from_cloud(wrapped: str) -> str | None:
    kek = _escrow_kek()
    if kek is None:
        return None
    try:
        blob = base64.b64decode(wrapped, validate=True)
        if len(blob) < _KEY_BACKUP_IV_LEN + 16:
            return None
        plain = AESGCM(kek).decrypt(blob[:_KEY_BACKUP_IV_LEN], blob[_KEY_BACKUP_IV_LEN:], None)
    except Exception:  # noqa: BLE001 —— 单条损坏不影响其它密钥
        return None
    try:
        return plain.decode("ascii").strip() or None
    except UnicodeDecodeError:
        return None


def _store_db_key_backup(key_text: str) -> None:
    if not _db_key_backup_enabled():
        return
    wrapped = _wrap_key_for_cloud(key_text)
    dsn = _key_backup_dsn()
    if wrapped is None or not dsn:
        return
    import psycopg

    fp = hashlib.sha256(key_text.strip().encode("ascii")).hexdigest()[:32]
    try:
        with psycopg.connect(dsn, autocommit=True, connect_timeout=2) as conn:
            conn.execute(
                f"CREATE TABLE IF NOT EXISTS {_KEY_BACKUP_TABLE} ("
                "fingerprint TEXT PRIMARY KEY, wrapped_key TEXT NOT NULL, "
                "created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), "
                "updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())"
            )
            conn.execute(
                f"INSERT INTO {_KEY_BACKUP_TABLE} (fingerprint, wrapped_key) VALUES (%s, %s) "
                "ON CONFLICT (fingerprint) DO UPDATE SET wrapped_key = EXCLUDED.wrapped_key, "
                "updated_at = NOW()",
                (fp, wrapped),
            )
    except Exception as e:  # noqa: BLE001 —— 托管失败不能影响正常加解密
        logger.warning("[checkin_store] Fernet 密钥云端托管写入失败(不阻断业务): %s", e)


def _load_db_key_backups() -> list[str]:
    if not _db_key_backup_enabled():
        return []
    dsn = _key_backup_dsn()
    if not dsn or _escrow_kek() is None:
        return []
    import psycopg

    out: list[str] = []
    try:
        with psycopg.connect(dsn, autocommit=True, connect_timeout=2) as conn:
            rows = conn.execute(
                f"SELECT wrapped_key FROM {_KEY_BACKUP_TABLE} ORDER BY updated_at DESC"
            ).fetchall()
    except Exception:  # noqa: BLE001 —— 表未建/库暂不可用均按无托管记录处理
        return []
    for (wrapped,) in rows:
        text = _unwrap_key_from_cloud(str(wrapped or ""))
        if text is not None and text not in out:
            out.append(text)
    return out


def _candidate_key_files() -> list[str]:
    """主位置在前,旧(cwd 相对)位置在后;绝对化后去重。"""
    out = [_KEY_FILE]
    for rel in _LEGACY_KEY_FILES:
        path = os.path.abspath(rel)
        if path not in out:
            out.append(path)
    return out


def _fernet_from(raw: bytes | str) -> Fernet | None:
    """构造 Fernet;非法 key 返回 None(warn 不抛,不让服务起不来)。"""
    try:
        raw_b = raw.strip() if isinstance(raw, bytes) else raw.strip().encode("ascii")
        return _register_fernet(Fernet(raw_b), raw_b)
    except Exception as e:  # noqa: BLE001
        logger.warning("[checkin_store] 非法 Fernet key(已忽略): %s", e)
        return None


def _read_fernet_file(path: str) -> Fernet | None:
    try:
        with open(path, "rb") as f:
            raw = f.read().strip()
    except FileNotFoundError:
        return None
    except OSError as e:
        logger.warning("[checkin_store] 密钥文件不可读(%s): %s", path, e)
        return None
    return _fernet_from(raw)


def _load_fernets() -> tuple[Fernet, list[Fernet], str]:
    """加载 (主 Fernet, 解密环, 主密钥来源)。

    主密钥顺序:``CHECKIN_FERNET_KEY`` → 锚定位置密钥文件 → 生成新密钥。
    其余能读到的历史密钥只进解密环 —— 轮换/换启动目录不再一次性打哑全部账号。
    """
    legacy: list[Fernet] = []

    for part in (os.environ.get(_LEGACY_ENV) or "").split(","):
        part = part.strip()
        if not part:
            continue
        f = _fernet_from(part)
        if f is not None:
            legacy.append(f)

    file_primary: Fernet | None = None
    for path in _candidate_key_files():
        f = _read_fernet_file(path)
        if f is None:
            continue
        if file_primary is None:
            file_primary = f
        elif not _fernet_same(f, file_primary):
            legacy.append(f)
            logger.warning(
                "[checkin_store] 发现第二把历史 Fernet 密钥 %s,已加入解密环(不用于加密)。"
                "两处并存说明本机曾换过启动目录 —— 建议只保留 %s。",
                path, _KEY_FILE,
            )

    db_key_texts = _load_db_key_backups()
    db_fernets: list[Fernet] = []
    for text in db_key_texts:
        f = _fernet_from(text)
        if f is not None:
            db_fernets.append(f)
    db_primary: Fernet | None = db_fernets[0] if db_fernets else None

    env_val = os.environ.get(_KEY_ENV, "").strip()
    env_fernet = _fernet_from(env_val) if env_val else None
    if env_fernet is not None:
        primary, source = env_fernet, f"env {_KEY_ENV}"
        if file_primary is not None and not _fernet_same(file_primary, env_fernet):
            legacy.append(file_primary)
    elif file_primary is not None:
        primary, source = file_primary, _KEY_FILE
    elif db_primary is not None:
        # 换机/丢文件/换启动目录时从云端托管恢复同一把主密钥,不再静默生成新钥作废历史密文。
        primary, source = db_primary, "db-backup"
        try:
            os.makedirs(os.path.dirname(_KEY_FILE), exist_ok=True)
            with open(_KEY_FILE, "wb") as fh:
                fh.write((_FERNET_KEY_TEXTS.get(id(db_primary)) or "").encode("ascii"))
            logger.warning(
                "[checkin_store] %s 未设置且本地无密钥文件,已从云端密钥托管恢复主密钥 %s。",
                _KEY_ENV,
                _KEY_FILE,
            )
        except OSError as e:
            logger.warning(
                "[checkin_store] 云端托管主密钥已载入,但写回本地密钥文件失败(%s);本进程仍可正常解密。",
                e,
            )
    else:
        key = Fernet.generate_key()
        primary, source = _register_fernet(Fernet(key), key), "generated"
        try:
            os.makedirs(os.path.dirname(_KEY_FILE), exist_ok=True)
            with open(_KEY_FILE, "wb") as fh:
                fh.write(key)
            logger.warning(
                "[checkin_store] %s 未设置且无历史密钥文件,已生成新的持久化密钥 %s。"
                "注意:此前用别的密钥加密的密文将无法解密(需重新录入 JWT)。",
                _KEY_ENV, _KEY_FILE,
            )
        except OSError as e:
            logger.warning(
                "[checkin_store] 密钥文件不可写(%s),使用进程内临时密钥(重启 = 历史密文解不开)",
                e,
            )

    for f in db_fernets:
        if not _fernet_same(f, primary):
            legacy.append(f)

    ring: list[Fernet] = []
    for f in legacy:
        if not _fernet_same(f, primary) and all(
            not _fernet_same(f, g) for g in ring
        ):
            ring.append(f)
    # 云端密钥托管:把当前主密钥与解密环里的历史密钥加密后写入数据库。这样换机/
    # 丢密钥文件/换启动目录后,也能用同源的 CREDENTIALS_ENCRYPTION_KEY 解出同一把钥,
    # 不会再次出现"启动时静默生成新钥、全部历史密文作废"的事故(2026-12-17 实事故)。
    for f in [primary, *ring]:
        text = _FERNET_KEY_TEXTS.get(id(f))
        if text:
            _store_db_key_backup(text)
    return primary, ring, source


def _load_fernet() -> Fernet:
    """加载主 Fernet 密钥(env 优先,否则锚定位置的密钥文件,首次生成并持久化)。"""
    global _fernet, _legacy_fernets, _fernet_source
    if _fernet is not None:
        return _fernet
    _fernet, _legacy_fernets, _fernet_source = _load_fernets()
    logger.info(
        "[checkin_store] 主密钥来源=%s 解密环=%d 把", _fernet_source, len(_legacy_fernets)
    )
    return _fernet


def fernet_key_source() -> str:
    """主密钥来源描述(排障用)。"""
    _load_fernet()
    return _fernet_source


def fernet_key_ring_size() -> int:
    """解密环里旧密钥的把数。"""
    _load_fernet()
    return len(_legacy_fernets)


def _encrypt_jwt(jwt: str) -> bytes:
    return _load_fernet().encrypt(jwt.encode("utf-8"))


def _decrypt_jwt_detail(blob: bytes) -> tuple[str, int]:
    """解密 JWT 密文并返回 (明文, 命中的密钥序号)。

    序号 0 = 主密钥;>0 = 解密环里的旧密钥。调用方据此决定是否要用主密钥
    重写该行(重加密迁移),而不是只打一条 warning 让旧密文永久留着。
    """
    primary = _load_fernet()
    for idx, f in enumerate([primary, *_legacy_fernets]):
        try:
            text = f.decrypt(bytes(blob)).decode("utf-8")
        except InvalidToken:
            continue
        except Exception as e:  # noqa: BLE001 —— 格式坏(非 Fernet token)也算解不开
            logger.warning("[checkin_store] JWT 密文格式异常: %s", e)
            continue
        if idx > 0:
            logger.warning(
                "[checkin_store] 该 JWT 由解密环第 %d 把旧密钥解开(主密钥不匹配),"
                "建议尽快用主密钥重写该行。",
                idx,
            )
        return text, idx
    raise ValueError("JWT 密文解密失败(密钥不匹配或密文损坏)")


def _decrypt_jwt(blob: bytes) -> str:
    """解密 JWT 密文;主密钥不行时依次试解密环,全失败才抛。"""
    return _decrypt_jwt_detail(blob)[0]


def _jwt_ciphertext_unreadable(blob: Any) -> bool:
    """既有行带有密文但当前主密钥+解密环都解不开。无密文(测试替身/残缺数据)按不拦。"""
    if not blob:
        return False
    try:
        _decrypt_jwt_detail(bytes(blob))
        return False
    except Exception:  # noqa: BLE001 — 任何解密失败都视为该行凭证已死
        return True


async def reencrypt_legacy_jwts(*, dry_run: bool = True) -> dict[str, int]:
    """把解密环旧密钥解开的 checkin_accounts.jwt_enc 重写为主密钥密文。

    只处理能解开且命中旧密钥的行;坏密文只计数不修改(留给用户重录)。
    默认 dry_run=True,生产迁移必须显式传 dry_run=False。
    """
    pool = await get_shared_pool()
    stats = {"total": 0, "primary": 0, "rewritten": 0, "undecryptable": 0}
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT id, jwt_enc FROM checkin_accounts ORDER BY id")
        for row in rows:
            stats["total"] += 1
            try:
                plain, key_index = _decrypt_jwt_detail(row["jwt_enc"])
            except Exception:  # noqa: BLE001 - 单行坏密文不阻断整批迁移
                stats["undecryptable"] += 1
                continue
            if key_index == 0:
                stats["primary"] += 1
                continue
            if dry_run:
                stats["rewritten"] += 1
                continue
            await conn.execute(
                "UPDATE checkin_accounts SET jwt_enc = $2, updated_at = now() WHERE id = $1",
                row["id"],
                _encrypt_jwt(plain),
            )
            stats["rewritten"] += 1
    return stats


# ---------------------------------------------------------------------------
# Qoder 凭证唯一真源(2026-10-23 统一):直接读写 ai_relay_account_pool
#
# 背景:同一 Qoder 账号此前在 checkin_accounts(Fernet)与 ai_relay_account_pool
# (AES-256-GCM,API 侧 crypto.ts)各存一份凭证,两边各自刷新 refresh_token 会因
# 轮转而分叉,致签到拿到过期票恒 401。现统一为:**relay 池是唯一真源 + 唯一
# refresh 写点**;签到侧每次签到前从 relay 拉最新票、刷新后回写 relay。
# 密钥 CREDENTIALS_ENCRYPTION_KEY 两侧同源(实测同 sha256),故 Python 可直接用
# AES-256-GCM 解开 API 侧密文;密文格式对齐 crypto.ts encryptField:
# JSON.stringify({iv,ciphertext,tag}) 三字段均 base64,明文 = JSON.stringify(token)。
# ---------------------------------------------------------------------------


def _relay_aes_key() -> bytes:
    k = os.environ.get("CREDENTIALS_ENCRYPTION_KEY", "").strip()
    if len(k) < 32:
        raise RuntimeError("CREDENTIALS_ENCRYPTION_KEY 缺失或不足 32 字符,无法读写 relay 凭证")
    return k[:32].encode("utf-8")


def _relay_encrypt(plain: str) -> str:
    iv = os.urandom(12)
    out = AESGCM(_relay_aes_key()).encrypt(iv, json.dumps(plain).encode("utf-8"), None)
    ct, tag = out[:-16], out[-16:]
    return json.dumps(
        {
            "iv": base64.b64encode(iv).decode("ascii"),
            "ciphertext": base64.b64encode(ct).decode("ascii"),
            "tag": base64.b64encode(tag).decode("ascii"),
        }
    )


def _relay_decrypt(stored: str) -> str:
    p = json.loads(stored)
    iv = base64.b64decode(p["iv"])
    ct = base64.b64decode(p["ciphertext"])
    tag = base64.b64decode(p["tag"])
    keys = credential_aes_keys(os.environ.get("CREDENTIALS_ENCRYPTION_KEY", ""))
    if not keys:
        _relay_aes_key()  # 没配主钥:沿用既有 RuntimeError 文案
    raw = None
    last_err: Exception | None = None
    for key in keys:
        try:
            raw = AESGCM(key).decrypt(iv, ct + tag, None).decode("utf-8")
            break
        except Exception as e:  # noqa: BLE001 —— 试下一把历史钥
            last_err = e
    if raw is None:
        raise last_err if last_err else RuntimeError("relay 凭证解密失败")
    try:
        val = json.loads(raw)  # 裸字符串 token:json.loads('"dt-..."') -> 'dt-...'
        return val if isinstance(val, str) else str(val)
    except Exception:
        return raw


def _uuid_shaped(value: Any) -> str | None:
    """值是 uuid 形态则返回去空白后的字符串,否则 None(只判形态,不抛异常)。"""
    if not isinstance(value, str):
        return None
    v = value.strip()
    if not v:
        return None
    try:
        uuid.UUID(v)
    except (ValueError, AttributeError, TypeError):
        return None
    return v


def _qoder_row_target(
    uid: str,
    pool_account_id: Any,
    owner_user_id: Any,
) -> tuple[str, list[Any], str] | None:
    """Qoder 凭证读写行的收窄判据(纯判据,零 IO)。

    同 uid 双行纪律(与 apps/api/scripts/relay-qoder-session-sync.ts 头注同源):
    ai_relay_account_pool 允许同一 (provider, uid) 并存两行 —— 运营池一行
    (owner_user_id IS NULL)+ 某用户个人池一行。按 uid 通配会写穿同 uid 的
    他人副本,读写都必须收窄到"它真正所属的那一行"。归属语义不在此层新立
    规矩,直接取号池侧列值(packages/database/src/schema/ai-relay.ts:
    ownerUserId NULL=运营池 / 非 NULL=个人池)。

    返回 (WHERE 子句, 绑定参数, 档位短名);None = 归属判不出,调用方**必须拒写**
    (失效方向 = 少写 + 点名,§0.3/§0.10),绝不回落 uid 通配。档位:
    ① primary-key — pool_account_id 为 uuid 形态,主键 id + uid 双锚(防错位写);
    ② owner-personal / owner-ops — 无主键可用但 owner 可归一(uuid=个人池行,
       POOL_SYNC_OWNER=运营池行 NULL);
    ③ None — 两者皆拿不到(含 dev-anonymous 等非归属形态)。
    """
    conds = ["provider_code = 'qoder'", "uid = $1"]
    params: list[Any] = [uid]
    pk = _uuid_shaped(pool_account_id)
    if pk is not None:
        params.append(pk)
        conds.append(f"id = ${len(params)}")
        return (" AND ".join(conds), params, "primary-key")
    owner = _uuid_shaped(owner_user_id)
    if owner is not None:
        params.append(owner)
        conds.append(f"owner_user_id = ${len(params)}")
        return (" AND ".join(conds), params, "owner-personal")
    if isinstance(owner_user_id, str) and owner_user_id.strip() == POOL_SYNC_OWNER:
        conds.append("owner_user_id IS NULL")
        return (" AND ".join(conds), params, "owner-ops")
    return None


async def load_qoder_cred(
    uid: str,
    *,
    pool_account_id: Any = None,
    owner_user_id: Any = None,
) -> dict[str, Any] | None:
    """按归属从 relay 池取 Qoder 活凭证(解密)。无行/解密失败 → None(调用方回退旧路径)。

    同 uid 双行纪律:拿到收窄锚(pool_account_id/owner)时只读所属那一行;
    两者都拿不到时维持旧的"该 uid 最新一行"兜底(读面单行、无写穿风险),
    并在返回值 pool_row_path 字段如实回显走了哪一档("uid-latest" 即未收窄)。

    返回 {token, refresh_token, expires_at(epoch 秒|None), cosy(dict), machine_id,
    pool_row_path}。
    """
    if not uid:
        return None
    target = _qoder_row_target(uid, pool_account_id, owner_user_id)
    if target is None:
        where_sql, addr_params, path = "provider_code = 'qoder' AND uid = $1", [uid], "uid-latest"
    else:
        where_sql, addr_params, path = target
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            f"""
            SELECT token_enc, refresh_token_enc, token_expires_at, machine_id, extra_metadata
            FROM ai_relay_account_pool
            WHERE {where_sql}
            ORDER BY updated_at DESC
            LIMIT 1
            """,
            *addr_params,
        )
    if row is None:
        return None
    try:
        token = _relay_decrypt(row["token_enc"])
        refresh = _relay_decrypt(row["refresh_token_enc"]) if row["refresh_token_enc"] else None
    except Exception as e:  # noqa: BLE001 — 解不开让调用方回退,不炸签到
        logger.warning("[checkin_store] relay qoder 凭证解密失败 uid=%s: %s", uid, e)
        return None
    exp = row["token_expires_at"]
    extra = row["extra_metadata"]
    if isinstance(extra, str):
        try:
            extra = json.loads(extra)
        except ValueError:
            extra = {}
    cosy = (extra or {}).get("cosy") if isinstance(extra, dict) else None
    return {
        "token": token,
        "refresh_token": refresh,
        "expires_at": int(exp.timestamp()) if isinstance(exp, datetime) else None,
        "cosy": cosy if isinstance(cosy, dict) else {},
        "machine_id": row["machine_id"],
        "pool_row_path": path,
    }


async def load_pool_token(
    provider_code: str,
    uid: str,
    *,
    pool_account_id: Any = None,
) -> dict[str, Any] | None:
    """按 (provider, uid) 取号池活凭证(解密),供签到前「池优先」覆盖本地旧票。

    号池是凭证权威(各端刷新都回流这里),checkin 侧的 jwt 可能停在几天前的旧票:
    实测 2026-12-08 trae 18729898554 本地 JWT 12-02 已过期、池内票 12-21 才过期,
    workbuddy ok502319984 本地 401、池票 2027-09 有效 —— 所谓「死号」很多时候
    只是两边票不同步。收窄:有 pool_account_id 时只读那一行;解密失败/无行返回
    None,由调用方回退本地票(不阻断签到)。

    返回 {token, refresh_token, expires_at(epoch 秒|None), cookies, secrets,
    pool_account_id}。
    """
    if not provider_code or not uid:
        return None
    where = "provider_code = $1 AND uid = $2"
    params: list[Any] = [provider_code, uid]
    if pool_account_id:
        where += " AND id::text = $3"
        params.append(str(pool_account_id))
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            f"""
            SELECT id, token_enc, refresh_token_enc, cookies_enc, secrets_enc,
                   token_expires_at
            FROM ai_relay_account_pool
            WHERE {where}
            ORDER BY updated_at DESC
            LIMIT 1
            """,
            *params,
        )
    if row is None:
        return None
    try:
        token = _relay_decrypt(row["token_enc"])
        refresh = _relay_decrypt(row["refresh_token_enc"]) if row["refresh_token_enc"] else None
        cookies = _relay_decrypt(row["cookies_enc"]) if row["cookies_enc"] else None
        secrets = _relay_decrypt(row["secrets_enc"]) if row["secrets_enc"] else None
    except Exception as e:  # noqa: BLE001 — 解不开让调用方回退本地,不炸签到
        logger.warning("[checkin_store] relay 凭证解密失败 %s uid=%s: %s", provider_code, uid, e)
        return None
    exp = row["token_expires_at"]
    return {
        "token": token,
        "refresh_token": refresh,
        "expires_at": int(exp.timestamp()) if isinstance(exp, datetime) else None,
        "cookies": cookies,
        "secrets": secrets,
        "pool_account_id": str(row["id"]),
    }


async def save_qoder_cred(
    uid: str,
    token: str,
    refresh_token: str | None,
    expires_at_epoch: int | None = None,
    *,
    pool_account_id: Any = None,
    owner_user_id: Any = None,
) -> dict[str, Any]:
    """把最新 Qoder 票回写 relay 池(唯一写点)。AES-256-GCM 加密,与 API 侧互通。

    同 uid 双行纪律(2026-11-08 收口):写必须经 `_qoder_row_target` 收窄到凭
    所属的那一行,绝不按 uid 通配写穿同 uid 的他人副本(运营池行/个人池行并存
    时旧实现会把新票同时写进两行,把两个持有者当成一枚号)。失效方向 = 少写 +
    点名:
    - 档位③(主键与归属都判不出)⇒ 一条都不写,logger.warning 点名并返回
      status="undetermined";
    - 档位①②但落库确认命中 0 行(行已删/锚点漂移)⇒ status="miss" 点名,
      **不得**再按 uid 通配补写;
    - 正常 ⇒ status="applied",writtenIds 为 `UPDATE ... RETURNING id` 回库
      确认的真实落集(请求侧条数不当 affected)。
    返回 {status, path, writtenIds, reason},path 如实回显走了哪一档。
    """
    if not uid or not token:
        return {
            "status": "skipped",
            "path": None,
            "writtenIds": [],
            "reason": "uid/token 为空,无可回写",
        }
    target = _qoder_row_target(uid, pool_account_id, owner_user_id)
    if target is None:
        logger.warning(
            "[checkin_store] qoder 凭证回写未判定:uid=%s pool_account_id=%r owner_user_id=%r "
            "主键与归属均判不出,拒绝按 uid 通配写(不写任何人)",
            uid,
            pool_account_id,
            owner_user_id,
        )
        return {
            "status": "undetermined",
            "path": None,
            "writtenIds": [],
            "reason": "主键与归属均判不出,拒绝 uid 通配写",
        }
    where_sql, addr_params, path = target
    n = len(addr_params)
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            f"""
            UPDATE ai_relay_account_pool
            SET token_enc = ${n + 1},
                refresh_token_enc = COALESCE(${n + 2}, refresh_token_enc),
                token_expires_at = COALESCE(${n + 3}, token_expires_at),
                last_refresh_at = now(),
                updated_at = now()
            WHERE {where_sql}
            RETURNING id
            """,
            *addr_params,
            _relay_encrypt(token),
            _relay_encrypt(refresh_token) if refresh_token else None,
            datetime.fromtimestamp(expires_at_epoch, UTC) if expires_at_epoch else None,
        )
    written = [str(r["id"]) for r in rows]
    if not written:
        logger.warning(
            "[checkin_store] qoder 凭证回写命中 0 行(path=%s uid=%s 锚点=%r),不回退通配补写",
            path,
            uid,
            addr_params[1] if len(addr_params) > 1 else None,
        )
        return {"status": "miss", "path": path, "writtenIds": [], "reason": "回写命中 0 行"}
    if len(written) > 1:
        # 两枚部分唯一约束下主键/owner 档结构上不可能命中多行;真出现就是表
        # 约束被绕过,如实点名,不假装只写了一行。
        logger.error(
            "[checkin_store] qoder 凭证回写命中 %d 行(path=%s uid=%s),超出唯一约束预期: %s",
            len(written),
            path,
            uid,
            written,
        )
    return {"status": "applied", "path": path, "writtenIds": written, "reason": None}


def reset_fernet_cache() -> None:
    """清空密钥缓存(测试注入用;生产勿调)。"""
    global _fernet, _legacy_fernets, _fernet_source
    _fernet = None
    _legacy_fernets = []
    _fernet_source = ""


def set_fernet_for_testing(key: bytes) -> None:
    """测试注入固定 Fernet key(同时清空解密环,避免真实旧密钥干扰断言)。"""
    global _fernet, _legacy_fernets, _fernet_source
    _fernet = Fernet(key)
    _legacy_fernets = []
    _fernet_source = "injected"


def generate_fernet_key_b64() -> str:
    """生成一个新 Fernet key(base64 字符串),供运维初始化 CHECKIN_FERNET_KEY 用。"""
    return base64.urlsafe_b64encode(secrets.token_bytes(32)).decode("ascii")


# ---------------------------------------------------------------------------
# 账号真实身份(去重键,2026-10-17 立)
# ---------------------------------------------------------------------------


def _pool_cred_version_of(device_map: Any) -> int | None:
    """取 device_map.pool_cred_version(O64 号池同步账号的凭证版本)。

    asyncpg 的 jsonb 回传可能是 dict 或 str;坏值/缺失/布尔一律 None ——
    None 语义 = "非版本化账号",调用方据此跳过版本比较(存量行为零变化)。
    """
    dm = device_map
    if isinstance(dm, str):
        try:
            dm = json.loads(dm or "{}")
        except (json.JSONDecodeError, ValueError):
            return None
    if not isinstance(dm, dict):
        return None
    raw = dm.get("pool_cred_version")
    if isinstance(raw, bool) or not isinstance(raw, int):
        return None
    return raw


def derive_account_identity(
    platform: str, jwt: str, device_map: dict[str, Any] | None
) -> str | None:
    """按平台解析账号真实身份 uid(去重键);解析不出返回 None(退回名字约束)。

    - pool_uid(O64 号池↔签到同步):device_map.pool_uid 第一优先 —— 号池侧 uid 是
      平台身份唯一权威(各平台 JWT 解析规则在号池/签到两侧不可能永远一致,对不上
      就是"同号两行各签各的");仅同步来的账号带此键,存量用户账号行为零变化;
    - trae:JWT payload data.id / auth_id / sub(extract_user_id);
    - qoder:token 是 JWT 时取 sub 等,opaque 时退 device_map.uid(桌面捕获落库);
    - workbuddy:JWT sub 等,网页 Cookie 模式退 device_map.uid;
    - minimax:token 是 opaque(mmoat_),uid 只在 device_map。

    纯函数无 IO,可直接单测。跨平台同名是正常形态(同一手机号在 TRAE/Qoder
    各有一个账号),身份键必含 platform,绝不跨平台合并。
    """
    dm = device_map if isinstance(device_map, dict) else {}
    pool_uid = dm.get("pool_uid")
    if isinstance(pool_uid, str) and pool_uid.strip():
        return pool_uid.strip()
    if platform == "qoder":
        return qoder_extract_uid(jwt) or qoder_device_map_uid(dm)
    if platform == "workbuddy":
        return workbuddy_extract_uid(jwt) or workbuddy_device_map_uid(dm)
    if platform == "minimax":
        return minimax_device_map_uid(dm)
    return extract_user_id(jwt)


# ---------------------------------------------------------------------------
# 账号 CRUD
# ---------------------------------------------------------------------------


async def clear_open_cooldowns_conn(conn: asyncpg.Connection, account_id: int) -> str:
    """把该账号**未到期**的冷却记录置回 NULL,返回 asyncpg 状态串(如 'UPDATE 2')。

    冷却不单独建表(见 get_active_cooldowns:取 max(cooldown_until) > now()),所以
    "解冷却"的正解就是清这一列 —— 历史行、ok、credits 一个都不动。
    立因:SessionDead 落的是 `_PERMANENT_COOLDOWN_DAYS=3650`,而冷却按**账号**算、
    不看凭证 ⇒ 号池把好票换进来以后,这枚号仍被十年前那次死会话拦在签到窗口外,
    全仓零解冷却出口,等于永久判死(2026-10-23 dev 实测 cooldown_until=2036-10-20)。
    """
    status: str = await conn.execute(
        """
        UPDATE checkin_records
        SET cooldown_until = NULL
        WHERE account_id = $1 AND cooldown_until > now()
        """,
        account_id,
    )
    return status


def pool_conflict_alias(name: str, identity_key: str) -> str | None:
    """号池同步账号撞 (owner,name) 唯一约束时的确定性别名。

    取 identity_key 尾 8 位:同一真实账号每次重推得到同一个名字 ⇒ 幂等;
    取不到身份键时返回 None(调用方按旧语义抛「账号名已存在」)。
    """
    tail = identity_key.strip()[-8:]
    if not tail:
        return None
    return f"{name} · {tail}"


_FULL_PHONE_RE = re.compile(r"^1[3-9]\d{9}$")
_MASK_PHONE_RE = re.compile(r"^1\d{2}\*{2,8}(\d{2,4})$")


def _is_full_phone(value: str) -> bool:
    return bool(_FULL_PHONE_RE.match((value or "").strip()))


def _is_masked_phone(value: str) -> bool:
    return bool(_MASK_PHONE_RE.match((value or "").strip()))


def _phone_mask_matches(full: str, mask: str) -> bool:
    """全号是否归位同一掩码(前3后2~4 都吻合);防止张冠李戴改错名。"""
    m = _MASK_PHONE_RE.match((mask or "").strip())
    phone = (full or "").strip()
    if not m or not _FULL_PHONE_RE.match(phone):
        return False
    return phone.startswith(mask.strip()[:3]) and phone.endswith(m.group(1))


def _trae_isolated_device(uid: str) -> dict[str, Any]:
    """为 Trae 号生成**按 uid 确定性**的独立签到设备指纹。

    Trae 的每日领取是设备维度幂等:同一 device_id 下只有一个号能真领,其余号
    会拿到「当前设备今日已经签到」的假成功。号池推送的 pool_device_id 是导入时
    客户端指纹,多个号经常共用同一台机器 ⇒ 不能直接拿来做签到设备。这里按 uid
    派生 15 位数字 device_id 与 64 位 session_id,同 uid 跨进程稳定、不同 uid 必异。
    `rotated=True` 让 checkin_engine.get_device_for 不再回拉 pool_device_id。
    """
    digest = hashlib.sha256(f"trae-iso:{uid}".encode()).digest()
    device_id = str(
        int.from_bytes(digest[:8], "big") % 900_000_000_000_000 + 100_000_000_000_000
    )
    return {
        "device_id": device_id,
        "session_id": hashlib.sha256(f"trae-session:{uid}".encode()).hexdigest(),
        "gen": 2,
        "rotated": True,
        "created": datetime.now(UTC).isoformat(timespec="seconds"),
        "market_user_id": uid,
    }


async def create_account(
    owner_user_id: str,
    name: str,
    jwt: str,
    device_map: dict[str, Any],
    account_group: str = "",
    platform: str = "trae",
    adopt_pool_owner: bool = False,
) -> dict[str, Any]:
    """录入账号(jwt 加密落库)。

    去重(2026-10-17 李总报障「名不一样但实际是一个号」):同一真实账号
    (owner + platform + 身份 uid,见 derive_account_identity)重复录入时
    **合并刷新既有行** —— 凭证与设备态以本次为准,不建新行;展示名仅在
    既有名为 UUID 编码形态且本次派生出更好名时才换(尊重用户手动改名)。

    号池归属迁移(adopt_pool_owner=True,2026-11-11 立):同一真实账号从运营池
    (系统 owner)迁入个人池时,既有 `account_group='pool'` 行**改归属收养**,
    绝不另建一行 —— 否则同平台同身份会出现「system:relay-pool 一条 + 新 owner
    一条」两只号各签各的(生产实测 9 对)。跨平台同号仍各自独立(身份键含 platform)。

    身份派生不出的账号退回旧语义:同名已存在时抛 ValueError(23505 → 409)。
    """
    pool = await get_shared_pool()
    jwt_enc = _encrypt_jwt(jwt)
    incoming_name = name
    derived = extract_display_name(jwt, device_map)
    if derived:
        name = derived
    elif uuid_shaped_name(name):
        # 派不出且传入的是 UUID 编码名 ⇒ 留待列表自愈(用户仍可行内改名)
        logger.info("[checkin_store] 录入名 %s 为 UUID 形态且派不出展示名,保持原名", name)
    # 号池名已是全号、派生名只是掩码 ⇒ 全号优先(2026-11-17:上游豆包只回掩码,
    # 号池侧用已知全号归位后,签到副本必须跟着升级成全号,否则对账/展示两套名)。
    if _is_full_phone(incoming_name) and _is_masked_phone(name):
        name = incoming_name
    identity_key = derive_account_identity(platform, jwt, device_map) or ""
    async with pool.acquire() as conn:
        if identity_key:
            existing = await conn.fetchrow(
                """
                SELECT id, name, device_map, enabled, account_group, platform, jwt_enc,
                       created_at, updated_at
                FROM checkin_accounts
                WHERE owner_user_id = $1 AND platform = $2 AND identity_key = $3
                """,
                owner_user_id,
                platform,
                identity_key,
            )
            if existing is None and adopt_pool_owner and owner_user_id != POOL_SYNC_OWNER:
                # 归属迁移收养:同平台同身份的 pool 同步行(系统 owner)直接改归属,
                # 不新建行 —— 防止运营池→个人池迁移后同号两只各签各的。
                adopted = await conn.fetchrow(
                    """
                    SELECT id, owner_user_id, name, device_map, enabled, account_group, platform, jwt_enc,
                           created_at, updated_at
                    FROM checkin_accounts
                    WHERE platform = $1 AND identity_key = $2
                      AND owner_user_id = $3 AND account_group = 'pool'
                    ORDER BY id ASC
                    LIMIT 1
                    """,
                    platform,
                    identity_key,
                    POOL_SYNC_OWNER,
                )
                if adopted is not None:
                    try:
                        await conn.execute(
                            "UPDATE checkin_accounts SET owner_user_id = $1, updated_at = now() WHERE id = $2",
                            owner_user_id,
                            adopted["id"],
                        )
                    except Exception as e:
                        # 目标归属已有同名账号 ⇒ 用确定性别名迁过去(仍是一条,不克隆)
                        if getattr(e, "sqlstate", None) != "23505" and "duplicate key" not in str(e).lower():
                            raise
                        alias = pool_conflict_alias(str(adopted["name"]), identity_key)
                        if alias is None:
                            raise
                        await conn.execute(
                            "UPDATE checkin_accounts SET owner_user_id = $1, name = $3, updated_at = now()"
                            " WHERE id = $2",
                            owner_user_id,
                            adopted["id"],
                            alias,
                        )
                    existing = dict(adopted)
                    existing["owner_user_id"] = owner_user_id
                    logger.info(
                        "[checkin_store] 号池归属迁移收养既有行 id=%s platform=%s identity=%s",
                        adopted["id"],
                        platform,
                        identity_key,
                    )
            if existing is not None:
                # 设备态合并(2026-12-08):号池每次换票都会整包重推 device_map,
                # 而号池侧只有扁平 pool_device_id,没有 per-uid 的设备记录。若整包覆盖,
                # Trae 等按「每号独立设备」隔离过的指纹会被打回共享设备,下一次签到
                # 又变成「当前设备今日已签到」的假成功。这里保留既有 per-uid 设备记录,
                # 只让本次推送的扁平字段覆盖同名顶层键;推送若自带同 uid 记录则仍以新值为准。
                existing_dm = existing["device_map"]
                if isinstance(existing_dm, str):
                    try:
                        existing_dm = json.loads(existing_dm)
                    except Exception:  # noqa: BLE001 - 坏 JSON 不应阻断换票同步
                        existing_dm = {}
                merged_dm = {**(existing_dm or {}), **device_map}
                if platform == "trae":
                    uid = str(
                        merged_dm.get("uid") or merged_dm.get("pool_uid") or ""
                    ).strip()
                    if uid and uid not in merged_dm and merged_dm.get("pool_device_id"):
                        merged_dm[uid] = _trae_isolated_device(uid)
                merged_device_map_json = json.dumps(merged_dm, ensure_ascii=False)
                # O64 号池同步账号:pool_cred_version 防降级 —— 本地版本 ≥ 推送版本时
                # 原地返回不更新(幂等重推;旧凭证永不覆盖新凭证,设计 §3 D1)。
                # 任一侧无版本号(存量用户账号/手工录入)不走此档,行为零变化。
                incoming_ver = _pool_cred_version_of(device_map)
                existing_ver = _pool_cred_version_of(existing["device_map"])
                # 既有密文已经解不开(旧主密钥丢失/换钥未带解密环)时,版本号再高也只是
                # 死记录的残迹:此时允许号池以任意版本重推覆盖,否则这行永远卡在防降级
                # 分支里无法自愈(2026-12-23 生产事故:旧钥遗失后号池重推被版本挡回)。
                existing_credential_dead = _jwt_ciphertext_unreadable(existing.get("jwt_enc"))
                if (
                    incoming_ver is not None
                    and existing_ver is not None
                    and incoming_ver <= existing_ver
                    and not existing_credential_dead
                ):
                    # 停用行是刻意冻结的历史行,号池每 5 分钟重推同版本时只记 debug,
                    # 避免把「设计内的幂等跳过」刷成 info 噪音(id=20 实测每 5 分钟一条)。
                    log = logger.info if existing["enabled"] else logger.debug
                    log(
                        "[checkin_store] pool 同步版本不前进,跳过凭证更新 id=%s platform=%s ver=%s(<=%s)",
                        existing["id"],
                        platform,
                        incoming_ver,
                        existing_ver,
                    )
                    return _account_row(existing)
                if existing_credential_dead and incoming_ver is not None and existing_ver is not None:
                    logger.info(
                        "[checkin_store] 既有凭证密文不可解,忽略防降级版本号接受号池重推 id=%s platform=%s ver=%s<=%s",
                        existing["id"],
                        platform,
                        incoming_ver,
                        existing_ver,
                    )
                # 同一真实账号 ⇒ 刷新凭证合并,绝不重复建行
                new_name = existing["name"]
                if derived and uuid_shaped_name(new_name):
                    new_name = derived
                elif _is_full_phone(name) and _is_masked_phone(str(new_name)) and _phone_mask_matches(name, str(new_name)):
                    # 掩码 → 全号升级(同号前3后2吻合才改;昵称/手动改名仍尊重,不覆盖)
                    new_name = name
                try:
                    row = await conn.fetchrow(
                        """
                        UPDATE checkin_accounts
                        SET jwt_enc = $3, device_map = $4::jsonb, name = $5, updated_at = now()
                        WHERE id = $1 AND owner_user_id = $2
                        RETURNING id, owner_user_id, name, device_map, enabled, account_group, platform,
                                  created_at, updated_at
                        """,
                        existing["id"],
                        owner_user_id,
                        jwt_enc,
                        merged_device_map_json,
                        new_name,
                    )
                except Exception as e:
                    # 名字换新撞 (owner_user_id, name) 唯一约束 ⇒ 保旧名重试。
                    # 2026-11-17:掩码→全号升级时若同 owner 别的平台已占用裸全号
                    # (实测 qoder=15754320340),不能回退成掩码 —— 改落确定性别名
                    # 「全号 · 身份尾8」,保证展示仍是手机号优先且幂等。
                    if getattr(e, "sqlstate", None) != "23505" and "duplicate key" not in str(e).lower():
                        raise
                    if new_name != existing["name"]:
                        alias = pool_conflict_alias(new_name, identity_key)
                        if alias is not None:
                            try:
                                row = await conn.fetchrow(
                                    """
                                    UPDATE checkin_accounts
                                    SET jwt_enc = $3, device_map = $4::jsonb, name = $5, updated_at = now()
                                    WHERE id = $1 AND owner_user_id = $2
                                    RETURNING id, owner_user_id, name, device_map, enabled, account_group, platform,
                                              created_at, updated_at
                                    """,
                                    existing["id"],
                                    owner_user_id,
                                    jwt_enc,
                                    merged_device_map_json,
                                    alias,
                                )
                                logger.info(
                                    "[checkin_store] 更名撞裸名,改用确定性别名 id=%s name=%s alias=%s",
                                    existing["id"],
                                    new_name,
                                    alias,
                                )
                            except Exception as alias_err:  # noqa: BLE001 — 单条更新兜底
                                if getattr(alias_err, "sqlstate", None) != "23505" and "duplicate key" not in str(alias_err).lower():
                                    raise
                                row = None
                        else:
                            row = None
                    else:
                        row = None
                    if row is None:
                        row = await conn.fetchrow(
                            """
                            UPDATE checkin_accounts
                            SET jwt_enc = $3, device_map = $4::jsonb, updated_at = now()
                            WHERE id = $1 AND owner_user_id = $2
                            RETURNING id, owner_user_id, name, device_map, enabled, account_group, platform,
                                      created_at, updated_at
                            """,
                            existing["id"],
                            owner_user_id,
                            jwt_enc,
                            merged_device_map_json,
                        )
                logger.info(
                    "[checkin_store] 同账号重复录入,已合并刷新既有行 id=%s platform=%s identity=%s",
                    existing["id"],
                    platform,
                    identity_key,
                )
                # 号池换票即解冷却(2026-10-23 立):SessionDead 落的是 3650 天冷却,而冷却按
                # 账号算、不看凭证 ⇒ 票换好了也永远进不了签到窗口,等于永久判死(dev 实测
                # cooldown_until=2036-10-20 那枚)。只在这一支清:incoming/existing 两枚版本号
                # 齐备 = 号池同步账号且版本确实前进;用户手工录入与首次建行都不经此路。
                # 与号池侧 refreshOne 成功即解除摘除是同一条语义。
                if incoming_ver is not None and existing_ver is not None:
                    cleared = await clear_open_cooldowns_conn(conn, existing["id"])
                    logger.info(
                        "[checkin_store] 号池换票解除未到期冷却 id=%s ver=%s→%s %s",
                        existing["id"],
                        existing_ver,
                        incoming_ver,
                        cleared,
                    )
                return _account_row(row)
        if platform == "trae":
            uid = str(device_map.get("uid") or device_map.get("pool_uid") or "").strip()
            if uid and uid not in device_map and device_map.get("pool_device_id"):
                device_map[uid] = _trae_isolated_device(uid)
        try:
            row = await conn.fetchrow(
                """
                INSERT INTO checkin_accounts
                    (owner_user_id, name, jwt_enc, device_map, enabled, account_group, platform, identity_key)
                VALUES ($1, $2, $3, $4::jsonb, true, $5, $6, $7)
                RETURNING id, owner_user_id, name, device_map, enabled, account_group, platform,
                          created_at, updated_at
                """,
                owner_user_id,
                name,
                jwt_enc,
                json.dumps(device_map, ensure_ascii=False),
                account_group,
                platform,
                identity_key,
            )
        except Exception as e:
            # asyncpg 唯一约束冲突 → 23505(名字约束;身份键冲突在上面已合并,走不到这)
            if getattr(e, "sqlstate", None) != "23505" and "duplicate key" not in str(e).lower():
                raise
            # 号池同步账号与既有行(手工录入/旧同步遗留)同名时,用确定性后缀另起一行:
            # 否则每轮 pool-sync 都被 (owner,name) 唯一约束拒收,该号永远进不了签到表,
            # 而 api 侧只看到"同步失败"(2026-11-03 实测 attempts=494 的静默连败)。
            # 后缀取 identity_key 尾 8 位 ⇒ 同一真实账号重推命中同一名字,保持幂等。
            alias = pool_conflict_alias(name, identity_key) if account_group == "pool" else None
            if alias is None:
                raise ValueError(f"账号名已存在: {name}") from e
            try:
                row = await conn.fetchrow(
                    """
                    INSERT INTO checkin_accounts
                        (owner_user_id, name, jwt_enc, device_map, enabled, account_group, platform, identity_key)
                    VALUES ($1, $2, $3, $4::jsonb, true, $5, $6, $7)
                    RETURNING id, owner_user_id, name, device_map, enabled, account_group, platform,
                              created_at, updated_at
                    """,
                    owner_user_id,
                    alias,
                    jwt_enc,
                    json.dumps(device_map, ensure_ascii=False),
                    account_group,
                    platform,
                    identity_key,
                )
            except Exception as e2:
                if getattr(e2, "sqlstate", None) == "23505" or "duplicate key" in str(e2).lower():
                    raise ValueError(f"账号名已存在: {name}(含别名 {alias})") from e2
                raise
            logger.warning(
                "[checkin_store] 号池同名冲突,改用确定性别名建行 id=%s name=%s alias=%s identity=%s",
                row["id"],
                name,
                alias,
                identity_key,
            )
    return _account_row(row)


async def list_accounts(owner_user_id: str) -> list[dict[str, Any]]:
    """列出 owner 的账号(jwt 明文不出库),附最近一次签到记录摘要。

    SELECT 带 jwt_enc 仅供 _account_row 派生 jwt_exp(Phase1c 列表增强),
    响应不回吐任何 jwt / jwt_enc 字段。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT a.id, a.owner_user_id, a.name, a.account_group, a.platform, a.jwt_enc, a.device_map, a.enabled,
                   a.created_at, a.updated_at,
                   r.ok        AS last_ok,
                   r.action    AS last_action,
                   r.message   AS last_message,
                   r.credits   AS last_credits,
                   r.created_at AS last_created_at
            FROM checkin_accounts a
            LEFT JOIN LATERAL (
                SELECT ok, action, message, credits, created_at
                FROM checkin_records
                WHERE account_id = a.id
                ORDER BY created_at DESC
                LIMIT 1
            ) r ON true
            WHERE a.owner_user_id = $1
            ORDER BY a.id
            """,
            owner_user_id,
        )
    accounts = [_account_row(r) for r in rows]
    await _heal_uuid_names(owner_user_id, rows, accounts)
    return accounts


async def _heal_uuid_names(
    owner_user_id: str, rows: list[Mapping[str, Any]], accounts: list[dict[str, Any]]
) -> None:
    """存量自愈(2026-10-16 李总报障「名称还是一对编码」)。

    旧捕获把 UUID 编码存进了 name(手机优先定档 645789cdbed 之前的存量),
    这些账号不会重新捕获 ⇒ 名字永远不会自己变好。列表加载时对 UUID 形态的
    name 按 手机>邮箱>账户名>用户名 重取名并落库:
    - 数据源:账号 jwt 明文(各平台 token 均为标准 JWT,TRAE/Qoder/WorkBuddy 桌面/
      MiniMax 的 payload claims 可解析)+ device_map.nickname 兜底(网页 Cookie 模式);
    - 幂等:修好不再命中(UUID 形态才触发,零常驻成本);
    - 取不到更好名时静默保持原状(不报错、不改写),用户仍可行内重命名。

    2026-10-16 加固:单账号解密失败(跨机密钥不一致遗留的坏密文)必须就地跳过 ——
    放到列表链路上抛异常会把整个 GET /accounts 打成 500、整页签到功能不可用
    (实测生产存在此形态密文)。失败只记 warning,不影响其余账号与整表返回。
    """
    for row, acc in zip(rows, accounts, strict=True):
        if not uuid_shaped_name(acc.get("name")):
            continue
        try:
            jwt = _decrypt_jwt(row["jwt_enc"]) if row.get("jwt_enc") else ""
        except Exception as e:  # noqa: BLE001 — 单账号坏密文不得打挂整表
            logger.warning(
                "[checkin_store] 账号 %s 密文不可解,跳过取名自愈(需重录凭证): %s",
                acc.get("id"),
                e,
            )
            continue
        better = extract_display_name(jwt, acc.get("device_map") or {})
        if not better or better == acc["name"]:
            continue
        try:
            if await update_account_name(acc["id"], owner_user_id, better):
                acc["name"] = better
                logger.info(
                    "[checkin_store] 账号名自愈 UUID 编码 -> 展示名 id=%s name=%s",
                    acc["id"],
                    better,
                )
                continue
        except Exception as e:  # noqa: BLE001 — 自愈是增强,不得反噬列表读取
            # 同名冲突(同一手机号在多平台各有一个账号)⇒ 退化带平台后缀,保可区分
            if getattr(e, "sqlstate", None) == "23505" or "duplicate key" in str(e).lower():
                alt = f"{better}·{_PLATFORM_LABELS.get(acc.get('platform') or 'trae', 'TRAE')}"
                try:
                    if await update_account_name(acc["id"], owner_user_id, alt):
                        acc["name"] = alt
                        logger.info(
                            "[checkin_store] 账号名自愈(同名冲突,带平台后缀) id=%s name=%s",
                            acc["id"],
                            alt,
                        )
                except Exception as e2:  # noqa: BLE001
                    logger.warning("[checkin_store] 账号 %s 取名自愈(后缀)失败: %s", acc.get("id"), e2)
            else:
                logger.warning("[checkin_store] 账号 %s 取名自愈落库失败: %s", acc.get("id"), e)


async def delete_account(account_id: int, owner_user_id: str) -> bool:
    """删除账号(records / error_counts 级联)。返回是否确实删除了行。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        # asyncpg 的 execute() 回的是**状态文本**(如 "DELETE 1"),不是行数对象;
        # 这里显式钉成 str(守门 35 :269 判 "Returning Any from function declared to
        # return bool" 的根因:asyncpg 无 py.typed ⇒ conn 是 Any ⇒ tag 是 Any ⇒
        # `Any == "…"` 整式是 Any,Bool 侧的判定就没人看守了)。声明在赋值位而不是
        # `bool(...)` 包一层:后者只是把洞盖住,前者交代了这行的真类型。
        tag: str = await conn.execute(
            "DELETE FROM checkin_accounts WHERE id = $1 AND owner_user_id = $2",
            account_id,
            owner_user_id,
        )
    return tag == "DELETE 1"


async def set_enabled(account_id: int, owner_user_id: str, enabled: bool) -> bool:
    """启用/停用账号。返回是否命中行。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        # 同 :269:asyncpg 状态文本钉成 str,Bool 判定才有人看守(守门 35 :286)。
        tag: str = await conn.execute(
            """
            UPDATE checkin_accounts
            SET enabled = $3, updated_at = now()
            WHERE id = $1 AND owner_user_id = $2
            """,
            account_id,
            owner_user_id,
            enabled,
        )
    return tag == "UPDATE 1"


async def get_account_platform(account_id: int, owner_user_id: str) -> str | None:
    """账号平台(轻量查询:不解密 jwt)。

    2026-10-12 立:PATCH /jwt 的校验按平台分流(Qoder token 是 opaque 非 JWT,
    不能走 TRAE 的 extract_user_id),而路由只收到 jwt 不带 platform,
    故先查一次平台再校验。未命中(不存在/非属主)返回 None,路由层 404。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "SELECT platform FROM checkin_accounts WHERE id = $1 AND owner_user_id = $2",
            account_id,
            owner_user_id,
        )
    return row["platform"] if row else None


async def list_accounts_by_platform(platform: str) -> list[dict[str, Any]]:
    """跨 owner 列出某平台的签到账号(本机凭据同步器用;只回 id/owner/device_map)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, owner_user_id, name, enabled, device_map
            FROM checkin_accounts
            WHERE platform = $1
            ORDER BY id
            """,
            platform,
        )
    out: list[dict[str, Any]] = []
    for r in rows:
        dm = r["device_map"]
        if isinstance(dm, str):
            try:
                dm = json.loads(dm or "{}")
            except (json.JSONDecodeError, ValueError):
                dm = {}
        elif not isinstance(dm, dict):
            dm = {}
        out.append(
            {
                "id": r["id"],
                "owner_user_id": r["owner_user_id"],
                "name": r["name"],
                "enabled": bool(r["enabled"]),
                "device_map": dict(dm),
            }
        )
    return out


def decrypt_stored_jwt(jwt_enc: bytes) -> str:
    """进程内解密薄包装(供保活 job 用;不对外暴露、不写日志明文)。"""
    return _decrypt_jwt(jwt_enc)


async def list_platform_secrets(platform: str) -> list[dict[str, Any]]:
    """跨 owner 取某平台账号**含密文 jwt**(仅内部保活 job;绝不经 API 外传)。

    与 :func:`list_accounts_by_platform` 的差别:多回 ``jwt_enc``/``enabled``,
    调用方负责解密与最小化使用。用于「无客户端也能续期」的服务端心跳。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, owner_user_id, name, jwt_enc, device_map, enabled
            FROM checkin_accounts
            WHERE platform = $1
            ORDER BY id
            """,
            platform,
        )
    out: list[dict[str, Any]] = []
    for r in rows:
        dm = r["device_map"]
        if isinstance(dm, str):
            try:
                dm = json.loads(dm or "{}")
            except (json.JSONDecodeError, ValueError):
                dm = {}
        elif not isinstance(dm, dict):
            dm = {}
        out.append(
            {
                "id": r["id"],
                "owner_user_id": r["owner_user_id"],
                "name": r["name"],
                "jwt_enc": bytes(r["jwt_enc"]) if r["jwt_enc"] is not None else b"",
                "device_map": dict(dm),
                "enabled": bool(r["enabled"]),
            }
        )
    return out


async def clear_open_cooldowns(account_id: int) -> int:
    """清该账号未到期冷却(换票后调用)。返回清除行数;解析不了按 0。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        tag = await conn.execute(
            """
            UPDATE checkin_records
            SET cooldown_until = NULL
            WHERE account_id = $1 AND cooldown_until > now()
            """,
            account_id,
        )
    try:
        return int(str(tag).rsplit(" ", 1)[-1])
    except (TypeError, ValueError):
        return 0


async def update_jwt(account_id: int, owner_user_id: str, jwt: str) -> bool:
    """更换账号 jwt(重加密落库)。返回是否命中行(属主校验并入 WHERE)。"""
    pool = await get_shared_pool()
    jwt_enc = _encrypt_jwt(jwt)
    async with pool.acquire() as conn:
        # 同 :269:asyncpg 状态文本钉成 str,Bool 判定才有人看守。
        tag: str = await conn.execute(
            """
            UPDATE checkin_accounts
            SET jwt_enc = $3, updated_at = now()
            WHERE id = $1 AND owner_user_id = $2
            """,
            account_id,
            owner_user_id,
            jwt_enc,
        )
    return tag == "UPDATE 1"


async def update_group(account_id: int, owner_user_id: str, group: str) -> bool:
    """更新账号分组(空串 = 移出分组)。返回是否命中行(属主校验并入 WHERE)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        # 同 :269:asyncpg 状态文本钉成 str,Bool 判定才有人看守。
        tag: str = await conn.execute(
            """
            UPDATE checkin_accounts
            SET account_group = $3, updated_at = now()
            WHERE id = $1 AND owner_user_id = $2
            """,
            account_id,
            owner_user_id,
            group,
        )
    return tag == "UPDATE 1"


async def update_account_name(account_id: int, owner_user_id: str, name: str) -> bool:
    """更新账号展示名(重命名)。返回是否命中行(属主校验并入 WHERE)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        # 同 :269:asyncpg 状态文本钉成 str,Bool 判定才有人看守。
        tag: str = await conn.execute(
            """
            UPDATE checkin_accounts
            SET name = $3, updated_at = now()
            WHERE id = $1 AND owner_user_id = $2
            """,
            account_id,
            owner_user_id,
            name,
        )
    return tag == "UPDATE 1"


async def get_decrypted_jwt(account_id: int, owner_user_id: str) -> dict[str, Any] | None:
    """按属主取账号并解密 jwt(内部使用:手动签到 / 调度)。不命中返回 None。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT id, name, jwt_enc, device_map, enabled, platform
            FROM checkin_accounts
            WHERE id = $1 AND owner_user_id = $2
            """,
            account_id,
            owner_user_id,
        )
    if row is None:
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "jwt": _decrypt_jwt(row["jwt_enc"]),
        "platform": row["platform"],
        "device_map": json.loads(row["device_map"] or "{}") if isinstance(row["device_map"], str) else dict(row["device_map"] or {}),
        "enabled": row["enabled"],
    }


def _accounts_from_rows(rows: Any, *, with_owner: bool = False) -> list[dict[str, Any]]:
    """行 → 账号字典;解不开的只摘它自己那一格并点名。

    立因(2026-10-29 实测):签到侧 Fernet 主密钥文件被误删后,17 行里 16 行解不开,
    而两处取数都是"逐行解密、任一行抛 ⇒ 整轮 0 执行",主窗口/Qoder 窗口/积分快照
    全部静默不跑。坏密文该让那一枚账号缺席并喊人,不该把别人的签一起打死。
    """
    out: list[dict[str, Any]] = []
    bad: list[str] = []
    for r in rows:
        try:
            jwt = _decrypt_jwt(r["jwt_enc"])
        except ValueError:
            bad.append(f"{r['platform']}#{r['id']}({r['name']})")
            continue
        item: dict[str, Any] = {
            "id": r["id"],
            "name": r["name"],
            "jwt": jwt,
            "platform": r["platform"],
            "device_map": json.loads(r["device_map"] or "{}")
            if isinstance(r["device_map"], str)
            else dict(r["device_map"] or {}),
        }
        if with_owner:
            item["owner_user_id"] = r["owner_user_id"]
        out.append(item)
    if bad:
        logger.warning(
            "[checkin_store] %s 行凭据解不开(密钥不匹配或损坏 ⇒ 需重录或由号池重推),"
            "本轮跳过这些账号,其余照常执行: %s",
            len(bad),
            ", ".join(bad[:30]),
        )
    return out


async def list_enabled_accounts() -> list[dict[str, Any]]:
    """调度器用:凭据可解的 enabled 账号(已解密 jwt)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, name, jwt_enc, device_map, platform
            FROM checkin_accounts
            WHERE enabled = true
            ORDER BY id
            """
        )
    return _accounts_from_rows(rows)


# 号池↔签到同步的**身份/版本锚点**键(2026-11-01 立)。
# 这六个键由号池推送写入(D2/D4),是「这一行属于号池哪一行、凭证到第几版、启用态如何」
# 的唯一凭据;丢了它,对账收敛器认不回该账号(判号池行缺失→另建一行,历史记录留在旧行),
# CAS 防降级同时失效。故 save_device_map 的整体替换语义必须给它们开一条保护通道。
_POOL_ANCHOR_KEYS: Final = (
    "pool_account_id",
    "pool_uid",
    "pool_cred_version",
    "pool_enabled",
    "pool_name",
    "pool_synced_at",
)


def anchor_preserving_patch(
    existing: Any, incoming: dict[str, Any]
) -> dict[str, Any]:
    """整体替换前要并回的号池锚点键(纯函数,单测锁行为)。

    仅在「库里这行已有 pool_account_id,而传入的 dm 没有」时生效 —— 其余情况一律
    返回空 dict,让原有整行替换语义(含删键,如 PATCH /device_map 顶掉旧 web_cookie、
    writeback 清 pool_pending_cred)一字不变。

    立因(2026-11-01 实测事故):一条 pytest 用例漏打桩,拿假行 `id=7` 走真实
    save_device_map,把 qoder 号池账号的 device_map 整体换成 WorkBuddy 测试数据,
    pool_account_id / pool_uid / pool_cred_version 全丢且全程无日志。锚点是同步的
    根,不允许被"某个不完整的 dm"顺手抹掉。
    """
    if isinstance(existing, str):
        try:
            existing = json.loads(existing or "{}")
        except (json.JSONDecodeError, ValueError):
            return {}
    if not isinstance(existing, dict):
        return {}
    if "pool_account_id" not in existing:
        return {}
    if "pool_account_id" in incoming:
        return {}
    return {k: existing[k] for k in _POOL_ANCHOR_KEYS if k in existing}


async def save_device_map(account_id: int, device_map: dict[str, Any]) -> None:
    """引擎对 device_map 原位补齐缺失设备标识后,由调用方写回。

    **号池锚点保护(2026-11-01 立)**:本函数是整行替换语义(见 PATCH 契约),但
    pool_* 是号池↔签到同步的唯一锚点。目标行已有锚点而传入 dm 没有时,把旧锚点键
    并回(其余键仍按整行替换,删键语义不变),并打一条 warning 留痕 —— 事故当时
    最大的问题是"抹了也没人知道"。

    真要解绑请走既有语义:`apply_pool_state(..., 'pool_deleted')` 保留锚点只置
    enabled=false;彻底解绑 = 删账号行。没有任何合法路径需要"留下行、抹掉锚点"。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        existing = await conn.fetchval(
            "SELECT device_map FROM checkin_accounts WHERE id = $1", account_id
        )
        patch = anchor_preserving_patch(existing, device_map)
        payload = {**device_map, **patch} if patch else device_map
        await conn.execute(
            """
            UPDATE checkin_accounts
            SET device_map = $2::jsonb, updated_at = now()
            WHERE id = $1
            """,
            account_id,
            json.dumps(payload, ensure_ascii=False),
        )
    if patch:
        logger.warning(
            "[checkin_store] device_map 写入试图抹掉号池锚点,已回填 id=%s 键=%s"
            "(传入 dm 不含 pool_account_id;对账锚点不允许被顺手删掉)",
            account_id,
            ",".join(sorted(patch)),
        )


# ---------------------------------------------------------------------------
# O64 号池↔签到同步(系统 owner 面;internal 端点与对账收敛器消费)
# ---------------------------------------------------------------------------


def _classified_error_type(raw: Any) -> str | None:
    """从 checkin_records.classified_error(text/jsonb 双形态)取 type。

    只回类型名(Unknown / SessionDead / BusinessError ...),不回原文 —— 分类器
    据此区分「网络可重试」与「凭证被拒必须人工」。取不到一律 None,不冒判。
    """
    data = raw
    if isinstance(data, str):
        try:
            data = json.loads(data or "null")
        except (json.JSONDecodeError, ValueError):
            return None
    if isinstance(data, dict):
        value = data.get("type")
        return value if isinstance(value, str) and value else None
    return None


def _last_record_from_row(row: Mapping[str, Any]) -> dict[str, Any] | None:
    """最近一条签到记录的脱敏投影(无记录回 None)。

    message 截 200 字;classifiedErrorType 只给类型名;code/httpStatus 供分类器
    区分 9095(幂等已签)与 1001(认证拒绝)。凭据/header 一律不进这里。
    """
    created = row["last_created_at"]
    if created is None:
        return None
    message = row["last_message"]
    return {
        "ok": row["last_ok"],
        "action": row["last_action"],
        "credits": row["last_credits"],
        "creditsDelta": row["last_credits_delta"],
        "message": message[:200] if isinstance(message, str) else None,
        "code": row["last_code"],
        "httpStatus": row["last_http_status"],
        "classifiedErrorType": _classified_error_type(row["last_classified_error"]),
        "createdAt": created.isoformat() if hasattr(created, "isoformat") else None,
    }


async def list_pool_accounts() -> list[dict[str, Any]]:
    """号池同步账号全量(跨 owner;对账收敛器用)。

    只回对账判据需要的字段:poolAccountId / poolCredVersion / platform /
    identityKey / enabled / ownerUserId / name / poolPendingCred / lastRecord;
    jwt 明文不出库。
    范围 = 所有 device_map 带 pool_account_id 的账号:运营池账号(system:relay-pool)
    与用户个人池账号(owner_user_id = 平台用户 id)一并对账 —— 匹配一律走
    poolAccountId,不同 owner 持有同一上游 uid 也不会串号。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT a.id, a.name, a.platform, a.identity_key, a.enabled, a.jwt_enc,
                   a.owner_user_id, a.device_map,
                   r.ok AS last_ok, r.action AS last_action, r.credits AS last_credits,
                   r.credits_delta AS last_credits_delta, r.message AS last_message,
                   r.code AS last_code, r.http_status AS last_http_status,
                   r.classified_error AS last_classified_error,
                   r.created_at AS last_created_at
            FROM checkin_accounts a
            LEFT JOIN LATERAL (
                SELECT ok, action, credits, credits_delta, message, code,
                       http_status, classified_error, created_at
                FROM checkin_records
                WHERE account_id = a.id
                ORDER BY created_at DESC
                LIMIT 1
            ) r ON true
            WHERE a.device_map ? 'pool_account_id'
            ORDER BY a.id
            """,
        )
    out: list[dict[str, Any]] = []
    for r in rows:
        dm = r["device_map"]
        if isinstance(dm, str):
            try:
                dm = json.loads(dm or "{}")
            except (json.JSONDecodeError, ValueError):
                dm = {}
        elif not isinstance(dm, dict):
            dm = {}
        pending = dm.get("pool_pending_cred")
        out.append(
            {
                "accountId": r["id"],
                "name": r["name"],
                "platform": r["platform"],
                "identityKey": r["identity_key"],
                "enabled": r["enabled"],
                "ownerUserId": r["owner_user_id"],
                "poolAccountId": dm.get("pool_account_id"),
                "poolCredVersion": _pool_cred_version_of(dm),
                # 本地密文能否用当前主密钥/解密环解开:False 时号池对账会无视
                # 版本号直接重推凭证,把旧钥遗失留下的死行自愈回来。
                "decryptable": not _jwt_ciphertext_unreadable(r.get("jwt_enc")),
                "poolPendingCred": (
                    {
                        "attempts": pending.get("attempts")
                        if isinstance(pending.get("attempts"), int)
                        else 0,
                        "at": pending.get("at") if isinstance(pending.get("at"), str) else None,
                    }
                    if isinstance(pending, dict)
                    else None
                ),
                # 最近一次签到结论(含失败 message/分类),供 API 判 claim_failed;
                # 无记录为 None,不拿空对象冒充「签到过」。
                "lastRecord": _last_record_from_row(r),
            }
        )
    return out


async def load_device_map(account_id: int) -> dict[str, Any] | None:
    """按 id 读号池同步账号的 device_map 全文(flush 端点回写号池用)。

    范围 = device_map 带 pool_account_id 的账号(运营池 + 用户个人池);
    普通用户手工账号(未同步进号池)寻址不到;不存在回 None。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT device_map FROM checkin_accounts
            WHERE id = $1 AND device_map ? 'pool_account_id'
            """,
            account_id,
        )
    if row is None:
        return None
    dm = row["device_map"]
    if isinstance(dm, str):
        try:
            dm = json.loads(dm or "{}")
        except (json.JSONDecodeError, ValueError):
            return {}
    if not isinstance(dm, dict):
        return {}
    return dict(dm)


async def _find_pool_account(
    conn: Any,
    *,
    platform: str,
    uid: str,
    pool_account_id: str | None,
    owner_user_id: str | None,
) -> Any | None:
    """号池↔签到寻址单源:poolAccountId 优先(跨 owner 稳定),否则 (owner, platform, uid)。

    用户个人池里不同 owner 可能持有同一上游 uid,只按 uid 会串号 —— 号池侧
    push/state/status/run 全部携带 poolAccountId,uid 路径只作老调用兜底。
    """
    if pool_account_id:
        return await conn.fetchrow(
            """
            SELECT id, name, enabled, platform, identity_key, owner_user_id, device_map
            FROM checkin_accounts
            WHERE device_map->>'pool_account_id' = $1
            LIMIT 1
            """,
            pool_account_id,
        )
    return await conn.fetchrow(
        """
        SELECT id, name, enabled, platform, identity_key, owner_user_id, device_map
        FROM checkin_accounts
        WHERE owner_user_id = $1 AND platform = $2 AND identity_key = $3
        LIMIT 1
        """,
        owner_user_id or POOL_SYNC_OWNER,
        platform,
        uid,
    )


async def owner_of_account(account_id: int) -> str:
    """读签到账号的 owner(内部端点执行签到/回写时用)。不存在抛 LookupError。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        owner = await conn.fetchval(
            "SELECT owner_user_id FROM checkin_accounts WHERE id = $1",
            account_id,
        )
    if not isinstance(owner, str) or not owner:
        raise LookupError(f"签到账号不存在: {account_id}")
    return owner


async def pool_account_id_of(
    platform: str,
    uid: str,
    *,
    pool_account_id: str | None = None,
    owner_user_id: str | None = None,
) -> int | None:
    """定位号池同步账号的签到侧 id(pool-run 点名用);不存在回 None(调用方映射 404)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await _find_pool_account(
            conn,
            platform=platform,
            uid=uid,
            pool_account_id=pool_account_id,
            owner_user_id=owner_user_id,
        )
    return row["id"] if row is not None and isinstance(row["id"], int) else None


async def apply_pool_state(
    platform: str,
    uid: str,
    state: str,
    *,
    pool_account_id: str | None = None,
    owner_user_id: str | None = None,
) -> dict[str, Any]:
    """号池状态联动(enabled / disabled / pool_deleted),返回 {found, accountId}。

    - enabled/disabled: 置 checkin_accounts.enabled(调度器即恢复/跳过);
    - pool_deleted: enabled=false + device_map.pool_deleted_at(**保留签到历史,
      不物理删** —— 记录是运营追溯凭据,删了就对不上账);
    账号不存在(号池删了而签到侧从未同步过)= found:False,调用方如实记账。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await _find_pool_account(
            conn,
            platform=platform,
            uid=uid,
            pool_account_id=pool_account_id,
            owner_user_id=owner_user_id,
        )
        if row is None:
            return {"found": False, "accountId": None}
        # 签到专用/手工行(2026-12-08):凭据不属于号池(pool_account_id 只是导入期留痕,
        # 号池那行早被删),号池状态不得反过来关掉它 —— 否则 MiniMax 这种「号池行已删、
        # 签到票仍活着」的独立授权会被 pool_deleted 每轮重新禁用。
        dm_guard = row["device_map"]
        if isinstance(dm_guard, str):
            try:
                dm_guard = json.loads(dm_guard or "{}")
            except (json.JSONDecodeError, ValueError):
                dm_guard = {}
        elif not isinstance(dm_guard, dict):
            dm_guard = {}
        if dm_guard.get("checkin_only") or dm_guard.get("manual"):
            return {"found": True, "accountId": row["id"], "skipped": "checkin_only"}
        if state == "pool_deleted":
            dm = row["device_map"]
            if isinstance(dm, str):
                try:
                    dm = json.loads(dm or "{}")
                except (json.JSONDecodeError, ValueError):
                    dm = {}
            elif not isinstance(dm, dict):
                dm = {}
            dm["pool_deleted_at"] = datetime.now(UTC).isoformat()
            await conn.execute(
                """
                UPDATE checkin_accounts
                SET enabled = false, device_map = $2::jsonb, updated_at = now()
                WHERE id = $1
                """,
                row["id"],
                json.dumps(dm, ensure_ascii=False),
            )
        elif state == "enabled":
            # 2026-12-07:重新启用必须清掉 pool_deleted_at，否则号池已恢复、
            # 签到侧仍带“已删除”墓碑，列表/对账会持续误判。
            dm = row["device_map"]
            if isinstance(dm, str):
                try:
                    dm = json.loads(dm or "{}")
                except (json.JSONDecodeError, ValueError):
                    dm = {}
            elif not isinstance(dm, dict):
                dm = {}
            dm.pop("pool_deleted_at", None)
            await conn.execute(
                """
                UPDATE checkin_accounts
                SET enabled = true, device_map = $2::jsonb, updated_at = now()
                WHERE id = $1
                """,
                row["id"],
                json.dumps(dm, ensure_ascii=False),
            )
        else:
            await conn.execute(
                """
                UPDATE checkin_accounts
                SET enabled = $2, updated_at = now()
                WHERE id = $1
                """,
                row["id"],
                state == "enabled",
            )
    return {"found": True, "accountId": row["id"]}


async def pool_status(
    platform: str,
    uid: str,
    *,
    pool_account_id: str | None = None,
    owner_user_id: str | None = None,
) -> dict[str, Any]:
    """单账号签到状态(admin/个人池点查):账号 + 最近记录 + 活跃冷却 + 同步态。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        target = await _find_pool_account(
            conn,
            platform=platform,
            uid=uid,
            pool_account_id=pool_account_id,
            owner_user_id=owner_user_id,
        )
        if target is None:
            return {"found": False}
        row = await conn.fetchrow(
            """
            SELECT a.id, a.name, a.enabled, a.device_map,
                   r.ok AS last_ok, r.action AS last_action, r.credits AS last_credits,
                   r.credits_delta AS last_credits_delta, r.message AS last_message,
                   r.code AS last_code, r.http_status AS last_http_status,
                   r.classified_error AS last_classified_error,
                   r.created_at AS last_created_at
            FROM checkin_accounts a
            LEFT JOIN LATERAL (
                SELECT ok, action, credits, credits_delta, message, code,
                       http_status, classified_error, created_at
                FROM checkin_records
                WHERE account_id = a.id
                ORDER BY created_at DESC
                LIMIT 1
            ) r ON true
            WHERE a.id = $1
            """,
            target["id"],
        )
        if row is None:
            return {"found": False}
        cooldown = await conn.fetchval(
            """
            SELECT cooldown_until FROM checkin_records
            WHERE account_id = $1 AND cooldown_until IS NOT NULL AND cooldown_until > now()
            ORDER BY cooldown_until DESC
            LIMIT 1
            """,
            row["id"],
        )
    dm = row["device_map"]
    if isinstance(dm, str):
        try:
            dm = json.loads(dm or "{}")
        except (json.JSONDecodeError, ValueError):
            dm = {}
    elif not isinstance(dm, dict):
        dm = {}
    return {
        "found": True,
        "accountId": row["id"],
        "name": row["name"],
        "enabled": row["enabled"],
        "poolAccountId": dm.get("pool_account_id"),
        "poolCredVersion": _pool_cred_version_of(dm),
        "poolSyncedAt": dm.get("pool_synced_at"),
        "poolDeletedAt": dm.get("pool_deleted_at"),
        "pendingCred": "pool_pending_cred" in dm,
        "cooldownUntil": cooldown.isoformat() if cooldown is not None else None,
        "lastRecord": _last_record_from_row(row),
    }


def _account_jwt_exp(
    jwt_enc: bytes,
    platform: str = "trae",
    device_map: Any = None,
) -> str | None:
    """解密账号 jwt 并解析 exp → ISO8601;解密/解析失败一律 None(单账号异常不炸整表)。

    qoder 平台(2026-10-12 分流):token 是 opaque 非 JWT(真机实证),
    get_jwt_exp 对其恒 (None, None) ⇒ 改从 device_map 的会话 expiresAt 派生
    (桌面端 capture 落库的 ISO/epoch 双形态,qoder_session_expiry 已兼容)。
    """
    if platform == "qoder":
        dm = device_map if isinstance(device_map, dict) else {}
        exp_dt, _remaining = qoder_session_expiry(dm)
        return exp_dt.isoformat() if exp_dt is not None else None
    if platform == "minimax":
        # MiniMax:token opaque,exp 自 device_map.expires_at(auth.json 的 epoch 秒)
        dm = device_map if isinstance(device_map, dict) else {}
        try:
            exp = float(dm.get("expires_at") or 0)
        except (TypeError, ValueError):
            exp = 0.0
        if exp > 1e12:
            exp = exp / 1000.0
        if exp <= 0:
            return None
        # 与 qoder_session_expiry 同口径:本地时区 naive(列表展示用)
        return datetime.fromtimestamp(exp).isoformat()
    try:
        jwt = _decrypt_jwt(jwt_enc)
    except ValueError:
        return None
    exp_dt, _remaining = _get_jwt_exp(jwt)
    return exp_dt.isoformat() if exp_dt is not None else None


def _account_row(row: Mapping[str, Any]) -> dict[str, Any]:
    """账号行 → 脱敏 dict(绝不含 jwt / jwt_enc 字段;行上带 jwt_enc 时派生 jwt_exp)。"""
    device_map = row["device_map"]
    if isinstance(device_map, str):
        device_map = json.loads(device_map or "{}")
    else:
        device_map = dict(device_map or {})
    out: dict[str, Any] = {
        "id": row["id"],
        "name": row["name"],
        "group": row.get("account_group", ""),
        "platform": row.get("platform", "trae"),
        "device_map": device_map,
        "enabled": row["enabled"],
        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
        "updated_at": row["updated_at"].isoformat() if row["updated_at"] else None,
    }
    if "jwt_enc" in row:
        out["jwt_exp"] = _account_jwt_exp(row["jwt_enc"], out["platform"], out["device_map"])
    if "last_created_at" in row:
        out["last_record"] = (
            {
                "ok": row["last_ok"],
                "action": row["last_action"],
                "message": row["last_message"],
                "credits": row["last_credits"],
                "created_at": row["last_created_at"].isoformat()
                if row["last_created_at"]
                else None,
            }
            if row["last_created_at"] is not None
            else None
        )
    return out


# ---------------------------------------------------------------------------
# 签到记录
# ---------------------------------------------------------------------------


async def insert_record(
    account_id: int,
    *,
    ok: bool | None,
    action: str | None,
    http_status: int | None,
    code: str | None,
    message: str | None,
    classified_error: str | None,
    cooldown_until: datetime | None,
    credits: int | None,
    credits_delta: int | None,
) -> dict[str, Any]:
    """写一条签到记录(引擎结构化 dict 的落库投影),返回含 id/created_at 的记录。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            INSERT INTO checkin_records
                (account_id, ok, action, http_status, code, message,
                 classified_error, cooldown_until, credits, credits_delta)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING id, account_id, ok, action, http_status, code, message,
                      classified_error, cooldown_until, credits, credits_delta, created_at
            """,
            account_id,
            ok,
            action,
            http_status,
            code,
            message,
            classified_error,
            cooldown_until,
            credits,
            credits_delta,
        )
    return _record_row(row)


async def list_records(
    owner_user_id: str, account_id: int | None = None, limit: int = 50
) -> list[dict[str, Any]]:
    """签到记录倒序分页(经 accounts join 限定属主)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        if account_id is not None:
            rows = await conn.fetch(
                """
                SELECT r.* FROM checkin_records r
                JOIN checkin_accounts a ON a.id = r.account_id
                WHERE a.owner_user_id = $1 AND r.account_id = $2
                ORDER BY r.created_at DESC, r.id DESC
                LIMIT $3
                """,
                owner_user_id,
                account_id,
                limit,
            )
        else:
            rows = await conn.fetch(
                """
                SELECT r.* FROM checkin_records r
                JOIN checkin_accounts a ON a.id = r.account_id
                WHERE a.owner_user_id = $1
                ORDER BY r.created_at DESC, r.id DESC
                LIMIT $2
                """,
                owner_user_id,
                limit,
            )
    return [_record_row(r) for r in rows]


async def has_success_today(account_id: int) -> bool:
    """今天(Asia/Shanghai)是否已有成功记录。

    2026-12-08:豆包网页写腿成功后再调一次 `DailyCheckIn` 会返回 710010702
    (上游不是幂等)，启动补偿/手动重跑会把“已成功”写成失败。调度入口据此
    先判今日成功，避免把已签号打回失败。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT 1
            FROM checkin_records
            WHERE account_id = $1
              AND ok = true
              AND created_at >= (
                date_trunc('day', now() AT TIME ZONE 'Asia/Shanghai')
                AT TIME ZONE 'Asia/Shanghai'
              )
            LIMIT 1
            """,
            account_id,
        )
    return row is not None


async def last_success_at(account_id: int) -> datetime | None:
    """最近一次真实签到成功时间（不限今天，排除 task-run 留痕）。

    2026-12-08:豆包存在 24 小时滚动口径——23:39 成功的号，次日 00:05 仍
    返回 710010702，直到满 24 小时才重新可签；调度入口据此避免每天零点
    对着同一个号重复撞上游风控。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT created_at
            FROM checkin_records
            WHERE account_id = $1
              AND ok = true
              AND (action IS NULL OR (action NOT LIKE 'task-run%' AND action NOT LIKE 'skip%'))
            ORDER BY created_at DESC
            LIMIT 1
            """,
            account_id,
        )
    return row["created_at"] if row is not None else None


async def list_records_since(since: datetime) -> list[dict[str, Any]]:
    """按时间下界取**跨属主**全量签到记录(只读;Qoder 补跑轮判「今日是否已有结果」用)。

    与 list_records 的三点差异(刻意,不是重复实现):
    - 跨 owner + 不分页:调度轮要一次判完全部 enabled 账号,不需要属主面;
    - 只要判定所需五列(id / account_id / ok / action / created_at),不把 message 等
      业务字段拖出来(action 用于识别 claim_required 等「未真正结算」的占位结果);
    - created_at 回 **datetime 原值**(不是 isoformat 串)—— 日界换算
      (Asia/Shanghai 自然日)留在调用方的纯函数里,可脱离 DB 单测;此处只做
      时间下界过滤,不猜时区、不改写时刻。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, account_id, ok, action, created_at
            FROM checkin_records
            WHERE created_at >= $1
            ORDER BY created_at DESC, id DESC
            """,
            since,
        )
    return [
        {
            "id": r["id"],
            "account_id": r["account_id"],
            "ok": r["ok"],
            "action": r["action"],
            "created_at": r["created_at"],
        }
        for r in rows
    ]


async def credits_history(
    owner_user_id: str, account_id: int | None = None, limit: int = 200
) -> list[dict[str, Any]]:
    """积分流水(从 records 聚合 credits_delta 非空的行,倒序)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        if account_id is not None:
            rows = await conn.fetch(
                """
                SELECT r.id, r.account_id, r.ok, r.action, r.credits,
                       r.credits_delta, r.created_at
                FROM checkin_records r
                JOIN checkin_accounts a ON a.id = r.account_id
                WHERE a.owner_user_id = $1 AND r.account_id = $2
                  AND r.credits_delta IS NOT NULL
                ORDER BY r.created_at DESC, r.id DESC
                LIMIT $3
                """,
                owner_user_id,
                account_id,
                limit,
            )
        else:
            rows = await conn.fetch(
                """
                SELECT r.id, r.account_id, r.ok, r.action, r.credits,
                       r.credits_delta, r.created_at
                FROM checkin_records r
                JOIN checkin_accounts a ON a.id = r.account_id
                WHERE a.owner_user_id = $1 AND r.credits_delta IS NOT NULL
                ORDER BY r.created_at DESC, r.id DESC
                LIMIT $2
                """,
                owner_user_id,
                limit,
            )
    return [
        {
            "id": r["id"],
            "account_id": r["account_id"],
            "ok": r["ok"],
            "action": r["action"],
            "credits": r["credits"],
            "credits_delta": r["credits_delta"],
            "created_at": r["created_at"].isoformat() if r["created_at"] else None,
        }
        for r in rows
    ]


def _record_row(row: Mapping[str, Any]) -> dict[str, Any]:
    cd = row["cooldown_until"]
    return {
        "id": row["id"],
        "account_id": row["account_id"],
        "ok": row["ok"],
        "action": row["action"],
        "http_status": row["http_status"],
        "code": row["code"],
        "message": row["message"],
        "classified_error": row["classified_error"],
        "cooldown_until": cd.isoformat() if cd else None,
        "credits": row["credits"],
        "credits_delta": row["credits_delta"],
        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
    }


# ---------------------------------------------------------------------------
# 冷却计数(与桌面端一致:Server / Client 两类独立累积)
# ---------------------------------------------------------------------------


async def get_error_counts(account_id: int) -> tuple[int, int]:
    """返回 (server_errors, client_errors),无行视为 (0, 0)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "SELECT server_errors, client_errors FROM checkin_error_counts WHERE account_id = $1",
            account_id,
        )
    if row is None:
        return 0, 0
    return row["server_errors"], row["client_errors"]


async def bump_error_count(account_id: int, column: str) -> int:
    """冷却计数 +1(upsert),返回累加后的新计数。column 只允许 server_errors / client_errors。"""
    if column not in ("server_errors", "client_errors"):
        raise ValueError(f"非法计数列: {column}")
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            f"""
            INSERT INTO checkin_error_counts (account_id, {column})
            VALUES ($1, 1)
            ON CONFLICT (account_id)
            DO UPDATE SET {column} = checkin_error_counts.{column} + 1
            RETURNING {column}
            """,
            account_id,
        )
    # 钉成 int 再回(守门 35 :567 "Returning Any from function declared to return int"):
    # server_errors / client_errors 两列在 _CREATE_ERROR_COUNTS_SQL 里都是 `int NOT NULL`,
    # RETURNING 取的就是它自己 ⇒ 真类型是 int;而 asyncpg 无 py.typed ⇒ row 是 Any,
    # 原样 return 等于把 Any 递给声明了 -> int 的调用方(计数进冷却判定,不是装饰)。
    count: int = row[column]
    return count


async def reset_error_count(account_id: int, column: str) -> None:
    """指定列计数清零(触发冷却时调用,与桌面端语义一致)。"""
    if column not in ("server_errors", "client_errors"):
        raise ValueError(f"非法计数列: {column}")
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            f"UPDATE checkin_error_counts SET {column} = 0 WHERE account_id = $1",
            account_id,
        )


async def reset_all_error_counts(account_id: int) -> None:
    """签到成功 → 两类计数全部清零。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO checkin_error_counts (account_id, server_errors, client_errors)
            VALUES ($1, 0, 0)
            ON CONFLICT (account_id)
            DO UPDATE SET server_errors = 0, client_errors = 0
            """,
            account_id,
        )


async def get_active_cooldowns() -> dict[int, datetime]:
    """当前处于冷却期的账号 → 冷却结束时间(取该账号最近一次记录里的 cooldown_until)。

    冷却状态不单独建表:cooldown_until 已落在 checkin_records 上,
    取 max(cooldown_until) > now() 的账号即为冷却中。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT account_id, max(cooldown_until) AS cooldown_until
            FROM checkin_records
            WHERE cooldown_until IS NOT NULL AND cooldown_until > $1
            GROUP BY account_id
            """,
            datetime.now(UTC),
        )
    return {r["account_id"]: r["cooldown_until"] for r in rows}


async def latest_outbound_pause_signal() -> tuple[str, datetime] | None:
    """最近一条 SoftRate/Challenge 记录 → (type, created_at);无则 None。

    出站全局暂停是**进程级易失状态**:服务重启即丢,而平台的限流/挑战
    窗口(60s/300s)可能仍在有效期——重启后若不补暂停,定时批或手动入口
    会立刻顶风打(第五件套配套,2026-10-16)。调度器 start() 调本函数
    决定是否按原时长补一次暂停。只读最近一条,查询失败由调用方 fail-open。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT classified_error, created_at
            FROM checkin_records
            WHERE classified_error LIKE '%"SoftRate"%'
               OR classified_error LIKE '%"Challenge"%'
            ORDER BY created_at DESC
            LIMIT 1
            """
        )
    if row is None or row["created_at"] is None:
        return None
    raw = row["classified_error"] or ""
    etype = "Challenge" if '"Challenge"' in raw else "SoftRate"
    return etype, row["created_at"]


# ---------------------------------------------------------------------------
# 积分每日快照(WP-B 后端半,2026-10-09)
# ---------------------------------------------------------------------------


async def upsert_credits_daily(
    account_id: int, owner_user_id: str, day: str | date, remaining: int | None, gained: int
) -> None:
    """写入/更新某账号某日的积分快照;remaining 为 None 时不覆盖旧值。"""
    day = _coerce_day(day)
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO checkin_credits_daily (account_id, owner_user_id, day, remaining, gained)
            VALUES ($1, $2, $3::date, $4, $5)
            ON CONFLICT (account_id, day) DO UPDATE SET
                remaining = COALESCE(EXCLUDED.remaining, checkin_credits_daily.remaining),
                gained = EXCLUDED.gained,
                updated_at = now()
            """,
            account_id,
            owner_user_id,
            day,
            remaining,
            gained,
        )


async def get_credits_daily_range(owner_user_id: str, days: int) -> list[dict[str, Any]]:
    """最近 days 天(Asia/Shanghai 日界)按日聚合:Σremaining(快照表)+ Σgained(credits_delta)。

    返回按日升序的稀疏行(仅含有数据的日子):[{day, total, gained}]。
    total / gained 可各自为 None(该日只有另一侧数据),窗口补齐与断线由路由层处理。
    """
    start_day = datetime.now(ZoneInfo("Asia/Shanghai")).date() - timedelta(days=days - 1)
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            WITH rem AS (
                SELECT day, SUM(remaining) AS total
                FROM checkin_credits_daily
                WHERE owner_user_id = $1 AND day >= $2
                GROUP BY day
            ),
            gn AS (
                SELECT (r.created_at AT TIME ZONE 'Asia/Shanghai')::date AS day,
                       SUM(r.credits_delta) AS gained
                FROM checkin_records r
                JOIN checkin_accounts a ON a.id = r.account_id
                WHERE a.owner_user_id = $1
                  AND r.credits_delta IS NOT NULL
                  AND (r.created_at AT TIME ZONE 'Asia/Shanghai')::date >= $2
                GROUP BY 1
            )
            SELECT to_char(d.day, 'YYYY-MM-DD') AS day, rem.total, gn.gained
            FROM (SELECT day FROM rem UNION SELECT day FROM gn) AS d
            LEFT JOIN rem ON rem.day = d.day
            LEFT JOIN gn ON gn.day = d.day
            ORDER BY d.day
            """,
            owner_user_id,
            start_day,
        )
    return [{"day": r["day"], "total": r["total"], "gained": r["gained"]} for r in rows]


def _coerce_day(day: str | date) -> date:
    """把日参数收口成 datetime.date(2026-10-17 线上 500 的根因修)。

    asyncpg 的 date 参数走**客户端编码**(date_codec 内部调 `.toordinal()`),
    只吃 `datetime.date` 对象;调用方把 `date().isoformat()` 产出的 str 传进来,
    服务端 `$3::date` 这个 cast 救不了客户端 ⇒ 必抛 `DataError: str object has
    no attribute 'toordinal'`。2026-10-17 实测:`POST /api/checkin/accounts/{id}/
    query_credits` 连炸 4 次 500、08:10 积分快照 job 整轮 0 成功。
    入口统一收口,调用方传 str 或 date 都不炸;纯函数无 IO,可直接单测。
    """
    return date.fromisoformat(day) if isinstance(day, str) else day


async def sum_credits_delta_for_day(account_id: int, owner_user_id: str, day: str | date) -> int:
    """某账号某日(Asia/Shanghai 日界)的 credits_delta 合计(query_credits 落快照时用)。"""
    day = _coerce_day(day)
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT COALESCE(SUM(r.credits_delta), 0) AS gained
            FROM checkin_records r
            JOIN checkin_accounts a ON a.id = r.account_id
            WHERE r.account_id = $1
              AND a.owner_user_id = $2
              AND r.credits_delta IS NOT NULL
              AND (r.created_at AT TIME ZONE 'Asia/Shanghai')::date = $3::date
            """,
            account_id,
            owner_user_id,
            day,
        )
    # 钉真类型再回(同 bump_error_count 的守门理由):SUM/COALESCE 产出确为 int。
    gained: int = row["gained"]
    return gained


async def list_enabled_accounts_full() -> list[dict[str, Any]]:
    """积分快照调度用:凭据可解的 enabled 账号(含 owner_user_id,已解密 jwt)。

    与 list_enabled_accounts 的差异仅是多回 owner_user_id —— 快照落表需要
    属主列;不改动既有方法,避免影响每日签到 job 的既有调用面。
    """
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, owner_user_id, name, jwt_enc, device_map, platform
            FROM checkin_accounts
            WHERE enabled = true
            ORDER BY id
            """
        )
    return _accounts_from_rows(rows, with_owner=True)
# ⁠[IHUI-AI-PROVENANCE-TAIL]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
