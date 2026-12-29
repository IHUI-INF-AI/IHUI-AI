# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="assignment"

"""向量记忆存储(纯 Python 实现,无外部依赖)。

对齐 Hermes Agent 向量检索引擎:内存向量索引 + cosine similarity 检索 + embedding 生成。
- embedding 优先调 llm_gateway.embed;失败降级为确定性 hash 伪向量(sha256 分段,128 维)。
- cosine similarity 纯 Python 实现:dot / (norm_a * norm_b),不引入 numpy。
- 持久化:JSON 文件快照(.data/vector_memory.json),add/update/delete 后异步写盘,启动时 hydrate 加载。
- 保留期(2026-10-03 数据出域合规整改):快照里躺着**会话消息原文 + 向量**,属用户
  内容,必须有期限。见 ``_RETENTION_DAYS`` 的理由与 ``VECTOR_MEMORY_RETENTION_DAYS``。
"""

import asyncio
import hashlib
import json
import logging
import math
import os
import time
from collections import OrderedDict
from typing import Any, cast

from .ttl_json_store import (
    TtlStoreUnread,
    file_mtime,
    is_expired,
    iso_now,
    json_archive_blocks_replace,
    read_json_file,
    resolve_retention_days,
    write_json_atomic,
)

logger = logging.getLogger(__name__)

_HASH_DIM = 128  # hash 伪向量维度

# redis.asyncio(异步客户端;无 redis 包时降级为纯内存 L1)
try:
    import redis.asyncio as aioredis
except ImportError:  # pragma: no cover - 依赖存在时不触发
    aioredis = None

# 惰性 async Redis 客户端(用于 embedding 缓存 L2 跨进程共享)
_redis_client: Any = None
_redis_checked: bool = False
_redis_init_lock: asyncio.Lock = asyncio.Lock()

# Redis L2 缓存 key 前缀 + TTL(1 小时)
_EMBEDDING_CACHE_KEY_PREFIX = "embedding:cache:"
_EMBEDDING_CACHE_TTL_SECONDS = 3600


async def _get_redis() -> Any:
    """惰性获取 async Redis 客户端,降级返回 None。

    首次调用尝试连接;失败/无 URL/无 redis 包 → 永久降级(_redis_checked=True)。
    模式复用 artifacts_store.ArtifactsStore._get_redis(async 版)。
    """
    global _redis_client, _redis_checked
    if _redis_checked:
        return _redis_client
    async with _redis_init_lock:
        if _redis_checked:
            return _redis_client
        _redis_checked = True
        try:
            from ..core.config import settings
            url = getattr(settings, "redis_url", "") or ""
            if not url or aioredis is None:
                return None
            client = aioredis.from_url(url, decode_responses=True, socket_connect_timeout=2)
            await client.ping()
            _redis_client = client
            return _redis_client
        except Exception as e:
            logger.warning("vector_memory Redis 不可用,降级为纯内存 L1: %s", e)
            _redis_client = None
            return None


def _redis_cache_key(key: str) -> str:
    """生成 Redis L2 缓存 key:embedding:cache:{sha256(key)}。"""
    h = hashlib.sha256(key.encode("utf-8")).hexdigest()
    return f"{_EMBEDDING_CACHE_KEY_PREFIX}{h}"


# 持久化文件路径(相对 ai-service 根目录)
_PERSIST_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    ".data",
)
_PERSIST_PATH = os.path.join(_PERSIST_DIR, "vector_memory.json")

# ---------------------------------------------------------------------------
# 保留期(2026-10-03 数据出域合规整改)
# ---------------------------------------------------------------------------
# 为什么是 180 天:快照里的 entry 存的是**会话消息原文**(content/role)加向量,
# 与 apps/api 侧 relay_messages / IM messages 同档 —— 那些是"用户可见的会话历史",
# data-archive-service.ts 已按 180 天归档。这里与之对齐,而不是塞进 llm_call_logs
# 那一档:向量记忆是用户能感知的"它记得我",按 30 天删等于让跨会话记忆失忆。
#
# 为什么不用 mtime 判过期(见 ttl_json_store 模块 docstring):mtime 是整份文件的,
# 每写一次就刷新 —— 只要还有新记忆在写,存量旧记忆就永远不过期。所以:
#   · 新写入的 entry 盖 sidecar 时间戳(``_stored_at``),按**逐条**时间戳判过期;
#   · 存量没有时间戳的 entry 回落文件 mtime,拿到一个有限的期限。
# 为什么时间戳不进 entry 本身:entry 的字段形状是对外契约(``_filter_by_user`` 读
# ``metadata.user_id``、``clear`` 读 ``session_id``、测试断言 entry 逐字相等),
# 往里塞内部字段会污染它;平行 sidecar 也不动 entry 语义。
_RETENTION_ENV = "VECTOR_MEMORY_RETENTION_DAYS"
_DEFAULT_RETENTION_DAYS = 180
_RETENTION_DAYS = resolve_retention_days(_RETENTION_ENV, _DEFAULT_RETENTION_DAYS)

# 条数上限(环形,丢最旧)。此前 vector_memory **没有任何条数上限** —— 一份无期限、
# 无上限的会话原文快照既能撑爆磁盘,也是"平台侧长期留存"最直接的载体。
# 20000 条远大于任何单用户合理记忆量,正常用户不会碰到;碰到了说明有写放大问题。
_MAX_ENTRIES = 20_000

# 时间戳 sidecar 的字段名(只增不改:老快照没有这个键,读时按 mtime 兜底)
_STORED_AT_KEY = "stored_at"


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    """纯 Python 实现 cosine similarity:dot / (norm_a * norm_b)。

    AIS-018:维度不一致直接返回 0.0(**不做前缀截断比较**)。

    修前这里是 ``n = min(len(a), len(b))``:128 维 hash 伪向量与 1536 维查询之间会算出
    一个"看起来正常"的相似度,而它只看了前 128 维 —— 拿前缀冒充全维,既不是真命中
    也不是零命中,阈值语义整个失效。仓内同族实现(memory_service / long_term_memory /
    multimodal_memory / rules_engine / session_summarizer)在维度不一致时都返回 0.0,
    本函数此前是唯一的例外;现在与它们同口径(单一真相源的纪律:同类判据只许一种结论)。
    """
    if not a or not b:
        return 0.0
    if len(a) != len(b):
        return 0.0
    dot = 0.0
    norm_a = 0.0
    norm_b = 0.0
    for ai, bi in zip(a, b, strict=True):
        dot += ai * bi
        norm_a += ai * ai
        norm_b += bi * bi
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (math.sqrt(norm_a) * math.sqrt(norm_b))


def _hash_embedding(text: str, dim: int = _HASH_DIM) -> list[float]:
    """确定性 hash 伪向量:sha256 分段生成 dim 维浮点向量,同文本同向量。

    用 offset 作盐,每轮 sha256 输出 32 字节,每 4 字节映射 1 维(共 8 维/轮)。
    """
    vec = [0.0] * dim
    data = text.encode("utf-8")
    offset = 0
    while offset < dim:
        h = hashlib.sha256(data + offset.to_bytes(4, "big")).digest()
        for i in range(8):
            if offset + i >= dim:
                break
            chunk = h[i * 4:(i + 1) * 4]
            val = int.from_bytes(chunk, "big") / 0xFFFFFFFF  # 0~1
            vec[offset + i] = val * 2 - 1  # 归一化到 [-1, 1]
        offset += 8
    return vec


class _AsyncLRUCache:
    """异步安全 LRU 缓存(L1 内存 OrderedDict + L2 Redis 双层)。

    - L1:进程内 OrderedDict(maxsize=1000,LRU 淘汰)
    - L2:Redis 分布式缓存(TTL 1h,跨进程共享),不可用时降级为纯 L1

    用于 embedding 缓存:embedding 是确定性的(同文本同向量,无随机性),
    无需主动失效;L2 Redis 让多进程共享缓存,降低远程 embedding 调用开销。
    """

    def __init__(self, maxsize: int = 1000) -> None:
        self._data: OrderedDict[str, Any] = OrderedDict()
        self._maxsize = maxsize
        self._lock = asyncio.Lock()

    async def get(self, key: str) -> Any:
        """查缓存:L1 命中 → 返回;L1 未命中 → 查 L2 Redis,L2 命中回填 L1;否则返回 None。"""
        # L1 命中(锁内 move_to_end 提升为 MRU)
        async with self._lock:
            if key in self._data:
                self._data.move_to_end(key)
                return self._data[key]
        # L1 未命中 → 查 L2 Redis(锁外执行,避免长时间持锁阻塞 L1 写入)
        redis = await _get_redis()
        if redis is not None:
            try:
                raw = await redis.get(_redis_cache_key(key))
                if raw:
                    value = json.loads(raw)
                    # 回填 L1
                    async with self._lock:
                        if key in self._data:
                            self._data.move_to_end(key)
                        self._data[key] = value
                        if len(self._data) > self._maxsize:
                            self._data.popitem(last=False)
                    return value
            except Exception as e:
                logger.warning("embedding 缓存 L2 Redis 读取失败,降级 L1: %s", e)
        return None

    async def set(self, key: str, value: Any) -> None:
        """写缓存:写 L1;异步写 L2 Redis(失败降级,不阻塞主链路)。"""
        # 写 L1
        async with self._lock:
            if key in self._data:
                self._data.move_to_end(key)
            self._data[key] = value
            if len(self._data) > self._maxsize:
                self._data.popitem(last=False)
        # 写 L2 Redis(TTL 1h,异常降级不抛出)
        redis = await _get_redis()
        if redis is not None:
            try:
                payload = json.dumps(value)
                await redis.set(
                    _redis_cache_key(key),
                    payload,
                    ex=_EMBEDDING_CACHE_TTL_SECONDS,
                )
            except Exception as e:
                logger.warning("embedding 缓存 L2 Redis 写入失败,降级 L1: %s", e)


# 模块级单例:LLM embedding 结果缓存(L1 LRU maxsize=1000 + L2 Redis TTL 1h)
_embedding_cache = _AsyncLRUCache(maxsize=1000)


def _filter_by_user(
    results: list[tuple[str, dict[str, Any], float]],
    user_id: str | None,
) -> list[tuple[str, dict[str, Any], float]]:
    """O19 属主过滤:user_id 非空时只保留 metadata.user_id 精确相等的条目。

    旧格式条目(无 user_id 字段)视为属主未知,一律排除(fail-closed):
    漏返回只是功能降级,漏过滤就是跨用户泄漏。
    """
    if user_id is None:
        return results
    return [r for r in results if r[1].get("user_id") == user_id]


def _persist_archive_blocks_write(path: str) -> bool:
    """没 hydrate 时,存档在或读不到都不能当没有再覆盖。真的没有才放行。"""
    try:
        os.stat(path)
    except FileNotFoundError:
        return False
    except OSError:
        logger.warning("向量记忆存档读不到,不能把它覆盖成新快照")
        return True
    return True


class VectorMemoryStore:
    """向量记忆存储(内存索引 + JSON 文件持久化,纯 Python cosine similarity)。

    不引入 numpy / Chroma / Pinecone 等外部依赖。
    持久化策略:add/update/delete 后标记 dirty,异步写盘(不阻塞主流程)。
    """

    def __init__(self, persist_path: str | None = None) -> None:
        self._entries: dict[str, dict[str, Any]] = {}  # entry_id -> entry
        self._vectors: dict[str, list[float]] = {}     # entry_id -> embedding
        # entry_id -> 写入时刻(ISO8601)。**与 _entries 平行**,不进 entry 本身。
        # 老快照没有这一项,hydrate 时按文件 mtime 兜底(见 _RETENTION_DAYS 注释)。
        self._stored_at: dict[str, str] = {}
        self._persist_path = persist_path or _PERSIST_PATH
        self._dirty = False
        self._hydrated = False
        # AIS-018:集合级向量维度(一个集合只允许一个维度)。
        # 不在这里看 settings.embedding_model 推维度 —— 远端真实维度只有 embed 返回时
        # 才知道(模型可被 per-call 覆盖),推一个可能与实际不符的值反而制造第二种口径。
        # 由首个写入/hydrate 的向量定下来,之后不一致的向量在写入边界对齐或显式拒绝。
        self._vector_dim: int | None = None

    # ==================================================================
    # 持久化(JSON 文件快照)
    # ==================================================================

    def _persist_sync(self, snapshot: dict[str, Any]) -> None:
        """同步写盘(在 executor 中调用,避免阻塞事件循环)。

        Args:
            snapshot: 事件循环线程内预先拷贝的 entries/vectors 快照,
                避免本线程序列化期间主线程并发增删导致
                "dictionary changed size during iteration"。
        """
        # 原子写 + 目录创建交给共享工具(与 code_index_consent 同一范式:
        # 临时文件 + os.replace,避免写一半崩溃留下半截 JSON)
        if not self._hydrated and _persist_archive_blocks_write(self._persist_path):
            logger.warning("向量记忆还没读到存档,不能覆盖")
            return
        if json_archive_blocks_replace(self._persist_path, expect="object"):
            logger.warning("向量记忆存档损坏,不能把它覆盖成新快照")
            return
        if write_json_atomic(self._persist_path, snapshot):
            self._dirty = False
        else:
            logger.warning("向量记忆持久化失败(内存保留)")

    async def _persist_async(self) -> None:
        """异步写盘(通过 run_in_executor 避免阻塞事件循环)。

        2026-08-21 修复(跨线程写盘竞态):先在事件循环线程内快照 entries/vectors,
        再交给 executor 序列化写盘。原实现把 self._entries / self._vectors 直接
        传进 executor 线程迭代,写盘期间事件循环并发 add_entry/delete/update_embedding
        会触发 "dictionary changed size during iteration" RuntimeError,
        导致持久化间歇性失败且 .tmp 残留。
        """
        if not self._dirty:
            return
        snapshot = {
            "entries": dict(self._entries),
            "vectors": dict(self._vectors),
            _STORED_AT_KEY: dict(self._stored_at),
        }
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(None, self._persist_sync, snapshot)

    def _expire_entries(self, mtime: float | None) -> list[str]:
        """丢掉已超过保留期的条目(逐条判过期 + 环形上限),返回被丢弃的 entry_id。

        三个索引必须**同步**删:_entries / _vectors / _stored_at。只删一边会让向量与
        原文错位(hydrate 的 ∩ 过滤会把落单的那半边悄悄丢掉,表现为"记忆随机消失")。
        """
        if _RETENTION_DAYS <= 0:
            return []
        now = time.time()
        dropped: list[str] = []
        for entry_id in list(self._entries.keys()):
            # 优先逐条 sidecar 时间戳,没有则回落文件 mtime;两者都判不出 ⇒ 判过期
            if is_expired(
                {"updated_at": self._stored_at.get(entry_id)},
                retention_days=_RETENTION_DAYS,
                mtime=mtime,
                now=now,
                fields=("updated_at",),
            ):
                dropped.append(entry_id)
        # 环形上限:超限丢最旧(插入序 = 写入序,末尾最新)
        overflow = len(self._entries) - _MAX_ENTRIES
        if overflow > 0:
            dropped.extend(list(self._entries.keys())[:overflow])
        for entry_id in dropped:
            self._entries.pop(entry_id, None)
            self._vectors.pop(entry_id, None)
            self._stored_at.pop(entry_id, None)
        return dropped

    async def hydrate(self) -> int:
        """启动时从 JSON 文件加载历史向量记忆。返回加载条数。

        2026-10-03 合规整改:加载时顺带做**存量清理** —— TTL 代码上线前磁盘上的
        旧文件是无期限的,这些数据没有机会自己过期。走一遍 hydrate 就把过期项
        同时从内存与磁盘清掉(不需要额外迁移脚本)。清理后落盘一次。
        """
        if self._hydrated:
            return len(self._entries)
        if not os.path.isfile(self._persist_path):
            try:
                os.stat(self._persist_path)
            except FileNotFoundError:
                self._hydrated = True
                return 0
            except OSError as exc:
                logger.warning("向量记忆读不到,不能按空记忆覆盖: %s", exc)
                return 0
            logger.warning("向量记忆读不到,不能按空记忆覆盖: %s", self._persist_path)
            return 0
        # 内容损坏按空处理。读失败(权限/目录)不算空,也不标成已加载,避免随后覆盖。
        try:
            data = read_json_file(self._persist_path)
        except TtlStoreUnread as exc:
            logger.warning("向量记忆读不到,不能按空记忆覆盖: %s", exc)
            return 0
        self._hydrated = True
        if not isinstance(data, dict):
            if data is not None:
                logger.warning("向量记忆 hydrate 失败:快照格式异常(非对象),按空处理")
            return 0
        entries = data.get("entries", {})
        vectors = data.get("vectors", {})
        if not isinstance(entries, dict) or not isinstance(vectors, dict):
            logger.warning("向量记忆 hydrate 失败:entries/vectors 结构异常,按空处理")
            return 0
        # 只加载 entry_id 在两边都存在的条目(数据一致性)
        common_ids = set(entries.keys()) & set(vectors.keys())
        self._entries = {k: entries[k] for k in common_ids}
        self._vectors = {k: [float(x) for x in vectors[k]] for k in common_ids}
        # AIS-018:集合维度取存量里的最大维度。混存快照(128 hash + 1536 远端)加载后
        # 以宽者为准:后续写入的窄向量按它重算,检索时窄向量被显式跳过而不是截断比较。
        if self._vectors:
            self._vector_dim = max(len(v) for v in self._vectors.values())
            mixed = {len(v) for v in self._vectors.values()}
            if len(mixed) > 1:
                logger.warning(
                    "向量记忆存量含多种维度 %s,统一按 %d 维写入;窄向量检索时跳过",
                    sorted(mixed),
                    self._vector_dim,
                )
        stored_at = data.get(_STORED_AT_KEY)
        if isinstance(stored_at, dict):
            self._stored_at = {
                k: v for k, v in stored_at.items() if isinstance(v, str) and k in common_ids
            }
        # 存量清理:按保留期淘汰(无 sidecar 时间戳的条目回落文件 mtime)
        dropped_ids = self._expire_entries(mtime=file_mtime(self._persist_path))
        if dropped_ids:
            logger.info("向量记忆 hydrate:按保留期清理过期条目 %d 条", len(dropped_ids))
            # 清理结果落盘 —— 否则每次启动都要重算一遍,且磁盘上仍留着过期原文
            self._dirty = True
            await self._persist_async()
            # pgvector 镜像同样要删:search() 优先走 PG,只清 JSON 的话过期原文
            # 仍会被检索出来 —— 那等于 TTL 白设(删除的是本地索引,PG 里那份还在)。
            for entry_id in dropped_ids:
                try:
                    from .pgvector_store import delete_chunk

                    await asyncio.wait_for(
                        delete_chunk("vector_memory", "entries", entry_id), timeout=5
                    )
                except Exception as e:  # noqa: BLE001 - 降级路径,绝不阻塞启动
                    logger.debug("pgvector 过期条目镜像删除失败(忽略): %s", e)
        logger.info("向量记忆 hydrate 完成: %d 条", len(self._entries))
        return len(self._entries)

    # ==================================================================
    # 基本操作
    # ==================================================================

    async def embed(self, text: str, model: str | None = None) -> list[float]:
        """生成 embedding:优先 llm_gateway(结果按 sha256 缓存),失败降级为 hash 伪向量。

        缓存策略:LLM embedding 按 sha256(model:text) hex 作 key 缓存(含 model 维度,
        避免不同 embedding model 维度不同导致缓存污染),命中直接返回,省一次远程调用;
        降级 hash 伪向量不缓存(hash 本身 O(1),无远程开销)。
        """
        # P4-3: cache key 含 model 维度,避免不同 model 维度不同导致向量索引污染
        # (如 ada-002=1536 维 vs text-embedding-3-large=3072 维,共享缓存会致 cosine 失效)
        from ..core.config import settings
        used_model = model or getattr(settings, "embedding_model", "text-embedding-3-small")
        cache_key = hashlib.sha256(f"{used_model}:{text}".encode()).hexdigest()
        # 2. 查缓存,命中直接返回(embedding 确定性,同文本同向量)
        cached = await _embedding_cache.get(cache_key)
        if cached is not None:
            return cast(list[float], cached)
        # 3. 未命中:调 llm_gateway.embed
        try:
            from ..core.llm_gateway import llm_gateway
            result = await llm_gateway.embed(text, model=used_model)
            if isinstance(result, list) and result:
                embedding = [float(x) for x in result]
                # 4. 写入缓存(后续同文本命中直接返回)
                await _embedding_cache.set(cache_key, embedding)
                return embedding
        except Exception as e:
            logger.warning("vector_memory.embed 向量计算失败,降级 hash 伪向量: %s", e)
        # 5. 降级:确定性 hash 伪向量(不缓存,hash 本身 O(1))
        return _hash_embedding(text)

    async def embed_many(
        self, texts: list[str], model: str | None = None
    ) -> list[list[float]]:
        """批量 embedding:先批量查缓存,未命中的一次远端批量调用补齐。

        存在的理由:父子块摄取是"一篇文档 N 个子块",逐条 embed 会把远端调用
        放大 N 倍(零付费红线不允许默认开这种形态)。本方法把"查缓存"批量化,
        再把未命中的一次请求发出去 —— 首次入库 1 次调用,重复入库 0 次。
        """
        if not texts:
            return []
        from ..core.config import settings

        used_model = model or getattr(settings, "embedding_model", "text-embedding-3-small")
        keys = [
            hashlib.sha256(f"{used_model}:{t}".encode()).hexdigest() for t in texts
        ]
        out: list[list[float] | None] = []
        missing: list[int] = []
        for i, k in enumerate(keys):
            cached = await _embedding_cache.get(k)
            if cached is not None:
                out.append(cast(list[float], cached))
            else:
                out.append(None)
                missing.append(i)
        if missing:
            fresh: list[list[float]] = []
            try:
                from ..core.llm_gateway import llm_gateway

                # llm_gateway 只有单条 embed(没有 embed_batch):并发发出后保持原顺序;
                # 任一失败即整批降级 hash(与旧批量语义一致,不做半真半假的混合向量)。
                fresh = list(
                    await asyncio.gather(
                        *(llm_gateway.embed(texts[i], model=used_model) for i in missing)
                    )
                )
            except Exception as e:
                logger.warning(
                    "vector_memory.embed_many 批量向量计算失败,降级 hash 伪向量: %s", e
                )
            for j, i in enumerate(missing):
                if j < len(fresh) and fresh[j]:
                    out[i] = fresh[j]
                    await _embedding_cache.set(keys[i], fresh[j])
                else:
                    out[i] = _hash_embedding(texts[i])
        return [v if v is not None else _hash_embedding(texts[i]) for i, v in enumerate(out)]

    async def add_entry(
        self,
        entry_id: str,
        entry: dict[str, Any],
        embedding: list[float],
        user_id: str | None = None,
    ) -> None:
        """添加记忆 + 向量,并触发异步持久化。

        O19:传入 user_id 时写入 entry["user_id"] 属主标记(不改动调用方传入的
        dict);不传则条目属主未知,search(user_id=...) 时 fail-closed 不可见。

        AIS-018:写入边界把向量对齐到集合维度 —— 同一集合里 128 维 hash 伪向量与
        1536 维远端向量混存,检索时按 min(len) 截断比较等于拿前 128 维冒充全维,
        pgvector 侧还会整批维度过滤。对齐失败(无正文可供重算)则拒绝入库。
        """
        aligned = self._align_embedding_dim(entry, embedding)
        if aligned is None:
            return
        embedding = aligned
        if user_id is not None:
            entry = {**entry, "user_id": user_id}
        self._entries[entry_id] = entry
        self._vectors[entry_id] = embedding
        # 盖 sidecar 时间戳:逐条判过期靠它(不进 entry,见 _STORED_AT_KEY 注释)。
        # 覆盖写也要刷新 —— 否则一次 update 会让这条的"年龄"永远停在首次写入那天。
        self._stored_at[entry_id] = iso_now()
        self._dirty = True
        await self._persist_async()
        # D8(2026-09-19 立):pgvector 一级镜像(失败静默,内存索引仍为事实源兜底)
        await self._pg_mirror_upsert(entry_id, entry, embedding)

    def _align_embedding_dim(
        self, entry: dict[str, Any], embedding: list[float]
    ) -> list[float] | None:
        """把待写入向量对齐到本集合的维度;无法对齐返回 None(拒绝入库)。

        三种情形:
        - 首条向量定下集合维度,原样写入;
        - 维度更小的向量(典型:远端 embed 失败降级出的 128 维 hash 伪向量)按集合
          维度重算 hash —— 纯 hash 是确定性的,换维度重算即可得到同语义的合法向量,
          不需要再打一次远端;
        - 维度更大的向量(远端模型升级)提升集合维度并告警:旧条目在检索时会被显式
          跳过(见 search),不会拿截断后的前缀冒充相似度。

        为什么不直接把 ``_HASH_DIM`` 改成 1536:``_hash_embedding`` 的 128 维默认值
        被既有测试与跨模态降级共用,改默认值会让「降级向量」在别处变成另一种形状;
        集合维度只有存储层知道,所以对齐落在存储层。
        """
        dim = len(embedding)
        if dim == 0:
            return []
        if self._vector_dim is None:
            self._vector_dim = dim
            return embedding
        if dim == self._vector_dim:
            return embedding
        if dim > self._vector_dim:
            logger.warning(
                "向量记忆集合维度提升:%d → %d(旧条目在检索时按维度不一致跳过)",
                self._vector_dim,
                dim,
            )
            self._vector_dim = dim
            return embedding
        text = entry.get("content")
        if not isinstance(text, str) or not text:
            text = entry.get("text")
        if isinstance(text, str) and text:
            logger.warning(
                "向量记忆维度不一致(%d != 集合 %d),按集合维度重算 hash 向量: %s",
                dim,
                self._vector_dim,
                entry.get("id") or entry.get("entry_id") or "?",
            )
            return _hash_embedding(text, dim=self._vector_dim)
        logger.warning(
            "向量记忆维度不一致(%d != 集合 %d)且无正文可重算,拒绝入库",
            dim,
            self._vector_dim,
        )
        return None

    async def _pg_mirror_upsert(self, entry_id: str, entry: dict[str, Any], embedding: list[float]) -> None:
        """把条目镜像到 pgvector(写放大可接受:向量检索优先走 PG,内存为降级兜底)。"""
        try:
            from .pgvector_store import upsert_chunk

            await asyncio.wait_for(
                upsert_chunk(
                    "vector_memory",
                    "entries",
                    entry_id,
                    json.dumps(entry, ensure_ascii=False),
                    embedding,
                    dict(entry),
                ),
                timeout=5,
            )
        except Exception as e:  # noqa: BLE001 - 降级路径,绝不阻塞主链路
            logger.debug("pgvector 镜像写入失败(忽略): %s", e)

    async def search(
        self,
        query_embedding: list[float],
        top_k: int = 10,
        threshold: float = 0.7,
        user_id: str | None = None,
    ) -> list[tuple[str, dict[str, Any], float]]:
        """向量检索:返回 [(entry_id, entry, similarity)],按相似度降序。

        D8(2026-09-19 立):优先 pgvector 余弦检索(专业 ANN,跨进程持久);
        不可用/0 命中时回落进程内 hash cosine 检索。

        O19(2026-09-21)属主裁剪:传入 user_id 时只返回 metadata.user_id 精确
        相等的条目(无 user_id 的旧条目 fail-closed 不可见)。user_id=None 表示
        调用方未声明属主,保留旧全量语义 —— 仅限进程内可信调用方;HTTP 端点必须
        传认证身份,不走该分支。
        """
        if not query_embedding:
            return []
        try:
            from .pgvector_store import search_chunks

            pg_results = await asyncio.wait_for(
                search_chunks("vector_memory", query_embedding, top_k, threshold, user_id),
                timeout=5,
            )
            if pg_results:
                visible = _filter_by_user(pg_results, user_id)
                if visible:
                    return visible
                # 属主过滤后为空:回落内存再筛一次,防 pg 镜像缺失漏召回(内存路径同样过滤,不泄漏)
        except Exception as e:  # noqa: BLE001 - 降级路径
            logger.debug("pgvector 检索失败,回落内存索引: %s", e)
        scored: list[tuple[str, dict[str, Any], float]] = []
        # AIS-018:维度不一致的条目显式跳过,不做截断比较。
        # 修前 `_cosine_similarity` 用 n=min(len(a), len(b)) 只比前 128 维:128 维
        # hash 伪向量在 1536 维查询下会拿到一个"看起来像"的相似度,反之亦然 ——
        # 那是拿前缀冒充全维,不是降级。集合维度由写入边界统一,正常路径下这里恒等。
        query_dim = len(query_embedding)
        for eid, vec in self._vectors.items():
            if len(vec) != query_dim:
                logger.debug(
                    "向量记忆检索跳过维度不一致条目 %s(%d != %d)", eid, len(vec), query_dim
                )
                continue
            sim = _cosine_similarity(query_embedding, vec)
            if sim >= threshold:
                entry = self._entries.get(eid, {})
                scored.append((eid, entry, sim))
        scored = _filter_by_user(scored, user_id)
        scored.sort(key=lambda x: x[2], reverse=True)
        return scored[:top_k]

    async def update_embedding(
        self,
        entry_id: str,
        embedding: list[float],
    ) -> None:
        """更新向量(entry 必须已存在),并触发异步持久化。

        AIS-018:更新同样走集合维度对齐 —— 否则一条 update 就能把混存从写入边界
        再放回来。
        """
        if entry_id in self._entries:
            aligned = self._align_embedding_dim(self._entries[entry_id], embedding)
            if aligned is None:
                return
            self._vectors[entry_id] = aligned
            # 同 id 覆盖写:刷新年龄,否则这条会在首次写入后的保留期到点时被清掉
            self._stored_at[entry_id] = iso_now()
            self._dirty = True
            await self._persist_async()
            # D8: 同步 pgvector 镜像(用对齐后的向量,否则 PG 侧又落一份错维)
            await self._pg_mirror_upsert(entry_id, self._entries[entry_id], aligned)

    async def delete(self, entry_id: str) -> None:
        """删除记忆 + 向量,并触发异步持久化。"""
        self._entries.pop(entry_id, None)
        self._vectors.pop(entry_id, None)
        self._stored_at.pop(entry_id, None)
        self._dirty = True
        await self._persist_async()
        # D8: pgvector 镜像删除(失败静默)
        try:
            from .pgvector_store import delete_chunk

            await asyncio.wait_for(delete_chunk("vector_memory", "entries", entry_id), timeout=5)
        except Exception as e:  # noqa: BLE001
            logger.debug("pgvector 镜像删除失败(忽略): %s", e)

    async def clear(self, session_id: str | None = None, user_id: str | None = None) -> None:
        """清空记忆(可选按 session_id / user_id 过滤,两者都未提供时清空全部)。

        session_id 过滤依赖 entry 内的 session_id 字段;user_id 过滤依赖
        entry["user_id"] 属主标记(O19),无该字段的旧条目不会被 user 维度清除。
        """
        removed_ids: list[str] | None = None
        if session_id is None and user_id is None:
            self._entries.clear()
            self._vectors.clear()
            self._stored_at.clear()
        else:
            removed_ids = [
                eid for eid, entry in self._entries.items()
                if (session_id is None or entry.get("session_id") == session_id)
                and (user_id is None or entry.get("user_id") == user_id)
            ]
            for eid in removed_ids:
                self._entries.pop(eid, None)
                self._vectors.pop(eid, None)
                self._stored_at.pop(eid, None)
        self._dirty = True
        await self._persist_async()
        # D8: pgvector 镜像清空(失败静默)
        try:
            from .pgvector_store import clear_chunks, delete_chunk

            if removed_ids is None:
                await asyncio.wait_for(clear_chunks("vector_memory", session_id), timeout=8)
            else:
                # clear_chunks 无 user 维度:按命中的 entry_id 逐条镜像删除
                for eid in removed_ids:
                    await asyncio.wait_for(
                        delete_chunk("vector_memory", "entries", eid), timeout=5
                    )
        except Exception as e:  # noqa: BLE001
            logger.debug("pgvector 镜像清空失败(忽略): %s", e)

    # ==================================================================
    # 辅助方法
    # ==================================================================

    def __len__(self) -> int:
        return len(self._entries)

    def list_entry_ids(self) -> list[str]:
        """列出所有 entry_id(调试 / 测试用)。"""
        return list(self._entries.keys())

    def list_entries(self) -> list[dict[str, Any]]:
        """列出所有 entry 完整数据(供 MemorySystem 纯本地降级检索用)。"""
        return [dict(e) for e in self._entries.values()]


# 全局单例(供 memory.py 的 MemorySystem 导入)
vector_memory = VectorMemoryStore()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
