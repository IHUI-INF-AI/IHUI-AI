# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""后台任务调度服务(自研任务调度)。

APScheduler AsyncIOScheduler 实现 cron/date/interval 三种触发器,
任务持久化到 Redis hash(TTL 30d),Redis 不可用降级内存,未配置 redis_url 时 stub。
未带时区的触发时刻按 Asia/Shanghai 解释;同一触发点用 Redis SET NX 只执行一次。
"""
from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import os
import signal
import subprocess
import uuid
from collections.abc import Awaitable
from datetime import UTC, datetime, timedelta, tzinfo
from typing import Any, cast
from zoneinfo import ZoneInfo

import httpx
import redis.asyncio as aioredis
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.date import DateTrigger
from apscheduler.triggers.interval import IntervalTrigger

from app.core.config import settings

logger = logging.getLogger(__name__)

_REDIS_KEY_PREFIX = "mcp:scheduled_task:"
# 任务 id 索引集合（2026-12-23 性能）：键名刻意不带 _REDIS_KEY_PREFIX 的冒号后缀，
# 免得被回退 SCAN 的 match 前缀扫到（SET 当 HASH 读会 WRONGTYPE）。
_REDIS_INDEX_KEY = "mcp:scheduled_task_index"
_REDIS_LOG_PREFIX = "mcp:scheduled_task_log:"
_REDIS_TTL_SECONDS = 30 * 24 * 3600  # 30d
_LOG_KEEP = 50

# 与 checkin_scheduler._CN_TZ 同写法(ZoneInfo;APScheduler 3.x 接受 stdlib tzinfo)。
# 用户没写时区的「本地 9 点」按 Asia/Shanghai 解释;调度器停在 UTC 时会在北京 17 点响。
_CN_TZ = ZoneInfo("Asia/Shanghai")

# 同一任务、同一触发点的抢占键。SET NX EX,与 workspace_lock / 内部回放票据同一原语。
# 抢到不释放:慢一拍的进程不能在锁过期前把这一拍再跑一遍。
_REDIS_FIRE_PREFIX = "mcp:scheduled_task_fire:"
_FIRE_LOCK_TTL_SECONDS = 6 * 3600
# 进程时钟相差几秒、或卡在整点两侧时,仍要把这一拍算成同一个触发点。
_FIRE_SKEW = timedelta(seconds=5)
_SLOT_LOOKBACK = timedelta(hours=2)
_SLOT_WALK_CAP = 20000
_SLOT_ANCHOR = datetime(2000, 1, 1)

_VALID_TRIGGER_TYPES = ("cron", "date", "interval")

# 回调类型白名单(BUG-1 根治 RCE):非特权回调任意登录用户可创建;
# 特权回调(shell ⇒ 进程内任意命令执行)仅限管理员通道(is_admin=True)。
# 外部导入(apply_bundle)等不可信入口不传 is_admin ⇒ shell 回调被拒,
# 杜绝"任意登录用户 → 服务进程 RCE"。
_CALLBACK_TYPE_PRIVILEGED = frozenset({"shell"})
_CALLBACK_TYPE_ALLOWED = frozenset({"http_webhook", "mcp_tool", "shell", "master_notify"})


def _validate_callback(callback: dict[str, Any], is_admin: bool) -> str | None:
    """校验 callback 类型合法性。返回非空错误码字符串表示拒绝;None 表示通过。"""
    if not isinstance(callback, dict):
        return "callback 必须是 dict"
    cb_type = callback.get("type")
    if cb_type not in _CALLBACK_TYPE_ALLOWED:
        allowed = sorted(_CALLBACK_TYPE_ALLOWED - _CALLBACK_TYPE_PRIVILEGED)
        return f"不支持的 callback 类型: {cb_type!r}(允许: {allowed})"
    if cb_type in _CALLBACK_TYPE_PRIVILEGED and not is_admin:
        return "shell 回调仅限管理员创建(INVALID_CALLBACK)"
    if cb_type == "master_notify":
        user_id = callback.get("userId")
        if not isinstance(user_id, str) or not user_id.strip():
            return "master_notify 回调需要 userId(任务归属用户)"
        text = callback.get("text")
        if not isinstance(text, str) or not text.strip():
            return "master_notify 回调需要非空 text"
    return None
# CronTrigger 原生参数(apscheduler 3.x)
_CRON_FIELDS = {
    "year", "month", "day", "week", "day_of_week", "hour", "minute", "second",
}
_INTERVAL_FIELDS = {"seconds", "minutes", "hours", "days"}


def _now(tz: tzinfo | None = None) -> datetime:
    if tz is None:
        return datetime.now(UTC)
    return datetime.now(tz)


def _now_iso() -> str:
    return _now().isoformat()


_BRIEF_LIMIT = 400


def _brief(value: Any, limit: int = _BRIEF_LIMIT) -> str:
    """把任意回调结果压成一句人读摘要(2026-12-11)。

    只留最后一次、不做历史;目的是让列表能回答「上次那次到底干了什么」,
    而不只是「成没成」。dict/list 走 JSON 并保留中文;超长截断加省略号;
    取不到(None/空串)一律返回空串,调用侧不得据此编造内容。
    """
    if value is None:
        return ""
    if isinstance(value, str):
        text = value
    else:
        try:
            text = json.dumps(value, ensure_ascii=False)
        except Exception:  # noqa: BLE001 -- 不可序列化对象退到 str()
            text = str(value)
    text = text.strip()
    if not text:
        return ""
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _trigger_timezone(trigger_config: dict[str, Any]) -> ZoneInfo:
    """未带时区 → Asia/Shanghai;显式 IANA 名则照用。非法名抛 ValueError。"""
    raw = trigger_config.get("timezone")
    if raw is None or (isinstance(raw, str) and raw.strip() == ""):
        return _CN_TZ
    if not isinstance(raw, str):
        raise ValueError(f"无效 timezone: {raw!r}")
    name = raw.strip()
    try:
        return ZoneInfo(name)
    except Exception as e:
        raise ValueError(f"无效 timezone: {name!r}") from e


def _build_trigger(trigger_type: str, trigger_config: dict[str, Any]) -> Any:
    """根据 trigger_type 构造 APScheduler Trigger,失败抛 ValueError。

    没写 timezone 的本地时刻按 Asia/Shanghai 解释,不跟随调度器默认 UTC,
    也不跟随主机本地时区(主机曾被静默改成过 UTC)。
    """
    tz = _trigger_timezone(trigger_config)
    if trigger_type == "cron":
        kwargs = {k: v for k, v in trigger_config.items() if k in _CRON_FIELDS}
        if not kwargs:
            raise ValueError(
                "cron trigger_config 需至少一个字段: " + ",".join(sorted(_CRON_FIELDS))
            )
        return CronTrigger(timezone=tz, **kwargs)
    if trigger_type == "date":
        run_date = trigger_config.get("run_date")
        if not run_date:
            raise ValueError("date trigger_config 必填 run_date(ISO8601)")
        return DateTrigger(run_date=run_date, timezone=tz)
    if trigger_type == "interval":
        kwargs = {k: v for k, v in trigger_config.items() if k in _INTERVAL_FIELDS}
        if not kwargs:
            raise ValueError(
                "interval trigger_config 需至少一个字段: " + ",".join(sorted(_INTERVAL_FIELDS))
            )
        return IntervalTrigger(timezone=tz, **kwargs)
    raise ValueError(f"无效 trigger_type: {trigger_type}")


def _slot_token(moment: datetime) -> str:
    """触发点身份:同一瞬间在各进程上必须得到同一个字符串。"""
    return str(int(round(moment.timestamp() * 1000)))


def _minute_bucket(moment: datetime) -> str:
    return str(int(moment.timestamp()) // 60 * 60)


def _latest_fire_at_or_before(trigger: Any, horizon: datetime) -> datetime | None:
    """规范触发器在 horizon 之前(含)的最后一拍。窗口外的年频任务靠首跳,不从锚点逐秒爬。"""
    window_start = horizon - _SLOT_LOOKBACK
    try:
        candidate = trigger.get_next_fire_time(None, window_start)
    except Exception:
        return None
    last: datetime | None = None
    steps = 0
    while isinstance(candidate, datetime) and candidate <= horizon and steps < _SLOT_WALK_CAP:
        last = candidate
        try:
            nxt = trigger.get_next_fire_time(last, last)
        except Exception:
            break
        steps += 1
        if not isinstance(nxt, datetime) or nxt <= last:
            break
        candidate = nxt
    return last


def _cron_probe(trigger_config: dict[str, Any]) -> Any:
    """算触发点用的 cron:start_date 钉在公共锚点,不取各进程自己的启动时刻。"""
    tz = _trigger_timezone(trigger_config)
    kwargs = {k: v for k, v in trigger_config.items() if k in _CRON_FIELDS}
    if not kwargs:
        raise ValueError(
            "cron trigger_config 需至少一个字段: " + ",".join(sorted(_CRON_FIELDS))
        )
    return CronTrigger(timezone=tz, start_date=_SLOT_ANCHOR.replace(tzinfo=tz), **kwargs)


def _interval_probe(trigger_config: dict[str, Any]) -> Any:
    tz = _trigger_timezone(trigger_config)
    kwargs = {k: v for k, v in trigger_config.items() if k in _INTERVAL_FIELDS}
    if not kwargs:
        raise ValueError(
            "interval trigger_config 需至少一个字段: " + ",".join(sorted(_INTERVAL_FIELDS))
        )
    start = trigger_config.get("start_date") or _SLOT_ANCHOR.replace(tzinfo=tz)
    return IntervalTrigger(timezone=tz, start_date=start, **kwargs)


def _interval_fire_moment(trigger_config: dict[str, Any], now: datetime) -> datetime:
    """按公共相位取「这一拍」。整点两侧差几秒的两个进程落到同一拍。"""
    trig = _interval_probe(trigger_config)
    length = float(trig.interval_length)
    if length <= 0:
        raise ValueError("interval 长度必须为正")
    start_ts = float(trig.start_date.timestamp())
    elapsed = now.timestamp() - start_ts
    if elapsed < 0:
        base_ts = start_ts
    else:
        base_ts = start_ts + int(elapsed // length) * length
    base = datetime.fromtimestamp(base_ts, UTC)
    nxt = datetime.fromtimestamp(base_ts + length, UTC)
    if timedelta(0) <= (nxt - now) <= _FIRE_SKEW:
        return nxt
    return base


def _fire_slot(
    trigger_type: str | None,
    trigger_config: dict[str, Any] | None,
    now: datetime | None = None,
) -> str:
    """同一任务在同一触发点上的锁身份。算不出时退回分钟桶,避免用各自的微秒对不上。"""
    moment = now if isinstance(now, datetime) else _now(_CN_TZ)
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=_CN_TZ)
    if trigger_type not in _VALID_TRIGGER_TYPES or not isinstance(trigger_config, dict):
        return _minute_bucket(moment)
    try:
        if trigger_type == "date":
            run_date = _build_trigger("date", trigger_config).run_date
            if isinstance(run_date, datetime):
                return _slot_token(run_date)
        elif trigger_type == "interval":
            return _slot_token(_interval_fire_moment(trigger_config, moment))
        elif trigger_type == "cron":
            picked = _latest_fire_at_or_before(
                _cron_probe(trigger_config), moment + _FIRE_SKEW
            )
            if isinstance(picked, datetime):
                return _slot_token(picked)
    except Exception:
        logger.debug("[scheduler_service] 计算触发点失败,退回分钟桶", exc_info=True)
    return _minute_bucket(moment)


def _unavailable_result() -> dict[str, Any]:
    return {
        "ok": False,
        "errorCode": "SCHEDULER_UNAVAILABLE",
        "message": "调度器未启动,任务不会被触发",
    }


class TaskScheduler:
    """后台任务调度器(单例)。"""

    def __init__(self) -> None:
        self._scheduler: AsyncIOScheduler | None = None
        self._redis: aioredis.Redis | None = None
        self._memory_fallback: dict[str, dict[str, Any]] = {}
        self._memory_logs: dict[str, list[dict[str, Any]]] = {}
        self._use_memory: bool = False
        self._started: bool = False
        self._runner_id = f"{os.getpid()}-{uuid.uuid4().hex}"

    # ===== 生命周期 =====

    async def start(self) -> None:
        if self._started:
            return
        redis_url = getattr(settings, "redis_url", "") or ""
        if redis_url:
            try:
                self._redis = aioredis.from_url(redis_url, decode_responses=True, socket_connect_timeout=2)
                await self._redis.ping()
                logger.info("[scheduler_service] Redis connected")
            except Exception as e:
                logger.warning("[scheduler_service] Redis 不可用,降级内存: %s", e)
                self._redis = None
                self._use_memory = True
        else:
            logger.info("[scheduler_service] redis_url 未配置,stub 模式")
        try:
            self._scheduler = AsyncIOScheduler(timezone=_CN_TZ)
            self._scheduler.start()
        except Exception as e:
            # 建调度器或 start() 失败:不能进入已启动态,也不能吞掉异常让调用方以为已经排上。
            # main.py 会接住这个异常并继续起服务;add_task 看到调度器不在就返回
            # SCHEDULER_UNAVAILABLE,任务不写 Redis。_is_stub() 仍只表示「没配 redis_url」,
            # 失败不是 stub 成功。
            logger.error("[scheduler_service] scheduler 启动失败,调度器不可用: %s", e)
            sched = self._scheduler
            self._scheduler = None
            self._started = False
            if sched is not None:
                with contextlib.suppress(Exception):
                    sched.shutdown(wait=False)
            raise
        if self._redis is not None:
            try:
                await self._load_pending_tasks()
            except Exception as e:
                logger.warning("[scheduler_service] 加载历史任务失败: %s", e)
        self._started = True

    async def shutdown(self) -> None:
        if not self._started:
            return
        if self._scheduler is not None:
            try:
                self._scheduler.shutdown(wait=True)
            except Exception as e:
                logger.warning("[scheduler_service] scheduler.shutdown 失败: %s", e)
        if self._redis is not None:
            try:
                await self._redis.aclose()
            except Exception as e:
                logger.warning("scheduler_service.close redis aclose 失败: %s", e, exc_info=True)
        self._redis = None
        self._scheduler = None
        self._started = False

    def _is_stub(self) -> bool:
        return not bool(getattr(settings, "redis_url", "") or "")

    # ===== 公开 API =====

    async def add_task(
        self,
        task_id: str | None,
        trigger_type: str,
        trigger_config: dict[str, Any],
        callback: dict[str, Any],
        conversation_id: str | None = None,
        is_admin: bool = False,
        owner_user_id: str | None = None,
        run_immediately: bool = False,
    ) -> dict[str, Any]:
        if self._is_stub():
            return {"ok": True, "task_id": "stub-" + uuid.uuid4().hex, "stub": True}
        # 调度器没真正起来时绝不返 ok,也绝不落库(否则任务写进 Redis 却永不触发)。
        if self._scheduler is None or not self._started:
            return _unavailable_result()
        if trigger_type not in _VALID_TRIGGER_TYPES:
            return {
                "ok": False,
                "errorCode": "INVALID_TRIGGER",
                "message": f"无效 trigger_type: {trigger_type},可选 {list(_VALID_TRIGGER_TYPES)}",
            }
        if not isinstance(callback, dict) or "type" not in callback:
            return {
                "ok": False,
                "errorCode": "INVALID_TRIGGER",
                "message": "callback 必须是含 type 的 dict",
            }
        cb_err = _validate_callback(callback, is_admin)
        if cb_err is not None:
            return {"ok": False, "errorCode": "INVALID_CALLBACK", "message": cb_err}
        try:
            trigger = _build_trigger(trigger_type, trigger_config)
        except ValueError as e:
            return {"ok": False, "errorCode": "INVALID_TRIGGER", "message": str(e)}

        tid = task_id or uuid.uuid4().hex
        task: dict[str, Any] = {
            "task_id": tid,
            "trigger_type": trigger_type,
            "trigger_config": trigger_config,
            "callback": callback,
            "conversation_id": conversation_id,
            # 归属人(2026-12-11):总管定时提醒按人收口 —— list/cancel 只认自己的,
            # 存量任务(为空)只有旧口径的全局工具可见,总管面一律看不到。
            "owner_user_id": owner_user_id,
            "enabled": True,
            "created_at": _now_iso(),
            "next_run_at": "",
            # 最近一次执行结果(2026-12-11):列表要能回答"这条到底跑没跑、成没成"。
            # 只留最后一次,不堆历史(历史失败仍进 _REDIS_LOG_PREFIX 的那本账)。
            "last_run_at": "",
            "last_status": "",
            "last_error": "",
            "last_result": "",
        }
        if self._scheduler is not None and task["enabled"]:
            try:
                # 7×24 常驻开工（2026-12-17）：建完立刻触发第一轮，不等第一个间隔。
                # 走同一个 APScheduler job 实例，max_instances 默认 1 会让「首轮没跑完
                # 下一拍又到」自动跳过，不会和下一轮叠跑；不用另起 run_now 并发跑。
                add_job_kwargs: dict[str, Any] = {}
                if run_immediately:
                    add_job_kwargs["next_run_time"] = _now(_CN_TZ)
                self._scheduler.add_job(
                    self._job_wrapper,
                    trigger=trigger,
                    args=[tid, callback, trigger_type, trigger_config],
                    id=tid,
                    replace_existing=True,
                    **add_job_kwargs,
                )
                job = self._scheduler.get_job(tid)
                nrt = getattr(job, "next_run_time", None) if job is not None else None
                if isinstance(nrt, datetime):
                    task["next_run_at"] = nrt.isoformat()
            except Exception as e:
                # BUG-34②:add_job 失败必须错误传播,不能落库后照返 ok。
                logger.error("[scheduler_service] add_job 失败(%s): %s", tid, e)
                return {
                    "ok": False,
                    "errorCode": "ADD_JOB_FAILED",
                    "message": f"调度任务注册失败: {e}",
                }
        await self._persist_task(task)
        return {"ok": True, "task_id": tid, "next_run_at": task["next_run_at"]}

    async def remove_task(self, task_id: str, owner_user_id: str | None = None) -> dict[str, Any]:
        if self._is_stub():
            return {"ok": True, "stub": True}
        if owner_user_id is not None:
            # 归属收口(2026-12-11):给了 owner 就只允许撤自己的任务。
            # 存量任务 owner 为空(旧工具/系统建)→ 一律拒绝,普通用户不能借总管面删别人的。
            check = await self.get_task(task_id)
            task = check.get("task")
            if not check.get("ok") or not isinstance(task, dict):
                return {"ok": False, "errorCode": "NOT_FOUND", "message": f"任务不存在: {task_id}"}
            owner = str(task.get("owner_user_id") or "").strip()
            if not owner or owner != owner_user_id:
                return {
                    "ok": False,
                    "errorCode": "TASK_FORBIDDEN",
                    "message": "该定时任务不属于当前用户，不能撤销",
                }
        if self._scheduler is not None:
            try:
                self._scheduler.remove_job(task_id)
            except Exception as e:
                logger.debug("scheduler_service.remove_task 移除 job 失败(task_id=%s,可能不存在): %s", task_id, e, exc_info=True)
        if self._redis is not None:
            await self._redis.delete(_REDIS_KEY_PREFIX + task_id)
            await self._redis.delete(_REDIS_LOG_PREFIX + task_id)
            srem = getattr(self._redis, "srem", None)
            if callable(srem):
                try:
                    await srem(_REDIS_INDEX_KEY, task_id)
                except Exception as e:  # noqa: BLE001 -- 索引清理是附加值,不打断撤销
                    logger.debug("scheduler_service.remove_task 清索引失败(%s): %s", task_id, e)
        else:
            self._memory_fallback.pop(task_id, None)
            self._memory_logs.pop(task_id, None)
        return {"ok": True, "task_id": task_id}

    async def _task_ids(self) -> list[str]:
        """列出全部已登记任务 id（2026-12-23 性能）。

        旧写法每次列表/启动都用 SCAN 遍历整个共享 Redis 键空间：线上共用的库里键很多，
        实测总管定时任务列表接口要 5 秒。现在写入/撤销顺手维护一个索引集合，按集合直取；
        老版本写下、还没进索引的任务只在集合为空时回退扫一次并补登记。
        测试替身没有 sadd/smembers 时自然退回 SCAN，不要求替身加方法。
        """
        redis = self._redis
        if redis is None:
            return []
        smembers = getattr(redis, "smembers", None)
        sadd = getattr(redis, "sadd", None)
        exists = getattr(redis, "exists", None)
        ready_key = _REDIS_INDEX_KEY + ":ready"
        ready = False
        if callable(exists):
            try:
                ready = bool(await exists(ready_key))
            except Exception:  # noqa: BLE001 -- 判不了就按未就绪走一次性扫描
                ready = False
        if ready and callable(smembers):
            try:
                ids = await smembers(_REDIS_INDEX_KEY)
            except Exception:  # noqa: BLE001 -- 索引读不了就走回退扫描
                ids = set()
            return sorted(str(i) for i in ids)
        # 升级后的首扫：老版本写下的任务不在索引里，扫一遍并连同已有索引一起补登记，
        # 成功后置就绪标记，之后每次列表都只读集合、不再碰整个键空间。
        found: list[str] = []
        async for key in redis.scan_iter(match=_REDIS_KEY_PREFIX + "*"):
            k = key.decode() if isinstance(key, bytes) else str(key)
            if k.startswith(_REDIS_KEY_PREFIX) and len(k) > len(_REDIS_KEY_PREFIX):
                found.append(k[len(_REDIS_KEY_PREFIX):])
        if callable(smembers):
            try:
                extra = await smembers(_REDIS_INDEX_KEY)
                found = sorted(set(found) | {str(i) for i in extra})
            except Exception:  # noqa: BLE001
                found = sorted(set(found))
        if callable(sadd):
            try:
                if found:
                    await sadd(_REDIS_INDEX_KEY, *found)
                if callable(exists) and hasattr(redis, "set"):
                    await redis.set(ready_key, "1")
            except Exception as e:  # noqa: BLE001 -- 补登记失败不影响本次返回
                logger.debug("scheduler_service._task_ids 补登记索引失败: %s", e)
        return found

    async def list_tasks(
        self,
        conversation_id: str | None = None,
        owner_user_id: str | None = None,
    ) -> dict[str, Any]:
        if self._is_stub():
            return {"ok": True, "tasks": [], "stub": True}
        tasks: list[dict[str, Any]] = []
        if self._redis is not None:
            # 2026-12-23 性能：旧写法每扫到一个 key 就单独 hgetall 一次（N 个任务 = N+1 次往返），
            # 任务一多列表接口就要好几秒。改成先收齐 key、再用 pipeline 一次批量取回，往返固定 1 次。
            ids = await self._task_ids()
            if ids:
                pipe = self._redis.pipeline()
                for tid in ids:
                    pipe.hgetall(_REDIS_KEY_PREFIX + tid)
                for raw in await pipe.execute():
                    if raw:
                        tasks.append(self._decode_task(raw))
        else:
            tasks = list(self._memory_fallback.values())
        if owner_user_id is not None:
            # 归属过滤(2026-12-11):总管面永远带 owner,只列自己建的提醒。
            tasks = [t for t in tasks if (t.get("owner_user_id") or None) == owner_user_id]
        if conversation_id is not None:
            tasks = [t for t in tasks if t.get("conversation_id") == conversation_id]
        return {"ok": True, "tasks": tasks, "count": len(tasks)}

    async def get_task(self, task_id: str) -> dict[str, Any]:
        if self._is_stub():
            return {"ok": True, "task": None, "stub": True}
        task: dict[str, Any] | None = None
        if self._redis is not None:
            raw = await cast(Awaitable[dict[str, str]], self._redis.hgetall(_REDIS_KEY_PREFIX + task_id))
            if raw:
                task = self._decode_task(raw)
        else:
            task = self._memory_fallback.get(task_id)
        if task is None:
            return {
                "ok": False,
                "errorCode": "NOT_FOUND",
                "message": f"任务不存在: {task_id}",
            }
        return {"ok": True, "task": task}

    async def run_now(self, task_id: str, owner_user_id: str | None = None) -> dict[str, Any]:
        """
        手动试跑一次(2026-12-11)。

        设计取舍：
        - **不 claim slot**：手动跑不该占用调度器的触发标记，也不该让下一次正常触发被去重掉；
          代价是同一分钟手动连点会真跑两次，这是用户主动行为，可接受。
        - 归属必须由调用方显式给：给了 owner 就只认自己的任务，存量无主任务一律拒绝。
        - 结果写回 last_run_at / last_status / last_error，列表能立刻看见「刚才那次成没成」。
        """
        if self._is_stub():
            return _unavailable_result()
        got = await self.get_task(task_id)
        if not got.get("ok"):
            return {
                "ok": False,
                "errorCode": str(got.get("errorCode") or "NOT_FOUND"),
                "message": str(got.get("message") or f"任务不存在: {task_id}"),
            }
        task = got.get("task") or {}
        if owner_user_id is not None and str(task.get("owner_user_id") or "") != owner_user_id:
            return {
                "ok": False,
                "errorCode": "FORBIDDEN",
                "message": "这不是你的定时任务",
            }
        callback = task.get("callback")
        if not isinstance(callback, dict) or not callback.get("type"):
            return {"ok": False, "errorCode": "INVALID_CALLBACK", "message": "这条任务的回调坏了"}
        result = ""
        try:
            result = await self._execute_callback(callback)
        except Exception as e:
            message = f"{type(e).__name__}: {e}"
            logger.warning("[scheduler_service] 手动试跑 %s 失败: %s", task_id, message)
            await self._record_run(task_id, "error", message)
            await self._log_failure(task_id, message)
            return {"ok": False, "errorCode": "RUN_FAILED", "message": message}
        ran_at = _now_iso()
        await self._record_run(task_id, "ok", result=result)
        return {"ok": True, "taskId": task_id, "ranAt": ran_at, "result": result}

    async def update_task(
        self,
        task_id: str,
        trigger_config: dict[str, Any] | None = None,
        callback: dict[str, Any] | None = None,
        enabled: bool | None = None,
        is_admin: bool = False,
        trigger_type: str | None = None,
    ) -> dict[str, Any]:
        if self._is_stub():
            return {"ok": True, "stub": True}
        current: dict[str, Any] | None = None
        if self._redis is not None:
            raw = await cast(Awaitable[dict[str, str]], self._redis.hgetall(_REDIS_KEY_PREFIX + task_id))
            if raw:
                current = self._decode_task(raw)
        else:
            current = self._memory_fallback.get(task_id)
        if current is None:
            return {
                "ok": False,
                "errorCode": "NOT_FOUND",
                "message": f"任务不存在: {task_id}",
            }
        # 2026-12-11:允许换触发类型（每天 ↔ 每隔一段 ↔ 一次性）；不给则沿用原类型。
        resolved_trigger_type = trigger_type or current["trigger_type"]
        if resolved_trigger_type not in _VALID_TRIGGER_TYPES:
            return {
                "ok": False,
                "errorCode": "INVALID_TRIGGER",
                "message": f"无效 trigger_type: {resolved_trigger_type}",
            }
        new_trigger_config = (
            trigger_config if trigger_config is not None else current["trigger_config"]
        )
        if callback is not None:
            cb_err = _validate_callback(callback, is_admin)
            if cb_err is not None:
                return {"ok": False, "errorCode": "INVALID_CALLBACK", "message": cb_err}
        new_callback = callback if callback is not None else current["callback"]
        new_enabled = enabled if enabled is not None else current["enabled"]
        try:
            trigger = _build_trigger(resolved_trigger_type, new_trigger_config)
        except ValueError as e:
            return {"ok": False, "errorCode": "INVALID_TRIGGER", "message": str(e)}
        # 重新启用却排不进去时,不能改完存储再回 ok(调用方会当成已经排上)。
        if new_enabled and (self._scheduler is None or not self._started):
            return _unavailable_result()
        current["trigger_type"] = resolved_trigger_type
        current["trigger_config"] = new_trigger_config
        current["callback"] = new_callback
        current["enabled"] = new_enabled
        if self._scheduler is not None:
            try:
                self._scheduler.remove_job(task_id)
            except Exception as e:
                logger.debug("scheduler_service.update_task 移除旧 job 失败(task_id=%s): %s", task_id, e, exc_info=True)
            current["next_run_at"] = ""
            if new_enabled:
                try:
                    self._scheduler.add_job(
                        self._job_wrapper,
                        trigger=trigger,
                        args=[task_id, new_callback, resolved_trigger_type, new_trigger_config],
                        id=task_id,
                        replace_existing=True,
                    )
                    job = self._scheduler.get_job(task_id)
                    nrt = (
                        getattr(job, "next_run_time", None) if job is not None else None
                    )
                    if isinstance(nrt, datetime):
                        current["next_run_at"] = nrt.isoformat()
                except Exception as e:
                    logger.warning("[scheduler_service] update add_job 失败(%s): %s", task_id, e)
        await self._persist_task(current)
        return {"ok": True, "task_id": task_id, "next_run_at": current.get("next_run_at", "")}

    # ===== 回调执行 =====

    @staticmethod
    async def _kill_shell_tree(proc: Any) -> None:
        """杀掉 shell 外壳及其整棵子进程树(BUG-34③)。

        旧实现只 proc.kill() 杀 sh -c / cmd /c 外壳,子孙进程继续持有管道 ⇒
        Windows 下后续 await proc.communicate() 挂死,后台命令也继续跑。
        POSIX 用 killpg(start_new_session 后 pgid==pid),Windows 用 taskkill /F /T。
        """
        pid = proc.pid

        def _kill() -> None:
            if os.name == "nt":
                with contextlib.suppress(Exception):
                    subprocess.run(
                        ["taskkill", "/F", "/T", "/PID", str(pid)],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=5,
                        check=False,
                    )
            else:
                with contextlib.suppress(ProcessLookupError, PermissionError, OSError):
                    # POSIX-only 属性在 Windows 类型桩中不存在,用 getattr 动态取(运行时行为不变)。
                    killpg = getattr(os, "killpg", None)
                    getpgid = getattr(os, "getpgid", None)
                    sigkill = getattr(signal, "SIGKILL", None)
                    if killpg is not None and getpgid is not None and sigkill is not None:
                        killpg(getpgid(pid), sigkill)

        await asyncio.to_thread(_kill)
        with contextlib.suppress(Exception):
            proc.kill()

    async def _claim_fire(self, task_id: str, slot: str) -> bool:
        """同一任务同一触发点只放行一个进程。

        无 Redis(内存降级,单进程)直接放行。有 Redis 时 SET key value NX EX,
        与 workspace_lock、内部回放票据同一原语;成功后不删除,慢进程不能重入这一拍。
        Redis 故障时放行,避免锁层抖动把全部任务静默丢掉。
        """
        if self._redis is None:
            return True
        key = f"{_REDIS_FIRE_PREFIX}{task_id}:{slot}"
        try:
            ok = await self._redis.set(
                key,
                self._runner_id,
                nx=True,
                ex=_FIRE_LOCK_TTL_SECONDS,
            )
        except Exception as e:
            logger.warning("[scheduler_service] 触发点抢锁失败,本进程继续执行: %s", e)
            return True
        return bool(ok)

    async def _job_wrapper(
        self,
        task_id: str,
        callback: dict[str, Any],
        trigger_type: str | None = None,
        trigger_config: dict[str, Any] | None = None,
    ) -> None:
        slot = _fire_slot(trigger_type, trigger_config, _now(_CN_TZ))
        if not await self._claim_fire(task_id, slot):
            logger.info(
                "[scheduler_service] 任务 %s 触发点 %s 已由其他进程执行,跳过",
                task_id,
                slot,
            )
            return
        result = ""
        try:
            result = await self._execute_callback(callback)
        except Exception as e:
            message = f"{type(e).__name__}: {e}"
            logger.warning("[scheduler_service] 任务 %s 执行失败: %s", task_id, message)
            await self._record_run(task_id, "error", message)
            await self._log_failure(task_id, message)
            return
        await self._record_run(task_id, "ok", result=result)

    async def _execute_callback(self, callback: dict[str, Any]) -> str:
        """执行一次回调,返回一句人读摘要(写进 last_result,2026-12-11)。

        摘要只描述「这次做了什么」(HTTP 状态码 / 工具输出片段 / 已写会话 / 命令输出),
        失败仍然走异常:异常里带原因,和摘要不是同一件事。
        """
        cb_type = callback.get("type")
        if cb_type == "http_webhook":
            url = callback.get("url")
            payload = callback.get("payload", {})
            if not url:
                raise ValueError("http_webhook callback 缺少 url")
            # 2026-10-31 R12:webhook_url 由模型/用户写入,外部可控;本服务能访问内网,
            # 出站前必须过同一把 SSRF 尺并钉定公网 IP(POST 不跟随重定向,只需首跳)。
            from app.services.screenshot_service import (
                _validate_url_ssrf,
                resolve_pinned_target,
            )

            ok, reason = _validate_url_ssrf(url)
            pinned = resolve_pinned_target(url) if ok else None
            if not ok or pinned is None:
                raise ValueError(f"http_webhook 目标不允许访问: {reason or '无法钉定公网 IP'}")
            pinned_url, orig_host = pinned
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    pinned_url,
                    json=payload,
                    headers={"Host": orig_host},
                    extensions={"sni_hostname": orig_host},
                )
                resp.raise_for_status()
                return f"HTTP {resp.status_code}"
        elif cb_type == "mcp_tool":
            tool_name = callback.get("tool_name")
            args = callback.get("args", {})
            if not tool_name:
                raise ValueError("mcp_tool callback 缺少 tool_name")
            from app.services.mcp_server import _TOOL_HANDLERS

            handler = _TOOL_HANDLERS.get(tool_name)
            if handler is None:
                raise ValueError(f"mcp_tool 未注册: {tool_name}")
            result = handler(args)
            if asyncio.iscoroutine(result):
                result = await result
            return _brief(result) or "工具已执行(无输出)"
        elif cb_type == "master_notify":
            from app.services.master_notify import notify_master

            result = await notify_master(
                user_id=str(callback.get("userId") or "").strip(),
                text=str(callback.get("text") or ""),
                session_id=(
                    str(callback.get("sessionId")).strip()
                    if callback.get("sessionId")
                    else None
                ),
                title=(
                    str(callback.get("title")).strip()
                    if callback.get("title")
                    else None
                ),
                source="scheduler",
                push_im=bool(callback.get("pushIm", True)),
                platform=(
                    str(callback.get("platform")).strip()
                    if callback.get("platform")
                    else None
                ),
                chat_id=(
                    str(callback.get("chatId")).strip()
                    if callback.get("chatId")
                    else None
                ),
            )
            if not result.get("ok"):
                raise RuntimeError(
                    f"master_notify 写会话失败: {result.get('errorCode') or result.get('message') or 'unknown'}"
                )
            # 摘要带上通知正文的前 120 字(2026-12-12):「看结果」要能回答「到底提醒了什么」,
            # 而不是只回一句「已写进会话」——通知落在哪个会话属于实现细节,这里不提。
            digest = _brief(
                str(callback.get("title") or "").strip()
                or str(callback.get("text") or "").strip(),
                120,
            )
            return f"已写进总管会话：{digest}" if digest else "已写进总管会话"
        elif cb_type == "shell":
            command = callback.get("command")
            if not command:
                raise ValueError("shell callback 缺少 command")
            timeout = float(callback.get("timeout", 30))
            # BUG-34③:让外壳进程独立成进程组,超时才能连子孙一起杀。
            popen_kwargs: dict[str, Any] = {}
            if os.name == "nt":
                # CREATE_NEW_PROCESS_GROUP 只存在于 Windows 版 subprocess；用 getattr
                # 取值让 mypy 在 Linux runner 上也不报 attr-defined（此分支仅在 nt 命中）。
                popen_kwargs["creationflags"] = getattr(
                    subprocess, "CREATE_NEW_PROCESS_GROUP", 0
                )
            else:
                popen_kwargs["start_new_session"] = True
            proc = await asyncio.create_subprocess_shell(
                command,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                **popen_kwargs,
            )
            try:
                _stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=timeout)
            except TimeoutError:
                await self._kill_shell_tree(proc)
                # 子孙进程可能仍持有 stdout/stderr 管道:旧实现无条件
                # await proc.communicate() 在 Windows 会挂到管道关闭 ⇒ 短超时兜底。
                with contextlib.suppress(Exception):
                    await asyncio.wait_for(proc.communicate(), timeout=1.0)
                raise TimeoutError(f"shell 执行超时({timeout}s)")
            if proc.returncode != 0:
                raise RuntimeError(
                    f"shell 退出码 {proc.returncode}: "
                    f"{stderr.decode(errors='replace').strip()}"
                )
            return _brief(_stdout.decode(errors="replace")) or f"退出码 {proc.returncode}"
        else:
            raise ValueError(f"未知 callback type: {cb_type}")

    # ===== 持久化 / 日志 =====

    async def _persist_task(self, task: dict[str, Any]) -> None:
        if self._redis is not None:
            key = _REDIS_KEY_PREFIX + task["task_id"]
            # 显式标注为 redis-py stubs 期望的 field 类型 union,避免 dict[str, Any]
            # 与 Mapping[bytes | bytearray | memoryview[int] | str | int | float, ...]
            # 之间的 invariance 不兼容。
            mapping: dict[
                bytes | bytearray | memoryview[int] | str | int | float,
                bytes | bytearray | memoryview[int] | str | int | float,
            ] = {
                "task_id": task["task_id"],
                "trigger_type": task["trigger_type"],
                "trigger_config": json.dumps(task["trigger_config"], ensure_ascii=False),
                "callback": json.dumps(task["callback"], ensure_ascii=False),
                "conversation_id": task.get("conversation_id") or "",
                "owner_user_id": task.get("owner_user_id") or "",
                "enabled": "true" if task.get("enabled") else "false",
                "created_at": task.get("created_at", ""),
                "next_run_at": task.get("next_run_at", ""),
                "last_run_at": task.get("last_run_at", ""),
                "last_status": task.get("last_status", ""),
                "last_error": task.get("last_error", ""),
                "last_result": task.get("last_result", ""),
            }
            await self._redis.hset(key, mapping=mapping)
            await self._redis.expire(key, _REDIS_TTL_SECONDS)
            sadd = getattr(self._redis, "sadd", None)
            if callable(sadd):
                try:
                    await sadd(_REDIS_INDEX_KEY, task["task_id"])
                except Exception as e:  # noqa: BLE001 -- 索引写入顺带做,失败不挡任务落库
                    logger.debug("scheduler_service._persist_task 写索引失败(%s): %s", task["task_id"], e)
        else:
            self._memory_fallback[task["task_id"]] = task

    @staticmethod
    def _decode_task(raw: dict[str, str]) -> dict[str, Any]:
        return {
            "task_id": raw.get("task_id", ""),
            "trigger_type": raw.get("trigger_type", ""),
            "trigger_config": json.loads(raw.get("trigger_config") or "{}"),
            "callback": json.loads(raw.get("callback") or "{}"),
            "conversation_id": raw.get("conversation_id") or None,
            "owner_user_id": raw.get("owner_user_id") or None,
            "enabled": raw.get("enabled") == "true",
            "created_at": raw.get("created_at", ""),
            "next_run_at": raw.get("next_run_at", ""),
            "last_run_at": raw.get("last_run_at") or "",
            "last_status": raw.get("last_status") or "",
            "last_error": raw.get("last_error") or "",
            "last_result": raw.get("last_result") or "",
        }

    async def _record_run(
        self,
        task_id: str,
        status: str,
        error: str | None = None,
        result: str | None = None,
    ) -> None:
        """把最近一次执行结果写回任务本体（只留最后一次）。

        记录是附加值：写失败（Redis 掉线、测试桩缺方法）不能反过来打断执行本身，
        否则「任务跑完了但记账没写成」会变成一次假失败。
        `result` = 这次干了什么的人读摘要（2026-12-11），与 `error` 互不代替。
        """
        at = _now_iso()
        patch = {
            "last_run_at": at,
            "last_status": status,
            "last_error": error or "",
            "last_result": _brief(result),
        }
        try:
            if self._redis is not None:
                # redis-py 的类型桩把 mapping 的键/值都声明成 bytes|bytearray|memoryview|str|int|float
                # 的并集，而 Mapping 的键类型是不变的 ⇒ dict[str, str] 被判 arg-type；运行时二者完全兼容，
                # 这里显式 cast 掉类型桩的窄口径（不改变实际写入形态）。
                await self._redis.hset(
                    _REDIS_KEY_PREFIX + task_id, mapping=cast("Any", patch)
                )
                await self._redis.expire(_REDIS_KEY_PREFIX + task_id, _REDIS_TTL_SECONDS)
                return
            task = self._memory_fallback.get(task_id)
            if task is not None:
                task.update(patch)
        except Exception as e:  # noqa: BLE001 -- 记账失败不冒泡
            logger.debug("[scheduler_service] 记录执行结果失败(%s): %s", task_id, e)

    async def _log_failure(self, task_id: str, message: str) -> None:
        entry = {"at": _now_iso(), "error": message}
        if self._redis is not None:
            key = _REDIS_LOG_PREFIX + task_id
            await self._redis.lpush(key, json.dumps(entry, ensure_ascii=False))
            await cast(Awaitable[str], self._redis.ltrim(key, 0, _LOG_KEEP - 1))
            await self._redis.expire(key, _REDIS_TTL_SECONDS)
        else:
            self._memory_logs.setdefault(task_id, []).insert(0, entry)
            del self._memory_logs[task_id][_LOG_KEEP:]

    async def _load_pending_tasks(self) -> None:
        if self._redis is None or self._scheduler is None:
            return
        loaded = 0
        for tid in await self._task_ids():
            raw = await cast(Awaitable[dict[str, str]], self._redis.hgetall(_REDIS_KEY_PREFIX + tid))
            if not raw:
                continue
            task = self._decode_task(raw)
            if not task.get("enabled"):
                continue
            try:
                trigger = _build_trigger(task["trigger_type"], task["trigger_config"])
                self._scheduler.add_job(
                    self._job_wrapper,
                    trigger=trigger,
                    args=[
                        task["task_id"],
                        task["callback"],
                        task["trigger_type"],
                        task["trigger_config"],
                    ],
                    id=task["task_id"],
                    replace_existing=True,
                )
                loaded += 1
            except Exception as e:
                logger.warning(
                    "[scheduler_service] 重建任务 %s 失败: %s", task.get("task_id"), e
                )
        if loaded:
            logger.info("[scheduler_service] 从 Redis 恢复 %d 个任务", loaded)


task_scheduler = TaskScheduler()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
