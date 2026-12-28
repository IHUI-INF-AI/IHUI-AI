# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""ai-service 统一审计日志服务(2026-07-22 立,补齐 api 端审计的 ai-service 侧空白)。

功能:
- log_agent_action():记录 agent 执行的关键操作(工具调用/文件修改/命令执行)
- log_llm_call():记录 LLM 调用(model/token/latency/stub)
- log_tool_execution():记录工具调用(tool_name/args/result/status/duration)
- 透传 trace_id:调用方显式传入者优先,未传时由唯一运行时出口
  `middleware/trace_context.current_trace_id()` 现取本轮绑定的 id(G-951,2026-10-23);
  两处都取不到 ⇒ NULL(不写空串冒充"接上了")
- L5-5(2026-08-12):异步落库 audit_logs 表,错误数据不再重启即丢;DB 不可达/无 event loop 时静默降级,内存保留

与 apps/api 端 plugins/audit.ts 对等,实现跨服务审计链路闭环。
"""

import asyncio
import json
import logging
import uuid as _uuid
from datetime import UTC, datetime
from typing import Any

from app.middleware.trace_context import current_trace_id

logger = logging.getLogger(__name__)

# audit_logs.user_id 是 uuid 列(FK ON DELETE SET NULL)。apps/api 的系统令牌 sub 是
# 固定字符串 `system-worker`(还有 dev-anonymous 之类的内部身份),直接当 UUID 传会
# 触发 asyncpg `invalid UUID` ⇒ 整条审计落库失败、悄悄降级成内存记录(实测 1300+ 条)。
# 这里统一在写入前归一:真 UUID 原样写;内部系统身份映射到 settings.system_owner_uuid;
# 其余非 UUID 主体一律写 NULL(不伪造 UUID,也不让一行坏参数拖垮审计落库)。
_SYSTEM_IDENTITIES = {"system-worker", "system", "dev-anonymous", "anonymous", "internal"}


def _audit_user_uuid(value: str | None) -> str | None:
    """把审计主体归一成 uuid 形态;取不到合法 UUID 时返回 None。"""
    if not value:
        return None
    raw = str(value).strip()
    if not raw:
        return None
    try:
        parsed = _uuid.UUID(raw)
        # 全零 UUID 是未配置占位值，不是 users 表里的真实用户；带外键写入会整条失败。
        return None if parsed.int == 0 else str(parsed)
    except (ValueError, AttributeError, TypeError):
        pass
    if raw.lower() in _SYSTEM_IDENTITIES:
        from app.core.config import settings

        fallback = str(getattr(settings, "system_owner_uuid", "") or "").strip()
        try:
            parsed = _uuid.UUID(fallback)
        except (ValueError, AttributeError, TypeError):
            return None
        return None if parsed.int == 0 else str(parsed)
    return None


def _is_audit_user_fk_violation(exc: BaseException) -> bool:
    """识别 audit_logs.user_id 外键拒绝，供落库面降级为空主体保留整条记录。"""
    if str(getattr(exc, "constraint_name", "") or "") == "audit_logs_user_id_users_id_fk":
        return True
    if getattr(exc, "sqlstate", None) != "23503":
        return False
    text = str(exc).lower()
    return "user_id" in text and (
        "foreign key" in text or "audit_logs_user_id_users_id_fk" in text
    )

# L5-5:持有 fire-and-forget 落库 task 引用,防止 GC 在 task 完成前回收(与 agent_loop_v2 同模式)
_pending_persist_tasks: set[asyncio.Task[Any]] = set()


class AuditEntry:
    """单条审计记录。"""

    def __init__(
        self,
        action: str,
        details: dict[str, Any],
        trace_id: str | None = None,
        agent_id: str | None = None,
        user_id: str | None = None,
        timestamp: str | None = None,
    ):
        self.action = action
        self.details = details
        # G-951(2026-10-23):本落库处的 trace 关联键改由**唯一运行时出口**现取。
        # 立因:api 侧那张 provider 调用流水(llm_call_logs.trace_id,D172)已由
        # `resolveTraceId` 接上,而 ai-service 这张审计流水仍只认调用方手递的
        # `trace_id=` —— 于是 `agent_loop_v2._report_agent_error` /
        # `_report_tool_error` 两条真实调用点(它们不传,且该文件按 D147 禁改)
        # 落库行的 resource_id 恒为 NULL:记录在内存里带得到(D147 的
        # `tool_call_trace.as_dict()` 现取 contextvar),库里按编号就是查不到。
        # 三条口径与 D147 同源,不新立:
        # ① 显式传入者优先(中间件那份解析结果不得被覆盖);
        # ② 取值只经 `current_trace_id()`(声明与读写只住
        #    `app/middleware/trace_context.py`,本处不建第二份 trace 上下文);
        # ③ 两处都取不到 ⇒ 保持 None —— 不得用空串/占位串把"没接上"洗成
        #    "接上了"(宁缺勿假,同 `tool_call_trace.py:91` 与 D174 的缺席语义)。
        # 与 `as_dict()` 同一个时刻规则:**构造**必须发生在 trace 绑定期内
        # (`asyncio.create_task` 会在构造点拷贝当前 context),出了绑定期再读
        # 已无本轮值可读。
        self.trace_id = trace_id or current_trace_id()
        self.agent_id = agent_id
        self.user_id = user_id
        self.timestamp = timestamp or datetime.now(UTC).isoformat()

    def to_dict(self) -> dict[str, Any]:
        """转为字典(用于序列化/展示)。"""
        return {
            "action": self.action,
            "details": self.details,
            "trace_id": self.trace_id,
            "agent_id": self.agent_id,
            "user_id": self.user_id,
            "timestamp": self.timestamp,
        }


class AuditService:
    """审计日志服务(内存缓冲 + 异步落库 DB)。

    缓冲区上限 10000 条,超出丢弃最旧的 10%(避免每次追加都 pop)。
    L5-5(2026-08-12):内存缓冲基础上异步落库 audit_logs 表,
    DB 不可达/无 event loop 时静默降级为纯内存模式(不阻塞主流程)。
    """

    _buffer: list[AuditEntry] = []
    _max_buffer: int = 10000

    def log_agent_action(
        self,
        agent_id: str,
        action: str,
        details: dict[str, Any],
        trace_id: str | None = None,
        user_id: str | None = None,
    ) -> None:
        """记录 agent 执行操作(工具调用/文件修改/命令执行等)。"""
        entry = AuditEntry(
            action=action,
            details=details,
            trace_id=trace_id,
            agent_id=agent_id,
            user_id=user_id,
        )
        self._append(entry)

    def log_llm_call(
        self,
        model: str,
        prompt_tokens: int,
        completion_tokens: int,
        latency_ms: float,
        stub: bool,
        trace_id: str | None = None,
    ) -> None:
        """记录 LLM 调用(model/token/latency/stub)。"""
        entry = AuditEntry(
            action="llm_call",
            details={
                "model": model,
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "latency_ms": round(latency_ms, 2),
                "stub": stub,
            },
            trace_id=trace_id,
            agent_id="llm_gateway",
        )
        self._append(entry)

    def log_tool_execution(
        self,
        tool_name: str,
        args: dict[str, Any],
        result: Any,
        status: str,
        duration_ms: float,
        trace_id: str | None = None,
    ) -> None:
        """记录工具调用(tool_name/args/result/status/duration)。"""
        entry = AuditEntry(
            action="tool_execution",
            details={
                "tool_name": tool_name,
                "args": args,
                "result": str(result)[:500],  # 截断防止超大结果撑爆缓冲区
                "status": status,
                "duration_ms": round(duration_ms, 2),
            },
            trace_id=trace_id,
            agent_id="tool_executor",
        )
        self._append(entry)

    def get_recent(
        self,
        limit: int = 100,
        agent_id: str | None = None,
        action: str | None = None,
    ) -> list[dict[str, Any]]:
        """查询最近审计记录(用于调试/展示)。

        Args:
            limit: 返回条数上限(默认 100)
            agent_id: 按 agent_id 过滤(可选)
            action: 按 action 过滤(可选)
        """
        records = self._buffer
        if agent_id:
            records = [r for r in records if r.agent_id == agent_id]
        if action:
            records = [r for r in records if r.action == action]
        # 返回最近的 limit 条(倒序取前 limit,再正序返回便于阅读)
        recent = list(reversed(records))[:limit]
        return [r.to_dict() for r in recent]

    def extract_trace_id(self, traceparent_header: str | None) -> str | None:
        """从 W3C traceparent 头解析 trace_id(32 hex)。

        格式:version-trace_id-parent_id-flags
        示例:00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01
        """
        if not traceparent_header:
            return None
        parts = traceparent_header.split("-")
        if len(parts) >= 2:
            return parts[1]  # version-trace_id-parent_id-flags
        return None

    def _append(self, entry: AuditEntry) -> None:
        """追加审计记录,超限时丢弃最旧的 10%。"""
        self._buffer.append(entry)
        if len(self._buffer) > self._max_buffer:
            drop_count = self._max_buffer // 10
            del self._buffer[:drop_count]
        # 同时输出到日志(便于日志聚合系统采集)
        logger.info(
            "audit action=%s agent=%s trace=%s",
            entry.action, entry.agent_id, entry.trace_id,
        )
        # L5-5(2026-08-12):异步落库 audit_logs 表,失败静默降级内存保留
        coro = self._persist_entry(entry)
        try:
            task = asyncio.create_task(coro)
            _pending_persist_tasks.add(task)
            task.add_done_callback(_pending_persist_tasks.discard)
        except RuntimeError:
            # 无运行中的 event loop(同步上下文/单元测试),仅内存;关闭 coroutine 防 RuntimeWarning
            coro.close()

    async def _persist_entry(self, entry: AuditEntry) -> None:
        """异步写入 audit_logs 表(失败降级,不阻塞主流程)。

        字段映射: action→action(截断 32), resource_type→agent_id(来源),
        resource_id→trace_id(关联追踪), details→jsonb, created_at→timestamp,
        user_id→user_id(AIS-047 操作主体,中间件已从 request.state 取到;列在
        R70 分区重建中已存在,本处只补写入不加迁移;FK 为 ON DELETE SET NULL,
        写不进时按本函数既有契约降级,不影响主流程)。
        """
        try:
            from app.core.db import get_db_pool

            # asyncpg 的 timestamptz 参数需要 datetime 对象(不接受 ISO 字符串)
            try:
                ts = datetime.fromisoformat(entry.timestamp)
            except (ValueError, TypeError):
                ts = datetime.now(UTC)

            pool = await get_db_pool()
            user_uuid = _audit_user_uuid(entry.user_id)
            insert_sql = """
                    INSERT INTO audit_logs
                        (action, resource_type, resource_id, details, created_at, user_id)
                    VALUES ($1, $2, $3, $4::jsonb, $5::timestamptz, $6)
                    """
            base_args = (
                entry.action[:32],
                entry.agent_id[:64] if entry.agent_id else None,
                entry.trace_id[:64] if entry.trace_id else None,
                json.dumps(entry.details, ensure_ascii=False),
                ts,
            )
            async with pool.acquire() as conn:
                try:
                    await conn.execute(insert_sql, *base_args, user_uuid)
                except Exception as exc:
                    if user_uuid is None or not _is_audit_user_fk_violation(exc):
                        raise
                    # 主体 UUID 不在 users 表（旧号/系统占位）时，别让外键把整条审计
                    # 记录拒掉：保留动作与详情，主体降级为空，与列 ON DELETE SET NULL 同语义。
                    logger.warning(
                        "audit user_id 对应用户不存在，改为空主体保留审计记录: %s", exc
                    )
                    await conn.execute(insert_sql, *base_args, None)
        except Exception as e:

            logger.warning("audit persist to db failed(降级,内存保留): %s", e)


# 模块级单例
audit_service = AuditService()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
