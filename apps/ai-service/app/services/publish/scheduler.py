# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""多平台发布调度器(单例)。

职责:
1. 接收发布任务(submit_task),异步并发执行多平台发布
2. 每 60s 轮询 DB,执行 scheduled_at 到期的定时任务
3. 同用户最多 3 个并发任务(超出排队)
4. 不自动重试(由用户手动 /tasks/{id}/retry)
5. 完成后写入 publish_history 表 + 推送通知

DB 表(自动建):
- publish_tasks:  任务主表(id, user_id, content, targets, status, scheduled_at, ...)
- publish_history: 单平台执行历史(task_id, platform, success, url, error, duration_ms)
"""
from __future__ import annotations

import asyncio
import contextlib
import copy
import json
import re
from collections.abc import Coroutine
from dataclasses import replace as _dc_replace
from datetime import UTC, datetime, timedelta
from typing import Any

import asyncpg

from app.core.background_tasks import spawn
from app.core.config import settings
from app.core.db import get_db_conn
from app.core.logging import get_logger

from . import notifications

# Anti-Risk 反风控(2026-07-31 强化):发布前冷却检查 + 风险评分检查,
# 发布后审计日志 + 失败关键词检测 + 自动冷却
from .anti_risk import (
    AuditLogger,
    CooldownManager,
    RiskScore,
    RiskScorer,
    cooldown_duration_for_error,
    get_deduplicator,
    get_monitor,
    get_solver,
)
from .base_adapter import PublishContent, PublishResult, get_adapter
from .content_parser import enrich_content, enrich_content_for_platform
from .credential_compat import normalize_credentials
from .credentials_crypto import decrypt
from .db_write_guard import log_db_write_failure
from .image_uploader import process_external_images
from .metrics_collector import _ensure_metrics_table, collect_metrics
from .platform_rules import truncate_to_platform, validate_content
from .web_fallback import get_web_fallback

logger = get_logger(__name__)

_AUTH_FAILURE_MARKERS = (
    "login", "signin", "sign in", "unauthorized", "401", "403",
    "cookie expired", "cookie 已过期", "请先登录", "登录失效", "登录态失效",
    "登录态已失效", "重新登录", "web_session",
    "redirected to login", "not logged in", "未登录",
)
_CAPTCHA_MARKERS = ("验证码", "captcha", "slider", "滑块", "人机", "turnstile", "cloudflare")
_QUOTA_MARKERS = ("配额", "quota", "还能发 0", "次数已用完", "limit reached")
_BLOCKED_MARKERS = ("实名", "认证", "审核未", "冻结", "封禁", "禁用", "disabled", "no permission")
# 自己的反风控前置拦下(不是平台拒绝):设备图谱/风险评分/冷却。可重试,但要先清掉误报来源。
_RISK_GUARD_MARKERS = (
    "设备关联", "风险评分", "冷却中", "跨会话", "device linkage", "cooldown",
    "fingerprint", "已自动冷却",
)
# 浏览器/驱动缺失:环境问题,补装即可,与内容无关。
_BROWSER_MISSING_MARKERS = (
    "ms-playwright", "executable doesn't exist", "browserType.launch", "playwright not installed",
)
# 选择器/页面结构变动:平台前端改版,补选择器即可。命中它说明已经真进了发布页。
_SELECTOR_MARKERS = (
    "timeouterror", "locator.", "waiting for locator", "input not found", "找不到",
    "未进入文章页", "set_input_files", "title input", "submit-not-called",
    "not found in content manager", "article-title",
)
# 发布动作已发生但拿不到成功信号:最可能是真发成功、判据太弱。必须复核,不能直接记死。
_VERIFY_TIMEOUT_MARKERS = (
    "no success indication", "no redirect", "publish timeout", "stuck=",
    "timeout (no ", "toast not found", "success signal",
)
# 平台入口/资质未就绪:不是脚本问题,账号侧要补东西。
_PLATFORM_NOT_READY_MARKERS = (
    "web_probe", "返回 404", "还没有任何站点", "没有权限", "code=7050",
    "入口已变更", "quota/validation",
)
_CONTENT_REJECTED_MARKERS = (
    "违规", "敏感词", "内容不合规", "审核不通过", "content rejected", "blocked by review",
)


def classify_failure_reason(message: str | None) -> tuple[str, bool]:
    """把失败原文归到稳定类别,并判定是否值得自动重试。

    返回 (kind, retryable)。kind 是给统计和 UI 用的机器标签,retryable 只表示
    "同账号再跑一次有机会成功",不表示立刻重试(风控类要先清缓存/冷却)。

    分类顺序有讲究:先判"自己的前置拦截"和"环境缺失",再判平台侧语义,
    最后才落到 timeout/unknown —— 否则一条 `TimeoutError ... /signin` 会被
    误归成选择器问题,而它其实是登录态失效。
    """
    msg = (message or "").lower()
    if not msg:
        return "empty_error", False
    if any(m.lower() in msg for m in _BROWSER_MISSING_MARKERS):
        return "browser_missing", True
    if any(m.lower() in msg for m in _RISK_GUARD_MARKERS):
        return "risk_guard_blocked", True
    if any(m.lower() in msg for m in _AUTH_FAILURE_MARKERS):
        # 名字沿用既有对外契约 `auth_required`:routers/publish.py 与本文件多处按它
        # 判"需重新登录 + 可 resume",改名会静默废掉前端重登入口。
        return "auth_required", False
    if any(m.lower() in msg for m in _CAPTCHA_MARKERS):
        return "captcha_required", False
    if any(m.lower() in msg for m in _QUOTA_MARKERS):
        return "quota_exhausted", False
    if any(m.lower() in msg for m in _CONTENT_REJECTED_MARKERS):
        return "content_rejected", False
    if any(m.lower() in msg for m in _BLOCKED_MARKERS):
        return "account_blocked", False
    if any(m.lower() in msg for m in _PLATFORM_NOT_READY_MARKERS):
        return "platform_not_ready", False
    if any(m.lower() in msg for m in _VERIFY_TIMEOUT_MARKERS):
        return "verify_timeout", True
    if any(m.lower() in msg for m in _SELECTOR_MARKERS):
        return "selector_missing", True
    return "unknown", True


_CHALLENGE_BY_KIND: dict[str, dict[str, Any]] = {
    "auth_required": {
        "type": "reauth",
        "action": "打开账号池,完成该平台重新登录/扫码,然后调 /publish/tasks/{id}/resume",
    },
    "captcha_required": {
        "type": "captcha",
        "action": "人工完成验证码/滑块后,调 /publish/tasks/{id}/resume",
    },
    "quota_exhausted": {
        "type": "confirm",
        "action": "平台今日配额不足,等配额恢复或换账号",
    },
    "account_blocked": {
        "type": "confirm",
        "action": "账号实名/审核/冻结未解除,处理后再发",
    },
    "platform_not_ready": {
        "type": "confirm",
        "action": "该平台账号缺发布入口/站点/权限,补资质后再发",
    },
    "browser_missing": {
        "type": "env",
        "action": "服务端缺 Playwright 浏览器,检查 PLAYWRIGHT_BROWSERS_PATH 后重试",
    },
    "risk_guard_blocked": {
        "type": "retry",
        "action": "被本地反风控前置拦下,清理设备图谱幽灵键/冷却后重试",
    },
    "selector_missing": {
        "type": "retry",
        "action": "平台页面结构变动,更新选择器后重试",
    },
    "verify_timeout": {
        "type": "verify",
        "action": "发布动作已执行但未取到成功信号,系统会自动复核",
    },
    "content_rejected": {
        "type": "confirm",
        "action": "内容被平台审核拒绝,修改内容后重发",
    },
}

# 有"按标题/内容 id 反查是否真发出去"能力的平台。没在这里的平台,verify_timeout
# 只入库待人工复核,不自动翻成功 —— 宁可少报成功,不可虚报。
_VERIFIABLE_PLATFORMS: frozenset[str] = frozenset({"zhihu", "csdn", "xiaohongshu"})


def _decode_json_field(value: Any, expected_type: type, default: Any) -> Any:
    """asyncpg 的 json/jsonb 列在部分连接配置下返回 str,这里统一解码。

    重试接口只读不写,不能因为驱动把 JSONB 当字符串就误判成"没有目标"。
    """
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except (TypeError, ValueError):
            return default
    return value if isinstance(value, expected_type) else default


def _classify_failure(
    result: PublishResult,
    platform: str,
    account_id: int | None,
) -> None:
    """给失败结果补 error_kind/challenge;成功结果不写。

    2026-12-03 起覆盖**所有**失败路径:前置拦截(凭据缺失/预检/冷却/风险/cookie/设备图谱)
    与适配器失败统一走这里,不再只有 adapter 抛错那一支才写 error_kind。
    旧实现在 29/33 条失败上留空,导致"失败原因分布"只能靠人读文本猜。
    """
    if result.success:
        return
    if result.error_kind and result.error_kind != "unknown":
        return
    kind, retryable = classify_failure_reason(result.error_message)
    result.error_kind = kind
    challenge = _CHALLENGE_BY_KIND.get(kind)
    if challenge:
        result.challenge = {
            **challenge,
            "platform": platform,
            "accountId": account_id,
            "retryable": retryable,
        }
    elif result.challenge is None:
        result.challenge = {
            "type": "retry" if retryable else "confirm",
            "platform": platform,
            "accountId": account_id,
            "retryable": retryable,
            "action": "未知失败,已记录原文;可人工复核后重试" if retryable else "需人工处理",
        }


def _command_tag_count(tag: str | None) -> int:
    """解析 asyncpg 的 DML 命令标签("UPDATE 1"/"DELETE 0")里的行数;异常一律 0。

    AIS-024:CAS 必须靠 rowcount 判定"谁抢到",不能把 execute 成功当命中 ——
    `UPDATE ... WHERE status='scheduled'` 在竞态下会返回 `UPDATE 0`。
    """
    try:
        return int(str(tag).split()[-1])
    except (IndexError, TypeError, ValueError):
        return 0


# 同用户最大并发任务数
_MAX_CONCURRENT_PER_USER = 3
# AIS-024:running 行的租约。超过该时长仍未 finished 视为抢占方已崩溃,回收重排。
_RUNNING_LEASE_SEC = 30 * 60
# 调度器轮询间隔(秒)
_POLL_INTERVAL_SEC = 60
# DB 连接失败指数退避(2026-08-13 立,修复 Postgres 未启动时每 62s 空转重试)
_DB_BACKOFF_BASE_SEC = 5.0
_DB_BACKOFF_MAX_SEC = 300.0

# 指标自动回收(2026-11-28 恢复):只处理 collector 真支持的平台,每轮最多 3 篇,避免同时拉起
# 多个 Playwright 浏览器把发布轮询拖慢。同一 task+platform 6 小时内只采一次。
_METRICS_PLATFORMS = (
    "zhihu", "bilibili", "weibo", "wechat", "douyin", "baijiahao", "xiaohongshu",
    "juejin", "csdn",
)
_METRICS_LOOP_INTERVAL_SEC = 30 * 60
_METRICS_LOOP_WARMUP_SEC = 90
_METRICS_BATCH_SIZE = 3
# 每轮最多扫描 20 条候选,给失败冷却留出后继任务,避免失败任务一直占住队首。
_METRICS_SCAN_SIZE = 20
_METRICS_FAILURE_COOLDOWN_MINUTES = 60
_METRICS_MIN_GAP_HOURS = 6
_METRICS_LOOKBACK_DAYS = 14
# 历史保留上限(内存 LRU)
_HISTORY_LIMIT = 200


class PublishScheduler:
    """多平台发布调度器(单例)。"""

    def __init__(self) -> None:
        self._poll_task: asyncio.Task[None] | None = None
        self._metrics_task: asyncio.Task[None] | None = None
        self._running: dict[str, asyncio.Task[None]] = {}  # task_id -> asyncio.Task
        self._user_running: dict[str, int] = {}  # user_id -> 正在执行的任务数
        # AIS-023:spawn 之后到协程真正启动之间存在窗口,仅靠 `_running` 去重会漏;
        # `_reserved` 在提交侧同步占位,`_run_task` 起跑时摘掉并换成真实 task。
        self._reserved: set[str] = set()
        # AIS-042:task_id -> 属主。`_running` 里只有 Task 引用,运行/历史查询要按主体过滤
        self._task_users: dict[str, str | None] = {}
        self._history: list[dict[str, Any]] = []  # 内存 LRU 历史
        self._started = False
        # 建表/增量迁移只跑一次:每轮 poll 都 ALTER TABLE 需要 ACCESS EXCLUSIVE 锁,
        # 碰上 audit_logs 归档长 COPY 持表锁就会被 command_timeout(10s) 打成
        # TimeoutError → 调度器一路退避 "db unavailable"、定时发布停摆(2026-12-29 实测)。
        self._tables_ready = False
        # 可观测心跳:供 /publish/stats 暴露“调度器是否真在巡检”,不只看进程是否活着。
        # last_poll_at 是“本轮尝试开始时间”,即使 DB 失败也会推进,便于区分死循环/卡住。
        self._last_poll_at: datetime | None = None
        self._last_poll_ok: bool | None = None
        self._last_due_count = 0
        # 指标回收失败冷却:避免同一个失败任务每轮都占住 LIMIT 队首,饿死后面的任务。
        self._metrics_failed_until: dict[tuple[str, str], datetime] = {}
        # 自动回收心跳:让 /publish/stats 能证明后台循环真的跑过,而不是只看进程活着。
        self._metrics_last_at: datetime | None = None
        self._metrics_next_at: datetime | None = None
        self._metrics_last_scanned = 0
        self._metrics_last_attempted = 0
        self._metrics_last_collected = 0
        self._metrics_last_failed = 0
        self._metrics_last_error: str | None = None
        # 持有 spawn 出的 task 引用,避免 CPython GC 回收未完成的 task
        self._pending_tasks: set[asyncio.Task[None]] = set()

    def _spawn_task(self, coro: Coroutine[Any, Any, None]) -> asyncio.Task[None]:
        """创建 task 并持有引用,完成后自动从集合移除。"""
        task = asyncio.create_task(coro)
        self._pending_tasks.add(task)
        task.add_done_callback(self._pending_tasks.discard)
        return task

    def _reserve(self, task_id: str, user_id: str | None) -> bool:
        """提交侧同步占位:task_id 去重 + 每用户并发上限(AIS-023)。

        所有 spawn `_run_task` 的路径(轮询/立即/重试)都必须先占位;占位与
        spawn 之间不许 await,否则同一 task_id 可重入。计数在 `_run_task`
        的 finally 里统一释放,成功/失败/取消/崩溃都不会泄漏。
        """
        if task_id in self._running or task_id in self._reserved:
            return False
        user_key = user_id or "_anonymous"
        if self._user_running.get(user_key, 0) >= _MAX_CONCURRENT_PER_USER:
            return False
        self._reserved.add(task_id)
        self._task_users[task_id] = user_id
        self._user_running[user_key] = self._user_running.get(user_key, 0) + 1
        return True

    def _release_slot(self, task_id: str, user_id: str | None) -> None:
        """释放 `_reserve` 占的位(任务终态/落库失败兜底共用)。"""
        user_key = user_id or "_anonymous"
        self._user_running[user_key] = max(0, self._user_running.get(user_key, 1) - 1)
        self._reserved.discard(task_id)
        self._running.pop(task_id, None)
        self._task_users.pop(task_id, None)

    # ===== 启停 =====

    def start(self) -> None:
        """启动调度器(轮询定时任务)。"""
        if self._started:
            return
        self._started = True
        self._poll_task = asyncio.create_task(self._poll_loop())
        self._metrics_task = asyncio.create_task(self._metrics_loop())
        logger.info("[publish.scheduler] started, poll interval=%ds", _POLL_INTERVAL_SEC)

    async def stop(self) -> None:
        """停止调度器。"""
        self._started = False
        if self._poll_task:
            self._poll_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._poll_task
            self._poll_task = None
        if self._metrics_task:
            self._metrics_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._metrics_task
            self._metrics_task = None
        # 等待所有运行中任务完成(最多 30s)
        if self._running:
            logger.info(
                "[publish.scheduler] waiting %d running tasks to finish",
                len(self._running),
            )
            try:
                await asyncio.wait_for(
                    asyncio.gather(*self._running.values(), return_exceptions=True),
                    timeout=30,
                )
            except TimeoutError:
                for t in self._running.values():
                    t.cancel()
        self._running.clear()
        self._user_running.clear()
        self._reserved.clear()
        self._task_users.clear()

    def status_snapshot(self) -> dict[str, Any]:
        """返回调度器心跳快照(只含运行态,不含任何用户/任务数据)。

        state 语义:
        - stopped:进程内调度器未启动;
        - warming:已启动但还没跑完第一轮巡检(启动后有 30s 预热延迟);
        - stale:最后一轮 DB 不可用,或心跳超过 3 个轮询周期没推进;
        - ok:心跳在预算内且最近一轮 DB 正常。

        用于 /publish/stats 与入口页展示“定时任务真的会被巡检”,避免用户以为
        排期后一定会发,实际调度协程早已停摆。
        """
        now = datetime.now(UTC)
        age_sec = (
            int((now - self._last_poll_at).total_seconds())
            if self._last_poll_at is not None
            else None
        )
        if not self._started:
            state = "stopped"
        elif self._last_poll_at is None:
            state = "warming"
        elif self._last_poll_ok is not True or (
            age_sec is not None and age_sec > _POLL_INTERVAL_SEC * 3
        ):
            state = "stale"
        else:
            state = "ok"

        return {
            "state": state,
            "healthy": state == "ok",
            "started": self._started,
            "lastPollAt": self._last_poll_at.isoformat() if self._last_poll_at else None,
            "lastPollOk": self._last_poll_ok,
            "ageSec": age_sec,
            "pollIntervalSec": _POLL_INTERVAL_SEC,
            "dueCount": self._last_due_count,
            "runningCount": len(self._running),
            "metrics": {
                "lastRunAt": self._metrics_last_at.isoformat() if self._metrics_last_at else None,
                "nextRunAt": self._metrics_next_at.isoformat() if self._metrics_next_at else None,
                "scanned": self._metrics_last_scanned,
                "attempted": self._metrics_last_attempted,
                "collected": self._metrics_last_collected,
                "failed": self._metrics_last_failed,
                "lastError": self._metrics_last_error,
                "intervalSec": _METRICS_LOOP_INTERVAL_SEC,
            },
        }

    # ===== DB 连接 =====

    async def _get_conn(self) -> asyncpg.Connection | None:
        dsn = getattr(settings, "database_url", None)
        if not dsn:
            return None
        try:
            return await get_db_conn()
        except Exception as e:
            logger.warning("[publish.scheduler] db connect failed: %s: %s", type(e).__name__, e)
            return None

    async def _ensure_tables(self, conn: asyncpg.Connection) -> None:
        """确保调度器所需表存在(idempotent)。"""
        await conn.execute(
            """
            CREATE TABLE IF NOT EXISTS publish_tasks (
                id BIGSERIAL PRIMARY KEY,
                task_id VARCHAR(64) UNIQUE NOT NULL,
                user_id VARCHAR(64),
                title VARCHAR(500) NOT NULL,
                format VARCHAR(32) NOT NULL,
                content JSONB NOT NULL,
                targets JSONB NOT NULL,
                status VARCHAR(32) NOT NULL DEFAULT 'pending',
                scheduled_at TIMESTAMPTZ,
                started_at TIMESTAMPTZ,
                finished_at TIMESTAMPTZ,
                results JSONB,
                error TEXT,
                idempotency_key VARCHAR(128),
                request_hash VARCHAR(64),
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
        # 旧表增量迁移:CREATE TABLE IF NOT EXISTS 不会给已存在的表补列。
        await conn.execute(
            "ALTER TABLE publish_tasks ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128)"
        )
        await conn.execute(
            "ALTER TABLE publish_tasks ADD COLUMN IF NOT EXISTS request_hash VARCHAR(64)"
        )
        await conn.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_publish_tasks_idem "
            "ON publish_tasks(user_id, idempotency_key) "
            "WHERE idempotency_key IS NOT NULL"
        )
        await conn.execute(
            """
            CREATE TABLE IF NOT EXISTS publish_history (
                id BIGSERIAL PRIMARY KEY,
                task_id VARCHAR(64) NOT NULL,
                user_id VARCHAR(64),
                platform VARCHAR(32) NOT NULL,
                success BOOLEAN NOT NULL,
                published_url TEXT,
                platform_content_id VARCHAR(255),
                error_message TEXT,
                duration_ms INTEGER DEFAULT 0,
                payload JSONB,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
        await conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_publish_tasks_user_id ON publish_tasks(user_id)"
        )
        await conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_publish_tasks_status ON publish_tasks(status)"
        )
        await conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_publish_tasks_scheduled_at ON publish_tasks(scheduled_at) "
            "WHERE status = 'scheduled'"
        )
        # 2026-12-03:失败原因必须可统计。旧表只有自由文本 error_message,
        # 33 条失败里 29 条 error_kind 为空,统计只能靠人读文本猜。
        # 增量迁移照 _ensure_tables 既有形态(ADD COLUMN IF NOT EXISTS),不重建表。
        await conn.execute(
            "ALTER TABLE publish_history ADD COLUMN IF NOT EXISTS error_kind VARCHAR(48)"
        )
        await conn.execute(
            "ALTER TABLE publish_history ADD COLUMN IF NOT EXISTS error_retryable BOOLEAN"
        )
        await conn.execute(
            "ALTER TABLE publish_history ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ"
        )
        await conn.execute(
            "ALTER TABLE publish_history ADD COLUMN IF NOT EXISTS verification JSONB"
        )
        await conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_publish_history_task_id ON publish_history(task_id)"
        )
        await conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_publish_history_kind ON publish_history(error_kind) "
            "WHERE error_kind IS NOT NULL"
        )

    async def ensure_tables(self) -> None:
        """公开的建表入口;路由需要在提交前查幂等键时复用。"""
        conn = await self._get_conn()
        if conn is None:
            return
        try:
            await self._ensure_tables(conn)
            self._tables_ready = True
        finally:
            await conn.close()

    # ===== 轮询循环 =====

    async def _poll_loop(self) -> None:
        """主轮询循环:每 60s 检查 scheduled_at 到期的任务。

        DB 连接失败时指数退避(5s → 300s 上限),恢复后回落到 _POLL_INTERVAL_SEC,
        避免 Postgres 未启动时高频空转(2026-08-13 立)。
        """
        # 启动延迟 30s,避免与 schema_check/DB 初始化争抢
        await asyncio.sleep(30)
        backoff = _DB_BACKOFF_BASE_SEC
        while self._started:
            self._last_poll_at = datetime.now(UTC)
            self._last_due_count = 0
            try:
                ok = await self._poll_once()
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.warning("[publish.scheduler] poll error: %s: %s", type(e).__name__, e)
                ok = False
            self._last_poll_ok = ok
            if ok:
                backoff = _DB_BACKOFF_BASE_SEC
                await asyncio.sleep(_POLL_INTERVAL_SEC)
            else:
                logger.warning(
                    "[publish.scheduler] db unavailable, backoff %.0fs (max %ds)",
                    backoff,
                    _DB_BACKOFF_MAX_SEC,
                )
                await asyncio.sleep(backoff)
                backoff = min(backoff * 2, _DB_BACKOFF_MAX_SEC)

    async def _metrics_loop(self) -> None:
        """后台指标回收:每 30 分钟补一轮已发布内容的互动快照。"""
        await asyncio.sleep(_METRICS_LOOP_WARMUP_SEC)
        while self._started:
            try:
                await self._metrics_once()
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.warning(
                    "[publish.metrics.auto] round failed: %s: %s",
                    type(e).__name__, e,
                )
                self._metrics_last_error = f"{type(e).__name__}: {e}"
            finally:
                self._metrics_next_at = datetime.now(UTC) + timedelta(
                    seconds=_METRICS_LOOP_INTERVAL_SEC
                )
            await asyncio.sleep(_METRICS_LOOP_INTERVAL_SEC)

    async def _metrics_once(self) -> None:
        """补采一批最近成功、但 6 小时内没有快照的内容。

        只挑 collector 明确支持的平台;每轮 3 篇,避免同时拉起多个浏览器。
        候选顺序:未采过的优先(其中新发布优先),已采过的按上次采集时间
        从旧到新,避免新内容持续插队把老内容饿死。
        采集失败不写入 0 快照,该 task+platform 进入 60 分钟冷却后再重试,
        避免失败任务每轮占住队首。
        """
        await _ensure_metrics_table()
        self._metrics_last_at = datetime.now(UTC)
        self._metrics_last_scanned = 0
        self._metrics_last_attempted = 0
        self._metrics_last_collected = 0
        self._metrics_last_failed = 0
        self._metrics_last_error = None
        conn = await self._get_conn()
        if conn is None:
            self._metrics_last_error = "db unavailable"
            return
        try:
            rows = await conn.fetch(
                """
                SELECT h.task_id, h.platform, h.platform_content_id,
                       t.user_id, t.targets
                FROM publish_history h
                JOIN publish_tasks t ON t.task_id = h.task_id
                LEFT JOIN LATERAL (
                  SELECT MAX(m.collected_at) AS last_collected_at
                  FROM publish_metrics m
                  WHERE m.task_id = h.task_id
                    AND m.platform = h.platform
                ) pm ON true
                WHERE h.success = true
                  AND h.platform = ANY($1::text[])
                  AND h.platform_content_id IS NOT NULL
                  AND h.created_at >= NOW() - ($3 * INTERVAL '1 day')
                  AND (
                    pm.last_collected_at IS NULL
                    OR pm.last_collected_at <= NOW() - ($4 * INTERVAL '1 hour')
                  )
                ORDER BY
                  (pm.last_collected_at IS NULL) DESC,
                  CASE WHEN pm.last_collected_at IS NULL THEN h.created_at END DESC,
                  pm.last_collected_at ASC,
                  h.created_at ASC
                LIMIT $2
                """,
                list(_METRICS_PLATFORMS),
                _METRICS_SCAN_SIZE,
                _METRICS_LOOKBACK_DAYS,
                _METRICS_MIN_GAP_HOURS,
            )
        finally:
            await conn.close()

        started_at = datetime.now(UTC)
        # 过期的失败冷却先清掉，内存只保留仍在冷却中的键。
        self._metrics_failed_until = {
            key: until
            for key, until in self._metrics_failed_until.items()
            if until > started_at
        }

        collected = 0
        attempted = 0
        failed = 0
        for row in rows:
            if collected >= _METRICS_BATCH_SIZE:
                break
            platform = row["platform"]
            task_id = str(row["task_id"])
            key = (task_id, platform)
            cooldown_until = self._metrics_failed_until.get(key)
            if cooldown_until is not None and cooldown_until > datetime.now(UTC):
                continue
            targets = _decode_json_field(row["targets"], list, [])
            raw_account_id = next(
                (
                    t.get("account_id")
                    for t in targets
                    if isinstance(t, dict) and t.get("platform") == platform
                ),
                None,
            )
            if raw_account_id is None:
                continue
            try:
                account_id = int(raw_account_id)
            except (TypeError, ValueError):
                continue
            attempted += 1
            credentials = await self._load_credentials(
                account_id, platform, row["user_id"] or ""
            )
            if credentials is None:
                failed += 1
                self._metrics_failed_until[key] = (
                    datetime.now(UTC) + timedelta(minutes=_METRICS_FAILURE_COOLDOWN_MINUTES)
                )
                logger.info(
                    "[publish.metrics.auto] skip task=%s platform=%s: credentials missing",
                    task_id, platform,
                )
                continue
            metrics = await collect_metrics(
                task_id,
                platform,
                str(row["platform_content_id"]),
                credentials,
                account_id,
                write_zero_on_error=False,
            )
            source = metrics.get("source") or {}
            if source.get("error"):
                failed += 1
                self._metrics_failed_until[key] = (
                    datetime.now(UTC) + timedelta(minutes=_METRICS_FAILURE_COOLDOWN_MINUTES)
                )
                logger.warning(
                    "[publish.metrics.auto] task=%s platform=%s failed: %s",
                    task_id, platform, source["error"],
                )
                continue
            self._metrics_failed_until.pop(key, None)
            collected += 1
        duration_ms = int((datetime.now(UTC) - started_at).total_seconds() * 1000)
        self._metrics_last_scanned = len(rows)
        self._metrics_last_attempted = attempted
        self._metrics_last_collected = collected
        self._metrics_last_failed = failed
        if rows:
            logger.info(
                "[publish.metrics.auto] scanned=%d attempted=%d collected=%d failed=%d duration_ms=%d",
                len(rows), attempted, collected, failed, duration_ms,
            )

    async def _poll_once(self) -> bool:
        """单次轮询:捞起到期任务并提交执行。返回 DB 是否可用(True=正常轮询)。"""
        conn = await self._get_conn()
        if conn is None:
            return False
        try:
            if not self._tables_ready:
                await self._ensure_tables(conn)
                self._tables_ready = True
            now = datetime.now(UTC)
            # AIS-024:租约回收 —— 抢占后进程被 kill(滚动重启/panic)会留下永久
            # running 行,而启动只捞 scheduled,该定时任务从此不再被发布。超过租约
            # 时限仍处于 running 的行视为悬挂,退回 scheduled 等待下一轮重新抢占。
            tag = await conn.execute(
                """
                UPDATE publish_tasks
                SET status = 'scheduled', started_at = NULL, updated_at = $1
                -- 必须把 $1 显式 cast 成 timestamptz:否则 PostgreSQL 会按
                -- 「interval - interval = interval」解析 `$1 - ($2 * INTERVAL ...)`,
                -- 得出 interval,再与 started_at(timestamptz) 比较即报
                -- `operator does not exist: timestamp with time zone < interval`,
                -- 导致每轮轮询失败、定时任务永久不被回收。实测见 2026-11-26。
                WHERE status = 'running' AND started_at < $1::timestamptz - ($2 * INTERVAL '1 second')
                """,
                now,
                _RUNNING_LEASE_SEC,
            )
            reclaimed = _command_tag_count(tag)
            if reclaimed:
                logger.warning(
                    "[publish.scheduler] 回收悬挂 running 任务 %dan(租约 %ds)",
                    reclaimed,
                    _RUNNING_LEASE_SEC,
                )
            rows = await conn.fetch(
                """
                SELECT task_id, user_id, title, format, content, targets
                FROM publish_tasks
                WHERE status = 'scheduled' AND scheduled_at <= $1
                ORDER BY scheduled_at ASC
                LIMIT 20
                """,
                now,
            )
            self._last_due_count = len(rows)
            for r in rows:
                task_id = r["task_id"]
                user_id = r["user_id"] or ""
                # AIS-023:去重与每用户上限与立即提交分支同一份判据(_reserve),先占位后落库
                if not self._reserve(task_id, user_id):
                    continue
                content = PublishContent(
                    format=r["format"],
                    title=r["title"],
                    text=r["content"].get("text") if isinstance(r["content"], dict) else None,
                    file_path=r["content"].get("file_path") if isinstance(r["content"], dict) else None,
                    cover_path=r["content"].get("cover_path") if isinstance(r["content"], dict) else None,
                    html=r["content"].get("html") if isinstance(r["content"], dict) else None,
                    images=r["content"].get("images", []) if isinstance(r["content"], dict) else [],
                    extra=r["content"].get("extra", {}) if isinstance(r["content"], dict) else {},
                )
                targets = r["targets"] if isinstance(r["targets"], list) else []
                # 标记为 running(AIS-023:落库失败要退掉已占的位,否则该任务永久悬挂)
                # AIS-024:CAS —— 两个调度实例同时捞到同一行时,只有 UPDATE 命中
                # (status 仍为 scheduled)的那个实例拿到所有权,另一个放弃并退位。
                try:
                    tag = await conn.execute(
                        "UPDATE publish_tasks SET status='running', started_at=$1, updated_at=$1 "
                        "WHERE task_id=$2 AND status='scheduled'",
                        now,
                        task_id,
                    )
                except Exception:
                    self._release_slot(task_id, user_id)
                    raise
                if _command_tag_count(tag) == 0:
                    logger.info("[publish.scheduler] 抢占失败(已被其他实例取走): %s", task_id)
                    self._release_slot(task_id, user_id)
                    continue
                self._spawn_task(self._run_task(task_id, user_id, content, targets))
            return True
        finally:
            await conn.close()

    # ===== 提交任务 =====

    async def submit_task(
        self,
        task_id: str,
        user_id: str | None,
        content: PublishContent,
        targets: list[dict[str, Any]],  # [{'platform': 'zhihu', 'account_id': 123, 'config': {...}}]
        scheduled_at: datetime | None = None,
        idempotency_key: str | None = None,
        request_hash: str | None = None,
        as_draft: bool = False,
    ) -> dict[str, Any]:
        """提交发布任务。

        scheduled_at 为空 → 立即执行
        scheduled_at 非空 → 写入 DB,等待调度器轮询触发
        as_draft=True → 只落一条 status='draft' 的任务,不执行、不排期;
        必须由人工调确认接口后才会进入调度。
        idempotency_key 非空 → 同 key + 同 request_hash 只落一条,重复调用返回原任务
        """
        # 持久化到 DB
        persisted = False
        conn = await self._get_conn()
        if conn is not None:
            try:
                await self._ensure_tables(conn)
                content_dict = {
                    "text": content.text,
                    "file_path": content.file_path,
                    "cover_path": content.cover_path,
                    "html": content.html,
                    "images": content.images,
                    "extra": content.extra,
                }
                status = "draft" if as_draft else ("scheduled" if scheduled_at else "pending")
                inserted = await conn.fetchrow(
                    """
                    INSERT INTO publish_tasks
                        (task_id, user_id, title, format, content, targets, status,
                         scheduled_at, idempotency_key, request_hash)
                    VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9, $10)
                    ON CONFLICT DO NOTHING
                    RETURNING task_id, status
                    """,
                    task_id,
                    user_id,
                    content.title,
                    content.format,
                    json.dumps(content_dict, ensure_ascii=False),
                    json.dumps(targets, ensure_ascii=False),
                    status,
                    scheduled_at,
                    idempotency_key,
                    request_hash,
                )
                if inserted is None and idempotency_key:
                    existing = await conn.fetchrow(
                        """
                        SELECT task_id, status, request_hash, scheduled_at, created_at
                        FROM publish_tasks
                        WHERE user_id=$1 AND idempotency_key=$2
                        ORDER BY id DESC LIMIT 1
                        """,
                        user_id,
                        idempotency_key,
                    )
                    if existing and existing["request_hash"] and existing["request_hash"] != request_hash:
                        return {
                            "ok": False,
                            "status": "conflict",
                            "error": "idempotency_conflict",
                            "task_id": existing["task_id"],
                        }
                    if existing:
                        return {
                            "ok": True,
                            "task_id": existing["task_id"],
                            "status": existing["status"],
                            "idempotent_replay": True,
                            "scheduled_at": existing["scheduled_at"].isoformat() if existing["scheduled_at"] else None,
                            "created_at": existing["created_at"].isoformat() if existing["created_at"] else None,
                        }
                    # 唯一索引冲突但查不到旧行:宁可报错,不静默吞掉。
                    return {"ok": False, "status": "conflict", "error": "idempotency_conflict"}
                if inserted is None:
                    existing_task = await conn.fetchrow(
                        "SELECT task_id, status, created_at FROM publish_tasks WHERE task_id=$1",
                        task_id,
                    )
                    if existing_task:
                        return {
                            "ok": True,
                            "task_id": existing_task["task_id"],
                            "status": existing_task["status"],
                            "idempotent_replay": True,
                            "created_at": existing_task["created_at"].isoformat() if existing_task["created_at"] else None,
                        }
                if inserted is not None:
                    persisted = True
            except Exception as e:
                logger.warning("[publish.scheduler] db persist failed: %s: %s", type(e).__name__, e)
            finally:
                await conn.close()

        if as_draft:
            if not persisted:
                return {
                    "ok": False,
                    "task_id": task_id,
                    "status": "failed",
                    "error": "draft_persist_failed",
                }
            return {"ok": True, "task_id": task_id, "status": "draft"}

        if scheduled_at:
            return {"ok": True, "task_id": task_id, "status": "scheduled", "scheduled_at": scheduled_at.isoformat()}

        # 立即执行(AIS-023:与轮询分支同款门 —— task_id 去重 + 每用户并发上限,
        # 且先同步占位再 spawn,避免同一 task_id 双击/重放在启动窗口内并发两次)
        if not self._reserve(task_id, user_id):
            user_key = user_id or "_anonymous"
            reason = (
                "task already running"
                if task_id in self._running or task_id in self._reserved
                else "too many running tasks"
            )
            return {
                "ok": False,
                "task_id": task_id,
                "status": "rejected",
                "error": reason,
                "running": self._user_running.get(user_key, 0),
            }
        self._spawn_task(self._run_task(task_id, user_id, content, targets))
        return {"ok": True, "task_id": task_id, "status": "running"}

    # ===== 执行任务 =====

    async def _run_task(
        self,
        task_id: str,
        user_id: str | None,
        content: PublishContent,
        targets: list[dict[str, Any]],
    ) -> None:
        """执行单个发布任务(并发多平台)。"""
        # 计数/去重位已由提交侧 `_reserve` 占好;这里只把占位换成真实 task 句柄
        self._reserved.discard(task_id)
        self._running[task_id] = asyncio.current_task()  # type: ignore[assignment]

        try:
            # 解析内容为 HTML(若未解析)
            try:
                enrich_content(content)
            except Exception as e:
                logger.warning("[publish.scheduler] content parse failed: %s: %s", type(e).__name__, e)

            results: list[PublishResult] = []
            # 并发执行(每平台一个 task)
            coros = [self._run_single_platform(task_id, user_id, content, t) for t in targets]
            if coros:
                # BUG-34①:return_exceptions=True 让单平台异常作为结果返回,gather 会等
                # 全部兄弟协程结束才返回 ⇒ finally 里 pop _running 时不再有"仍在后台
                # 发布"的兄弟协程(旧写法异常立即上抛、兄弟未取消 ⇒ 用户可立刻重提,重复发布)。
                gathered = await asyncio.gather(*coros, return_exceptions=True)
                for target, item in zip(targets, gathered, strict=False):
                    if isinstance(item, BaseException):
                        # 只把异常平台补成失败项,已成功平台的结果原样保留,不整体抹空。
                        results.append(PublishResult(
                            success=False,
                            platform=str(target.get("platform", "")),
                            error_message=f"{type(item).__name__}: {item}",
                        ))
                    else:
                        results.append(item)

            # 汇总
            success_count = sum(1 for r in results if r.success)
            total = len(results)
            if total == 0:
                status = "failed"
                summary = "无目标平台"
            elif success_count == total:
                status = "success"
                summary = f"全部 {total} 个平台发布成功"
            elif success_count > 0:
                status = "partial"
                summary = f"{success_count}/{total} 个平台发布成功"
            else:
                status = "failed"
                summary = f"全部 {total} 个平台发布失败"

            results_payload = [
                {
                    "platform": r.platform,
                    "success": r.success,
                    "published_url": r.published_url,
                    "platform_content_id": r.platform_content_id,
                    "error_message": r.error_message,
                    "error_kind": r.error_kind,
                    "challenge": r.challenge,
                    "duration_ms": r.duration_ms,
                }
                for r in results
            ]

            # 更新 DB
            await self._finish_task_db(task_id, status, results_payload, summary)

            # 推送通知
            try:
                await notifications.notify_publish_complete(
                    task_id=task_id,
                    user_id=user_id,
                    status=status,
                    summary=summary,
                    payload={"results": results_payload},
                )
            except Exception as e:
                logger.warning("[publish.scheduler] notify failed: %s: %s", type(e).__name__, e)

            # 内存历史
            self._append_history({
                "task_id": task_id,
                "user_id": user_id,
                "status": status,
                "summary": summary,
                "success_count": success_count,
                "total": total,
                "results": results_payload,
                "finished_at": datetime.now(UTC).isoformat(),
            })
        except asyncio.CancelledError:
            # BUG-8:task.cancel() 投递的是 BaseException,except Exception 捕不到;
            # 旧实现路由只回响应不写库 ⇒ DB 的 running 行永久悬挂(_poll_once 只捞
            # scheduled,进程重启也不回收)。统一收口:任何取消来源都写回终态 cancelled。
            # shield 保证这次写库不被"再来一次取消"打断。
            with contextlib.suppress(Exception):
                await asyncio.shield(
                    self._finish_task_db(task_id, "cancelled", [], "任务已取消")
                )
            raise
        except Exception as e:
            logger.exception("[publish.scheduler] task crashed: %s", task_id)
            await self._finish_task_db(task_id, "failed", [], f"crashed: {e}")
            raise
        finally:
            # 清理(无论成功/失败/崩溃都执行:并发计数、去重位、running 句柄、属主映射)
            self._release_slot(task_id, user_id)

    async def _run_single_platform(
        self,
        task_id: str,
        user_id: str | None,
        content: PublishContent,
        target: dict[str, Any],
    ) -> PublishResult:
        """执行单平台发布(含凭证解密、进度通知、历史写入)。"""
        platform = target.get("platform", "")
        account_id = target.get("account_id")
        platform_config = target.get("config", {})

        adapter = get_adapter(platform)
        if adapter is not None:
            # 反风控身份键的稳定锚点:适配器实例每次新建(非单例),这里赋值不会跨任务串号
            adapter.db_account_id = account_id
        if adapter is None:
            result = PublishResult(
                success=False, platform=platform,
                error_message=f"adapter not found for platform: {platform}",
            )
            # 2026-08-17:失败也写 history,保证任务详情 platforms 完整
            await self._write_history(task_id, user_id, result)
            return result

        # 取凭证(从 publish_accounts 表解密;AIS-073:带任务 user_id 限定归属)
        credentials = await self._load_credentials(account_id, platform, user_id)
        if credentials is None:
            result = PublishResult(
                success=False, platform=platform,
                error_message=f"credentials not found for account_id={account_id}",
            )
            # 2026-08-17:失败也写 history,保证任务详情 platforms 完整
            await self._write_history(task_id, user_id, result)
            return result

        # 原生适配器缺 API 凭据、但网页 cookie 有效时,切到网页版发布兜底。
        fallback = get_web_fallback(platform, adapter, credentials)
        if fallback is not None:
            adapter = fallback
            adapter.db_account_id = account_id

        # 进度通知
        try:
            await notifications.notify_progress(task_id, user_id, platform, "start")
        except Exception as e:
            logger.warning("publish.scheduler 进度通知(start)失败: %s", e, exc_info=True)

        # ===== R8:发布前规则预检(字数/标签/敏感词)=====
        try:
            validation = validate_content(platform, content, platform_config)
            if not validation.valid:
                err_msg = "发布前预检失败: " + "; ".join(validation.errors)
                logger.warning("[publish.scheduler] %s validation failed: %s", platform, err_msg)
                result = PublishResult(
                    success=False, platform=platform,
                    error_message=err_msg,
                )
                await self._write_history(task_id, user_id, result)
                try:
                    await notifications.notify_progress(
                        task_id, user_id, platform, "failed", err_msg,
                    )
                except Exception as e:
                    logger.warning("publish.scheduler 进度通知(skip)失败: %s", e, exc_info=True)
                return result
            # 自动截断到平台限制(超长内容)
            content = truncate_to_platform(platform, content)
            if validation.warnings:
                logger.info(
                    "[publish.scheduler] %s validation warnings: %s",
                    platform, "; ".join(validation.warnings),
                )
        except Exception as e:
            logger.warning(
                "[publish.scheduler] %s validate_content error: %s: %s",
                platform, type(e).__name__, e,
            )

        # ===== R7 + R6:按平台做专属排版 + 图床替换(深拷贝避免污染其他平台)=====
        platform_content = copy.deepcopy(content)
        try:
            enrich_content_for_platform(platform_content, platform)
        except Exception as e:
            logger.warning(
                "[publish.scheduler] %s enrich_content_for_platform failed: %s: %s",
                platform, type(e).__name__, e,
            )
        try:
            if platform_content.html:
                platform_content.html = await process_external_images(
                    platform_content.html, platform, credentials,
                )
        except Exception as e:
            logger.warning(
                "[publish.scheduler] %s process_external_images failed: %s: %s",
                platform, type(e).__name__, e,
            )

        # ===== Anti-Risk:内容差异化(2026-08-01 深度强化)=====
        # 同内容多平台发布会被识别为机器操作,用 SimHash + 同义词改写做差异化
        account_id_str = str(account_id) if account_id is not None else ""
        if account_id_str:
            try:
                deduplicator = get_deduplicator()
                platform_content = deduplicator.diversify_for_platform(
                    platform_content, platform, account_id_str,
                )
            except Exception as e:
                logger.warning(
                    "[publish.scheduler] %s content diversify failed: %s: %s",
                    platform, type(e).__name__, e,
                )

        # ===== Anti-Risk:发布前冷却检查 + 风险评分检查(2026-07-31 强化)=====
        # 检查账号是否在冷却中(平台风控触发后自动冷却)
        # 检查账号风险评分(高频/高失败率/指纹变化等 → 强制冷却)
        risk_score: RiskScore | None = None
        if account_id_str and platform:
            try:
                cooldown_mgr = CooldownManager.get_instance()
                in_cooldown, cooldown_state = cooldown_mgr.is_in_cooldown(
                    account_id_str, platform,
                )
                if in_cooldown and cooldown_state is not None:
                    remaining = cooldown_mgr.get_remaining_time(
                        account_id_str, platform,
                    )
                    err_msg = (
                        f"账号冷却中(原因: {cooldown_state.reason}),"
                        f"剩余 {remaining}s"
                    )
                    logger.warning(
                        "[publish.scheduler] %s account %s in cooldown: %s",
                        platform, account_id_str, cooldown_state.reason,
                    )
                    result = PublishResult(
                        success=False, platform=platform,
                        error_message=err_msg,
                    )
                    await self._write_history(task_id, user_id, result)
                    try:
                        await notifications.notify_progress(
                            task_id, user_id, platform, "failed", err_msg,
                        )
                    except Exception as e:
                        logger.warning(
                            "publish.scheduler 进度通知(cooldown)失败: %s",
                            e, exc_info=True,
                        )
                    return result

                scorer = RiskScorer.get_instance()
                safe, risk_score = scorer.is_account_safe_to_publish(
                    account_id_str, platform,
                )
                if not safe:
                    cooldown_mgr.enter_cooldown(
                        account_id_str, platform, 3600,
                        f"风险评分过高: {risk_score.score}",
                    )
                    err_msg = (
                        f"账号风险评分过高({risk_score.score}/100),"
                        f"已进入 1 小时冷却。"
                        f"风险因素: {'; '.join(risk_score.factors)}"
                    )
                    logger.warning(
                        "[publish.scheduler] %s account %s risk too high: %d",
                        platform, account_id_str, risk_score.score,
                    )
                    result = PublishResult(
                        success=False, platform=platform,
                        error_message=err_msg,
                    )
                    await self._write_history(task_id, user_id, result)
                    try:
                        await notifications.notify_progress(
                            task_id, user_id, platform, "failed", err_msg,
                        )
                    except Exception as e:
                        logger.warning(
                            "publish.scheduler 进度通知(risk)失败: %s",
                            e, exc_info=True,
                        )
                    return result
            except Exception as e:
                logger.warning(
                    "[publish.scheduler] %s anti_risk pre-check error: %s: %s",
                    platform, type(e).__name__, e,
                )

        # ===== Anti-Risk:Cookie 健康度检查(2026-08-01 深度强化)=====
        # 发布前检查 Cookie 是否过期/即将过期,避免发布时才发现失效
        if account_id_str and platform:
            try:
                cookie_monitor = get_monitor()
                cookie_health = await cookie_monitor.check_cookie_health(
                    account_id_str, platform, credentials,
                )
                if cookie_health.status in ("expired", "invalid"):
                    # 2026-09-15 修复死锁:status=invalid 表示"从未实测过"(fail-closed
                    # 默认值),不阻断——真实登录态由适配器 publish 内的 /signin 重定向
                    # 检测兜底;否则扫码刷新凭据后仍被旧缓存永久拦截,只能重扫死循环。
                    # 仅 status=expired(有实测过期证据)才在此拦截。
                    if cookie_health.status == "expired":
                        err_msg = "Cookie 已过期或无效,请重新登录"
                        logger.warning(
                            "[publish.scheduler] %s account %s cookie expired,预检拦截",
                            platform, account_id_str,
                        )
                        result = PublishResult(
                            success=False, platform=platform,
                            error_message=err_msg,
                            error_kind="auth_required",
                            challenge={
                                "type": "reauth",
                                "platform": platform,
                                "accountId": account_id,
                                "action": "完成该平台重新登录后,调 /publish/tasks/{id}/resume",
                            },
                        )
                        await self._write_history(task_id, user_id, result)
                        try:
                            await notifications.notify_progress(
                                task_id, user_id, platform, "failed", err_msg,
                            )
                        except Exception as e:
                            logger.warning(
                                "publish.scheduler 进度通知(cookie)失败: %s",
                                e, exc_info=True,
                            )
                        return result
                    logger.info(
                        "[publish.scheduler] %s account %s cookie health=invalid(未实测),跳过预检拦截,交由适配器实测",
                        platform, account_id_str,
                    )
                elif cookie_health.status == "expiring_soon":
                    # 即将过期:记录但不阻塞(适配器发布时会自动续期)
                    logger.info(
                        "[publish.scheduler] %s account %s cookie 即将过期(剩余 %d 天)",
                        platform, account_id_str, cookie_health.days_until_expiry,
                    )
            except Exception as e:
                logger.warning(
                    "[publish.scheduler] %s cookie health check error: %s: %s",
                    platform, type(e).__name__, e,
                )

        # ===== Anti-Risk:设备关联图谱检测(2026-08-01 深度强化)=====
        # 发布前检测账号是否与其他账号共享设备/IP/指纹/UA(跨会话持久化检测)
        # 委托 DeviceGraphGuard.detect_linkage,命中关联则记录风险事件 + 自动冷却
        if account_id_str:
            try:
                from .anti_risk import CrossAccountGuard
                from .anti_risk.account_identity import (
                    resolve_account_id,
                    row_id_from_account_id,
                )

                # 检测键必须与 browser_factory 登记绑定用的键**同源**:此前这里传数据库行 id("12"),
                # 而登记用的是适配器派生键(csdn_db12 形态)⇒ 两个键空间永不相交,联动检测
                # 对被检账号永远查不到它自己的绑定,这道防护在正常发布路径上等于没生效。
                # 行 id 已是稳定锚点,故两侧都经同一出口算键。
                identity_key = resolve_account_id(platform, {}, account_id)
                cross_guard = CrossAccountGuard.get_instance()
                # 归属作用域：一个人运营十几个平台账号是**本产品的前提**，它们天然同一台机器、
                # 同一个 UA。不作用域化时每次发布都会自己给自己判一次"跨会话关联"并自动冷却 1h
                # （2026-09-27 实测：16 个账号在 UA 维度命中 3 组，第二篇推广文就是这样被拦下的）。
                # 查不到主人的键（字段哈希档 / legacy 档）一律照旧计入 —— 保守方向不能反。
                owner_by_row = await self._load_account_owners()
                # 账号删除/重建后,旧键仍留在设备图谱里,会被当成"另一个账号与本账号同设备"
                # 误判高危并冷却 1h(2026-11-26 实测:头条号被 xiaohongshu_db27、
                # qq_legacy-... 两个幽灵键拦下,risk=100)。归属表查到了才清,查不到不动。
                if owner_by_row:
                    try:
                        from .anti_risk.device_graph_guard import get_device_graph_guard

                        known_ids = {
                            int(account_key)
                            for account_key in owner_by_row
                            if str(account_key).isdigit()
                        }
                        await get_device_graph_guard().prune_orphan_bindings(known_ids)
                    except Exception as e:  # noqa: BLE001
                        logger.warning(
                            "[publish.scheduler] 清理幽灵设备绑定失败(不影响发布): %s: %s",
                            type(e).__name__, e,
                        )

                def _owner_of(key: str, _m: dict[str, str] = owner_by_row) -> str | None:
                    rid = row_id_from_account_id(key)
                    return _m.get(rid) if rid else None

                is_linked, linkage_risk, linkage_types = (
                    await cross_guard.async_check_device_linkage(identity_key, owner_of=_owner_of)
                )
                if is_linked and linkage_risk >= 60:
                    # 高危关联(>=60):自动冷却 1h + 记录风险事件
                    cooldown_mgr = CooldownManager.get_instance()
                    cooldown_mgr.enter_cooldown(
                        account_id_str, platform, 3600,
                        f"设备关联图谱检测命中({','.join(linkage_types)},风险={linkage_risk})",
                    )
                    audit = AuditLogger()
                    audit.log_risk_event(
                        account_id_str, platform,
                        "device_linkage_detected",
                        "critical",
                        {
                            "linkage_types": linkage_types,
                            "risk_score": linkage_risk,
                        },
                    )
                    err_msg = (
                        f"账号检测到跨会话设备关联"
                        f"(类型:{','.join(linkage_types)},风险:{linkage_risk}/100),"
                        f"已自动冷却 1h,请检查账号隔离配置"
                    )
                    logger.warning(
                        "[publish.scheduler] %s account %s device linkage: %s",
                        platform, account_id_str, err_msg,
                    )
                    result = PublishResult(
                        success=False, platform=platform,
                        error_message=err_msg,
                    )
                    await self._write_history(task_id, user_id, result)
                    try:
                        await notifications.notify_progress(
                            task_id, user_id, platform, "failed", err_msg,
                        )
                    except Exception as e:
                        logger.warning(
                            "publish.scheduler 进度通知(device_linkage)失败: %s",
                            e, exc_info=True,
                        )
                    return result
                if is_linked:
                    # 中低危关联(<60):仅记录警告,不阻塞发布
                    logger.info(
                        "[publish.scheduler] %s account %s 设备关联风险较低(%d),继续发布",
                        platform, account_id_str, linkage_risk,
                    )
            except Exception as e:
                logger.warning(
                    "[publish.scheduler] %s device linkage check error: %s: %s",
                    platform, type(e).__name__, e,
                )

        # ===== Anti-Risk B5: 时区地理一致性校验(2026-08-01 终极强化)=====
        # 校验账号绑定的代理 IP 与 profile 时区是否一致(不一致 → warning,不阻塞)
        # TimezoneGeoValidator.validate 接受字符串参数(account_id/timezone/proxy_ip/language),
        # 无需 BrowserContext,scheduler 层可调用;字段缺失则跳过(不阻塞发布)
        if account_id_str:
            try:
                proxy_ip = str(platform_config.get("proxy_ip") or credentials.get("proxy_ip") or "")
                tz = str(platform_config.get("timezone") or "")
                lang = str(platform_config.get("language") or "")
                if proxy_ip and tz:
                    from .anti_risk import get_timezone_geo_validator
                    geo_validator = get_timezone_geo_validator()
                    geo_report = await geo_validator.validate(
                        account_id_str, tz, proxy_ip, lang,
                    )
                    if not geo_report.consistent:
                        logger.warning(
                            "[publish.scheduler] %s account %s 时区-地理不一致: %s"
                            "(profile 可能需要修正,不阻塞发布)",
                            platform, account_id_str, geo_report.suggestion,
                        )
                else:
                    logger.debug(
                        "[publish.scheduler] %s account %s 跳过 B5:缺少 proxy_ip/timezone 配置",
                        platform, account_id_str,
                    )
            except Exception as e:
                logger.warning(
                    "[publish.scheduler] %s timezone-geo check error: %s: %s",
                    platform, type(e).__name__, e,
                )

        # ===== Anti-Risk B6: TLS 指纹建议(2026-08-01 终极强化)=====
        # 为账号绑定固定 TLS 配置推荐(跨会话稳定),注入 platform_config 传给 adapter
        # 注意:Python Playwright 无法修改真实 TLS 握手,adapter 层可用此配置做 UA-TLS 一致性注入
        if account_id_str:
            try:
                from .anti_risk import get_tls_recommendation
                tls_profile = get_tls_recommendation(account_id_str)
                platform_config["tls_profile"] = tls_profile.to_dict()
                logger.debug(
                    "[publish.scheduler] %s account %s TLS 配置已注入: %s",
                    platform, account_id_str, tls_profile.browser_name,
                )
            except Exception as e:
                logger.warning(
                    "[publish.scheduler] %s tls recommendation error: %s: %s",
                    platform, type(e).__name__, e,
                )

        started = datetime.now(UTC)
        try:
            result = await adapter.publish(platform_content, credentials, platform_config)
        except Exception as e:
            result = PublishResult(
                success=False, platform=platform,
                error_message=f"{type(e).__name__}: {e}",
            )
        elapsed = int((datetime.now(UTC) - started).total_seconds() * 1000)
        result.duration_ms = elapsed
        _classify_failure(result, platform, account_id)

        # ===== 2026-12-03:可复核失败先复核再判死 =====
        # 旧口径把"发布动作已执行但没等到成功信号"直接记失败,而这类里相当一部分
        # 是真发成功、判据太弱(实测 11/37 条,平均 79 秒,占失败总耗时 53%)。
        # 现在对 verify_timeout 且平台可核验的,去平台侧按标题反查一次:
        # 查到了就翻成功并留证据,查不到才保留失败(verification 一并入库)。
        if (
            not result.success
            and result.error_kind == "verify_timeout"
            and account_id is not None
            and platform in _VERIFIABLE_PLATFORMS
        ):
            result = await self._recover_by_verification(
                platform=platform,
                credentials=credentials,
                content=platform_content,
                db_account_id=account_id,
                result=result,
            )

        # 发布器刚撞到登录失效 → 立即回写账号池,不等下一轮 45–60 分钟体检。
        if not result.success and account_id is not None:
            try:
                from .session_keeper import mark_publish_auth_failure

                await mark_publish_auth_failure(
                    int(account_id), platform, result.error_message or "",
                )
            except Exception as e:  # noqa: BLE001 —— 状态回写失败不能吞掉发布结果
                logger.warning(
                    "[publish.scheduler] %s account %s 发布失败回写状态异常: %s",
                    platform, account_id, e,
                )

        # ===== 发布后存活监测 + 自动修复重提(2026-09-15 新增)=====
        # 内容平台(知乎等)会在发布后数分钟内做内容风控,营销外链类内容被静默移除。
        # 后台看护:180s 后 API 实核;被移除 → 自动去外链重提一次并全程留痕。
        if (
            result.success
            and result.published_url
            and result.platform_content_id
            and platform == "zhihu"
        ):
            spawn(
                _survival_watch_zhihu(
                    scheduler=self,
                    task_id=task_id,
                    user_id=user_id,
                    content=platform_content,
                    content_id=str(result.platform_content_id),
                    credentials=credentials,
                    platform_config=platform_config,
                    adapter=adapter,
                    attempt=1,
                ),
                name="publish-survival-watch",
            )
            logger.info(
                "[publish.scheduler] %s 存活看护已启动 task=%s content_id=%s",
                platform, task_id, result.platform_content_id,
            )

        # ===== Anti-Risk:验证码失败重试(2026-08-01 深度强化)=====
        # 发布失败且错误含验证码关键词时,记录验证码事件(供适配器后续处理)
        # 注意:scheduler 无 Page 访问权限,实际验证码解决需适配器集成 CaptchaSolver
        if not result.success and account_id_str:
            error_msg = result.error_message or ""
            captcha_keywords = ("验证", "captcha", "slider", "滑块", "人机")
            if any(kw in error_msg.lower() or kw in error_msg for kw in captcha_keywords):
                logger.info(
                    "[publish.scheduler] %s account %s 发布遇到验证码,记录事件",
                    platform, account_id_str,
                )
                try:
                    solver = get_solver()
                    # 记录验证码事件到风险评分(提高该账号风险等级)
                    scorer = RiskScorer.get_instance()
                    scorer.record_risk_event(
                        account_id_str, platform, "platform_risk_trigger",
                        {"error": error_msg, "captcha_detected": True},
                    )
                    # 若配置了第三方打码服务,记录可用性(适配器可读取此标志)
                    if solver._provider != "none":
                        logger.info(
                            "[publish.scheduler] %s 第三方打码服务已配置(%s),"
                            "适配器可集成 CaptchaSolver 自动处理",
                            platform, solver._provider,
                        )
                except Exception as e:
                    logger.warning(
                        "[publish.scheduler] %s captcha event record failed: %s",
                        platform, e,
                    )

        # ===== Anti-Risk:发布后审计 + 风险事件记录 + 失败关键词检测(2026-07-31 强化)=====
        # 成功:记录 publish_success 事件(风险评分衰减)
        # 失败:检查错误信息是否含风控关键词 → 自动冷却 + 记录 platform_risk_trigger
        #       非风控失败 → 记录 publish_failed + 累计连续失败次数(达 3 次自动冷却)
        if account_id_str and platform:
            try:
                audit = AuditLogger.get_instance()
                score_val = risk_score.score if risk_score is not None else 0
                audit.log_publish_attempt(
                    account_id_str, platform, result.success, score_val,
                    result.duration_ms,
                    {
                        "published_url": result.published_url,
                        "error_message": result.error_message,
                        "task_id": task_id,
                    },
                )

                scorer = RiskScorer.get_instance()
                cooldown_mgr = CooldownManager.get_instance()
                if result.success:
                    scorer.record_risk_event(
                        account_id_str, platform, "publish_success",
                        {"url": result.published_url},
                    )
                    cooldown_mgr.record_success(account_id_str, platform)
                else:
                    error_msg = result.error_message or ""
                    if RiskScorer.is_platform_risk_error(error_msg):
                        # 平台风控触发:按错误关键词严重度冷却
                        duration, reason = cooldown_duration_for_error(error_msg)
                        if duration > 0:
                            cooldown_mgr.enter_cooldown(
                                account_id_str, platform, duration, reason,
                            )
                            audit.log_cooldown_event(
                                account_id_str, platform, "enter",
                                reason, duration,
                            )
                        scorer.record_risk_event(
                            account_id_str, platform, "platform_risk_trigger",
                            {"error": error_msg},
                        )
                    else:
                        # 普通失败:记录 + 累计连续失败(达 3 次自动冷却 1h)
                        scorer.record_risk_event(
                            account_id_str, platform, "publish_failed",
                            {"error": error_msg},
                        )
                        cd_state = cooldown_mgr.record_failure(
                            account_id_str, platform,
                        )
                        if cd_state is not None:
                            audit.log_cooldown_event(
                                account_id_str, platform, "enter",
                                cd_state.reason, 3600,
                            )
            except Exception as e:
                logger.warning(
                    "[publish.scheduler] %s anti_risk post-check error: %s: %s",
                    platform, type(e).__name__, e,
                )

        # ===== Anti-Risk B7: 行为熵分析(2026-08-01 终极强化)=====
        # 分析本账号近期发布间隔序列的香农熵,熵值过低(行为过于规律)→ 记录风险事件
        # 数据源:publish_history 表查询近期成功发布的间隔时间(秒),样本<5 跳过
        if account_id_str and user_id:
            try:
                from .anti_risk import BEHAVIOR_TYPE, get_entropy_analyzer
                conn_b7 = await self._get_conn()
                if conn_b7 is not None:
                    try:
                        rows_b7 = await conn_b7.fetch(
                            """
                            SELECT EXTRACT(EPOCH FROM created_at)::float8 AS ts
                            FROM publish_history
                            WHERE user_id = $1 AND platform = $2 AND success = TRUE
                            ORDER BY created_at DESC
                            LIMIT 10
                            """,
                            user_id, platform,
                        )
                        if len(rows_b7) >= 5:
                            # rows 倒序(最新在前),反转为正序后计算相邻间隔
                            ts_list: list[float] = [
                                float(r["ts"]) for r in reversed(rows_b7)
                            ]
                            intervals_b7: list[float] = [
                                ts_list[i + 1] - ts_list[i]
                                for i in range(len(ts_list) - 1)
                            ]
                            if len(intervals_b7) >= 5:
                                entropy_report = get_entropy_analyzer().analyze(
                                    intervals_b7, BEHAVIOR_TYPE,
                                )
                                if not entropy_report.is_human_like:
                                    logger.warning(
                                        "[publish.scheduler] %s account %s 行为熵值异常"
                                        "(%.2f,%s),发布间隔过于规律",
                                        platform, account_id_str,
                                        entropy_report.shannon_entropy,
                                        entropy_report.suggestion,
                                    )
                                    audit_b7 = AuditLogger.get_instance()
                                    audit_b7.log_risk_event(
                                        account_id_str, platform,
                                        "low_behavior_entropy",
                                        "warning",
                                        entropy_report.to_dict(),
                                    )
                    finally:
                        await conn_b7.close()
            except Exception as e:
                logger.warning(
                    "[publish.scheduler] %s behavior entropy analysis error: %s: %s",
                    platform, type(e).__name__, e,
                )

        # 写历史
        await self._write_history(task_id, user_id, result)

        # 进度通知
        try:
            await notifications.notify_progress(
                task_id, user_id, platform,
                "success" if result.success else "failed",
                result.error_message or "",
            )
        except Exception as e:
            logger.warning("publish.scheduler 进度通知(end)失败: %s", e, exc_info=True)

        return result

    async def _load_credentials(
        self,
        account_id: int | None,
        platform: str,
        user_id: str | None,
    ) -> dict[str, Any] | None:
        """从 publish_accounts 表加载并解密凭证(AIS-073:须归属任务 user_id)。

        查询口径带 user_id,防止调用链上游漏校验时用他人账号凭证代发。
        """
        # fail-closed:缺归属主体时直接拒绝,连库都不碰 —— 否则 user_id=NULL 的查询
        # 语义依赖驱动/列约束(历史上就有 `WHERE user_id=$3` 传 None 全落空的隐式行为),
        # 且会给攻击面留一次不必要的出站。
        if account_id is None or not user_id:
            return None
        conn = await self._get_conn()
        if conn is None:
            return None
        try:
            row = await conn.fetchrow(
                "SELECT credentials_enc FROM publish_accounts "
                "WHERE id=$1 AND platform=$2 AND user_id=$3",
                account_id,
                platform,
                user_id,
            )
            if not row:
                return None
            cipher = row["credentials_enc"]
            if not cipher:
                return None
            return normalize_credentials(platform, decrypt(cipher))
        except Exception as e:
            logger.warning(
                "[publish.scheduler] load credentials failed: %s: %s", type(e).__name__, e
            )
            return None
        finally:
            await conn.close()

    async def _load_account_owners(self) -> dict[str, str]:
        """`publish_accounts` 行 id → user_id 的一次性映射（设备关联检测的归属解析器用）。

        失败方向刻意是**返回空表**而不是抛：空表 ⇒ 所有候选都"查不到主人" ⇒ 判据退回本次改动前
        的保守行为（照样计入关联、照样冷却）。也就是说这条降级**只会多拦不会少拦**，
        所以它可以只喊一行 warning 而不阻断发布 —— 反过来的降级方向（查不到就当同主人放行）
        等于给关联检测开后门，那是不可接受的。
        """
        conn = await self._get_conn()
        if conn is None:
            # `_get_conn` 自己就把失败咽成 None 了(它另有 12 处调用方按 None 处理)。
            # 本函数必须显式接住这一格,否则下面 `conn.fetch` 抛 AttributeError 会把整次发布打断。
            logger.warning("[publish.scheduler] 归属映射取不到连接,设备关联检测按保守口径执行")
            return {}
        try:
            rows = await conn.fetch("SELECT id, user_id FROM publish_accounts")
            return {str(r["id"]): str(r["user_id"]) for r in rows if r["user_id"] is not None}
        except Exception as e:  # noqa: BLE001
            logger.warning(
                "[publish.scheduler] 归属映射查询失败,设备关联检测按保守口径执行: %s",
                type(e).__name__,
            )
            return {}
        finally:
            await conn.close()

    async def _recover_by_verification(
        self,
        *,
        platform: str,
        credentials: dict[str, Any],
        content: PublishContent,
        db_account_id: int | str | None,
        result: PublishResult,
    ) -> PublishResult:
        """对"拿不到成功信号"的失败做一次平台侧反查。

        成功条件:平台后台按标题/内容 id 真找到了这条内容。
        只做一次,总超时 150s —— 复核本身不能把任务拖成僵尸。
        """
        from .post_publish_verifier import verify_published

        title = (content.title or "").strip()
        content_id = str(result.platform_content_id or "").strip()
        verification: dict[str, Any] = {}
        try:
            verification = await asyncio.wait_for(
                verify_published(
                    platform,
                    credentials,
                    content_id,
                    title,
                    db_account_id,
                ),
                timeout=150,
            )
        except TimeoutError:
            verification = {
                "checked_at": datetime.now(UTC).isoformat(),
                "passed": False,
                "issues": ["verification timeout(150s)"],
            }
        except Exception as e:
            verification = {
                "checked_at": datetime.now(UTC).isoformat(),
                "passed": False,
                "issues": [f"verification exception: {type(e).__name__}: {e}"],
            }

        payload = dict(result.payload or {})
        payload["verification"] = verification
        result.payload = payload

        if verification.get("passed"):
            found_url = str(verification.get("found_url") or "").strip()
            found_id = str(verification.get("found_note_id") or "").strip()
            logger.info(
                "[publish.scheduler] %s 失败复核翻成功: title=%r found_id=%s",
                platform, title[:40], found_id or "-",
            )
            result.success = True
            result.error_message = None
            result.error_kind = None
            result.challenge = None
            if found_url:
                result.published_url = found_url
            if found_id:
                result.platform_content_id = found_id
            payload["recovered_by"] = "post_publish_verification"
        else:
            logger.info(
                "[publish.scheduler] %s 复核未通过,保留失败: %s",
                platform, "; ".join(verification.get("issues") or [])[:200],
            )
        return result

    async def _write_history(
        self, task_id: str, user_id: str | None, result: PublishResult
    ) -> None:
        """写入 publish_history 表。

        2026-12-03:写库前强制过一遍 `_classify_failure` —— 任何失败路径
        (凭据缺失/预检/冷却/风险评分/cookie/设备图谱/适配器报错)都必须带 error_kind,
        否则"失败原因分布"又回到只能读文本猜的状态。
        """
        _classify_failure(result, result.platform, None)
        conn = await self._get_conn()
        if conn is None:
            return
        try:
            await self._ensure_tables(conn)
            _, retryable = classify_failure_reason(result.error_message) if not result.success else ("", None)
            await conn.execute(
                """
                INSERT INTO publish_history
                (task_id, user_id, platform, success, published_url, platform_content_id,
                 error_message, duration_ms, payload, error_kind, error_retryable, verification)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12::jsonb)
                """,
                task_id,
                user_id,
                result.platform,
                result.success,
                result.published_url,
                result.platform_content_id,
                result.error_message,
                result.duration_ms,
                json.dumps(result.payload or {}, ensure_ascii=False),
                result.error_kind,
                retryable,
                json.dumps(result.payload.get("verification"), ensure_ascii=False)
                if isinstance(result.payload, dict) and result.payload.get("verification")
                else None,
            )
        except Exception as e:
            # 撞主键 = 序列落后,表现是"任务判 failed 而库里一行审计都没有"—— 这类失败必须响
            log_db_write_failure(
                logger, e, table="publish_history", prefix="[publish.scheduler]"
            )
        finally:
            await conn.close()

    async def _finish_task_db(
        self, task_id: str, status: str, results: list[dict[str, Any]], summary: str
    ) -> None:
        """更新任务状态为已完成。"""
        conn = await self._get_conn()
        if conn is None:
            return
        try:
            # 2026-08-17 修复:asyncpg 对 UPDATE SET 子句的 $1 推断为 text,
            # 与 CASE WHEN $1='failed' 的 varchar 比较冲突 → AmbiguousParameterError →
            # 写库静默失败,任务状态永久 pending。彻底解法:把"是否 failed"拆成独立布尔参数 $3,
            # $1 只出现在 SET status=$1(唯一上下文),不再参与比较,无类型歧义。
            await conn.execute(
                """
                UPDATE publish_tasks
                SET status=$1, results=$2::jsonb, finished_at=NOW(), updated_at=NOW(),
                    error=CASE WHEN $3 THEN $4 ELSE error END
                WHERE task_id=$5
                """,
                status,
                json.dumps(results, ensure_ascii=False),
                status == "failed",
                summary,
                task_id,
            )
        except Exception as e:
            logger.warning("[publish.scheduler] finish task db failed: %s: %s", type(e).__name__, e)
        finally:
            await conn.close()

    def _append_history(self, entry: dict[str, Any]) -> None:
        """追加内存历史(LRU)。"""
        self._history.append(entry)
        while len(self._history) > _HISTORY_LIMIT:
            self._history.pop(0)

    # ===== 公开 API =====

    def list_running(self, owner_user_id: str | None = None) -> list[str]:
        """列出正在执行的 task_id。

        AIS-042:`owner_user_id=None` 是系统级/admin 视角(全站);带主体时只回该主体
        的任务(历史条目里本就带 user_id,这里按 `_task_users` 映射对齐)。
        """
        if owner_user_id is None:
            return list(self._running.keys())
        return [
            task_id
            for task_id in self._running
            if self._task_users.get(task_id) == owner_user_id
        ]

    def list_history(
        self, limit: int = 50, owner_user_id: str | None = None
    ) -> list[dict[str, Any]]:
        """列出最近 N 条历史(内存,倒序)。

        AIS-042:带主体时按条目 `user_id` 过滤,避免把他人 task_id/发布地址一并回出。
        """
        entries = list(reversed(self._history))
        if owner_user_id is not None:
            entries = [e for e in entries if e.get("user_id") == owner_user_id]
        return entries[: max(1, min(limit, _HISTORY_LIMIT))]

    async def cancel_task(self, task_id: str) -> bool:
        """取消任务(只能取消正在执行的)。"""
        task = self._running.get(task_id)
        if task is None:
            return False
        task.cancel()
        return True

    async def retry_platforms(
        self, task_id: str, platforms: list[str] | None = None
    ) -> dict[str, Any]:
        """重试失败的平台。

        platforms 为空 → 重试该任务所有失败平台
        platforms 非空 → 仅重试指定平台
        """
        conn = await self._get_conn()
        if conn is None:
            return {"ok": False, "error": "db unavailable"}
        try:
            row = await conn.fetchrow(
                "SELECT user_id, title, format, content, targets, results FROM publish_tasks WHERE task_id=$1",
                task_id,
            )
            if not row:
                return {"ok": False, "error": f"task not found: {task_id}"}
            results = _decode_json_field(row["results"], list, [])
            failed_platforms = {
                r["platform"] for r in results
                if isinstance(r, dict) and not r.get("success")
            }
            target_platforms = set(platforms) if platforms else failed_platforms
            new_targets = [
                t for t in _decode_json_field(row["targets"], list, [])
                if isinstance(t, dict) and t.get("platform") in target_platforms
            ]
            if not new_targets:
                return {"ok": False, "error": "no targets to retry"}

            content_raw = _decode_json_field(row["content"], dict, {})
            content = PublishContent(
                format=row["format"],
                title=row["title"],
                text=content_raw.get("text"),
                file_path=content_raw.get("file_path"),
                cover_path=content_raw.get("cover_path"),
                html=content_raw.get("html"),
                images=content_raw.get("images", []),
            )
            retry_task_id = f"{task_id}-retry-{int(datetime.now(UTC).timestamp())}"
            # 2026-08-17 修复:参数顺序错误 _run_task(task_id, user_id, content, targets),
            # 原代码把 user_id 当 task_id、retry_task_id 当 user_id 传入 → retry 任务身份错乱。
            # AIS-023:重试同样走 _reserve(spawn 的每条路径都必须先占位)
            retry_user_id = row["user_id"] or ""
            if not self._reserve(retry_task_id, retry_user_id):
                return {"ok": False, "error": "too many running tasks"}
            self._spawn_task(
                self._run_task(retry_task_id, retry_user_id, content, new_targets)
            )
            return {"ok": True, "retry_task_id": retry_task_id, "targets": len(new_targets)}
        except Exception as e:
            return {"ok": False, "error": f"{type(e).__name__}: {e}"}
        finally:
            await conn.close()


# 单例
publish_scheduler = PublishScheduler()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


async def _survival_watch_zhihu(
    scheduler: Any,
    *,
    task_id: str,
    user_id: str | None,
    content: PublishContent,
    content_id: str,
    credentials: dict[str, Any],
    platform_config: dict[str, Any],
    adapter: Any,
    attempt: int = 1,
) -> None:
    """发布后存活看护(2026-09-15 新增):180s 后 API 实核;
    被平台内容风控静默移除 → 自动去外链重提一次,全程留痕。"""
    from .anti_risk.cookie_health import get_monitor

    await asyncio.sleep(180)
    try:
        alive = await adapter.verify_alive(
            content_id=str(content_id), credentials=credentials,
        )
    except Exception as e:
        logger.warning("[publish.scheduler] 存活实核异常 task=%s: %s", task_id, e)
        return
    if alive:
        logger.info(
            "[publish.scheduler] 知乎文章存活确认 task=%s content_id=%s",
            task_id, content_id,
        )
        with contextlib.suppress(Exception):
            get_monitor().record_cookie_status(
                str(credentials.get("_account_id") or ""), "zhihu", "healthy",
            )
        return
    if attempt >= 2:
        logger.warning(
            "[publish.scheduler] 知乎文章两次被移除 task=%s,停止重提(需人工复核内容合规)",
            task_id,
        )
        return
    # 被移除 → 去外链重提
    stripped_html = re.sub(r"<a\s[^>]*href=[^>]*>(.*?)</a>", r"", content.html or "", flags=re.S)
    variant = _dc_replace(content, html=stripped_html)
    logger.warning(
        "[publish.scheduler] 知乎文章被内容风控移除 task=%s,自动去外链重提(第 %d 次)",
        task_id, attempt,
    )
    started = datetime.now(UTC)
    result = await adapter.publish(variant, credentials, platform_config)
    result.duration_ms = int((datetime.now(UTC) - started).total_seconds() * 1000)
    with contextlib.suppress(Exception):
        await scheduler._write_history(task_id, user_id, result)
    if result.success and result.platform_content_id:
        await _survival_watch_zhihu(
            scheduler, task_id=task_id, user_id=user_id, content=variant,
            content_id=str(result.platform_content_id),
            credentials=credentials, platform_config=platform_config,
            adapter=adapter, attempt=attempt + 1,
        )
