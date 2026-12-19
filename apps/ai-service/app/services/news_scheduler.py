# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""资讯板块每日自动刷新调度器(2026-12-19 改为真实信源采集)。

设计要点:
1. 每天 8:00(UTC+8) 起执行真实资讯采集 + 发布 + 存量无封面补图;
   服务 8 点后才启动/重启也会补跑当天,失败后每 10 分钟重试直到成功。
2. 采集走 app.services.news_ingestor:AIHOT 实时信源 + 原文配图/品牌兜底封面,
   不再依赖不稳定的免费 LLM 线路,也不会再生成没有出处的"历史感"文章。
3. 通过环境变量 NEWS_CRON_ENABLED 控制开关(默认 false)。
4. 可通过 POST /api/admin/news/trigger-refresh 手动触发(不影响下次定时触发)。
5. 历史记录在内存中保留最近 30 条(LRU)。
6. 启动时延迟 60s(避免与 schema_check / DB 连接初始化争抢资源)。
"""
from __future__ import annotations

import asyncio
import contextlib
import logging
import os
from collections.abc import Coroutine
from datetime import UTC, datetime
from typing import Any

from app.core.config import settings
from app.core.cn_time import CN_TZ as _CN_TZ
from app.core.db_pool import get_shared_pool
from app.services.news_ingestor import (
    ALLOWED_CATEGORIES,
    backfill_missing_covers,
    ingest_real_news,
)

logger = logging.getLogger(__name__)

# 历史记录上限(内存 LRU,超过自动 pop 最旧的一条)
_HISTORY_LIMIT = 30
# 每日自动入库条数(8 条足够让资讯列表首屏每天都有新内容)
_DAILY_COUNT = 8
# 采集失败后的重试间隔(秒)
_RETRY_SECONDS = 600
# 轮询间隔(秒)
_POLL_SECONDS = 30


def should_trigger_daily(
    now: datetime,
    *,
    last_success_date: str | None,
    last_attempt_at: datetime | None,
    retry_seconds: int = _RETRY_SECONDS,
) -> bool:
    """是否该跑今天的每日刷新(纯函数,便于单测)。

    规则:每天 8:00(UTC+8) 之后即可触发;当天已成功不再跑;失败后按 retry_seconds 冷却重试。
    """
    current = now.astimezone(_CN_TZ) if now.tzinfo else now.replace(tzinfo=_CN_TZ)
    if current.hour < 8:
        return False
    today = current.strftime("%Y-%m-%d")
    if last_success_date == today:
        return False
    if last_attempt_at is not None:
        attempt = (
            last_attempt_at.astimezone(_CN_TZ)
            if last_attempt_at.tzinfo
            else last_attempt_at.replace(tzinfo=_CN_TZ)
        )
        if attempt.strftime("%Y-%m-%d") == today:
            if (current - attempt).total_seconds() < retry_seconds:
                return False
    return True


class HistoryEntry:
    """单次执行的历史记录。"""

    def __init__(
        self,
        triggered_at: str,
        status: str,
        duration_ms: int,
        error: str | None = None,
        extra: dict[str, Any] | None = None,
    ) -> None:
        self.triggered_at = triggered_at
        self.status = status  # "success" | "failed" | "running"
        self.duration_ms = duration_ms
        self.error = error
        self.extra = extra or {}

    def to_dict(self) -> dict[str, Any]:
        return {
            "triggered_at": self.triggered_at,
            "status": self.status,
            "duration_ms": self.duration_ms,
            "error": self.error,
            "extra": self.extra,
        }


class NewsScheduler:
    """资讯板块每日自动刷新调度器(单例)。"""

    def __init__(self) -> None:
        self._task: asyncio.Task[None] | None = None
        self._last_run_date: str | None = None
        self._last_success_date: str | None = None
        self._last_attempt_at: datetime | None = None
        self._history: list[HistoryEntry] = []
        self._running: bool = False
        # 持有 create_task 引用,防止 CPython GC 回收未完成的 task
        self._pending_tasks: set[asyncio.Task[None]] = set()

    # ===== 启停 =====

    def start(self) -> None:
        """启动调度循环(NEWS_CRON_ENABLED 控制开关,默认 false)。"""
        if self._task is not None:
            return
        enabled = (
            os.environ.get("NEWS_CRON_ENABLED", "false").lower() == "true"
            or getattr(settings, "news_cron_enabled", False)
        )
        if not enabled:
            logger.info("[news_scheduler] NEWS_CRON_ENABLED=false, 不启动调度循环")
            return
        self._task = asyncio.create_task(self._loop())
        logger.info("[news_scheduler] loop started, 每天 8:00(UTC+8) 后自动采集真实 AI 资讯")

    async def stop(self) -> None:
        """停止调度循环。"""
        if self._task is None:
            return
        self._task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await self._task
        self._task = None

    def _spawn_task(self, coro: Coroutine[Any, Any, Any]) -> asyncio.Task[None]:
        """创建 task 并持有引用,完成后自动从集合移除。"""
        task = asyncio.create_task(coro)
        self._pending_tasks.add(task)
        task.add_done_callback(self._pending_tasks.discard)
        return task

    # ===== 主循环 =====

    async def _loop(self) -> None:
        """主循环:启动延迟 60s,每 30s 轮询一次;过 8 点即可补跑,失败按冷却重试。"""
        await asyncio.sleep(60)
        while True:
            try:
                now = datetime.now(_CN_TZ)
                if should_trigger_daily(
                    now,
                    last_success_date=self._last_success_date,
                    last_attempt_at=self._last_attempt_at,
                ):
                    self._last_attempt_at = now
                    self._last_run_date = now.strftime("%Y-%m-%d")
                    self._spawn_task(self._run_daily_refresh())
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.warning("[news_scheduler] loop error: %s: %s", type(e).__name__, e)
            await asyncio.sleep(_POLL_SECONDS)

    async def _run_daily_refresh(self) -> None:
        """每日刷新:采真实资讯 → 批量发布 → 存量无封面补图。"""
        if self._running:
            logger.info("[news_scheduler] 上次刷新仍在运行,跳过本次触发")
            return
        self._running = True
        started_at = datetime.now(UTC)
        today = datetime.now(_CN_TZ).strftime("%Y-%m-%d")
        entry = HistoryEntry(
            triggered_at=started_at.isoformat(),
            status="running",
            duration_ms=0,
        )
        self._append_history(entry)

        try:
            logger.info("[news_scheduler] 开始每日真实资讯采集(ingest_real_news)...")
            gen_result = await ingest_real_news(count=_DAILY_COUNT)
            if gen_result.get("inserted", 0) == 0 and not gen_result.get("dailyQuotaReached"):
                raise RuntimeError("真实资讯采集未写入任何文章")
            logger.info(
                "[news_scheduler] 采集完成: generated=%d, inserted=%d, with_covers=%d",
                gen_result.get("generated", 0),
                gen_result.get("inserted", 0),
                gen_result.get("with_covers", 0),
            )

            logger.info("[news_scheduler] 开始批量发布(publish-recent)...")
            pub_result = await self._publish_recent(hours=24)
            logger.info("[news_scheduler] 发布完成: published=%d", pub_result.get("published", 0))

            try:
                backfill = await backfill_missing_covers(limit=300)
                logger.info(
                    "[news_scheduler] 存量无封面补图: scanned=%d, backfilled=%d, failed=%d",
                    backfill.get("scanned", 0),
                    backfill.get("backfilled", 0),
                    backfill.get("failed", 0),
                )
            except Exception as e:
                backfill = {"error": f"{type(e).__name__}: {e}"}
                logger.warning("[news_scheduler] 存量补图失败(不影响本次发布): %s", e)

            entry.status = "success"
            entry.extra = {
                "generated": gen_result.get("generated", 0),
                "inserted": gen_result.get("inserted", 0),
                "with_covers": gen_result.get("with_covers", 0),
                "published": pub_result.get("published", 0),
                "source": gen_result.get("source", "aihot"),
                "dailyQuotaReached": bool(gen_result.get("dailyQuotaReached", False)),
                "backfilled": backfill.get("backfilled", 0),
            }
            self._last_success_date = today
            self._last_run_date = today
        except Exception as e:
            entry.status = "failed"
            entry.error = f"{type(e).__name__}: {e}"
            logger.warning("[news_scheduler] 每日刷新失败: %s", entry.error)
        finally:
            elapsed = int((datetime.now(UTC) - started_at).total_seconds() * 1000)
            entry.duration_ms = elapsed
            self._running = False

    async def _publish_recent(self, hours: int = 24) -> dict[str, Any]:
        """把最近 N 小时内 status=0 (draft) 的 article 批量发布。"""
        if hours < 1 or hours > 168:
            return {"published": 0, "windowHours": hours, "error": "hours 必须在 1-168 之间"}
        pool = await get_shared_pool()
        async with pool.acquire() as conn:
            affected = await conn.fetchval(
                """
                UPDATE news_articles
                SET status = 1,
                    is_published = true,
                    published_at = $1,
                    updated_at = $1
                WHERE status = 0
                  AND created_at > now() - ($2::text || ' hours')::interval
                """,
                datetime.now(_CN_TZ),
                str(hours),
            )
        return {"published": affected or 0, "windowHours": hours}

    # ===== 历史记录 =====

    def _append_history(self, entry: HistoryEntry) -> None:
        """追加历史记录,超过上限自动 pop 最旧。"""
        self._history.append(entry)
        while len(self._history) > _HISTORY_LIMIT:
            self._history.pop(0)

    def list_history(self, limit: int = 30) -> list[dict[str, Any]]:
        """列出历史记录(最新在前)。"""
        items = list(reversed(self._history))
        return [h.to_dict() for h in items[: max(1, min(limit, _HISTORY_LIMIT))]]

    def get_status(self) -> dict[str, Any]:
        """获取调度器状态。"""
        return {
            "running": self._running,
            "last_run_date": self._last_run_date,
            "last_success_date": self._last_success_date,
            "enabled": (
                os.environ.get("NEWS_CRON_ENABLED", "false").lower() == "true"
                or getattr(settings, "news_cron_enabled", False)
            ),
            "schedule": "每天 8:00(UTC+8)后采集真实 AI 资讯,错过自动补跑,失败 10 分钟重试",
            "allowedCategories": sorted(ALLOWED_CATEGORIES),
            "history_count": len(self._history),
        }

    async def trigger_refresh(self) -> dict[str, Any]:
        """立即触发每日刷新(不影响下次定时触发)。返回触发结果。"""
        if self._running:
            return {"ok": False, "error": "刷新任务正在运行中"}
        self._spawn_task(self._run_daily_refresh())
        return {"ok": True, "message": "真实资讯采集任务已触发"}


news_scheduler = NewsScheduler()