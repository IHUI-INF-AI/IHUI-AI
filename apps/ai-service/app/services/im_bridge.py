# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""IM 桥接服务(2026-07-31 立)。

消费 Redis `im:inbound:<userId>:<platform>` 队列消息 → 调 LLM 生成回复 →
调 apps/api 的 POST /api/im-gateway/send 回复到 IM 平台,
实现"IM 端发消息 → AI 自动回复"闭环。

设计参考:
- model_sync.py:单例服务 + lifespan 集成 + 后台任务模式
- vector_memory.py:Redis 异步客户端 + 降级处理模式
- im-gateway.ts(apps/api):Redis 队列格式 + ImInboundMessage 字段契约

Redis 队列格式(与 apps/api/src/routes/im-gateway.ts 同源):
- key: `im:inbound:<userId>:<platform>`
- value: JSON 字符串数组,ImInboundMessage[]
- 写入方:apps/api webhook 路由(push 到末尾,保留最近 100 条)
- 消费方(本服务):**先读最后一条 → 交业务 → 业务成功才把它移出队列**(G-815414)

投递语义(G-815414,2026-10-02 改):
旧序是"pop + set/delete 再交业务",于是"LLM 调用失败"、"发送失败"、"JSON 解析失败"
在账面与日志之外全部等价于**消息消失**;而 `im-gateway.ts:1216-1227` 落库+入队后即回
`received:true`,没有任何消费确认。上游同族纪律是"业务不成功就不提交游标/不 ACK"
(`weixinChannelRuntime.ts:159-163`、`channelRuntime.ts:27-37`、`botsService.ts:2704-2718`)。
所以本服务改成 **at-least-once**:未成功的消息留在活动队列里等下一轮重投,连续失败达
`_MAX_DELIVERY_ATTEMPTS` 次才移出到死信 key(仍在 Redis 里,可人工重投,不算丢)。
"读不到"与"队列为空"是两种结论,由 `QueueStatus` 四态 + `metrics_snapshot()` 计数分开,
任何一种"取不到/判不出"都必须留下可观测的一格,不得静默 continue。

死信 key:`im:bridge:dead:<userId>:<platform>` — 刻意**不**挂在 `im:inbound:` 之下,
否则 `_scan_and_consume` 的 `im:inbound:*` SCAN 会把它反复捞回成热循环。
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import os
import time
from dataclasses import dataclass
from enum import StrEnum
from typing import Any

from ..core.config import settings
from ..core.internal_ticket import internal_service_headers, jwt_secret_for_ticket

logger = logging.getLogger(__name__)

# Redis 入站消息 key 前缀(与 apps/api/src/routes/im-gateway.ts 一致)
_INBOUND_KEY_PREFIX = "im:inbound:"

# 死信 key 前缀(见模块 docstring:必须落在 SCAN 匹配面之外)
_DEAD_KEY_PREFIX = "im:bridge:dead:"

# 总管绑定 key 前缀(与 apps/api im-gateway 的 master-binding 路由同源)
_MASTER_BINDING_PREFIX = "im:master:bind:"

_MASTER_ON_COMMANDS = frozenset({"/master", "/master on", "绑定总管", "master on"})
_MASTER_OFF_COMMANDS = frozenset({"/master off", "解绑总管", "master off"})

# SCAN 批次大小(每次扫描 key 数量)
_SCAN_COUNT = 100

# 消费循环间隔(秒)— 空队列时 sleep 时长
_CONSUME_INTERVAL_S = 1.0

# 待补发通知自动重试间隔(秒)：不要求用户先发消息，通道恢复后后台自己补发
_PENDING_FLUSH_INTERVAL_S = 120.0

# LLM 调用超时(秒)
_LLM_TIMEOUT_S = 30.0

# 微信总管：主力快模型单次尝试上限 + 兜底模型单次尝试上限（秒）。
_MASTER_ATTEMPT_TIMEOUT_S = 60.0
_MASTER_FALLBACK_TIMEOUT_S = 75.0
# 一条微信消息在总管候选链上的总时间预算（2026-12-23）：避免所有上游同时故障时
# 逐个候选串行硬等，把用户晾上十几分钟；预算耗尽即如实告知没接上。
_MASTER_TOTAL_BUDGET_S = 150.0

# 受理回执（2026-12-29）：IM 里没有 Web 的阶段播报与等待计时，派活常要 1-2 分钟，
# 用户只看到已读不回分不清「在跑」还是「卡死」。一次尝试超过这个秒数还没结果就先
# 回一句「收到，正在处理」；同一条用户消息只发一次（换候选模型不重复发）。
_MASTER_INTERIM_ACK_DELAY_S = 10.0
_MASTER_INTERIM_ACK_TEXT = "收到，正在处理，可能要一会儿，做完回你。"

# 同一条消息最多投递几次;达到上限即移入死信 key(可人工重投)。
# 没有这一档,"永久性失败"(路由 4xx / key 格式坏 / provider 长期不可用)会把
# LLM 打成每秒重试的热循环 —— 那比原来的"静默丢一条"更坏。
_MAX_DELIVERY_ATTEMPTS = 3

# 投递次数表容量上限(按插入顺序淘汰),防止长跑进程无界增长
_MAX_ATTEMPT_TRACKED = 256

# 死信列表长度上限(与写入方"保留最近 100 条"同档)
_DEAD_LIST_MAX = 100


class QueueStatus(StrEnum):
    """队列读取结论 —— 四态**不得并桶**。

    "读不到"(ERROR)/ "内容坏掉"(INVALID)一旦被读成"队列为空"(EMPTY),
    上游就无从区分"没什么要做"与"有一批消息正在静默消失",这正是 G-815414 的病灶。
    """

    EMPTY = "empty"  # 键不存在 / 空列表:本来就没什么可处理
    READY = "ready"  # 取到可处理的消息(**尚未**从队列移除)
    INVALID = "invalid"  # 内容不可解析或结构不对:计数 + 告警
    ERROR = "error"  # Redis 读取本身失败:计数 + 告警


@dataclass(frozen=True)
class PeekedMessage:
    """`_peek_last_message` 的结论。

    `message` 只在 `status is QueueStatus.READY` 时非空,且此时它**仍在队列里**
    (业务成功后由 `_commit_removal` 按身份摘除)。
    """

    status: QueueStatus
    message: dict[str, Any] | None = None


def _canonical(item: Any) -> str:
    """把队列元素规范化成可逐字比对的字符串(用于"按身份移除那一条")。"""
    try:
        return json.dumps(item, sort_keys=True, ensure_ascii=False, default=str)
    except (TypeError, ValueError):  # pragma: no cover - 极端不可序列化对象
        return repr(item)


class ImBridgeService:
    """IM 桥接服务(单例)。

    生命周期:
    - main.py lifespan 启动时调用 initialize():启动后台消费任务
    - main.py lifespan 关闭时调用 shutdown():取消消费任务
    - Redis 不可用时不阻塞 lifespan(降级为 no-op,日志警告)

    线程安全:单实例单任务,无并发竞争。

    消费流程(G-815414 后):
    1. SCAN 匹配 `im:inbound:*` 所有 key(游标式迭代,不阻塞 Redis)
    2. 对每个 key:**peek** 最后一条(不改动队列)
    3. 调 LLM 生成回复(用 llm_gateway.complete,自动 stub 降级 + provider 路由)
    4. 调 apps/api POST /api/im-gateway/send 回复到 IM 平台
    5. **只有第 3、4 步都成功**才 commit(把那一条从队列里摘掉);
       任何失败路径消息都留在原队列里等下一轮重投,连续失败达上限则进死信 key
    6. 所有"取不到/判不出/没摘掉"的分支都计入 `metrics_snapshot()` 并大声写日志,
       绝不静默 continue
    """

    # 计入「取不到 / 坏内容」的指标族 —— 用于轮级告警,严禁与 EMPTY 混算
    _UNREADABLE_METRICS: tuple[str, ...] = (
        "parse_failures",
        "invalid_payloads",
        "invalid_items",
        "read_errors",
    )

    def __init__(self) -> None:
        self._consume_task: asyncio.Task[None] | None = None
        self._initialized = False
        self._redis: Any = None  # redis.asyncio.Redis 实例,惰性初始化
        # 可观测计数(见 QueueStatus 的"四态不得并桶"):键名固定,只增不减
        self._metrics: dict[str, int] = {}
        # (queue key, 消息身份) → 已投递次数(进程内;重启后重新计,方向是多投不是丢)
        self._attempts: dict[str, int] = {}
        self._last_pending_flush_at = 0.0

    # ------------------------------------------------------------------
    # 可观测出口
    # ------------------------------------------------------------------

    def metrics_snapshot(self) -> dict[str, int]:
        """当前计数副本(供健康检查/监控/测试读取)。

        本票**没有**动任何路由:这一格目前只有测试与进程内读取,
        对外暴露属另票(见交付报告的"未闭环")。
        """
        return dict(self._metrics)

    def _bump(self, name: str) -> int:
        """计一格并返回累计值(便于把计数写进日志行,免"报了但不知道多严重")。"""
        value = self._metrics.get(name, 0) + 1
        self._metrics[name] = value
        return value

    def _attempt_key(self, key: str, message: dict[str, Any]) -> str:
        return f"{key}\x1f{_canonical(message)}"

    def _remember_attempt(self, ident: str, attempts: int) -> None:
        self._attempts[ident] = attempts
        # 按插入顺序淘汰:长跑进程不得因消息流水无界增长
        while len(self._attempts) > _MAX_ATTEMPT_TRACKED:
            oldest = next(iter(self._attempts))
            del self._attempts[oldest]

    def _forget_attempt(self, ident: str) -> None:
        self._attempts.pop(ident, None)

    # ------------------------------------------------------------------
    # 生命周期
    # ------------------------------------------------------------------

    async def initialize(self) -> None:
        """启动时调用:启动后台消费任务。

        幂等:多次调用只初始化一次。
        不阻塞:后台异步执行,FastAPI 启动立即返回。
        Redis 不可用时降级为 no-op(日志警告,不抛异常,不阻塞 lifespan)。
        """
        if self._initialized:
            return
        try:
            await self._init_redis()
        except Exception as e:
            logger.warning("[ImBridge] Redis 初始化失败,IM 桥接服务降级为 no-op: %s", e)
            return
        self._initialized = True
        self._consume_task = asyncio.create_task(self._consume_loop())
        logger.info("[ImBridge] 后台消费任务已启动(扫描 %s*)", _INBOUND_KEY_PREFIX)

    async def shutdown(self) -> None:
        """关闭时调用:取消消费任务 + 关闭 Redis 连接。"""
        if self._consume_task is not None and not self._consume_task.done():
            self._consume_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._consume_task
            self._consume_task = None
        if self._redis is not None:
            with contextlib.suppress(Exception):
                await self._redis.aclose()
            self._redis = None
        self._initialized = False

    async def _init_redis(self) -> None:
        """惰性初始化 Redis 异步客户端(参考 vector_memory._get_redis 模式)。

        Raises:
            RuntimeError: settings.redis_url 为空。
            Exception: Redis 连接失败(ping 超时/认证失败等)。
        """
        import redis.asyncio as aioredis

        url = getattr(settings, "redis_url", "") or ""
        if not url:
            raise RuntimeError("settings.redis_url 为空,无法连接 Redis")
        # protocol=2 强制 RESP2,避免 redis-py 8.x 默认发 HELLO 命令协商 RESP3
        # (本地 Memurai 4.x / Redis 5.x 不支持 HELLO,会报 unknown command `HELLO')
        client = aioredis.from_url(url, decode_responses=True, protocol=2, socket_connect_timeout=2)
        await client.ping()
        self._redis = client

    # ------------------------------------------------------------------
    # 消费循环
    # ------------------------------------------------------------------

    async def _consume_loop(self) -> None:
        """定时消费循环(每轮 SCAN + 处理 + sleep)。

        异常处理:单轮异常只 warning,不退出循环(下一轮重试)。
        CancelledError 重新抛出(配合 shutdown 取消任务)。
        """
        while True:
            try:
                await self._scan_and_consume()
            except asyncio.CancelledError:
                logger.info("[ImBridge] consume loop cancelled")
                raise
            except Exception as e:
                logger.warning("[ImBridge] 消费循环异常(忽略,下一轮重试): %s", e)
            await self._maybe_flush_pending_pushes()
            await asyncio.sleep(_CONSUME_INTERVAL_S)

    async def _maybe_flush_pending_pushes(self) -> None:
        """定期把因通道故障没送达的通知补发出去，不要求用户先互动。"""
        now = time.monotonic()
        if now - self._last_pending_flush_at < _PENDING_FLUSH_INTERVAL_S:
            return
        self._last_pending_flush_at = now
        try:
            from .master_notify import flush_all_pending_pushes

            result = await flush_all_pending_pushes()
            if int(result.get("flushed") or 0) > 0:
                logger.info(
                    "[ImBridge] 自动补发待发通知 %s 条（队列 %s 个）",
                    result.get("flushed"),
                    result.get("queues"),
                )
        except Exception as error:  # noqa: BLE001 -- 自动补发失败不影响入站消费
            logger.warning("[ImBridge] 自动补发待发通知失败: %s", error)

    async def _scan_and_consume(self) -> None:
        """单轮:SCAN 所有 im:inbound:* key,对每个队列走 peek → 处理 → 成功才提交。

        核心不变量(G-815414):**未成功的消息不得被摘走**。
        """
        if self._redis is None:
            return
        unreadable_before = self._unreadable_count()
        cursor: int = 0
        processed = 0
        while True:
            cursor_raw, keys = await self._redis.scan(
                cursor=cursor,
                match=f"{_INBOUND_KEY_PREFIX}*",
                count=_SCAN_COUNT,
            )
            # redis-py 返回 int cursor;redis.asyncio 同样
            cursor = int(cursor_raw)
            for key in keys:
                if not isinstance(key, str):
                    continue
                if await self._consume_one(key):
                    processed += 1
            if cursor == 0:
                break
        if processed > 0:
            logger.info("[ImBridge] 本轮处理 %d 条入站消息", processed)
        unreadable_delta = self._unreadable_count() - unreadable_before
        if unreadable_delta > 0:
            # 轮级也喊一次:这些结论绝不可被读成"队列为空"
            logger.error(
                "[ImBridge] 本轮 %d 次「取不到/坏内容」结论(累计 %d,计 %s)—— "
                "它们与「队列为空」不是一回事",
                unreadable_delta,
                self._unreadable_count(),
                {k: self._metrics.get(k, 0) for k in self._UNREADABLE_METRICS},
            )

    async def _consume_one(self, key: str) -> bool:
        """投递某队列的最后一条;返回 True 仅当"业务成功且已从队列摘除"。"""
        peeked = await self._peek_last_message(key)
        message = peeked.message
        if peeked.status is not QueueStatus.READY or message is None:
            # EMPTY / INVALID / ERROR 三态各自成格(_peek_last_message 已计数并告警)
            return False

        ident = self._attempt_key(key, message)
        attempts = self._attempts.get(ident, 0) + 1
        self._remember_attempt(ident, attempts)

        delivered: bool | None = None
        try:
            delivered = await self._handle_message(key, message)
        except asyncio.CancelledError:
            # 取消不是投递失败:消息原样留在队列,下一轮/重启后重投
            raise
        except Exception as e:
            delivered = False
            logger.error(
                "[ImBridge] 处理消息抛出异常(key=%s,attempt=%d/%d): %s —— 消息留在队列待重投",
                key,
                attempts,
                _MAX_DELIVERY_ATTEMPTS,
                e,
            )

        # 只有"显式 False"与"抛错"算投递失败;None 兼容既有测试替身(它们不返回布尔)
        if delivered is not False:
            if await self._commit_removal(key, message):
                self._forget_attempt(ident)
                return True
            return False

        self._bump("delivery_failures")
        if attempts >= _MAX_DELIVERY_ATTEMPTS:
            if await self._park_dead_message(key, message, "delivery_failed", attempts):
                self._forget_attempt(ident)
        else:
            logger.warning(
                "[ImBridge] 投递失败,消息留在队列待重投(key=%s,attempt=%d/%d)",
                key,
                attempts,
                _MAX_DELIVERY_ATTEMPTS,
            )
        return False

    # ------------------------------------------------------------------
    # 队列原语:peek(不改队列) / commit(成功才摘) / pop(旧语义,兼容用)
    # ------------------------------------------------------------------

    async def _peek_last_message(self, key: str) -> PeekedMessage:
        """读出队列最后一条,**不把它摘走**(队列内容原样留在 Redis)。

        四态结论(EMPTY / READY / INVALID / ERROR)分别计数,不得并桶。
        就地清理的只有两条"永远不会成为可处理消息"的脏数据:
        - 空列表 `[]` → 删 key(对齐既有行为,2026-08-12 修的 docstring 意图)
        - 尾部元素不是对象 → 计数 + 告警后摘掉该元素(留着它等于毒丸,每轮白扫)
        """
        try:
            raw = await self._redis.get(key)
            if not raw:
                return PeekedMessage(QueueStatus.EMPTY)
            try:
                data = json.loads(raw)
            except (json.JSONDecodeError, TypeError) as e:
                n = self._bump("parse_failures")
                logger.error(
                    "[ImBridge] 队列 %s JSON 解析失败(计 parse_failures=%d): %s —— "
                    "这不是空队列,原始内容保留待处置,消息不得算已消费",
                    key,
                    n,
                    e,
                )
                return PeekedMessage(QueueStatus.INVALID)
            if not isinstance(data, list):
                n = self._bump("invalid_payloads")
                logger.error(
                    "[ImBridge] 队列 %s 内容不是数组(计 invalid_payloads=%d,实得 %s)—— "
                    "不按空队列处理",
                    key,
                    n,
                    type(data).__name__,
                )
                return PeekedMessage(QueueStatus.INVALID)
            if not data:
                # 空列表脏数据:删除 key 避免累积(对齐 docstring 意图,2026-08-12 修)
                await self._redis.delete(key)
                return PeekedMessage(QueueStatus.EMPTY)
            last = data[-1]
            if not isinstance(last, dict):
                n = self._bump("invalid_items")
                logger.error(
                    "[ImBridge] 队列 %s 尾部元素不是对象(计 invalid_items=%d),已摘除该元素:"
                    "它永远不可能成为可处理消息,留在队里等于毒丸",
                    key,
                    n,
                )
                await self._write_back(key, data[:-1])
                return PeekedMessage(QueueStatus.INVALID)
            return PeekedMessage(QueueStatus.READY, dict(last))
        except Exception as e:
            n = self._bump("read_errors")
            logger.error(
                "[ImBridge] 读取队列 %s 失败(计 read_errors=%d): %s —— "
                "「读不到」不得被上游读成「队列为空」",
                key,
                n,
                e,
            )
            return PeekedMessage(QueueStatus.ERROR)

    async def _commit_removal(self, key: str, message: dict[str, Any]) -> bool:
        """业务成功后才把这一条移出队列(重读 + 按身份摘除**那一条**)。

        重读而不是复用 peek 时的整串:处理期间 apps/api 可能又 push 了新消息,
        拿旧快照整串写回会把别人的新消息一起抹掉。
        返回 False = 没提交成功,消息仍在队列里,下一轮重投。
        """
        try:
            raw = await self._redis.get(key)
            if raw is None:
                n = self._bump("commit_gone")
                logger.warning(
                    "[ImBridge] 提交时队列 %s 已不存在(计 commit_gone=%d)—— "
                    "无内容可摘,如实报告而不是静默当成功",
                    key,
                    n,
                )
                return True
            current = json.loads(raw)
            if not isinstance(current, list):
                n = self._bump("commit_errors")
                logger.error(
                    "[ImBridge] 提交时队列 %s 内容已不是数组(计 commit_errors=%d),放弃摘除,下轮重投",
                    key,
                    n,
                )
                return False
            index = self._index_of_identity(current, message)
            if index is None:
                n = self._bump("commit_misses")
                logger.error(
                    "[ImBridge] 提交时找不到刚处理的那条消息(key=%s,计 commit_misses=%d)"
                    " —— 可能已被写入方裁剪;如实计数,不冒充已提交",
                    key,
                    n,
                )
                return True
            del current[index]
            await self._write_back(key, current)
            self._bump("committed")
            return True
        except Exception as e:
            n = self._bump("commit_errors")
            logger.error(
                "[ImBridge] 提交摘除失败(key=%s,计 commit_errors=%d): %s —— 消息留在队列待重投",
                key,
                n,
                e,
            )
            return False

    async def _park_dead_message(
        self, key: str, message: dict[str, Any], reason: str, attempts: int
    ) -> bool:
        """投递次数达上限:先落死信 key,再摘活动队列(顺序反了就等于"吃掉消息")。

        死信写成功而摘除失败时,该条会同时存在于两处并被重投(at-least-once),
        由 commit_errors 点名 —— 宁可重投,不可静默丢。
        """
        dead_key = _DEAD_KEY_PREFIX + key[len(_INBOUND_KEY_PREFIX) :]
        entry: dict[str, Any] = {
            "queueKey": key,
            "reason": reason,
            "attempts": attempts,
            "message": message,
        }
        try:
            existing_raw = await self._redis.get(dead_key)
            items: list[Any] = []
            if existing_raw:
                parsed = json.loads(existing_raw)
                items = parsed if isinstance(parsed, list) else [parsed]
            items.append(entry)
            if len(items) > _DEAD_LIST_MAX:
                items = items[-_DEAD_LIST_MAX:]
            await self._redis.set(dead_key, json.dumps(items, ensure_ascii=False))
        except Exception as e:
            n = self._bump("dead_letter_errors")
            logger.error(
                "[ImBridge] 死信写入失败(%s,计 dead_letter_errors=%d): %s —— "
                "消息**留在活动队列**继续重投,不算已处理",
                dead_key,
                n,
                e,
            )
            return False

        n = self._bump("dead_lettered")
        logger.error(
            "[ImBridge] 消息连续 %d 次投递失败,已移入死信 %s(计 dead_lettered=%d,可人工重投): %s",
            attempts,
            dead_key,
            n,
            _canonical(message)[:200],
        )
        await self._commit_removal(key, message)
        return True

    async def _write_back(self, key: str, remaining: list[Any]) -> None:
        """把剩余列表写回队列;为空则删 key(与原实现同形态)。"""
        if remaining:
            await self._redis.set(key, json.dumps(remaining, ensure_ascii=False))
        else:
            await self._redis.delete(key)

    @staticmethod
    def _index_of_identity(items: list[Any], message: dict[str, Any]) -> int | None:
        """从右往左找与刚处理那条**逐字相同**的元素下标(读的就是最右那一条)。"""
        target = _canonical(message)
        for index in range(len(items) - 1, -1, -1):
            if _canonical(items[index]) == target:
                return index
        return None

    def _unreadable_count(self) -> int:
        """「取不到 / 坏内容」四格的累计数 —— 与 EMPTY 严格分开的一条可观测面。"""
        return sum(self._metrics.get(name, 0) for name in self._UNREADABLE_METRICS)

    # ------------------------------------------------------------------
    # 总管路由（IM 里绑定后走总管人格与五件套工具）
    # ------------------------------------------------------------------

    @staticmethod
    def _binding_key(user_id: str, platform: str, chat_id: str) -> str:
        return f"{_MASTER_BINDING_PREFIX}{user_id}:{platform}:{chat_id}"

    async def _is_master_bound(self, user_id: str, platform: str, chat_id: str) -> bool:
        if self._redis is None:
            return False
        try:
            return bool(await self._redis.get(self._binding_key(user_id, platform, chat_id)))
        except Exception as error:  # noqa: BLE001 -- 读不到绑定按未绑定处理，仍走原 LLM
            logger.warning("[ImBridge] 读取总管绑定失败: %s", error)
            return False

    async def _send_text(self, user_id: str, platform: str, chat_id: str, text: str) -> bool:
        """发一条纯文本到 IM；返回是否确认送达。与主回复共用同一发送出口。"""
        send_url = f"{settings.api_service_url}/api/im-gateway/send"
        payload: dict[str, Any] = {
            "platform": platform,
            "chatId": chat_id,
            "messageType": "text",
            "text": text,
        }
        has_credential = bool(settings.ai_callback_secret or jwt_secret_for_ticket())
        headers: dict[str, str] = {"Content-Type": "application/json"}
        headers.update(
            internal_service_headers(
                user_id if has_credential else "",
                "im-bridge",
                legacy_token=settings.ai_callback_secret,
            )
        )
        try:
            from .api_client import get_api_client

            response = await get_api_client().post(send_url, json=payload, headers=headers)
        except Exception as error:  # noqa: BLE001
            logger.warning("[ImBridge] 发送 IM 文本失败: %s", error)
            return False
        if response.status_code >= 400:
            logger.warning(
                "[ImBridge] 发送 IM 文本返回 %d: %s",
                response.status_code,
                response.text[:200],
            )
            return False
        return True

    async def _await_with_interim_ack(
        self,
        coro: Any,
        *,
        attempt_timeout: float,
        send_ack: bool,
        user_id: str,
        platform: str,
        chat_id: str,
    ) -> tuple[Any, bool]:
        """等一次总管模型尝试；超过 `_MASTER_INTERIM_ACK_DELAY_S` 还没回就先补一句受理回执。

        返回 `(结果, 本次是否发过回执)`。回执发不出去（通道故障）只记日志，不影响正事。
        `send_ack=False`（同一条用户消息已经发过回执）或超时窗口太短时不发。
        """
        if not send_ack or attempt_timeout <= _MASTER_INTERIM_ACK_DELAY_S:
            return await asyncio.wait_for(coro, timeout=attempt_timeout), False
        task = asyncio.ensure_future(coro)
        done, _pending = await asyncio.wait({task}, timeout=_MASTER_INTERIM_ACK_DELAY_S)
        if done:
            return task.result(), False
        try:
            await self._send_text(user_id, platform, chat_id, _MASTER_INTERIM_ACK_TEXT)
        except Exception as error:  # noqa: BLE001 -- 回执失败不能打断正事
            logger.warning("[ImBridge] 发送受理回执失败: %s", error)
        remaining = max(0.001, attempt_timeout - _MASTER_INTERIM_ACK_DELAY_S)
        return await asyncio.wait_for(task, timeout=remaining), True

    async def _handle_master_message(
        self, user_id: str, platform: str, chat_id: str, text: str
    ) -> bool:
        """绑定后走总管：读用户档位/档位模型，并把档位上下文传给派出的子智能体。"""
        from .master_model_tier import (
            deployment_master_model,
            normalize_tier,
            reset_current_tier,
            resolve_master_model,
            set_current_tier,
        )
        from .master_persona_prefs import get_master_persona

        persona = await get_master_persona(user_id)
        master_model = resolve_master_model(
            persona.model_tier,
            env_model=deployment_master_model(),
            tier_models=persona.tier_models(),
        )
        tier_token = set_current_tier(normalize_tier(persona.model_tier), persona.tier_models())
        try:
            return await self._handle_master_message_with_model(
                user_id, platform, chat_id, text, master_model
            )
        finally:
            reset_current_tier(tier_token)

    async def _handle_master_message_with_model(
        self, user_id: str, platform: str, chat_id: str, text: str, master_model: str
    ) -> bool:
        """绑定后走总管：固定人格 + MASTER_TOOL_NAMES，session 按 chat 隔离。"""
        from ..agents.master_profile import MASTER_TOOL_NAMES, build_master_system_prompt
        from .conversation import conversation_service
        from .master_model_tier import (
            mark_master_model_healthy,
            mark_master_model_unhealthy,
        )

        # 固定总管工具集，直接跳过意图分类；master_model 由外层按用户当前档位/
        # 档位自选模型解析，未指定才回落部署默认。
        candidates = self._master_model_candidates(master_model)
        last_error = ""
        deadline = time.monotonic() + _MASTER_TOTAL_BUDGET_S
        interim_sent = False
        for idx, model in enumerate(candidates):
            remaining = deadline - time.monotonic()
            if remaining < 3.0:
                last_error = last_error or "总管模型总时间预算已用尽"
                logger.warning(
                    "[ImBridge] 总管模型总预算用尽(platform=%s,chat=%s): %s",
                    platform,
                    chat_id,
                    last_error,
                )
                break
            # 单次尝试硬超时：主力模型 60s（工具轮+总结轮常需 20-40s，旧 30s 会把
            # 正要出结果的回复中途掐掉）；兜底 spark 允许更久但不无限等；且不超过总预算。
            attempt_timeout = min(
                _MASTER_FALLBACK_TIMEOUT_S if model == "spark-x2.6" else _MASTER_ATTEMPT_TIMEOUT_S,
                remaining,
            )
            try:
                result, sent_interim = await self._await_with_interim_ack(
                    conversation_service.chat(
                        text,
                        # conversation.chat 的复合键首段必须是票据主体；否则会被判成冒用他人会话。
                        session_id=f"{user_id}:im-master:{platform}:{chat_id}",
                        model=model,
                        system_prompt=build_master_system_prompt(),
                        allowed_tools=list(MASTER_TOOL_NAMES),
                        max_iterations=8,
                        user_id=user_id,
                        skip_intent=True,
                        # 与 Web 总管对齐（2026-12-23 修）：强制工具调用，模型不能只回
                        # 「收到…正在查…」而不真执行；同时关闭网关内置 auto 兜底，
                        # 本层已按候选链逐个换模型，坏模型立即失败交下一个，不再在
                        # 网关里串行白烧数十秒，最后把 429 文本当正常回复发给用户。
                        strict_tool_use=True,
                        allow_auto_fallback=False,
                        persist_user_message=(idx == 0),
                    ),
                    attempt_timeout=attempt_timeout,
                    send_ack=not interim_sent,
                    user_id=user_id,
                    platform=platform,
                    chat_id=chat_id,
                )
                if sent_interim:
                    interim_sent = True
            except TimeoutError:
                last_error = f"{model} 超时({attempt_timeout:.0f}s)"
                mark_master_model_unhealthy(model)
                logger.warning(
                    "[ImBridge] 总管模型尝试超时(model=%s,platform=%s,chat=%s)",
                    model,
                    platform,
                    chat_id,
                )
                continue
            except Exception as error:  # noqa: BLE001 -- 换下一个候选，不静默
                last_error = f"{model}: {type(error).__name__}: {str(error)[:160]}"
                mark_master_model_unhealthy(model)
                logger.warning("[ImBridge] 总管模型尝试失败(model=%s): %s", model, error)
                continue
            reply = (result.final_response or "").strip()
            if not reply or "[LLM 调用失败]" in reply or "[LLM 摘要失败]" in reply:
                last_error = f"{model}: {reply[:160] or '空回复'}"
                mark_master_model_unhealthy(model)
                logger.warning("[ImBridge] 总管模型返回失败内容(model=%s): %s", model, reply[:200])
                continue
            mark_master_model_healthy(model)
            sent = await self._send_text(user_id, platform, chat_id, reply[:1800])
            if sent:
                # 用户刚发来消息，iLink 上下文已刷新；把之前因额度/过期没送达的
                # 通知合并补发一条，通知不丢也不用用户手动催。
                try:
                    from .master_notify import flush_pending_pushes

                    await flush_pending_pushes(user_id, platform, chat_id)
                except Exception as error:  # noqa: BLE001 -- 补发失败不影响本轮回复
                    logger.warning("[ImBridge] 补发待发通知失败: %s", error)
            return sent

        # 所有候选都失败：回一句真实情况（不再谎称“任务还在后台跑”），
        # 并返回发送结果：发出去即消费本条，避免队列反复重投制造超时风暴。
        logger.error(
            "[ImBridge] 总管所有模型候选均失败(platform=%s, chat=%s): %s",
            platform,
            chat_id,
            last_error,
        )
        sent = await self._send_text(
            user_id,
            platform,
            chat_id,
            "李总，刚才总管模型服务没接上，这条消息先不让你干等；我已经记下故障，请稍后再发一次。",
        )
        return sent

    @staticmethod
    def _master_model_candidates(default_model: str) -> list[str]:
        """总管模型候选链：环境指定优先，兜底统一复用总管降级名单（不再含旧弱模型）。

        冷却中的模型（由总管统一熔断状态维护）排到队尾：不是删掉，而是让健康候选
        先顶上，冷却到期后仍能自动恢复参与尝试。
        """
        from .master_model_tier import is_master_model_cooling, master_fallback_models

        raw: list[str] = [default_model]
        extra = os.getenv("MASTER_CHAT_FALLBACK_MODELS", "")
        raw.extend(item.strip() for item in extra.split(",") if item.strip())
        raw.extend(master_fallback_models(default_model))
        seen: set[str] = set()
        ordered: list[str] = []
        for item in raw:
            value = (item or "").strip()
            if value and value not in seen:
                seen.add(value)
                ordered.append(value)
        healthy = [m for m in ordered if not is_master_model_cooling(m)]
        cooling = [m for m in ordered if is_master_model_cooling(m)]
        return [*healthy, *cooling]

    # ------------------------------------------------------------------
    # 消息处理
    # ------------------------------------------------------------------

    async def _handle_message(self, queue_key: str, inbound: dict[str, Any]) -> bool:
        """处理单条入站消息:LLM 生成回复 → 调 im-gateway/send。

        Args:
            queue_key: Redis key,格式 `im:inbound:<userId>:<platform>`,
                       用于解析 userId 和 platform。
            inbound: ImInboundMessage 字典(与 apps/api 的 TS 类型同源)。

        Returns(G-815414 的关键契约):
            True  → 投递完成,调用方**可以**把这条消息从队列摘走;
            False → 投递未成功(异常/超时/空回复/发送失败/路由 4xx/5xx),
                    调用方**不得**摘走,消息留在队列等下一轮重投。
            本方法自身不抛异常(取消除外),失败一律靠返回值传达 ——
            把失败折成 None 就是"读不到被读成队列为空"的同一条病灶。
        """
        # 1. 从 key 解析 userId 和 platform
        # key 格式:im:inbound:<userId>:<platform>
        parts = queue_key.split(":")
        if len(parts) < 4:
            # 这种 key 永远处理不了:回 False 走重投→达上限进死信,而不是静默摘走
            logger.error("[ImBridge] 队列 key 格式异常,本次投递未成功: %s", queue_key)
            return False
        user_id = parts[2]
        platform = ":".join(parts[3:])  # platform 理论上不含冒号,容错处理

        # 2. 解析消息字段(参考 ImInboundMessage TS 类型)
        text = inbound.get("text") or ""
        chat_id = inbound.get("chatId") or inbound.get("chat_id") or ""
        if not text or not chat_id:
            # 不算投递失败:这条消息本身没什么可回复,重投也永远投不出去 —— 可 ACK。
            # 但必须计入 skipped_unanswered,不得与"已回复"混在同一格里静默通过。
            self._bump("skipped_unanswered")
            logger.info(
                "[ImBridge] 跳过无文本或无 chatId 的消息(key=%s,计 skipped_unanswered=%d)",
                queue_key,
                self._metrics.get("skipped_unanswered", 0),
            )
            return True

        command = str(text).strip().casefold()
        binding_key = self._binding_key(user_id, platform, chat_id)
        if command in _MASTER_ON_COMMANDS:
            if self._redis is None:
                await self._send_text(
                    user_id, platform, chat_id, "本实例暂未连接 Redis，绑定总管不可用。"
                )
                return False
            try:
                await self._redis.set(binding_key, "1")
            except Exception as error:  # noqa: BLE001
                logger.warning("[ImBridge] 写总管绑定失败: %s", error)
                await self._send_text(user_id, platform, chat_id, "绑定没写成功，稍后再试。")
                return False
            await self._send_text(
                user_id,
                platform,
                chat_id,
                "已绑定总管。接下来这个会话直接派活、查运行、要交付物；发「/master off」解绑。",
            )
            return True
        if command in _MASTER_OFF_COMMANDS:
            if self._redis is not None:
                try:
                    await self._redis.delete(binding_key)
                except Exception as error:  # noqa: BLE001
                    logger.warning("[ImBridge] 删除总管绑定失败: %s", error)
                    await self._send_text(user_id, platform, chat_id, "解绑没成功，稍后再试。")
                    return False
            await self._send_text(user_id, platform, chat_id, "已解绑总管，这个会话回到普通助手。")
            return True

        if await self._is_master_bound(user_id, platform, chat_id):
            return await self._handle_master_message(user_id, platform, chat_id, text)

        # 3. 调 LLM 生成回复(延迟 import 避免顶部 import 触发 litellm 重加载)
        # 用项目 llm_gateway:自动 stub 降级 + provider 路由 + fallback 容错
        from ..core.llm_gateway import llm_gateway

        prompt = (
            f"用户在 IM 平台({platform})发来消息:{text}\n"
            "请作为 AI 助手回复(简洁友好,不超过 200 字)。"
        )
        messages: list[dict[str, Any]] = [{"role": "user", "content": prompt}]
        try:
            result = await asyncio.wait_for(
                llm_gateway.complete(messages, owner_uuid=user_id),
                timeout=_LLM_TIMEOUT_S,
            )
        except TimeoutError:
            logger.warning(
                "[ImBridge] LLM 调用超时(%ds,key=%s)—— 未回复,消息留在队列",
                _LLM_TIMEOUT_S,
                queue_key,
            )
            return False
        except Exception as e:
            logger.warning(
                "[ImBridge] LLM 调用失败(key=%s): %s —— 未回复,消息留在队列", queue_key, e
            )
            return False

        reply_text = result.get("content") or ""
        if not reply_text or result.get("error"):
            logger.warning(
                "[ImBridge] LLM 返回空或错误(key=%s, error=%s)—— 未回复,消息留在队列",
                queue_key,
                result.get("error_message") or result.get("error"),
            )
            return False

        # 4. 调 apps/api POST /api/im-gateway/send 回复到 IM 平台
        # 复用 api_client 的 httpx.AsyncClient(mTLS 感知),避免新建连接池
        send_url = f"{settings.api_service_url}/api/im-gateway/send"
        payload: dict[str, Any] = {
            "platform": platform,
            "chatId": chat_id,
            "messageType": "text",
            "text": reply_text,
        }
        headers: dict[str, str] = {"Content-Type": "application/json"}
        # 内部服务鉴权:走 internal_service_headers 唯一出口(默认 ticket 档只发短期票
        # x-internal-service-ticket;显式 dual/legacy 档才同时发旧头
        # x-internal-service-token = AI_CALLBACK_SECRET;x-user-id = 消息归属用户,UUID 格式)
        # 共享出口(2026-11-05 起)已把"无凭据即不发身份头"收在内部:票与旧密钥都缺时
        # 一个头都不发。这里保留显式的 has_credential 判断,是为了让"无凭据"这一档
        # 在本调用点也能被读出来(测试钉的就是这条形态)。
        has_credential = bool(settings.ai_callback_secret or jwt_secret_for_ticket())
        headers.update(
            internal_service_headers(
                user_id if has_credential else "",
                "im-bridge",
                legacy_token=settings.ai_callback_secret,
            )
        )

        try:
            from .api_client import get_api_client

            client = get_api_client()
            resp = await client.post(send_url, json=payload, headers=headers)
        except Exception as e:
            logger.warning(
                "[ImBridge] 调用 im-gateway/send 失败(url=%s): %s —— 未确认送达,消息留在队列",
                send_url,
                e,
            )
            return False

        if resp.status_code >= 400:
            logger.warning(
                "[ImBridge] im-gateway/send 返回 %d: %s —— 未确认送达,消息留在队列",
                resp.status_code,
                resp.text[:200],
            )
            return False

        logger.info(
            "[ImBridge] 已回复 IM 消息(platform=%s, chatId=%s, reply_len=%d)",
            platform,
            chat_id,
            len(reply_text),
        )
        return True


# 模块级单例
im_bridge_service = ImBridgeService()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
