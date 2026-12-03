# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型降级台账（W1-1b，2026-12-02）。

为什么有这一格：
`combo_router` 的 fallback 历史只在进程内存里，重启就归零；生产要看
「过去 24 小时降了多少次、为什么降」，必须有一份跨进程的流水。

边界：
- 只记路由元数据（哪两档、原因、耗时、成功与否、截断后的错误），
  不记 prompt、不记用户原文、不记密钥；
- 写失败只降级为 debug 日志，绝不阻断路由（台账是观测，不是执行条件）；
- 池不可用有 60 秒冷却，避免 DB 故障时每次降级都去撞 10 秒命令超时；
- 表是懒建的，已登记为自建表（见 schema_check 的 LAZY_SELF_CREATED_TABLES）。
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any

from ..core.db_pool import get_shared_pool

logger = logging.getLogger(__name__)

TABLE_NAME = "model_fallback_events"
_FAILURE_COOLDOWN_SECONDS = 60.0
_TASKS: set[asyncio.Task[Any]] = set()
_pending = False

_ready = False
_failure_until = 0.0

_CREATE_SQL = (
    "CREATE TABLE IF NOT EXISTS model_fallback_events ("
    "id bigserial PRIMARY KEY, "
    "at timestamptz NOT NULL DEFAULT now(), "
    "primary_model varchar(200) NOT NULL, "
    "backup_model varchar(200) NOT NULL, "
    "reason varchar(64) NOT NULL, "
    "success boolean NOT NULL, "
    "duration_ms double precision NOT NULL DEFAULT 0, "
    "error varchar(200)"
    ")"
)
_INDEX_SQL = (
    "CREATE INDEX IF NOT EXISTS idx_model_fallback_events_at "
    "ON model_fallback_events (at DESC)"
)


def _clip_error(error: Any, limit: int = 200) -> str | None:
    """错误只留一行、截断到 varchar(200)，并去掉可能夹带的换行。"""
    if error is None:
        return None
    text = " ".join(str(error).split())
    return text[:limit] if text else None


async def _ensure_table(pool: Any) -> None:
    global _ready
    if _ready:
        return
    await pool.execute(_CREATE_SQL)
    await pool.execute(_INDEX_SQL)
    _ready = True


async def record_event(
    *,
    primary_model: str,
    backup_model: str,
    reason: str,
    success: bool,
    duration_ms: float = 0.0,
    error: str | None = None,
) -> bool:
    """写一条降级流水。成功返回 True；DB 不可用/冷却中返回 False，不抛。"""
    global _failure_until
    if time.monotonic() < _failure_until:
        return False
    try:
        pool = await get_shared_pool()
        await _ensure_table(pool)
        await pool.execute(
            "INSERT INTO model_fallback_events "
            "(primary_model, backup_model, reason, success, duration_ms, error) "
            "VALUES ($1, $2, $3, $4, $5, $6)",
            str(primary_model)[:200],
            str(backup_model)[:200],
            str(reason)[:64],
            bool(success),
            round(float(duration_ms), 1),
            _clip_error(error),
        )
        return True
    except Exception as exc:  # noqa: BLE001 - 台账失败绝不阻断路由
        _failure_until = time.monotonic() + _FAILURE_COOLDOWN_SECONDS
        logger.debug("[fallback-ledger] 写入失败(冷却 %ss): %s", _FAILURE_COOLDOWN_SECONDS, exc)
        return False


def schedule_record(**kwargs: Any) -> bool:
    """在事件循环里异步落库；没有运行中的 loop（同步脚本/单测）则跳过。

    同一时刻只允许一条落库任务在飞：DB 故障时不会因为降级风暴堆出成百上千个
    等连接的协程；被丢掉的那些本来也只会写进同一个故障库。
    """
    global _pending
    if _pending:
        return False
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return False
    try:
        task = loop.create_task(record_event(**kwargs))
    except Exception as exc:  # noqa: BLE001
        logger.debug("[fallback-ledger] 任务创建失败(忽略): %s", exc)
        return False

    def _on_done(done: asyncio.Task[Any]) -> None:
        global _pending
        _pending = False
        _TASKS.discard(done)

    _pending = True
    _TASKS.add(task)
    task.add_done_callback(_on_done)
    return True


async def summarize(hours: int = 24, limit: int = 20) -> dict[str, Any]:
    """24h（可调）降级汇总：总数、成功数、按原因分组、最近 N 条。

    返回结构稳定；池不可用时 ok=False，调用方（健康端点）照常 200 返回，
    不让观测缺口把整个服务判死。
    """
    safe_hours = max(1, min(int(hours or 24), 24 * 30))
    safe_limit = max(1, min(int(limit or 20), 200))
    try:
        pool = await get_shared_pool()
        await _ensure_table(pool)
        totals = await pool.fetchrow(
            "SELECT count(*)::int AS total, "
            "count(*) FILTER (WHERE success)::int AS succeeded "
            "FROM model_fallback_events "
            "WHERE at >= now() - make_interval(hours => $1::int)",
            safe_hours,
        )
        reasons = await pool.fetch(
            "SELECT reason, count(*)::int AS count, "
            "count(*) FILTER (WHERE success)::int AS succeeded "
            "FROM model_fallback_events "
            "WHERE at >= now() - make_interval(hours => $1::int) "
            "GROUP BY reason ORDER BY count DESC, reason ASC",
            safe_hours,
        )
        recent = await pool.fetch(
            "SELECT at, primary_model, backup_model, reason, success, duration_ms, error "
            "FROM model_fallback_events "
            "WHERE at >= now() - make_interval(hours => $1::int) "
            "ORDER BY at DESC LIMIT $2::int",
            safe_hours,
            safe_limit,
        )
    except Exception as exc:  # noqa: BLE001
        logger.debug("[fallback-ledger] 汇总失败: %s", exc)
        return {
            "ok": False,
            "error": "ledger_unavailable",
            "window_hours": safe_hours,
        }

    total = int(totals["total"]) if totals else 0
    succeeded = int(totals["succeeded"]) if totals else 0
    return {
        "ok": True,
        "window_hours": safe_hours,
        "total": total,
        "succeeded": succeeded,
        "failed": total - succeeded,
        "by_reason": [
            {
                "reason": row["reason"],
                "count": int(row["count"]),
                "succeeded": int(row["succeeded"]),
            }
            for row in reasons
        ],
        "recent": [
            {
                "at": row["at"].isoformat() if row["at"] is not None else None,
                "primary": row["primary_model"],
                "backup": row["backup_model"],
                "reason": row["reason"],
                "success": bool(row["success"]),
                "duration_ms": float(row["duration_ms"]),
                "error": row["error"],
            }
            for row in recent
        ],
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
