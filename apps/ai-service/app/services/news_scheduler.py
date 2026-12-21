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
from urllib.parse import urlparse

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
# 秘书简报失败后的重试间隔(秒)
_BRIEF_RETRY_SECONDS = 600
# 个人微信日报（转账统计 + 群聊精选）失败后的重试间隔(秒)
_PERSONAL_RETRY_SECONDS = 600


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


def should_trigger_daily_brief(
    now: datetime,
    *,
    last_success_date: str | None,
    last_attempt_at: datetime | None,
    retry_seconds: int = _BRIEF_RETRY_SECONDS,
) -> bool:
    """是否该推今天的总管秘书简报(纯函数,便于单测)。

    规则与资讯刷新一致:每天 8:00(UTC+8) 后触发;当天已成功不再推;
    未成功(失败/当时还没绑定微信)按 retry_seconds 冷却重试,避免每 30 秒轰炸。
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


def should_trigger_daily_personal(
    now: datetime,
    *,
    done_date: str | None,
    last_attempt_at: datetime | None,
    target_time: str = "21:00",
    retry_seconds: int = _PERSONAL_RETRY_SECONDS,
) -> bool:
    """是否该推今天的个人微信日报（转账统计 + 群聊精选，纯函数）。

    规则：每天到 target_time（东八区 HH:mm，默认 21:00）后触发；
    当天两项都成功（含用户主动静音/已发过）则不再跑；失败/无绑定按冷却时间重试。
    """
    current = now.astimezone(_CN_TZ) if now.tzinfo else now.replace(tzinfo=_CN_TZ)
    try:
        hour_raw, minute_raw = str(target_time).split(":")
        target_minutes = int(hour_raw) * 60 + int(minute_raw)
    except (ValueError, TypeError):
        target_minutes = 21 * 60
    if current.hour * 60 + current.minute < target_minutes:
        return False
    today = current.strftime("%Y-%m-%d")
    if done_date == today:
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


def _personal_configured() -> bool:
    try:
        from .personal_wechat_secretary import is_personal_wechat_configured  # noqa: PLC0415

        return is_personal_wechat_configured()
    except Exception:  # noqa: BLE001 -- 状态查询不能因可选模块缺失而报错
        return False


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
        self._last_brief_date: str | None = None
        self._last_brief_attempt_at: datetime | None = None
        self._last_transfer_report_date: str | None = None
        self._last_group_digest_date: str | None = None
        self._last_personal_attempt_at: datetime | None = None
        self._personal_running: bool = False
        self._uploaded_personal_running: bool = False
        self._last_uploaded_personal_check_at: datetime | None = None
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
                triggered_refresh = False
                if should_trigger_daily(
                    now,
                    last_success_date=self._last_success_date,
                    last_attempt_at=self._last_attempt_at,
                ):
                    self._last_attempt_at = now
                    self._last_run_date = now.strftime("%Y-%m-%d")
                    self._spawn_task(self._run_daily_refresh())
                    triggered_refresh = True
                # 每日秘书简报独立于资讯刷新成功与否：刷新结束(成功/失败)后即可推，
                # 成功后当天不再推；失败/当时无绑定则 10 分钟后冷却重试。
                if (
                    not triggered_refresh
                    and not self._running
                    and should_trigger_daily_brief(
                        now,
                        last_success_date=self._last_brief_date,
                        last_attempt_at=self._last_brief_attempt_at,
                    )
                ):
                    self._last_brief_attempt_at = now
                    label = now.strftime("%Y-%m-%d")
                    self._spawn_task(self._run_daily_brief(label))
                # 个人微信日报（转账统计 + 群聊精选）：按用户在汇报设置里配的时间推；
                # 两项各自去重/重试，只有本机确实配置了个人微信数据源才会触发。
                if not triggered_refresh and not self._running and not self._personal_running:
                    try:
                        from .personal_wechat_secretary import (  # noqa: PLC0415
                            is_personal_wechat_configured,
                            resolve_personal_report_time,
                        )

                        if is_personal_wechat_configured():
                            target_time = await resolve_personal_report_time()
                            today = now.strftime("%Y-%m-%d")
                            both_done = (
                                self._last_transfer_report_date == today
                                and self._last_group_digest_date == today
                            )
                            if should_trigger_daily_personal(
                                now,
                                done_date=today if both_done else None,
                                last_attempt_at=self._last_personal_attempt_at,
                                target_time=target_time,
                            ):
                                self._last_personal_attempt_at = now
                                self._personal_running = True
                                self._spawn_task(self._run_personal_wechat_daily(today))
                    except Exception as e:  # noqa: BLE001 -- 个人微信是可选腿，不拖垮资讯调度
                        logger.warning("[news_scheduler] 个人微信日报调度检查失败: %s", e)
                # 平台用户上传的个人微信摘要：每人按自己的汇报时间与分类开关推送，
                # 不依赖本机是否登录微信；每 60 秒检查一次，Redis 按用户+日期去重。
                if (
                    not triggered_refresh
                    and not self._running
                    and not self._uploaded_personal_running
                    and (
                        self._last_uploaded_personal_check_at is None
                        or (now - self._last_uploaded_personal_check_at).total_seconds() >= 60
                    )
                ):
                    self._last_uploaded_personal_check_at = now
                    self._uploaded_personal_running = True
                    self._spawn_task(self._run_uploaded_personal_wechat_daily(now.strftime("%Y-%m-%d"), now))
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
                "digest": "handled_by_secretary_brief_scheduler",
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

    async def _run_daily_brief(self, label: str) -> None:
        """推送每日总管秘书简报；成功(已发过/已推送/用户主动静音)当天收口，失败/无绑定留给冷却重试。"""
        try:
            from .secretary_brief import push_daily_secretary_brief  # noqa: PLC0415

            result = await push_daily_secretary_brief(label)
            logger.info("[news_scheduler] 每日秘书简报结果: %s", result)
            pushed = int(result.get("pushed") or 0)
            queued = int(result.get("queued") or 0)
            suppressed = int(result.get("suppressed") or 0)
            if result.get("skipped") == "already_sent" or (
                result.get("ok") and (pushed > 0 or queued > 0 or suppressed > 0)
            ):
                self._last_brief_date = label
        except Exception as e:  # noqa: BLE001 -- 简报是可选腿，不能拖垮资讯刷新
            logger.warning("[news_scheduler] 每日秘书简报推送失败: %s: %s", type(e).__name__, e)

    async def _run_personal_wechat_daily(self, label: str) -> None:
        """推送个人微信转账日报 + 群聊精选；两项各自记完成日，失败项留给冷却重试。"""
        try:
            from .personal_wechat_secretary import push_daily_personal_reports  # noqa: PLC0415

            result = await push_daily_personal_reports(label)
            logger.info("[news_scheduler] 个人微信日报结果: %s", result)
            reports = result.get("reports") or {}
            if isinstance(reports.get("transfer"), dict) and reports["transfer"].get("done"):
                self._last_transfer_report_date = label
            if isinstance(reports.get("group"), dict) and reports["group"].get("done"):
                self._last_group_digest_date = label
        except Exception as e:  # noqa: BLE001 -- 可选腿，不能拖垮资讯刷新
            logger.warning("[news_scheduler] 个人微信日报推送失败: %s: %s", type(e).__name__, e)
        finally:
            self._personal_running = False

    async def _run_uploaded_personal_wechat_daily(self, label: str, now: datetime) -> None:
        """推送平台用户上传的当天个人微信摘要；每个用户按自己的汇报设置与去重键。"""
        try:
            from .personal_wechat_secretary import push_uploaded_personal_reports  # noqa: PLC0415

            result = await push_uploaded_personal_reports(label, now=now)
            if result.get("pushed") or result.get("failed"):
                logger.info("[news_scheduler] 用户上传个人微信日报结果: %s", result)
            else:
                logger.debug("[news_scheduler] 用户上传个人微信日报检查: %s", result)
        except Exception as e:  # noqa: BLE001 -- 可选腿，不能拖垮资讯刷新
            logger.warning(
                "[news_scheduler] 用户上传个人微信日报推送失败: %s: %s", type(e).__name__, e
            )
        finally:
            self._uploaded_personal_running = False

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
            "brief_schedule": "每天 8:00(UTC+8)资讯刷新结束后推每日秘书简报;成功后当天不重发,失败/无绑定 10 分钟冷却重试",
            "last_brief_date": self._last_brief_date,
            "last_brief_attempt_at": (
                self._last_brief_attempt_at.isoformat() if self._last_brief_attempt_at else None
            ),
            "personal_wechat_configured": _personal_configured(),
            "personal_wechat_uploaded_enabled": True,
            "personal_wechat_schedule": "每天按总管汇报设置里的「个人微信日报时间」（默认 21:00，东八区）推送转账日报与群聊精选；支持本机数据源与平台用户上传摘要；成功后当天不重发，失败/无绑定按冷却重试",
            "last_transfer_report_date": self._last_transfer_report_date,
            "last_group_digest_date": self._last_group_digest_date,
            "last_personal_attempt_at": (
                self._last_personal_attempt_at.isoformat() if self._last_personal_attempt_at else None
            ),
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

# ===== 每日资讯摘要推送（总管微信秘书，2026-12-20 立）=====

_NEWS_DIGEST_LINK = "https://www.aizhs.top/news"
_NEWS_DIGEST_LIMIT = 8
_NEWS_DIGEST_DEDUP_PREFIX = "news:digest:sent:"
_NEWS_DIGEST_DEDUP_TTL_SECONDS = 7 * 86400
_NEWS_DIGEST_IMAGE_LIMIT = 3
_OWN_DOMAIN_HOSTS = frozenset({"www.aizhs.top", "aizhs.top", "api.aizhs.top"})


def _resolve_digest_image_url(raw: Any) -> str:
    """把资讯封面转成生产 API 进程可抓取到的绝对地址。

    生产机 hosts 把 www.aizhs.top / api.aizhs.top 指向本机边缘，公网域名在
    生产进程内 fetch 会失败；站内封面和本站域名统一改走 api_service_url 回环。
    """
    value = str(raw or "").strip()
    if not value or len(value) > 2048:
        return ""
    if value.startswith("//"):
        value = f"https:{value}"
    base = str(settings.api_service_url or "").rstrip("/")
    if not base:
        return ""
    if value.startswith("/"):
        return f"{base}{value}"
    parsed = urlparse(value)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return ""
    if (parsed.hostname or "").lower() in _OWN_DOMAIN_HOSTS:
        suffix = parsed.path or "/"
        if parsed.query:
            suffix = f"{suffix}?{parsed.query}"
        return f"{base}{suffix}"
    return value


def select_daily_digest_images(
    items: list[dict[str, Any]], *, limit: int = _NEWS_DIGEST_IMAGE_LIMIT
) -> list[str]:
    """按头条顺序挑出 1–3 张不重复的有效封面，给微信总管随资讯摘要先行推送。"""
    selected: list[str] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        url = _resolve_digest_image_url(item.get("coverImage") or item.get("cover_image"))
        if not url or url in selected:
            continue
        selected.append(url)
        if len(selected) >= limit:
            break
    return selected


def format_daily_news_digest(date_label: str, items: list[dict[str, Any]]) -> str:
    """拼每日资讯摘要文本（纯函数，便于单测）。"""
    lines = [f"【每日 AI 资讯 · {date_label}】"]
    for index, item in enumerate(items, start=1):
        title = str(item.get("title") or "").strip() or "（无标题）"
        lines.append(f"{index}. {title}")
        summary = " ".join(str(item.get("summary") or "").split())
        if summary:
            if len(summary) > 80:
                summary = summary[:79] + "…"
            lines.append(f"   {summary}")
    lines.append(f"查看全部：{_NEWS_DIGEST_LINK}")
    return "\n".join(lines)


async def _load_daily_digest_items(now: datetime) -> list[dict[str, Any]]:
    """取当天（UTC+8 零点起）已发布的资讯；当天为空时回落取最近已发布的。"""
    pool = await get_shared_pool()
    day_start = now.astimezone(_CN_TZ).replace(hour=0, minute=0, second=0, microsecond=0)
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT a.title, a.summary, a.cover_image
            FROM news_articles a
            WHERE a.status = 1 AND a.is_published = true
              AND a.published_at >= $1
            ORDER BY a.published_at DESC
            LIMIT $2
            """,
            day_start,
            _NEWS_DIGEST_LIMIT,
        )
        if not rows:
            rows = await conn.fetch(
                """
                SELECT a.title, a.summary, a.cover_image
                FROM news_articles a
                WHERE a.status = 1 AND a.is_published = true
                ORDER BY COALESCE(a.published_at, a.created_at) DESC
                LIMIT $1
                """,
                _NEWS_DIGEST_LIMIT,
            )
    return [
        {
            "title": row["title"],
            "summary": row["summary"],
            "coverImage": row["cover_image"],
        }
        for row in rows
    ]


async def _master_bound_user_ids() -> list[str]:
    """兼容旧调用名：绑定用户扫描唯一定义在 master_notify.list_bound_user_ids。"""
    from .master_notify import list_bound_user_ids  # noqa: PLC0415

    return await list_bound_user_ids()


async def push_daily_news_digest(date_label: str | None = None) -> dict[str, Any]:
    """把当天已发布的资讯摘要推给所有绑定了总管的用户（走 master_notify，含微信）。

    - 只推一次：Redis `news:digest:sent:<日期>` 去重（7 天过期）；没有任何绑定用户时不算已推。
    - 全部没推出去时释放去重键，当天手动重触发还能再试。
    - 推送失败只记日志并回报，不影响每日刷新本身的状态。
    """
    from .master_notify import _redis_client, notify_master  # noqa: PLC0415 -- 延迟导入避免循环

    now = datetime.now(_CN_TZ)
    label = date_label or now.strftime("%Y-%m-%d")
    redis = _redis_client()
    user_ids = await _master_bound_user_ids()
    if not user_ids:
        return {"ok": True, "skipped": "no_bound_users", "pushed": 0, "date": label}
    dedup_key = f"{_NEWS_DIGEST_DEDUP_PREFIX}{label}"
    if redis is not None:
        try:
            claimed = await redis.set(dedup_key, "1", nx=True, ex=_NEWS_DIGEST_DEDUP_TTL_SECONDS)
        except Exception as error:  # noqa: BLE001 -- 去重读不到时照常推送
            logger.warning("[news_scheduler] 资讯摘要去重键读写失败(照常推送): %s", error)
            claimed = True
        if not claimed:
            return {"ok": True, "skipped": "already_sent", "pushed": 0, "date": label}
    items = await _load_daily_digest_items(now)
    if not items:
        return {"ok": True, "skipped": "no_articles", "pushed": 0, "date": label}
    digest = format_daily_news_digest(label, items)
    images = select_daily_digest_images(items)
    pushed = 0
    failed = 0
    for user_id in user_ids:
        try:
            kwargs: dict[str, Any] = {
                "user_id": user_id,
                "text": digest,
                "source": "news_digest",
            }
            if images:
                kwargs["images"] = images
            result = await notify_master(**kwargs)
            if int(result.get("imPushOk") or 0) > 0:
                pushed += 1
            else:
                failed += 1
        except Exception as error:  # noqa: BLE001 -- 单个用户失败不影响其他用户
            failed += 1
            logger.warning("[news_scheduler] 资讯摘要推给 %s 失败: %s", user_id, error)
    if pushed == 0 and failed > 0 and redis is not None:
        try:
            await redis.delete(dedup_key)
        except Exception as error:  # noqa: BLE001
            logger.warning("[news_scheduler] 释放资讯摘要去重键失败: %s", error)
    logger.info(
        "[news_scheduler] 每日资讯摘要: date=%s articles=%d images=%d users=%d pushed=%d failed=%d",
        label,
        len(items),
        len(images),
        len(user_ids),
        pushed,
        failed,
    )
    return {
        "ok": pushed > 0 or failed == 0,
        "date": label,
        "articles": len(items),
        "images": len(images),
        "users": len(user_ids),
        "pushed": pushed,
        "failed": failed,
    }