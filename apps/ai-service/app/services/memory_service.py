# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""四层记忆服务(遵循统一工程规范)。

四层架构:
1. working_memory    — 当前会话消息缓冲(内存 dict[session_id] -> OrderedDict,LRU 上限 50 条)
                        自 2026-09-28 起条目带 `userId`(属主,由承载层显式入参 `owner` 写入);
                        收口之前写入的存量条目无该键 ⇒ 由 scripts/backfill_working_owner.py 回填
2. episodic_memory   — 历史会话片段(PostgreSQL agent_memory_episodic 表,支持遗忘曲线衰减)
3. semantic_memory   — 向量检索知识(PostgreSQL agent_memory_semantic + pgvector 1536 维)
4. procedural_memory — 技能/工具用法模式(PostgreSQL agent_memory_procedural,success/failure 计数)

特性:
- 重要性评分(0-1):user_explicit_feedback / tool_success_rate / access_frequency / recency 综合
- 向量语义检索:recall() 用 query embedding cosine similarity 检索 semantic_memory
- 遗忘曲线:decay_factor *= 0.95^(days_since_access)(由 DreamService.forget 触发)

DB 访问复用 asyncpg 连接池(与 llm_gateway._pool 独立,避免互相影响)。
LLM/embedding 调用复用 llm_gateway 单例。
"""

from __future__ import annotations

import asyncio
import copy
import json
import logging
import math
import os
from collections import OrderedDict
from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

import asyncpg

from ..core.config import settings
from ..core.db_pool import get_shared_pool
from ..core.internal_ticket import (
    INTERNAL_TICKET_HEADER,
    INTERNAL_TOKEN_HEADER,
    internal_service_headers,
)
from ..core.llm_gateway import llm_gateway
from .memory_noise import SUMMARIZE_SYSTEM_PROMPT, is_likely_empty_memory, split_atomic_facts

logger = logging.getLogger(__name__)

# 记忆提炼(后置可选 LLM 调用)硬超时:默认模型档上游异常时绝不无限挂起,超时即放弃本次提取。
MEMORY_EXTRACT_TIMEOUT_SECONDS: float = 30.0

# ── L8064:legacy 明文 pattern 的写入前脱敏带(清洗器的"写入前"触发点) ─────────
# 背景:`doom_loop:<tool>:<尾段>` 的尾段在缺陷源头修复(doom-loop-detector 的
# hashInput 改 sha256)之前是明文(文件路径/命令行原文/文件正文)。源头已修,
# 但任何旁路写入方(旧客户端、测试桩、第三方调用 /api/memory/procedural)仍可能
# 把明文尾重新带进来 —— 清洗器(redact_legacy_procedural_patterns.py)只管存量,
# 管不了"新写入的旧形态"。本带在**写入前**把这类尾段就地脱敏,防再引入:
#   * 尾段已是 64 位 hex(sha256)或 `redacted-<hex16>` ⇒ 原样放行(幂等直通);
#   * 其余形态(doom_loop 族、尾段非 hex/redacted)⇒ 改写为
#     `doom_loop:<tool>:redacted-<sha256(尾段)[:16]>` —— 与清洗器同一形态,
#     库里存量被清洗器改写后与本带产出同形,唯一约束不撞第二次;
#   * 非 doom_loop 族的 pattern(自由文本偏好等)不碰 —— 它们不是本带对象,
#     乱改写等于伪造用户记忆。
# 明文不落日志:本带不打印尾段原文(与清洗器"绝不打印任何原文样本"同纪律)。
import hashlib as _hashlib
import re as _re

_DOOM_LOOP_RE = _re.compile(r"^(doom_loop:[^:]+):(.+)$")
_HEX_TAIL_RE = _re.compile(r"^[0-9a-f]{64}$")
_REDACTED_TAIL_RE = _re.compile(r"^redacted-[0-9a-f]{16}$")


def _redact_legacy_pattern_tail(pattern: str) -> str:
    m = _DOOM_LOOP_RE.match(pattern or "")
    if not m:
        return pattern
    prefix, tail = m.group(1), m.group(2)
    if _HEX_TAIL_RE.match(tail) or _REDACTED_TAIL_RE.match(tail):
        return pattern
    redacted = _hashlib.sha256(tail.encode("utf-8")).hexdigest()[:16]
    return f"{prefix}:redacted-{redacted}"



def _internal_service_token() -> str:
    """读取内部服务 token(环境变量 INTERNAL_SERVICE_TOKEN,缺失时为空串)。

    与 API 端共享密钥约定,ai-service 调 /api/memory 时携带 X-Internal-Service-Token 头。

    2026-11-01:去掉原来的 `"dev-token"` 兜底。那个默认值在仓库里人人可见,等于
    "没配密钥时自动用一把公开弱口令出站";同文件的兄弟模块(api_tools_bridge.py /
    workbook_agent.py)都写 `""`,这里对齐。空值的判定在 `_memory_outbound_headers`:
    签不出内部票且常驻密钥为空 ⇒ 调用方**不发请求**,而不是带一枚零凭据的头去撞 401。
    """
    return os.environ.get("INTERNAL_SERVICE_TOKEN", "").strip()


def _memory_outbound_headers(
    subject: str, *, extra: Mapping[str, str] | None = None
) -> dict[str, str] | None:
    """构造 /api/memory 的鉴权头;``None`` = 本进程无任何可用内部凭据,调用方不得出站。

    判据与 workbook_agent.outbound_headers 同形:内部票与常驻密钥**两者都缺**才算
    "无凭据"。只剩 `x-user-id` 的头看起来非空、实际零凭据,发出去只会换回 401,
    并把"本机没配密钥"伪装成"这个人没权限"。
    """
    headers = internal_service_headers(
        subject, "memory", legacy_token=_internal_service_token(), extra=extra
    )
    if INTERNAL_TICKET_HEADER not in headers and INTERNAL_TOKEN_HEADER not in headers:
        return None
    return headers


def _memory_api_base() -> str:
    """API base url(用 settings.api_service_url,默认 http://localhost:8802)。"""
    return str(settings.api_service_url).rstrip("/")


def _memory_http_subject(user_id: Any) -> str | None:
    """出站 /api/memory 的主体闸:只有**用户 UUID** 才值得发这一枪,伪身份一律不发。

    立因(2026-10-28 一手实测,本机 8802):`/api/memory` 的归属主体落在 `users.id`
    (uuid 列)。承载层把网关注入的系统身份原样当主体转发时(8802 的
    `utils/system-access-token.ts` 签的 token `sub='system-worker'` ⇒ ai-service
    `request.state.user_id='system-worker'` ⇒ 本服务把它塞进 `X-User-Id`/内部票的 `sub`),
    验票通过后 api 侧仍要拿它去查 uuid 列 ⇒ Postgres `22P02` ⇒ **HTTP 500**。
    生产 `api_logs` 近 24h 的 18 次 `GET /api/memory -> 500` 就是这一型(同期
    `duration` 6–11ms 的快速失败、`user_id` 列为空)。

    闸在这里,不在 api 侧那一条(那边也已同批补了形状闸,归位 401):
    api 侧的 401 只能证明"这一枪不该打",而**这一枪本来就不该打**——
    伪身份在 `users` 表结构上不可能有行,发出去必然失败,失败还连带污染 5xx 指标。
    同型先例:`routers/llm.py::_resolve_owner_uuid`(2026-10-19 把 `system-worker`
    映射到 `settings.system_owner_uuid`)。本处**刻意不做那个映射**,理由是落点不同:
    memory_graph 读的是"系统自己的规则子图",映射有对象;而这里是**按属主读写用户长期
    记忆**,把系统身份折成一个库里不存在的"全零属主"只会把 500 换成 401,还会让后台任务
    往一个假属主的桶里写记忆(伪造用户记忆)。拿不到合法属主 ⇒ 一步都不做,不猜。

    返回 None = 不发这一枪。调用方一律保持既有降级语义(读返回空 / 写直接跳过)。
    """
    uid = str(user_id or "").strip()
    if not uid:
        return None
    try:
        UUID(uid)
    except ValueError:
        # 稳定 tag,便于按主体归因"是谁在打这一枪"(生产 api_logs 的 error 列当时只有状态码行)
        logger.info(
            "[memory-scope-gate] 跳过出站 /api/memory:主体 %r 不是用户 UUID,"
            "在 users.id(uuid 列)上结构上不可能有行(不发请求、不写记忆)",
            uid,
        )
        return None
    return uid


# 修复(2026-07-28):复用 app.core.db_pool 共享 pool,避免 14 个独立 pool 打满 max_connections。
# 保留 _get_pool 函数签名(向后兼容),内部委托给 get_shared_pool()。
async def _get_pool() -> asyncpg.Pool:
    """获取 asyncpg 连接池(复用 app.core.db_pool 共享 pool)。"""
    return await get_shared_pool()


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    """计算两个向量的余弦相似度。"""
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b, strict=False))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def _compute_importance(
    *,
    user_feedback: float = 0.5,
    tool_success_rate: float = 0.5,
    access_frequency: int = 0,
    recency_days: float = 0.0,
) -> float:
    """综合计算重要性评分(0-1)。

    权重:
    - user_explicit_feedback: 0.35(用户显式反馈最权威)
    - tool_success_rate: 0.25(工具调用成功率)
    - access_frequency: 0.20(访问频次,对数压缩避免长尾主导)
    - recency: 0.20(时间近度,越近越重要)
    """
    freq_score = min(1.0, math.log1p(max(0, access_frequency)) / 5.0)
    recency_score = math.exp(-recency_days / 30.0)  # 30 天半衰期
    score = (
        0.35 * max(0.0, min(1.0, user_feedback))
        + 0.25 * max(0.0, min(1.0, tool_success_rate))
        + 0.20 * freq_score
        + 0.20 * recency_score
    )
    return max(0.0, min(1.0, score))


def _resolve_importance_score(
    importance_score: float | None,
    metadata: dict[str, Any] | None,
    *,
    default_user_feedback: float = 0.5,
    default_tool_success_rate: float = 0.5,
) -> float:
    """L2-2(2026-07-25 立):激活 _compute_importance,importance_score 不再硬编码 0.5。

    解析策略(按优先级):
    1. 显式传入 importance_score(非 None)→ 直接用(尊重调用方)
    2. metadata.user_feedback(用户显式反馈)→ 走 _compute_importance 综合计算
    3. metadata.importanceScore(LLM 提取的 confidence)→ 当 user_feedback 用
    4. metadata.success(procedural 工具调用结果)→ 影响 tool_success_rate
    5. metadata.access_count(访问频次)→ 影响 access_frequency
    6. metadata.recency_days(自定义近度)→ 影响 recency_days
    7. 任何信号都没有 → 默认值走 _compute_importance(全 0.5 → 0.5)

    metadata 字段约定(可选):
        user_feedback: float 0-1,用户对这条记忆的显式反馈(赞/踩/收藏)
        importanceScore: float 0-1,LLM 提取的置信度(memory_extractor 输出)
        confidence: float 0-1,同上(兼容字段)
        success: bool,procedural 工具调用是否成功
        access_count: int,历史访问次数
        recency_days: float,距上次访问的天数(默认 0=刚创建,最近)

    Args:
        importance_score:            调用方显式传入的分数(None 触发自动计算)
        metadata:                    记忆元数据
        default_user_feedback:       缺省用户反馈(0.5 中性)
        default_tool_success_rate:   缺省工具成功率(0.5 中性)

    Returns:
        综合评分 0.0-1.0
    """
    if importance_score is not None:
        return max(0.0, min(1.0, importance_score))
    md = metadata or {}
    # user_feedback:优先 user_feedback > importanceScore > confidence
    user_feedback = (
        md.get("user_feedback")
        if md.get("user_feedback") is not None
        else md.get("importanceScore")
        if md.get("importanceScore") is not None
        else md.get("confidence")
        if md.get("confidence") is not None
        else default_user_feedback
    )
    if user_feedback is None:
        user_feedback = default_user_feedback
    try:
        user_feedback = float(user_feedback)
    except (TypeError, ValueError):
        user_feedback = default_user_feedback
    # tool_success_rate:从 success bool 推断(True=1.0 / False=0.0)
    if "success" in md:
        tool_success_rate = 1.0 if bool(md.get("success")) else 0.0
    else:
        tool_success_rate = default_tool_success_rate
    # access_frequency:历史访问次数
    try:
        access_frequency = int(md.get("access_count", 0))
    except (TypeError, ValueError):
        access_frequency = 0
    # recency_days:距上次访问天数(默认 0=最近)
    try:
        recency_days = float(md.get("recency_days", 0.0))
    except (TypeError, ValueError):
        recency_days = 0.0
    return _compute_importance(
        user_feedback=user_feedback,
        tool_success_rate=tool_success_rate,
        access_frequency=access_frequency,
        recency_days=recency_days,
    )


def _parse_pgvector_text(text_val: str | None) -> list[float]:
    """把 pgvector 文本表示 '[0.1,0.2,...]' 解析回 list[float]。"""
    if not text_val:
        return []
    trimmed = text_val.strip().lstrip("[").rstrip("]")
    if not trimmed:
        return []
    try:
        return [float(x) for x in trimmed.split(",")]
    except (ValueError, TypeError):
        return []


def _parse_jsonb(raw: Any) -> dict[str, Any]:
    """解析 jsonb 字段(asyncpg 默认返回 str,需 json.loads)。"""
    if raw is None:
        return {}
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str):
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else {}
        except (json.JSONDecodeError, TypeError):
            return {}
    return {}


def working_entry_owner(msg: Mapping[str, Any]) -> str | None:
    """working 条目上记录的属主 —— **唯一一份**这个判据(读侧过滤与回填器共用)。

    非字符串 / 空串一律算"无主"(不是"属主是空字符串")。回填侧
    (`scripts/backfill_working_owner.py`)直接 import 本函数,不得再抄一条 ——
    两处对"什么算有属主"的定义一旦漂开,回填器写进去的东西读侧会判不出(或反过来
    把已回填的条目再当无主补一遍,幂等性就是纸上的)。
    """
    raw = msg.get("userId")
    return raw if isinstance(raw, str) and raw else None


class MemoryService:
    """四层记忆服务。

    working memory 在内存(dict[session_id] -> OrderedDict),其余三层在 PostgreSQL。
    """

    # working memory LRU 上限
    WORKING_LRU_LIMIT = 50

    def __init__(self, gateway: Any = None) -> None:
        self._gateway = gateway or llm_gateway
        # working memory: session_id -> OrderedDict(msg_id -> msg),LRU 顺序
        self._working: dict[str, OrderedDict[str, dict[str, Any]]] = {}
        self._working_lock = asyncio.Lock()

    # ------------------------------------------------------------------
    # working memory(内存层)
    # ------------------------------------------------------------------

    async def add_working(
        self,
        session_id: str,
        role: str,
        content: str,
        metadata: dict[str, Any] | None = None,
        *,
        owner: str | None = None,
    ) -> dict[str, Any]:
        """向 working memory 追加一条消息(LRU 上限 50,超出丢弃最旧)。

        2026-09-28 写侧收口(机主拍板"写侧补属主 + 回填再收紧"):owner 是这条记录的
        **属主**,由承载层用显式入参传进来(AGENTS §5「认证不等于授权」:身份只能从承载层
        入参进来,不得从被操作记录反推,更不得接受请求体里自报的 user_id)。落点与 episodic
        同构 —— 属主记在**条目自身**上(`agent_memory_episodic` 是行上的 `user_id` 列,
        这里是内存条目里的 `userId` 键),不另立第二份登记表。
        * 必须在 `_working_lock` **之内**把 owner 烘进 msg 再入桶:此前的写法是
          `save()` 拿到返回值之后补一句 `msg["userId"] = user_id`(旧 :683),那是一次
          **锁外的后置改写** —— 并发读能在"条目已入桶、属主还没落"的窗口里看见无主形态,
          于是读侧判成"无主桶 ⇒ 维持旧行为",收紧在自家写入路径上被绕过。
        * `owner` 缺席(None / 空串)⇒ **不写 `userId` 键**,而不是写一个假的身份。
          无主条目按定义进"回填"这一族(见 scripts/backfill_working_owner.py),
          而把 None 落成字符串会把"推不出 owner"伪装成"owner 已知"。

        已知既存风险(本票**不改**,只登记):`msg_id` 取 `{session_id}:{timestamp}`,
        Windows 的时间戳精度不足以区分同一微秒内的两次写入 ⇒ 同桶第二条会**静默覆盖**
        第一条(`tests/test_memory_service.py::test_lru_limit_50` 早已用 sleep 绕开它,
        本票的测试也被它咬到过一次)。改 id 形态会动到返回给调用方的 `id` 契约,属另一票。
        """
        msg_id = f"{session_id}:{datetime.now(UTC).timestamp()}"
        msg: dict[str, Any] = {
            "id": msg_id,
            "layer": "working",
            "sessionId": session_id,
            "role": role,
            "content": content,
            "metadata": metadata or {},
            "createdAt": datetime.now(UTC).isoformat(),
        }
        if owner:
            msg["userId"] = owner
        async with self._working_lock:
            bucket = self._working.setdefault(session_id, OrderedDict())
            bucket[msg_id] = msg
            while len(bucket) > self.WORKING_LRU_LIMIT:
                bucket.popitem(last=False)  # 弹出最旧
        return msg

    # ------------------------------------------------------------------
    # working memory 的属主判据(唯一一份实现)
    # ------------------------------------------------------------------

    @staticmethod
    def entry_visible_to(entry_owner: str | None, requester: str | None) -> bool:
        """这一条 working 条目能否被 `requester` 读到 —— **读写两侧共用的唯一判据**。

        三条分支,顺序不可调:
        1. `requester is None` —— 调用方根本没带身份(内部路径 / 开发降级态,见
           `api/memory.py` 里"DEV 主体 ⇒ 不作为 requester 传入"的注释)。
           ⇒ 维持**改动前行为**。这是回退,不是授权结论:那条路径上不存在两个租户,
              判"拒"只会把开发单机打成不可用,不减少任何真实敞口。
        2. `entry_owner` 为空(无主存量条目:键缺席 / None / 空串都算,见
           `working_entry_owner`)⇒ 同样维持改动前行为,由回填票逐步补上属主。
           把无主当"拒绝"会让存量 working 记忆对所有人生效性丢失,那是用功能换账面干净。
        3. 其余(条目记了非空属主)⇒ **必须**与请求主体逐字相等,否则不可见(fail-closed)。

        判据吃的是"已经归一过的属主",但这里对空串再兜一道:调用方若绕过
        `working_entry_owner` 直接传原始值,空串也不该被当成一个可比对的身份去拒绝
        (那会把"回退档"悄悄改成"锁死档",而账面看不出谁改的)。
        """
        if requester is None:
            return True
        if not entry_owner:
            return True
        return entry_owner == requester

    async def working_has_visible_entries(self, session_id: str, requester: str | None) -> bool:
        """该桶对这一主体**是否存在任何可见条目** —— 只回答可见性,不返回任何内容。

        存在的唯一理由是"少发一次内容读取":整桶都对调用方不可见时,端点可以直接回
        与「session 不存在」**同一个形状**(见 `api/memory.py::get_working` 的同形口径),
        连内容都不用读出来。

        它**不是第二条判据**:可见性逐字复用 `entry_visible_to`,与 `get_working` 内的
        过滤同源。曾经这里想过一个"取全桶一致属主再比对"的版本(桶里 49 条无主 + 1 条
        属于 A 时对 B 整桶拒),那会让本函数与逐条过滤在"部分有主"的桶上给出**不同答案** ——
        两处算同一件事必漂移,且漂移方向是"更严的那个悄悄改掉回退档"。现在部分有主的桶
        按定义走回退分支:无主条目照旧可见,有主且非己的条目不可见。
        """
        async with self._working_lock:
            bucket = self._working.get(session_id)
            if not bucket:
                return False
            return any(
                self.entry_visible_to(working_entry_owner(msg), requester)
                for msg in bucket.values()
            )

    async def get_working(
        self, session_id: str, limit: int = 50, *, requester: str | None = None
    ) -> list[dict[str, Any]]:
        """读取 working memory 最近 limit 条消息。

        `requester` 是**令牌主体**(不是请求里自报的 id)。判据只有一份,
        即 `entry_visible_to`;`requester=None` 时逐条判据恒真 ⇒ 返回值与本参数
        引入之前**逐字相同**(内部/开发路径的行为不变,不是"已授权")。
        """
        async with self._working_lock:
            bucket = self._working.get(session_id)
            if not bucket:
                return []
            items = [
                msg
                for msg in bucket.values()
                if self.entry_visible_to(working_entry_owner(msg), requester)
            ]
        return items[-limit:] if limit < len(items) else items

    async def clear_working(self, session_id: str) -> int:
        """清空指定 session 的 working memory,返回清除条数。"""
        async with self._working_lock:
            bucket = self._working.pop(session_id, None)
            return len(bucket) if bucket else 0

    # ------------------------------------------------------------------
    # 供回填器使用的最小快照出口(scripts/backfill_working_owner.py)
    # ------------------------------------------------------------------

    async def snapshot_working(self) -> dict[str, list[dict[str, Any]]]:
        """当前进程 working 桶的**深拷贝快照**(回填前的现场存档 / 回滚依据)。

        刻意返回副本:回填是"读→判→写"三步,拿住原 dict 就等于在锁外改活数据。
        """
        async with self._working_lock:
            return {
                session_id: [copy.deepcopy(msg) for msg in bucket.values()]
                for session_id, bucket in self._working.items()
            }

    async def restore_working(self, snapshot: dict[str, list[dict[str, Any]]]) -> None:
        """用快照**整体替换**当前桶(回填的回滚出口)。

        只接受 `snapshot_working()` 的形态:条目必须是 dict,否则拒绝并原样不动 ——
        半份快照落盘等于把用户的会话缓冲换成残缺数据,那比不改更糟。
        """
        rebuilt: dict[str, OrderedDict[str, dict[str, Any]]] = {}
        for session_id, entries in snapshot.items():
            bucket: OrderedDict[str, dict[str, Any]] = OrderedDict()
            for msg in entries:
                if not isinstance(msg, dict):
                    raise TypeError(f"快照条目不是 dict(session={session_id}),拒绝回滚")
                msg_id = str(msg.get("id") or f"{session_id}:{len(bucket)}")
                bucket[msg_id] = copy.deepcopy(msg)
            rebuilt[session_id] = bucket
        async with self._working_lock:
            self._working.clear()
            self._working.update(rebuilt)

    async def backfill_working_owner(
        self, owners_by_session: dict[str, str], *, overwrite_existing: bool = False
    ) -> tuple[int, int, int]:
        """按 `session_id -> owner` 给**无主**条目补属主,返回
        `(补上的条目数, 因已有不同属主而跳过的条目数, 桶不存在而被忽略的会话数)`。

        * 默认 `overwrite_existing=False`:已有属主的条目**一律不动**(幂等的根 ——
          跑第二次三项都归零),`True` 只留给"确认原属主写错"的人工修复,不在本票路径上。
        * 桶不存在 ⇒ 不凭空造桶:那等于替一个已经没有会话的 id 复活数据。
        """
        stamped = 0
        skipped_conflict = 0
        missing_session = 0
        async with self._working_lock:
            for session_id, owner in owners_by_session.items():
                if not owner:
                    continue
                bucket = self._working.get(session_id)
                if bucket is None:
                    missing_session += 1
                    continue
                for msg in bucket.values():
                    current = working_entry_owner(msg)
                    if current is None:
                        msg["userId"] = owner
                        stamped += 1
                    elif current != owner:
                        if not overwrite_existing:
                            skipped_conflict += 1
                        else:
                            msg["userId"] = owner
                            stamped += 1
        return stamped, skipped_conflict, missing_session

    # ------------------------------------------------------------------
    # episodic memory(历史会话片段,PostgreSQL)
    # ------------------------------------------------------------------

    async def add_episodic(
        self,
        user_id: str,
        session_id: str,
        content: str,
        summary: str | None = None,
        importance_score: float | None = None,
        metadata: dict[str, Any] | None = None,
        expires_at: datetime | None = None,
    ) -> dict[str, Any]:
        """保存一条情景记忆。

        L2-2(2026-07-25 立):importance_score=None 时自动调 _resolve_importance_score
        从 metadata 综合计算(user_feedback + tool_success_rate + access_count + recency_days),
        不再硬编码 0.5。
        """
        score = _resolve_importance_score(importance_score, metadata)
        pool = await _get_pool()
        async with pool.acquire() as conn:
            row = await conn.fetchrow(
                """INSERT INTO agent_memory_episodic
                   (session_id, user_id, content, summary, importance_score, metadata, expires_at)
                   VALUES ($1, $2, $3, $4, $5, $6, $7)
                   RETURNING id, session_id, user_id, content, summary,
                             importance_score::text, decay_factor::text,
                             metadata::text, created_at, expires_at, last_accessed_at""",
                session_id,
                user_id,
                content,
                summary,
                score,
                json.dumps(metadata or {}, ensure_ascii=False),
                expires_at,
            )
        return self._row_to_episodic(row)

    async def list_episodic(
        self,
        user_id: str,
        session_id: str | None = None,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """列出情景记忆(可按 session 过滤,按创建时间倒序)。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            if session_id:
                rows = await conn.fetch(
                    """SELECT id, session_id, user_id, content, summary,
                              importance_score::text, decay_factor::text,
                              metadata::text, created_at, expires_at, last_accessed_at
                       FROM agent_memory_episodic
                       WHERE user_id = $1 AND session_id = $2
                       ORDER BY created_at DESC LIMIT $3""",
                    user_id,
                    session_id,
                    limit,
                )
            else:
                rows = await conn.fetch(
                    """SELECT id, session_id, user_id, content, summary,
                              importance_score::text, decay_factor::text,
                              metadata::text, created_at, expires_at, last_accessed_at
                       FROM agent_memory_episodic
                       WHERE user_id = $1
                       ORDER BY created_at DESC LIMIT $2""",
                    user_id,
                    limit,
                )
        return [self._row_to_episodic(r) for r in rows]

    async def update_episodic_decay(
        self,
        memory_id: str,
        decay_factor: float,
        importance_score: float | None = None,
    ) -> None:
        """更新情景记忆的衰减因子(由 DreamService.forget 调用)。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            if importance_score is not None:
                await conn.execute(
                    """UPDATE agent_memory_episodic
                       SET decay_factor = $1, importance_score = $2,
                           last_accessed_at = NOW()
                       WHERE id = $3""",
                    decay_factor,
                    importance_score,
                    memory_id,
                )
            else:
                await conn.execute(
                    """UPDATE agent_memory_episodic
                       SET decay_factor = $1, last_accessed_at = NOW()
                       WHERE id = $2""",
                    decay_factor,
                    memory_id,
                )

    async def mark_episodic_consolidated(self, memory_id: str) -> None:
        """标记情景记忆已固化(metadata.consolidated = True)。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            await conn.execute(
                """UPDATE agent_memory_episodic
                   SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"consolidated": true}'::jsonb
                   WHERE id = $1""",
                memory_id,
            )

    async def delete_episodic(self, memory_id: str) -> None:
        """删除一条情景记忆(由 DreamService.forget 调用)。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            await conn.execute(
                "DELETE FROM agent_memory_episodic WHERE id = $1",
                memory_id,
            )

    # ------------------------------------------------------------------
    # semantic memory(向量检索知识,pgvector)
    # ------------------------------------------------------------------

    async def add_semantic(
        self,
        user_id: str,
        content: str,
        importance_score: float | None = None,
        metadata: dict[str, Any] | None = None,
        embedding: list[float] | None = None,
    ) -> dict[str, Any]:
        """保存一条语义记忆(若未提供 embedding 则调用 gateway.embed 生成)。

        embedding 长度必须为 1536(与 pgvector vector(1536) 一致)。

        L2-2(2026-07-25 立):importance_score=None 时自动调 _resolve_importance_score
        从 metadata 综合计算(优先用 LLM 提取的 confidence/importanceScore 作为 user_feedback),
        不再硬编码 0.5。
        """
        # 最底一道闸(2026-12-13)：metadata 若标了评测/自检会话，直接拒写。上层
        # memoryUpdates / consolidate 已各拦一次，这里兜住将来新加的调用方（dream 等）。
        from .memory_provenance import is_internal_memory_metadata

        if is_internal_memory_metadata(metadata):
            raise ValueError("internal_session: 评测/自检会话不写入用户长期记忆")

        if embedding is None:
            # 长期记忆在离线/无 embedding 凭据时也必须可写;网关会在远端失败时
            # 降级为 1536 维 local-hash 并留 WARNING,不把记忆写入整条打断。
            embedding = await self._gateway.embed(content, allow_local_fallback=True)
        if len(embedding) != 1536:
            raise ValueError(
                f"embedding 维度必须为 1536,实际 {len(embedding)}"
                "(请用 text-embedding-3-small 或同维度模型)"
            )
        score = _resolve_importance_score(importance_score, metadata)
        # pgvector 接受 '[0.1,0.2,...]' 字符串
        embedding_str = "[" + ",".join(str(float(x)) for x in embedding) + "]"
        pool = await _get_pool()
        async with pool.acquire() as conn:
            try:
                # 2026-12-13 原子化配套去重：条目变细后，同一事实会被反复提炼出来；
                # 不拦就会跨轮成倍堆积分。同 user + 同文字命中时只“刷新”不新增一行
                # （访问时间前移、重要度取较大值）。措辞不同的近义事实不在此合并——
                # 那需要语义归并，属离线作业，不压热写入路径。
                row = await conn.fetchrow(
                    """WITH hit AS (
                           SELECT id FROM agent_memory_semantic
                           WHERE user_id = $1 AND content = $2
                           ORDER BY created_at DESC
                           LIMIT 1
                       )
                       UPDATE agent_memory_semantic s
                       SET last_accessed_at = now(),
                           importance_score = GREATEST(s.importance_score, $3)
                       FROM hit
                       WHERE s.id = hit.id
                       RETURNING s.id, s.user_id, s.content,
                                 s.importance_score::text, s.metadata::text,
                                 s.created_at, s.last_accessed_at""",
                    user_id,
                    content,
                    score,
                )
                if row is None:
                    row = await conn.fetchrow(
                        """INSERT INTO agent_memory_semantic
                           (user_id, content, embedding, importance_score, metadata)
                           VALUES ($1, $2, $3::vector, $4, $5)
                           RETURNING id, user_id, content,
                                     importance_score::text, metadata::text,
                                     created_at, last_accessed_at""",
                        user_id,
                        content,
                        embedding_str,
                        score,
                        json.dumps(metadata or {}, ensure_ascii=False),
                    )
            except Exception as exc:
                # 2026-08-29 立:无 pgvector 扩展的部署(如本机 Windows PG 未装扩展),
                # embedding 列由 migration 降级为 text,::vector cast 会报
                # "type vector does not exist" → 改为不带 cast 直接写 text 列,
                # 检索端 _recall_fallback 内存 cosine,功能完整可用。
                logger.warning(
                    "add_semantic: $3::vector cast failed (%s), fallback to text column", exc,
                )
                row = await conn.fetchrow(
                    """INSERT INTO agent_memory_semantic
                       (user_id, content, embedding, importance_score, metadata)
                       VALUES ($1, $2, $3, $4, $5)
                       RETURNING id, user_id, content,
                                 importance_score::text, metadata::text,
                                 created_at, last_accessed_at""",
                    user_id,
                    content,
                    embedding_str,
                    score,
                    json.dumps(metadata or {}, ensure_ascii=False),
                )
        return self._row_to_semantic(row)

    async def delete_semantic(self, user_id: str, memory_id: str) -> bool:
        """按 id + 属主删除一条语义记忆；返回是否真的删到。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            result = await conn.execute(
                "DELETE FROM agent_memory_semantic WHERE id = $1::uuid AND user_id = $2::uuid",
                memory_id,
                user_id,
            )
        return str(result).endswith("1")

    async def get_semantic(self, user_id: str, memory_id: str) -> dict[str, Any] | None:
        """按 id + 属主取一条语义记忆；不存在或不属于当前用户返回 None。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            row = await conn.fetchrow(
                """SELECT id, user_id, content,
                          importance_score::text, metadata::text,
                          created_at, last_accessed_at
                   FROM agent_memory_semantic
                   WHERE id = $1::uuid AND user_id = $2::uuid""",
                memory_id,
                user_id,
            )
        return self._row_to_semantic(row) if row else None

    async def update_semantic(
        self,
        user_id: str,
        memory_id: str,
        *,
        content: str | None = None,
        importance_score: float | None = None,
        metadata_patch: dict[str, Any] | None = None,
    ) -> dict[str, Any] | None:
        """按 id + 属主原地改写一条语义记忆（2026-12-20 立）。

        与 `PATCH /api/memory/layers/:layer/:id` 同一取舍：只改内容/重要度/元数据，
        刻意保留原 embedding（零付费，不额外调向量模型）；metadata 走 jsonb `||` 合并，
        不会冲掉 scope/agent/project/source 等既有键。不存在或不属于当前用户返回 None。
        """
        import json as _json

        pool = await _get_pool()
        metadata_json = (
            _json.dumps(metadata_patch, ensure_ascii=False) if metadata_patch else None
        )
        async with pool.acquire() as conn:
            row = await conn.fetchrow(
                """UPDATE agent_memory_semantic
                   SET content = COALESCE($3, content),
                       importance_score = COALESCE($4, importance_score),
                       metadata = CASE
                           WHEN $6 THEN COALESCE(metadata, '{}'::jsonb) || $5::jsonb
                           ELSE metadata
                       END
                   WHERE id = $1::uuid AND user_id = $2::uuid
                   RETURNING id, user_id, content,
                             importance_score::text, metadata::text,
                             created_at, last_accessed_at""",
                memory_id,
                user_id,
                content,
                importance_score,
                metadata_json,
                metadata_json is not None,
            )
        return self._row_to_semantic(row) if row else None

    async def recall(
        self,
        user_id: str,
        query: str,
        top_k: int = 5,
    ) -> list[dict[str, Any]]:
        """语义检索:用 query embedding 的 cosine similarity 检索 semantic_memory。

        优先用 pgvector 原生 `<=>` 距离运算符,SQL 失败(无 pgvector 扩展)时降级为内存计算。

        Returns:
            排序后的记忆列表,每条含 entry 字段(不含 embedding)+ score 字段(0-1,越接近 1 越相关)。
        """
        query_embedding = await self._gateway.embed(query, allow_local_fallback=True)
        pool = await _get_pool()
        try:
            async with pool.acquire() as conn:
                query_str = "[" + ",".join(str(float(x)) for x in query_embedding) + "]"
                rows = await conn.fetch(
                    """SELECT id, user_id, content,
                              importance_score::text, metadata::text,
                              created_at, last_accessed_at,
                              1 - (embedding <=> $1::vector) AS score
                       FROM agent_memory_semantic
                       WHERE user_id = $2 AND embedding IS NOT NULL
                       ORDER BY embedding <=> $1::vector
                       LIMIT $3""",
                    query_str,
                    user_id,
                    top_k,
                )
            results: list[dict[str, Any]] = []
            for r in rows:
                entry = self._row_to_semantic(r)
                score = float(r["score"]) if r["score"] is not None else 0.0
                results.append({"entry": entry, "score": round(score, 4)})
            return results
        except Exception:
            # 降级:取出全部条目内存计算 cosine
            return await self._recall_fallback(user_id, query_embedding, top_k)

    async def _recall_fallback(
        self,
        user_id: str,
        query_embedding: list[float],
        top_k: int,
    ) -> list[dict[str, Any]]:
        """降级路径:无 pgvector 扩展或 SQL 失败时,内存计算 cosine similarity。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT id, user_id, content,
                          importance_score::text, metadata::text,
                          created_at, last_accessed_at,
                          embedding::text
                   FROM agent_memory_semantic
                   WHERE user_id = $1 AND embedding IS NOT NULL""",
                user_id,
            )
        scored: list[tuple[float, dict[str, Any]]] = []
        for r in rows:
            entry = self._row_to_semantic(r)
            emb = _parse_pgvector_text(r["embedding"])
            score = _cosine_similarity(query_embedding, emb)
            scored.append((score, entry))
        scored.sort(key=lambda x: x[0], reverse=True)
        return [{"entry": e, "score": round(s, 4)} for s, e in scored[:top_k]]

    async def list_semantic(
        self,
        user_id: str,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """列出语义记忆(不含 embedding,按创建时间倒序)。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT id, user_id, content,
                          importance_score::text, metadata::text,
                          created_at, last_accessed_at
                   FROM agent_memory_semantic
                   WHERE user_id = $1
                   ORDER BY created_at DESC LIMIT $2""",
                user_id,
                limit,
            )
        return [self._row_to_semantic(r) for r in rows]

    # ------------------------------------------------------------------
    # procedural memory(技能/工具用法模式)
    # ------------------------------------------------------------------

    async def add_procedural(
        self,
        user_id: str,
        pattern: str,
        tool_name: str | None = None,
        success: bool = True,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """记录一条工具用法模式(已存在则累加 success/failure 计数)。

        依赖 (user_id, pattern, tool_name) 唯一约束做 upsert。
        """
        pattern = _redact_legacy_pattern_tail(pattern)
        pool = await _get_pool()
        async with pool.acquire() as conn:
            row = await conn.fetchrow(
                """INSERT INTO agent_memory_procedural
                       (user_id, pattern, tool_name, success_count, failure_count, metadata)
                   VALUES ($1, $2, $3, $4, $5, $6)
                   ON CONFLICT (user_id, pattern, tool_name)
                   DO UPDATE SET
                       success_count = agent_memory_procedural.success_count
                           + EXCLUDED.success_count,
                       failure_count = agent_memory_procedural.failure_count
                           + EXCLUDED.failure_count,
                       last_used_at = NOW(),
                       updated_at = NOW()
                   RETURNING id, user_id, pattern, tool_name,
                             success_count, failure_count,
                             importance_score::text, metadata::text,
                             last_used_at, created_at, updated_at""",
                user_id,
                pattern,
                tool_name or "",
                1 if success else 0,
                0 if success else 1,
                json.dumps(metadata or {}, ensure_ascii=False),
            )
        return self._row_to_procedural(row)

    async def list_procedural(
        self,
        user_id: str,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """列出程序记忆(按最近使用时间倒序)。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT id, user_id, pattern, tool_name,
                          success_count, failure_count,
                          importance_score::text, metadata::text,
                          last_used_at, created_at, updated_at
                   FROM agent_memory_procedural
                   WHERE user_id = $1
                   ORDER BY COALESCE(last_used_at, created_at) DESC
                   LIMIT $2""",
                user_id,
                limit,
            )
        return [self._row_to_procedural(r) for r in rows]

    async def get_procedural_stats(
        self,
        user_id: str,
        tool_name: str | None = None,
    ) -> dict[str, Any]:
        """获取程序记忆统计(success/failure 总计 + 平均 importance)。"""
        pool = await _get_pool()
        async with pool.acquire() as conn:
            if tool_name:
                row = await conn.fetchrow(
                    """SELECT
                           COALESCE(SUM(success_count), 0)::int AS success_total,
                           COALESCE(SUM(failure_count), 0)::int AS failure_total,
                           COALESCE(AVG(importance_score::float), 0)::float AS avg_importance,
                           COUNT(*)::int AS total
                       FROM agent_memory_procedural
                       WHERE user_id = $1 AND tool_name = $2""",
                    user_id,
                    tool_name,
                )
            else:
                row = await conn.fetchrow(
                    """SELECT
                           COALESCE(SUM(success_count), 0)::int AS success_total,
                           COALESCE(SUM(failure_count), 0)::int AS failure_total,
                           COALESCE(AVG(importance_score::float), 0)::float AS avg_importance,
                           COUNT(*)::int AS total
                       FROM agent_memory_procedural
                       WHERE user_id = $1""",
                    user_id,
                )
        success_total = row["success_total"]
        failure_total = row["failure_total"]
        return {
            "success_total": success_total,
            "failure_total": failure_total,
            "success_rate": (
                success_total / (success_total + failure_total)
                if (success_total + failure_total) > 0
                else 0.0
            ),
            "avg_importance": float(row["avg_importance"]),
            "total": row["total"],
        }

    # ------------------------------------------------------------------
    # 统一保存入口(按 layer 分发)
    # ------------------------------------------------------------------

    async def save(
        self,
        user_id: str,
        content: str,
        layer: str,
        *,
        session_id: str | None = None,
        summary: str | None = None,
        importance_score: float | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """统一保存入口,按 layer 分发到对应层。

        layer:
          - working: 写入 working_memory(需 session_id)
          - episodic: 写入 agent_memory_episodic(需 session_id)
          - semantic: 写入 agent_memory_semantic(自动生成 embedding)
          - procedural: 写入 agent_memory_procedural(需 metadata.pattern / metadata.tool_name)
        """
        score = _resolve_importance_score(importance_score, metadata)
        if layer == "working":
            if not session_id:
                raise ValueError("working 层需要 session_id")
            # 2026-09-28 写侧收口:owner 由 add_working 在**锁内**烘进条目(旧写法是先
            # 入桶、再对返回值补 `msg["userId"]`,那是一次锁外后置改写,并发读能撞进
            # "条目已存在而属主未落"的窗口 ⇒ 读侧判成无主桶)。`user_id` 形参本身来自
            # 端点解析出的**令牌主体**(api/memory.py::_resolve_owner),不是请求自报值。
            return await self.add_working(
                session_id, "user", content, metadata=metadata, owner=user_id
            )
        if layer == "episodic":
            if not session_id:
                raise ValueError("episodic 层需要 session_id")
            return await self.add_episodic(
                user_id,
                session_id,
                content,
                summary=summary,
                importance_score=score,
                metadata=metadata,
            )
        if layer == "semantic":
            return await self.add_semantic(
                user_id,
                content,
                importance_score=score,
                metadata=metadata,
            )
        if layer == "procedural":
            pattern = (metadata or {}).get("pattern") or content
            tool_name = (metadata or {}).get("tool_name")
            success = bool((metadata or {}).get("success", True))
            return await self.add_procedural(
                user_id,
                pattern=pattern,
                tool_name=tool_name,
                success=success,
                metadata=metadata,
            )
        raise ValueError(f"未知 layer: {layer}(应为 working/episodic/semantic/procedural)")

    # ------------------------------------------------------------------
    # LangGraph 节点:对话级记忆 load/save(自研记忆)
    # 通过 HTTP 调用 API /api/memory(已实现),实现跨会话记忆自动读写。
    # 失败不阻塞对话:logger.warning 后返回空/None。
    # ------------------------------------------------------------------

    async def _fetch_memory_entries(
        self,
        user_id: str,
        scope: str,
        session_id: str | None = None,
    ) -> list[dict[str, Any]]:
        """从 API GET /api/memory 拉取指定 scope 的记忆条目。失败返回空列表。

        内部服务认证:X-Internal-Service-Token 头(INTERNAL_SERVICE_TOKEN)。
        user_id 通过 X-User-Id 头传递(API 端 internal token 中间件解析)。
        主体非用户 UUID ⇒ 不发请求(见 `_memory_http_subject`),返回空列表。
        """
        subject = _memory_http_subject(user_id)
        if subject is None:
            return []
        try:
            import httpx

            params: dict[str, str] = {"scope": scope}
            if session_id and scope == "session":
                params["sessionId"] = session_id
            # 内部服务鉴权:走 internal_service_headers 唯一出口(默认 ticket 档发票)。
            # 零凭据 ⇒ 不发请求(2026-11-01):判据见 `_memory_outbound_headers`。
            headers = _memory_outbound_headers(subject)
            if headers is None:
                logger.warning(
                    "跳过拉取 memory entries(user=%s scope=%s):内部凭据不可用"
                    "(未配置 INTERNAL_SERVICE_TOKEN 且签不出内部票)",
                    user_id,
                    scope,
                )
                return []
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(
                    f"{_memory_api_base()}/api/memory",
                    params=params,
                    headers=headers,
                )
                resp.raise_for_status()
                data = resp.json()
            # 兼容 {code,message,data:{entries}} 与 {entries} 两种响应格式
            if isinstance(data, dict):
                inner = data.get("data")
                if isinstance(inner, dict):
                    entries = inner.get("entries", [])
                else:
                    entries = data.get("entries", [])
                return entries if isinstance(entries, list) else []
            return []
        except Exception as e:
            logger.warning(
                "拉取 memory entries 失败(user=%s scope=%s): %s",
                user_id,
                scope,
                e,
            )
            return []

    async def load_context_for_conversation(
        self,
        user_id: str,
        session_id: str | None = None,
    ) -> str:
        """LangGraph memory_load 节点:从 API 拉取用户记忆,格式化为 system prompt 片段。

        拉取 scope=user(用户级偏好)+ scope=session(若提供 session_id)的记忆,
        按 type 分组(preference/decision/feedback/fact/convention/skill_ref),
        格式化为可注入 system prompt 的文本片段。

        失败时返回空字符串(不阻塞对话)。

        Returns:
            格式化的记忆上下文文本,若无记忆或失败则返回 ""。
        """
        if not user_id:
            return ""

        user_entries = await self._fetch_memory_entries(user_id, scope="user")
        session_entries: list[dict[str, Any]] = []
        if session_id:
            session_entries = await self._fetch_memory_entries(
                user_id, scope="session", session_id=session_id
            )

        all_entries = user_entries + session_entries
        if not all_entries:
            return ""

        # 按 type 分组(保留插入顺序)
        grouped: dict[str, list[str]] = {}
        for entry in all_entries:
            if not isinstance(entry, dict):
                continue
            etype = str(entry.get("type", "fact"))
            text = str(entry.get("text", "")).strip()
            if text:
                grouped.setdefault(etype, []).append(text)

        if not grouped:
            return ""

        type_labels = {
            "preference": "用户偏好",
            "decision": "历史决策",
            "feedback": "用户反馈",
            "fact": "已知事实",
            "convention": "约定",
            "skill_ref": "技能引用",
        }

        lines: list[str] = ["[跨会话记忆](自动加载,用于个性化后续回复)"]
        for etype, texts in grouped.items():
            label = type_labels.get(etype, etype)
            lines.append(f"\n{label}:")
            for t in texts:
                lines.append(f"- {t}")

        return "\n".join(lines)

    async def save_insights_from_conversation(
        self,
        user_id: str,
        messages: list[Any],
        session_id: str | None = None,
    ) -> None:
        """LangGraph memory_save 节点:用 LLM 从对话中提取
        preference/decision/feedback 三类记忆,批量保存到 API。

        流程:
        1. 用 llm_gateway(模型 settings.litellm_model)从对话消息提取三类记忆(JSON 数组)
        2. 对每条提取的记忆,POST /api/memory 保存(scope=user,source=ai-service)

        失败时 logger.warning 后继续(不阻塞对话)。

        2026-10-03 数据出域合规整改:本方法是**第二个**记忆提取入口(第一个是
        `consolidate`),此前**完全没有**隐私闸门 —— 用户在隐私页关掉"不自动写入
        长期记忆"后,consolidate 会停,但本方法仍会照常调 LLM 提炼并 POST 落库。
        闸门放在拼对话文本**之前**:要求是"LLM 调用本身也要省掉",放在落库前
        就成了"照常提取但不入库"的假开关。
        """
        if not user_id or not messages:
            return

        # 主体闸(2026-10-28,与 _fetch_memory_entries 同一判据、同一出口):伪身份
        # (system-worker 等)在 users.id 上结构上不可能有行 ⇒ 既不能落库,也不该花这一次
        # LLM 提炼。闸门放在拼文本**之前**,与上面"隐私闸门也省掉 LLM 调用"同一条纪律。
        subject = _memory_http_subject(user_id)
        if subject is None:
            return

        # 隐私闸门:user_id 是本方法已有的必填位置参数,这条路径上一定拿得到
        # (与下方"拿不到属主"的路径不同),故不存在降级分支。
        if not await self._is_auto_memory_enabled(user_id):
            logger.info(
                "save_insights_from_conversation 跳过(用户已关闭自动长期记忆,user=%s)",
                user_id,
            )
            return

        try:
            # 1. 拼接对话文本
            conversation_lines: list[str] = []
            for m in messages:
                if not isinstance(m, dict):
                    continue
                content = m.get("content", "")
                if not content:
                    continue
                role = m.get("role", "user")
                conversation_lines.append(f"{role}: {content}")
            conversation_text = "\n".join(conversation_lines)
            if not conversation_text.strip():
                return

            # 2. LLM 提取
            extract_messages = [
                {
                    "role": "system",
                    "content": (
                        "你是一个记忆提取助手。从以下对话中提取值得跨会话记住的信息,"
                        "分为三类:\n"
                        "- preference: 用户偏好(喜欢/不喜欢的工具、风格、语言、技术栈等)\n"
                        "- decision: 历史决策(用户做出的重要选择,如架构选型、方案取舍)\n"
                        "- feedback: 用户反馈(对 AI 回复的满意/不满意及原因,改进建议)\n\n"
                        "只提取明确、可复用、有价值的信息,忽略一次性任务细节和临时上下文。\n"
                        "用 JSON 数组返回,每个元素 "
                        "{\"type\": \"preference|decision|feedback\", \"text\": \"具体内容\"}。\n"
                        "无值得记忆的信息时返回 []。"
                    ),
                },
                {
                    "role": "user",
                    "content": f"对话内容:\n{conversation_text}\n\n请提取记忆(JSON 数组):",
                },
            ]

            try:
                result = await asyncio.wait_for(
                    self._gateway.complete(
                        extract_messages, model=settings.litellm_model
                    ),
                    timeout=MEMORY_EXTRACT_TIMEOUT_SECONDS,
                )
            except TimeoutError:
                logger.warning(
                    "save_insights_from_conversation 记忆提炼超时(%.0fs),跳过本次提取(user=%s)",
                    MEMORY_EXTRACT_TIMEOUT_SECONDS,
                    user_id,
                )
                return
            content = result.get("content", "[]")

            # 3. 解析 JSON 数组(容错:提取首个 [...] 块)
            import re

            json_match = re.search(r"\[.*\]", content, re.DOTALL)
            if not json_match:
                return
            extracted = json.loads(json_match.group())
            if not isinstance(extracted, list) or not extracted:
                return

            # 4. 批量保存到 API
            import httpx

            # 内部服务鉴权:走 internal_service_headers 唯一出口(默认 ticket 档发票)。
            # 零凭据 ⇒ 不发请求(2026-11-01):判据见 `_memory_outbound_headers`。
            headers = _memory_outbound_headers(
                subject, extra={"Content-Type": "application/json"}
            )
            if headers is None:
                logger.warning(
                    "跳过保存 memory entries(user=%s):内部凭据不可用"
                    "(未配置 INTERNAL_SERVICE_TOKEN 且签不出内部票)",
                    user_id,
                )
                return
            saved = 0
            async with httpx.AsyncClient(timeout=5.0) as client:
                for item in extracted:
                    if not isinstance(item, dict):
                        continue
                    text = str(item.get("text", "")).strip()
                    etype = str(item.get("type", "fact")).strip()
                    if not text:
                        continue
                    # 只接受三类记忆,其他降级为 fact
                    if etype not in ("preference", "decision", "feedback"):
                        etype = "fact"
                    payload: dict[str, Any] = {
                        "scope": "user",
                        "type": etype,
                        "category": "ai-extracted",
                        "text": text[:2000],
                        "source": "ai-service",
                        "userId": user_id,
                    }
                    if session_id:
                        payload["sessionId"] = session_id
                    try:
                        resp = await client.post(
                            f"{_memory_api_base()}/api/memory",
                            json=payload,
                            headers=headers,
                        )
                        resp.raise_for_status()
                        saved += 1
                    except Exception as e:
                        logger.warning(
                            "保存 memory entry 失败(type=%s text=%.50s): %s",
                            etype,
                            text,
                            e,
                        )
                        continue

            if saved:
                logger.info(
                    "save_insights_from_conversation 提取 %d 条,保存 %d 条(user=%s)",
                    len(extracted),
                    saved,
                    user_id,
                )
        except Exception as e:
            logger.warning(
                "save_insights_from_conversation 失败(user=%s): %s", user_id, e
            )

    # ------------------------------------------------------------------
    # P1-3 长期记忆自进化:episodic→semantic 记忆提炼(consolidation)
    # ------------------------------------------------------------------

    async def _is_auto_memory_enabled(self, user_id: str) -> bool:
        """读取用户"自动记忆"隐私开关。

        2026-10-03 数据出域合规整改:本方法原先只读 ``autoMemory`` 一个键,而隐私页
        写的是 ``autoMemoryOptOut``(opt-out 语义)—— 键名不同且极性相反,导致用户在
        隐私页打开开关后后端仍读到"未设置"⇒ 照常提炼,是**假开关**。现统一委派给
        `auto_memory_optout`(键优先级 / 三态 / 降级方向 / 为何不缓存,全在那一份里)。

        保留本方法而不让调用方直接 import 新模块:`routers/llm.py:1371` 已在调它,
        删掉会连带改动那个文件(有在途改动)。
        """
        from .auto_memory_optout import is_auto_memory_enabled

        return await is_auto_memory_enabled(user_id)

    async def consolidate(
        self,
        user_id: str,
        messages: list[dict[str, Any]],
        session_id: str | None = None,
    ) -> dict[str, Any]:
        """episodic→semantic 记忆提炼(P1-3 长期记忆自进化)。

        对话完成后调用:把最近会话提炼为一条简短语义记忆(用户长期事实/偏好/
        已完成事项)写入 semantic 层,供后续 recall 跨会话检索。

        流程:
        1. stub 模式(未配置 LLM key)→ 直接 skipped(stub_mode),零成本
        2. 用户隐私开关关闭(privacy.autoMemoryOptOut=true,或旧键 autoMemory=false)
           → skipped(user_disabled)。闸门在 LLM 调用**之前**,故关闭时零 LLM 成本。
        3. LLM 生成简短摘要 → add_semantic 写入(失败降级 error,不阻塞主流程)

        Args:
            user_id: 用户 UUID。
            messages: 最近会话消息列表(role/content dict)。
            session_id: 可选,当前会话 id,写入 metadata 便于追溯。

        Returns:
            {"status": "ok", "memory_id": str} | {"status": "skipped", "reason": str}
            | {"status": "error", "reason": str}
        """
        if not user_id or not messages:
            return {"status": "skipped", "reason": "no_input"}

        # 评测/自检会话一律不提炼（2026-12-13）：benchmarks 用自造 session id 打真实接口，
        # 提炼出来的测试用例事实会落到真实账号，之后真实对话检索时被当用户画像召回。
        from .memory_provenance import is_internal_session_id

        if is_internal_session_id(session_id):
            return {"status": "skipped", "reason": "internal_session"}

        # stub 模式(无 LLM key)直接跳过,保证零成本(关键词 NER 走 graph extract)
        from ..core.llm_gateway import LLMGateway

        if LLMGateway._is_stub_mode():
            return {"status": "skipped", "reason": "stub_mode"}

        # 用户隐私开关:已关闭自动长期记忆时跳过(判定见 auto_memory_optout 模块)
        if not await self._is_auto_memory_enabled(user_id):
            return {"status": "skipped", "reason": "user_disabled"}

        try:
            # 拼接对话文本(仅 user/assistant,截断 8000 与 auto graph extract 一致)
            conversation_lines: list[str] = []
            for m in messages:
                if not isinstance(m, dict):
                    continue
                role = m.get("role", "")
                content = str(m.get("content", "")).strip()
                if role in ("user", "assistant") and content:
                    conversation_lines.append(f"{role}: {content}")
            conversation_text = "\n".join(conversation_lines)[-8000:]
            if not conversation_text.strip():
                return {"status": "skipped", "reason": "empty_input"}

            # LLM 生成简短语义摘要
            summarize_messages = [
                {
                    "role": "system",
                    "content": SUMMARIZE_SYSTEM_PROMPT,
                },
                {
                    "role": "user",
                    "content": f"对话内容:\n{conversation_text}\n\n请提炼长期记忆摘要:",
                },
            ]
            result = await self._gateway.complete(
                summarize_messages, model=settings.litellm_model
            )
            summary = str(result.get("content", "")).strip()
            # 空记忆判据统一走 memory_noise（旧写法只挡空串，「无/没有/整句空话」全放过）
            if is_likely_empty_memory(summary):
                return {"status": "skipped", "reason": "empty_summary"}

            metadata: dict[str, Any] = {
                "source": "consolidation",
                "layer": "episodic_to_semantic",
            }
            if session_id:
                metadata["sessionId"] = session_id

            # 2026-12-13 原子化：一条记忆只讲一个事实，逐条写入（旧写法整段塞一条）
            facts = split_atomic_facts(summary)
            if not facts:
                return {"status": "skipped", "reason": "empty_summary"}

            memory_ids: list[str] = []
            for fact in facts:
                saved = (await self.add_semantic(
                    user_id,
                    fact[:2000],
                    importance_score=0.7,
                    metadata=metadata,
                )) or {}
                if saved.get("id"):
                    memory_ids.append(str(saved["id"]))
            if not memory_ids:
                return {"status": "error", "reason": "write_failed"}
            return {
                "status": "ok",
                "memory_id": memory_ids[0],
                "memory_ids": memory_ids,
                "count": len(memory_ids),
            }
        except Exception as e:
            logger.warning("consolidate 记忆提炼失败(user=%s): %s", user_id, e)
            return {"status": "error", "reason": str(e)}

    # ------------------------------------------------------------------
    # 行转换工具
    # ------------------------------------------------------------------

    @staticmethod
    def _row_to_episodic(row: asyncpg.Record) -> dict[str, Any]:
        """asyncpg Record → episodic memory dict。"""
        return {
            "id": str(row["id"]),
            "layer": "episodic",
            "sessionId": row["session_id"],
            "userId": str(row["user_id"]),
            "content": row["content"],
            "summary": row["summary"],
            "importanceScore": float(row["importance_score"]),
            "decayFactor": float(row["decay_factor"]),
            "metadata": _parse_jsonb(row["metadata"]),
            "createdAt": row["created_at"].isoformat() if row["created_at"] else None,
            "expiresAt": row["expires_at"].isoformat() if row["expires_at"] else None,
            "lastAccessedAt": (
                row["last_accessed_at"].isoformat() if row["last_accessed_at"] else None
            ),
        }

    @staticmethod
    def _row_to_semantic(row: asyncpg.Record) -> dict[str, Any]:
        """asyncpg Record → semantic memory dict(不含 embedding)。"""
        return {
            "id": str(row["id"]),
            "layer": "semantic",
            "userId": str(row["user_id"]),
            "content": row["content"],
            "importanceScore": float(row["importance_score"]),
            "metadata": _parse_jsonb(row["metadata"]),
            "createdAt": row["created_at"].isoformat() if row["created_at"] else None,
            "lastAccessedAt": (
                row["last_accessed_at"].isoformat() if row["last_accessed_at"] else None
            ),
        }

    @staticmethod
    def _row_to_procedural(row: asyncpg.Record) -> dict[str, Any]:
        """asyncpg Record → procedural memory dict。"""
        return {
            "id": str(row["id"]),
            "layer": "procedural",
            "userId": str(row["user_id"]),
            "pattern": row["pattern"],
            "toolName": row["tool_name"],
            "successCount": row["success_count"],
            "failureCount": row["failure_count"],
            "importanceScore": float(row["importance_score"]),
            "metadata": _parse_jsonb(row["metadata"]),
            "lastUsedAt": row["last_used_at"].isoformat() if row["last_used_at"] else None,
            "createdAt": row["created_at"].isoformat() if row["created_at"] else None,
            "updatedAt": row["updated_at"].isoformat() if row["updated_at"] else None,
        }


memory_service = MemoryService()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
