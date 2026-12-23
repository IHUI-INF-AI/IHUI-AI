# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="assignment"

"""会话记忆存储(Redis 优先,无 Redis 时降级为内存)。

按 user_id + session_id 维护消息列表,支持追加、读取、清除、列出会话。
P1-6 修复(2026-08-06):key 增加 user_id 前缀 —— 原 key=`memory:{session_id}`
无用户隔离,session_id 由客户端控制,用户 A 可读写用户 B 的会话记忆(隐私泄漏 + 提示词注入面)。
现在 key=`memory:{user_id}:{session_id}`,服务端强制用会话所有者 user_id 组合。
配置 redis_url 后优先使用 Redis 持久化,连接失败或未安装 redis 包时降级为内存。
"""

import asyncio
import json
import logging
import time
import weakref
from datetime import UTC, datetime
from typing import Any, cast

from ..core.config import settings

logger = logging.getLogger(__name__)

# redis 包未安装时降级为纯内存模式
try:
    import redis.asyncio as aioredis
except ImportError:
    aioredis = None


class MemoryStore:
    """会话记忆存储。优先用 Redis,降级为内存。"""

    def __init__(self) -> None:
        self._store: dict[str, list[dict[str, Any]]] = {}
        self._redis: Any = None
        self._redis_loop: Any = None
        # 后台线程（news_scheduler / session_keeper 等）用 asyncio.run 另起事件循环，
        # 不能复用主循环的 redis 连接池，否则报 Future attached to a different loop。
        self._loop_redises: weakref.WeakKeyDictionary[Any, Any] = weakref.WeakKeyDictionary()
        self._use_redis = bool(settings.redis_url) and aioredis is not None
        # 短期会话上下文只保留最近一段,避免 Redis list / 进程内存无界增长。
        self.max_messages = max(1, int(settings.memory_session_max_messages or 500))
        self.ttl_seconds = int(settings.memory_session_ttl_seconds or 0)

    async def _get_redis(self) -> Any:
        """获取当前事件循环专属的 Redis 客户端（2026-12-23 修跨循环复用）。"""
        if not self._use_redis:
            return None
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            loop = None
        if loop is None:
            return self._redis
        if self._redis is not None and (
            self._redis_loop is None or self._redis_loop is loop
        ):
            return self._redis
        cached = self._loop_redises.get(loop)
        if cached is not None:
            return cached
        try:
            # protocol=2 强制 RESP2:redis-py 8.x 默认 RESP3(HELLO 3 协商),
            # 老 Redis/Memurai 4.x 不支持会 unknown command HELLO(同 im_bridge)
            client = aioredis.from_url(
                settings.redis_url, decode_responses=True, protocol=2, socket_connect_timeout=2
            )
            await client.ping()
        except Exception as e:
            logger.warning("memory._get_redis 失败: %s", e, exc_info=True)
            if self._redis is None:
                self._use_redis = False
            return None
        if self._redis is None:
            self._redis = client
            self._redis_loop = loop
        else:
            self._loop_redises[loop] = client
        return client

    @staticmethod
    def scope_user_id(session_id: str | None, user_id: str | None) -> str | None:
        """把已认证主体折算成 add/get 的 user_id 参数(幂等,不重复加前缀)。

        `session_id` 已是 `{user_id}:{session}` 复合格式且首段与主体一致时返回 None
        (继续使用旧 key `memory:{session_id}`,不破坏既有历史);其余情况返回主体,
        由 `_key` 生成 `memory:{user_id}:{session_id}`。
        """
        if not user_id:
            return None
        if session_id and ":" in session_id:
            head = session_id.split(":", 1)[0].strip()
            if head and head == user_id:
                return None
        return user_id

    @staticmethod
    def _key(session_id: str, user_id: str | None = None) -> str:
        """P1-6:复合 key,user_id 非空时加前缀(防跨用户读写)。

        user_id 为 None 时降级为旧格式 memory:{session_id}(向后兼容,
        调用方暂未全部传递 user_id 的过渡期保留)。
        """
        if user_id:
            return f"memory:{user_id}:{session_id}"
        return f"memory:{session_id}"

    async def add(
        self,
        session_id: str,
        role: str,
        content: str,
        metadata: dict[str, Any] | None = None,
        *,
        user_id: str | None = None,
    ) -> None:
        """向指定会话追加一条消息。user_id 非空时启用用户隔离(P1-6)。"""
        msg = {
            "role": role,
            "content": content,
            "metadata": metadata or {},
            # 等价替代弃用的 datetime.utcnow()（naive UTC 语义不变，2026-09-19 技术债清理）
            "timestamp": datetime.now(UTC).replace(tzinfo=None).isoformat(),
        }
        redis = await self._get_redis()
        key = self._key(session_id, user_id)
        if redis:
            payload = json.dumps(msg, ensure_ascii=False)
            # 单次流水线完成「追加 + 只留最近 N 条 + 续期」,避免两步之间崩溃留下无界列表。
            pipe = redis.pipeline()
            pipe.rpush(key, payload)
            pipe.ltrim(key, -self.max_messages, -1)
            if self.ttl_seconds > 0:
                pipe.expire(key, self.ttl_seconds)
            await pipe.execute()
        else:
            if key not in self._store:
                self._store[key] = []
            self._store[key].append(msg)
            if len(self._store[key]) > self.max_messages:
                del self._store[key][: len(self._store[key]) - self.max_messages]

    async def get(
        self,
        session_id: str,
        limit: int = 100,
        *,
        user_id: str | None = None,
    ) -> list[dict[str, Any]]:
        """获取指定会话的消息(返回最近 limit 条)。user_id 非空时启用用户隔离(P1-6)。"""
        redis = await self._get_redis()
        if redis:
            key = self._key(session_id, user_id)
            raw = await redis.lrange(key, -limit, -1)
            return [json.loads(r) for r in raw]
        msgs = self._store.get(self._key(session_id, user_id), [])
        # 2026-08-25 修复:返回防御性副本,禁止暴露内部 list 活引用。
        # 此前 limit>=len 时直接返回 self._store[key] 本体,调用方(如
        # langgraph_service._memory_save_node)把它当 messages 传给
        # add_with_extraction,后者边遍历边 append 同一 list → 无限循环
        # (10M+ 次 add)。改为浅拷贝新 list + 新 dict,杜绝调用方改内部状态。
        return [dict(m) for m in (msgs[-limit:] if limit < len(msgs) else msgs)]

    async def clear(self, session_id: str, *, user_id: str | None = None) -> None:
        """清除指定会话的全部消息。user_id 非空时启用用户隔离(P1-6)。"""
        redis = await self._get_redis()
        if redis:
            await redis.delete(self._key(session_id, user_id))
        else:
            self._store.pop(self._key(session_id, user_id), None)

    async def list_sessions(self, user_id: str | None = None) -> list[str]:
        """列出会话 ID。传 user_id 时只列该用户的;不传时列出全部(仅管理员/调试用)。"""
        redis = await self._get_redis()
        if redis:
            keys = await redis.keys("memory:*")
            if user_id:
                prefix = f"memory:{user_id}:"
                return [k[len(prefix):] for k in keys if k.startswith(prefix)]
            return [k.replace("memory:", "") for k in keys]
        keys = list(self._store.keys())
        if user_id:
            prefix = f"memory:{user_id}:"
            return [k[len(prefix):] for k in keys if k.startswith(prefix)]
        return [k.replace("memory:", "") for k in keys]


memory_store = MemoryStore()


class UnifiedMemoryClient:
    """统一记忆客户端:对接 api /api/memory 路由,实现跨端记忆同步。

    Redis 优先(现有 memory_store 负责会话内消息),api 持久化兜底(跨端同步)。
    网络失败时降级(返回空/None,不抛错,不影响主流程)。
    """

    def __init__(self, api_base_url: str | None = None) -> None:
        self._api_base_url = api_base_url or settings.api_service_url

    async def get_entries(
        self,
        user_id: str,
        scope: str = "session",
        session_id: str | None = None,
    ) -> list[dict[str, Any]]:
        """从 api 读取统一记忆条目。失败时返回空列表(降级,不抛错)。"""
        try:
            import httpx

            params: dict[str, str] = {"userId": user_id, "scope": scope}
            if session_id:
                params["sessionId"] = session_id
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(
                    f"{self._api_base_url}/api/memory", params=params
                )
                resp.raise_for_status()
                data = resp.json()
                if isinstance(data, dict):
                    entries = data.get("data", [])
                    return entries if isinstance(entries, list) else []
            return []
        except Exception as e:
            logger.warning("memory.UnifiedMemoryClient.get_entries 失败: %s", e, exc_info=True)
            return []

    async def add_entry(self, user_id: str, entry: dict[str, Any]) -> dict[str, Any] | None:
        """向 api 写入统一记忆条目。失败时返回 None(降级,不抛错)。"""
        try:
            import httpx

            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.post(
                    f"{self._api_base_url}/api/memory",
                    json={"userId": user_id, "entry": entry},
                )
                resp.raise_for_status()
                data = resp.json()
                if isinstance(data, dict):
                    return cast(dict[str, Any] | None, data.get("data"))
                return cast(dict[str, Any] | None, data)
        except Exception as e:
            logger.warning("memory.UnifiedMemoryClient.add_entry 失败: %s", e, exc_info=True)
            return None


unified_memory_client = UnifiedMemoryClient()


# ============================================================================
# P3-1 深度层:MemorySystem — 整合 FTS5 全文 + 向量双引擎 + 自动提取 + 衰减遗忘 + 用户画像
# 对齐 Hermes Agent 三大核心壁垒之一:记忆系统
# ============================================================================


class MemorySystem:
    """记忆系统深度层:整合三层架构。

    三层架构:
    - 存储层: MemoryStore(会话消息) + UnifiedMemoryClient(API 持久化) + VectorMemoryStore(向量)
    - 智能层: MemoryExtractor(自动提取) + MemoryDecayManager(衰减) + UserProfileBuilder(画像)
    - 检索层: fts5 关键词 + vector 向量 + hybrid 混合
    """

    def __init__(self) -> None:
        self._store = memory_store
        self._client = unified_memory_client
        # 深度层服务懒加载(避免循环导入)
        self._vector_store: Any = None
        self._extractor: Any = None
        self._decay_manager: Any = None
        self._profile_builder: Any = None

    def _ensure_services(self) -> None:
        """懒加载深度层服务(避免与 vector_memory/memory_extractor 等循环导入)。"""
        if self._vector_store is None:
            from .vector_memory import vector_memory
            self._vector_store = vector_memory
        if self._extractor is None:
            from .memory_extractor import MemoryExtractor
            self._extractor = MemoryExtractor()
        if self._decay_manager is None:
            from .memory_decay import MemoryDecayManager
            self._decay_manager = MemoryDecayManager()
        if self._profile_builder is None:
            from .user_profile import UserProfileBuilder
            self._profile_builder = UserProfileBuilder(memory_client=self._client)

    # ==================================================================
    # 写入 + 自动提取
    # ==================================================================

    async def add_with_extraction(
        self,
        user_id: str,
        messages: list[dict[str, str]],
        scope: str = "session",
        session_id: str | None = None,
        *,
        persist_messages: bool = True,
    ) -> dict[str, Any]:
        """写入消息 + 自动提取记忆 + 更新画像。

        流程:
        1. 写入会话消息到 MemoryStore(persist_messages=False 时跳过——消息已
           由调用方在对话过程中持久化,避免 memory_save 读回历史后重复写回,
           导致数据膨胀甚至边遍历边 append 死循环)
        2. 隐私闸门:用户已关闭"自动长期记忆" → 零 LLM 调用直接返回
           (2026-10-03 合规整改;判定见 auto_memory_optout 模块)
        3. 从对话中自动提取记忆(MemoryExtractor)
        4. 每条提取的记忆:生成 embedding → 写入 VectorMemoryStore + UnifiedMemoryClient
        5. 增量更新用户画像(UserProfileBuilder)

        Args:
            user_id:   用户 ID
            messages:  对话消息列表 [{role, content}]
            scope:     记忆作用域(session/project/user/global)
            session_id: 会话 ID(scope=session 时用)
            persist_messages: 是否把 messages 再次写入 MemoryStore(默认 True;
                          调用方已持久化时传 False)

        Returns:
            {extracted: [...], count: int, durationMs: int}
        """
        self._ensure_services()
        start = time.time()

        # 1. 写入会话消息(调用方已持久化时跳过,防重复写回)
        if persist_messages:
            sid = session_id or user_id
            for msg in messages:
                role = msg.get("role", "user")
                content = msg.get("content", "")
                if content:
                    await self._store.add(sid, role, content)

        # 2. 隐私闸门(2026-10-03 数据出域合规整改)
        # 本方法是**第三个**记忆提取入口(MemoryExtractor → LLM → 向量库 + API +
        # 画像),此前无任何闸门。闸门位置在第 1 步之后、第 2 步之前:
        #  - 必须在 LLM 提取**之前**:要求是"LLM 调用本身也要省掉",放到落库前
        #    就是"照常提取但不入库"的假开关;
        #  - 不拦第 1 步:那一步写的是**原始会话消息**(working/session 层),
        #    由 vector_memory 那条保留期链路管,不属于"自动提炼长期记忆"。
        #    把它一起拦掉会连带改掉对话回放行为,那是另一个开关的职责。
        # user_id 是本方法必填位置参数 ⇒ 这条路径上属主一定拿得到,无降级分支。
        from .auto_memory_optout import is_auto_memory_enabled

        if not await is_auto_memory_enabled(user_id):
            logger.info(
                "add_with_extraction 跳过自动提取(用户已关闭自动长期记忆,user=%s)",
                user_id,
            )
            return {
                "extracted": [],
                "count": 0,
                "durationMs": int((time.time() - start) * 1000),
                "skipped": "user_disabled",
            }

        # 3. 获取已有记忆(用于去重)
        existing = await self._client.get_entries(user_id, scope="user")

        # 3. 自动提取记忆
        extraction_request = {
            "messages": messages,
            "userId": user_id,
            "sessionId": session_id,
            "existingEntries": existing,
        }
        extraction_result = await self._extractor.extract(extraction_request)
        extracted = extraction_result.get("extracted", [])

        # 4. 每条提取的记忆:生成 embedding + 写入向量存储 + API + 更新画像
        # L2-1:处理 conflictResolution(replace/merge/latest/skip)
        #   - skip 已在 extractor 阶段过滤,这里只剩 replace/merge/latest
        #   - replace/latest:新条目正常写入,metadata 携带 supersededOldId 供下游(DreamService consolidate)清理
        #   - merge:新条目用 LLM 合并后的文本(已在 extractor 替换 item.text),旧条目同样靠 supersededOldId 标记
        now = datetime.now(UTC).replace(tzinfo=None).isoformat()
        ts = int(time.time() * 1000)
        for idx, item in enumerate(extracted):
            entry_id = f"mem-{user_id}-{ts}-{idx}"
            entry = {
                "id": entry_id,
                "userId": user_id,
                "scope": scope,
                "type": item.get("type", "fact"),
                "category": item.get("category", "未分类"),
                "text": item.get("text", ""),
                "source": "ai-service",
                "createdAt": now,
                "updatedAt": now,
            }
            # L2-1:冲突解决元信息写入 metadata(供下游 DreamService consolidate 标记旧条目 superseded)
            conflict = item.get("conflictResolution")
            if conflict:
                entry["metadata"] = {
                    "conflictAction": conflict.get("action"),
                    "supersededOldId": conflict.get("conflictWith"),
                    "conflictSimilarity": conflict.get("similarity"),
                    "conflictReason": conflict.get("reason"),
                    "mergedText": conflict.get("mergedText"),
                }
            # 生成 embedding 并写入向量存储
            try:
                embedding = await self._vector_store.embed(item["text"])
                await self._vector_store.add_entry(
                    entry_id, entry, embedding, user_id=user_id
                )
            except Exception as e:
                logger.warning("memory.add_with_extraction embed 失败: %s", e, exc_info=True)  # embedding 失败不阻塞,记忆仍写入 API
            # 写入 API(跨端同步)
            await self._client.add_entry(user_id, entry)
            # 增量更新画像
            try:
                await self._profile_builder.update_profile(user_id, entry)
            except Exception as e:
                logger.warning("memory.add_with_extraction update_profile 失败: %s", e, exc_info=True)

        duration_ms = int((time.time() - start) * 1000)
        return {
            "extracted": extracted,
            "count": len(extracted),
            "durationMs": duration_ms,
        }

    # ==================================================================
    # 混合检索
    # ==================================================================

    async def retrieve(self, request: dict[str, Any]) -> dict[str, Any]:
        """混合检索:fts5 + vector + hybrid。

        Args:
            request: MemoryRetrievalRequest 字典
                - userId:              用户 ID
                - query:               查询文本
                - engine:              检索引擎(fts5/vector/hybrid,默认 hybrid)
                - scope:               作用域过滤
                - topK:                返回条数(默认 10)
                - similarityThreshold: 相似度阈值(默认 0.7)
                - includeDecayed:      是否包含已衰减记忆(默认 false)

        Returns:
            MemoryRetrievalResponse 字典
                - items:      检索结果列表
                - total:      结果数
                - engine:     使用的引擎
                - durationMs: 检索耗时(ms)
        """
        self._ensure_services()
        start = time.time()

        engine = request.get("engine", "hybrid")
        query = request.get("query", "")
        user_id = request.get("userId", "")
        top_k = request.get("topK", 10)
        threshold = request.get("similarityThreshold", 0.7)
        include_decayed = request.get("includeDecayed", False)
        scope = request.get("scope", "user")

        # 从 API 获取用户记忆;api 不可用时降级从 VectorMemoryStore 拉取全部 entries
        entries = await self._client.get_entries(user_id, scope=scope)
        if not entries:
            # 纯本地模式:api 服务未启动 / 网络故障时,从向量存储拉取所有 entries
            # 过滤 userId + scope 匹配的条目(向量存储里 entry 含 userId/scope 字段)
            try:
                all_entries = self._vector_store.list_entries()
                entries = [
                    e for e in all_entries
                    if str(e.get("userId", "")) == user_id
                    and (scope == "user" or str(e.get("scope", "")) == scope)
                ]
                if entries:
                    logger.info(
                        "retrieve 降级纯本地模式:从 vector_store 拉取 %d 条 entries(user=%s)",
                        len(entries), user_id,
                    )
            except Exception as e:
                logger.warning("retrieve 降级拉取 vector_store 失败: %s", e)

        # 过滤已衰减记忆
        if not include_decayed:
            entries = [
                e for e in entries
                if not self._decay_manager.is_decayed(str(e.get("id", "")))
            ]

        items: list[dict[str, Any]] = []

        if engine == "fts5":
            items = self._fts5_search(query, entries, top_k)
        elif engine == "vector":
            items = await self._vector_search(query, top_k, threshold)
        else:  # hybrid
            items = await self._hybrid_search(query, entries, top_k, threshold)

        # 记录访问(用于衰减管理)
        for item in items:
            entry = item.get("entry", {})
            entry_id = str(entry.get("id", ""))
            if entry_id:
                self._decay_manager.record_access(entry_id)

        duration_ms = int((time.time() - start) * 1000)
        return {
            "items": items,
            "total": len(items),
            "engine": engine,
            "durationMs": duration_ms,
        }

    # ==================================================================
    # 用户画像
    # ==================================================================

    async def get_user_profile(self, user_id: str) -> dict[str, Any]:
        """获取用户画像(委托 UserProfileBuilder)。"""
        self._ensure_services()
        return cast(dict[str, Any], await self._profile_builder.build_profile(user_id))

    # ==================================================================
    # 衰减管理
    # ==================================================================

    async def apply_decay(
        self,
        user_id: str,
        config: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """应用记忆衰减(委托 MemoryDecayManager)。

        Returns:
            {"updated": N, "decayed": M}
        """
        self._ensure_services()
        decay_config = config or {
            "strategy": "combined",
            "halfLifeDays": 30,
            "minRetentionScore": 0.2,
            "accessBoost": 0.1,
        }
        return cast(dict[str, Any], await self._decay_manager.apply_decay(
            user_id, decay_config, self._client,
        ))

    # ==================================================================
    # 检索引擎(内部方法)
    # ==================================================================

    @staticmethod
    def _fts5_search(
        query: str,
        entries: list[dict[str, Any]],
        top_k: int,
    ) -> list[dict[str, Any]]:
        """FTS5 全文检索(降级:简单关键词匹配,无 SQLite FTS5 依赖)。

        用空格分词,计算命中关键词数 / 总词数作为 rank。
        """
        query_lower = query.lower()
        query_words = set(query_lower.split())
        if not query_words:
            return []

        scored: list[tuple[float, dict[str, Any]]] = []
        for entry in entries:
            text = str(entry.get("text", "")).lower()
            if not text:
                continue
            hits = sum(1 for w in query_words if w in text)
            if hits > 0:
                rank = hits / max(len(query_words), 1)
                scored.append((rank, entry))

        scored.sort(key=lambda x: x[0], reverse=True)
        return [
            {"entry": e, "ftsRank": round(r, 4), "matchedBy": "fts5"}
            for r, e in scored[:top_k]
        ]

    async def _vector_search(
        self,
        query: str,
        top_k: int,
        threshold: float,
    ) -> list[dict[str, Any]]:
        """向量检索:调 vector_store.search(query_embedding=...)。"""
        query_embedding = await self._vector_store.embed(query)
        results = await self._vector_store.search(
            query_embedding, top_k=top_k, threshold=threshold,
        )
        items: list[dict[str, Any]] = []
        # results 为 list[tuple[str, dict, float]](entry_id, entry, similarity)
        for _entry_id, entry, score in results:
            items.append({
                "entry": entry,
                "similarity": round(float(score), 4),
                "matchedBy": "vector",
            })
        return items

    async def _hybrid_search(
        self,
        query: str,
        entries: list[dict[str, Any]],
        top_k: int,
        threshold: float,
    ) -> list[dict[str, Any]]:
        """混合检索:fts5 + vector 并行,合并结果按 combinedScore 排序。

        combinedScore = 0.5 * ftsRank + 0.5 * similarity
        以 entry id 去重(fts5 和 vector 可能命中同一条)。
        """
        # fts5 同步且快速,直接调用
        fts_results = self._fts5_search(query, entries, top_k)
        # vector 异步,await
        vec_results = await self._vector_search(query, top_k, threshold)

        # 合并(以 entry id 去重)
        merged: dict[str, dict[str, Any]] = {}

        for item in fts_results:
            entry = item.get("entry", {})
            eid = str(entry.get("id", ""))
            if eid:
                fts_rank = item.get("ftsRank", 0.0)
                merged[eid] = {
                    "entry": entry,
                    "ftsRank": fts_rank,
                    "similarity": 0.0,
                    "combinedScore": fts_rank * 0.5,
                    "matchedBy": "hybrid",
                }

        for item in vec_results:
            entry = item.get("entry", {})
            eid = str(entry.get("id", ""))
            if not eid:
                continue
            sim = item.get("similarity", 0.0)
            if eid in merged:
                # 已在 fts 结果中:合并分数
                merged[eid]["similarity"] = sim
                merged[eid]["combinedScore"] = (
                    merged[eid].get("ftsRank", 0.0) * 0.5 + sim * 0.5
                )
            else:
                merged[eid] = {
                    "entry": entry,
                    "ftsRank": 0.0,
                    "similarity": sim,
                    "combinedScore": sim * 0.5,
                    "matchedBy": "hybrid",
                }

        # 按 combinedScore 降序
        sorted_items = sorted(
            merged.values(),
            key=lambda x: x.get("combinedScore", 0.0),
            reverse=True,
        )
        return sorted_items[:top_k]


# 全局单例
memory_system = MemorySystem()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
