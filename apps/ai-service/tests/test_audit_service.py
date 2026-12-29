# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""audit_service.py 单元测试(2026-07-23)。

覆盖:
- AuditEntry 构造 + to_dict 序列化(默认时间戳 / 显式时间戳保留)
- log_agent_action / log_llm_call / log_tool_execution 写入路径
- log_tool_execution result 截断(500 字符)+ duration 取整 2 位
- log_llm_call latency 取整 2 位 + stub 字段 + agent_id 固定 llm_gateway
- get_recent 查询(默认最新在前 / agent_id+action 过滤 / limit / 空缓冲)
- extract_trace_id(W3C traceparent 解析,含 None/空/畸形)
- 缓冲区超限丢弃最旧 10%(monkeypatch 调小 _max_buffer)
- 模块级单例 audit_service
- G-951(2026-10-23):trace 关联键由唯一运行时出口 current_trace_id() 现取
  (接上 / 显式优先 / 宁缺勿假 三判据)+ 落库面 resource_id 直证

隔离:AuditService._buffer 为类级共享列表,autouse fixture 每个测试前后清空。
落库面(_persist_entry)按 AGENTS §5 测试隔离铁律一律 monkeypatch
`app.core.db.get_db_pool` 为假池并收下 execute 参数当场判 ⇒ 全程不发一条 SQL
往真实 PostgreSQL(8810 生产实例与本机 dev 5432 都不连)。
"""
from __future__ import annotations

import re

import pytest

from app.middleware.trace_context import use_trace_id
from app.services.audit_service import AuditEntry, AuditService, audit_service


@pytest.fixture(autouse=True)
def _clear_audit_buffer():
    """AuditService._buffer 是类级共享列表,每个测试前后清空避免跨测试污染。"""
    AuditService._buffer.clear()
    yield
    AuditService._buffer.clear()


# =============================================================================
# AuditEntry
# =============================================================================


def test_audit_entry_default_timestamp():
    """AuditEntry 默认生成 ISO8601 UTC 时间戳,to_dict 含全部 6 字段。"""
    e = AuditEntry(action="act", details={"k": 1}, trace_id="t1", agent_id="a1", user_id="u1")
    assert e.action == "act"
    assert e.details == {"k": 1}
    assert e.trace_id == "t1"
    assert e.agent_id == "a1"
    assert e.user_id == "u1"
    assert isinstance(e.timestamp, str) and e.timestamp != ""
    d = e.to_dict()
    assert d == {
        "action": "act",
        "details": {"k": 1},
        "trace_id": "t1",
        "agent_id": "a1",
        "user_id": "u1",
        "timestamp": e.timestamp,
    }


def test_audit_entry_custom_timestamp_preserved():
    """显式传入 timestamp 时原样保留(不被 now() 覆盖)。"""
    custom = "2026-01-01T00:00:00+00:00"
    e = AuditEntry(action="act", details={}, timestamp=custom)
    assert e.timestamp == custom


# =============================================================================
# log_agent_action / log_llm_call / log_tool_execution
# =============================================================================


def test_log_agent_action_appends_entry():
    """log_agent_action 写入 entry,action/agent/trace/user/details 全部落地。"""
    s = AuditService()
    s.log_agent_action(
        agent_id="agent-1", action="tool_call",
        details={"tool": "grep"}, trace_id="t1", user_id="u1",
    )
    rec = s.get_recent(limit=1)[0]
    assert rec["action"] == "tool_call"
    assert rec["agent_id"] == "agent-1"
    assert rec["trace_id"] == "t1"
    assert rec["user_id"] == "u1"
    assert rec["details"] == {"tool": "grep"}


def test_log_llm_call_builds_correct_details():
    """log_llm_call:latency 取整 2 位,agent_id 固定 llm_gateway,action=llm_call。"""
    s = AuditService()
    s.log_llm_call(
        model="gpt-4", prompt_tokens=100, completion_tokens=50,
        latency_ms=123.456, stub=True, trace_id="t1",
    )
    rec = s.get_recent(limit=1)[0]
    assert rec["action"] == "llm_call"
    assert rec["agent_id"] == "llm_gateway"
    assert rec["trace_id"] == "t1"
    det = rec["details"]
    assert det["model"] == "gpt-4"
    assert det["prompt_tokens"] == 100
    assert det["completion_tokens"] == 50
    assert abs(det["latency_ms"] - 123.46) < 0.01  # round(123.456, 2)
    assert det["stub"] is True


def test_log_tool_execution_truncates_long_result():
    """log_tool_execution:result str 截断到 500 字符,duration 取整 2 位。"""
    s = AuditService()
    long_result = "x" * 1000
    s.log_tool_execution(
        tool_name="bash", args={"cmd": "ls"}, result=long_result,
        status="ok", duration_ms=12.3456, trace_id="t9",
    )
    rec = s.get_recent(limit=1)[0]
    assert rec["action"] == "tool_execution"
    assert rec["agent_id"] == "tool_executor"
    det = rec["details"]
    assert det["tool_name"] == "bash"
    assert det["args"] == {"cmd": "ls"}
    assert det["status"] == "ok"
    assert abs(det["duration_ms"] - 12.35) < 0.01  # round(12.3456, 2)
    assert len(det["result"]) == 500
    assert det["result"] == "x" * 500


def test_log_tool_execution_short_result_not_truncated():
    """短 result 不截断,原样 str() 转换。"""
    s = AuditService()
    s.log_tool_execution(
        tool_name="t", args={}, result={"key": "val"}, status="ok", duration_ms=1.0,
    )
    rec = s.get_recent(limit=1)[0]
    assert rec["details"]["result"] == str({"key": "val"})


# =============================================================================
# get_recent
# =============================================================================


def test_get_recent_returns_newest_first():
    """get_recent 默认按最新在前返回,默认 limit=100。"""
    s = AuditService()
    s.log_agent_action(agent_id="a", action="act1", details={"i": 1})
    s.log_agent_action(agent_id="a", action="act2", details={"i": 2})
    rec = s.get_recent()
    assert len(rec) == 2
    assert rec[0]["details"]["i"] == 2  # newest first
    assert rec[1]["details"]["i"] == 1


def test_get_recent_filter_by_agent_and_action():
    """get_recent 支持 agent_id / action 过滤,可组合。"""
    s = AuditService()
    s.log_agent_action(agent_id="a1", action="act1", details={})
    s.log_agent_action(agent_id="a2", action="act2", details={})
    s.log_agent_action(agent_id="a1", action="act2", details={})
    assert len(s.get_recent(agent_id="a1")) == 2
    assert len(s.get_recent(action="act2")) == 2
    assert len(s.get_recent(agent_id="a1", action="act2")) == 1


def test_get_recent_limit_applied():
    """limit 截断返回条数,返回最新 limit 条。"""
    s = AuditService()
    for i in range(10):
        s.log_agent_action(agent_id="a", action="act", details={"i": i})
    rec = s.get_recent(limit=3)
    assert len(rec) == 3
    assert rec[0]["details"]["i"] == 9  # newest
    assert rec[2]["details"]["i"] == 7


def test_get_recent_empty_buffer():
    """空缓冲区返回空列表(含过滤场景)。"""
    s = AuditService()
    assert s.get_recent() == []
    assert s.get_recent(limit=5, agent_id="x", action="y") == []


# =============================================================================
# extract_trace_id
# =============================================================================


def test_extract_trace_id_valid_w3c():
    """标准 W3C traceparent 头解析出 32 hex trace_id(parts[1])。"""
    s = AuditService()
    header = "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01"
    assert s.extract_trace_id(header) == "0af7651916cd43dd8448eb211c80319c"


def test_extract_trace_id_none_and_empty():
    """None / 空字符串返回 None。"""
    s = AuditService()
    assert s.extract_trace_id(None) is None
    assert s.extract_trace_id("") is None


def test_extract_trace_id_malformed():
    """仅 1 段返回 None;2 段返回第 2 段(不校验 hex 格式)。"""
    s = AuditService()
    assert s.extract_trace_id("abc") is None  # 1 段
    assert s.extract_trace_id("00") is None  # 1 段
    assert s.extract_trace_id("v-trace") == "trace"  # 2 段,不校验 hex


# =============================================================================
# 缓冲区超限丢弃 + 单例
# =============================================================================


def test_buffer_overflow_drops_oldest_10_percent(monkeypatch):
    """_buffer 超 _max_buffer 时丢弃最旧 10%(monkeypatch 调小阈值验证)。"""
    monkeypatch.setattr(AuditService, "_max_buffer", 10)
    s = AuditService()
    for i in range(11):
        s.log_agent_action(agent_id="a", action="act", details={"i": i})
    # 11 > 10 → drop 10//10=1 → 10 条,i=0 被丢弃
    assert len(s._buffer) == 10
    assert s._buffer[0].details["i"] == 1
    assert s._buffer[-1].details["i"] == 10


def test_singleton_instance():
    """模块级 audit_service 是 AuditService 实例,共享类级 _buffer。"""
    assert isinstance(audit_service, AuditService)
    assert audit_service._buffer is AuditService._buffer


# =============================================================================
# G-951(2026-10-23):落库处的 trace 关联键由唯一运行时出口现取
# =============================================================================
# 立因:api 那张 provider 调用流水的 trace 列(D172 / llm_call_logs.trace_id)已由
# `resolveTraceId` 接上,而 ai-service 这个落库处只认调用方手递的 `trace_id=`。
# `agent_loop_v2._report_agent_error` / `_report_tool_error` 两条真实调用点都不传
# (且该文件按 D147 禁改),于是它们落库的行 resource_id 恒为 NULL —— 本轮 id 明明
# 在内存记录里(`core/tool_call_trace.py::as_dict()` 现取 contextvar),库里按编号
# 就是查不到。判据三条与 `tests/test_d147_trace_attribution.py` 同形,不新立口径。

TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736"
OTHER_TRACE_ID = "0af7651916cd43dd8448eb211c80319c"


def test_trace_id_taken_from_bound_context_when_caller_supplies_none():
    """① 接上:调用点不传 trace_id,只要构造落在绑定期内,记录必须带本轮 id。

    时刻规则与 D147 同源:**构造**发生在绑定期内(出了 `with` 再读已无本轮值),
    调用点一行都不用改 —— 这正是 `agent_loop_v2` 那两条禁改调用点的形状。
    """
    s = AuditService()
    with use_trace_id(TRACE_ID):
        s.log_tool_execution(
            tool_name="read_file",
            args={"path": "src/index.ts"},
            result="ok",
            status="ok",
            duration_ms=1.0,
        )
    entry = s._buffer[-1]
    assert entry.trace_id == TRACE_ID
    assert entry.to_dict()["trace_id"] == TRACE_ID, "读面(get_recent)同样要看得见"


def test_explicit_trace_id_wins_over_contextvar():
    """② 显式优先:调用方(如审计中间件)解析出的那份不得被 contextvar 覆盖。"""
    s = AuditService()
    with use_trace_id(TRACE_ID):
        s.log_agent_action(
            agent_id="system",
            action="POST /api/x",
            details={"status": 200},
            trace_id=OTHER_TRACE_ID,
        )
    assert s._buffer[-1].trace_id == OTHER_TRACE_ID


def test_unbound_context_yields_none_not_a_placeholder():
    """③ 宁缺勿假:两处都取不到 ⇒ None。

    不得用空串/占位串冒充"接上了"——缺 id 与 id 为空在账面上长得一样,
    后者会把"没接上"洗成"接上了"(反向对照,防止把兜底做成造假)。
    """
    s = AuditService()
    s.log_agent_action(agent_id="a", action="act", details={})
    value = s._buffer[-1].trace_id
    assert value is None, f"未绑定且未显式传入时必须为 None,实得 {value!r}"
    assert not re.fullmatch(r"[0-9a-f]{32}", str(value or ""))


async def test_persisted_row_carries_trace_id_in_resource_id(monkeypatch):
    """④ 落库面直证:写进 audit_logs 的那一列(resource_id)拿到本轮 trace id。

    只断言"内存里有条记录"不构成这一格的验收 —— 票面病是"库里查不到",
    所以判据必须停在 INSERT 的参数上。假池把 execute 参数收下来当场判,
    一条 SQL 都不发往真实 PostgreSQL(AGENTS §5 测试隔离铁律)。
    """
    captured: list[tuple[str, tuple[object, ...]]] = []

    class _FakeConn:
        async def execute(self, sql: str, *args: object) -> None:
            captured.append((sql, args))

    class _FakeAcquire:
        async def __aenter__(self) -> _FakeConn:
            return _FakeConn()

        async def __aexit__(self, *exc: object) -> bool:
            return False

    class _FakePool:
        def acquire(self) -> _FakeAcquire:
            return _FakeAcquire()

    async def _fake_get_db_pool() -> _FakePool:
        return _FakePool()

    # audit_service._persist_entry 是函数内 `from app.core.db import get_db_pool`
    # (晚绑定),所以 patch 模块属性即可命中它真正执行的那一份。
    monkeypatch.setattr("app.core.db.get_db_pool", _fake_get_db_pool)

    s = AuditService()
    with use_trace_id(TRACE_ID):
        entry = AuditEntry(action="agent_error", details={"iteration": 3})
    await s._persist_entry(entry)

    assert len(captured) == 1, f"落库面必须恰好发一条 INSERT,实得 {len(captured)} 条"
    sql, args = captured[0]
    assert "INSERT INTO audit_logs" in sql
    assert "resource_id" in sql
    # 参数序:action / resource_type / resource_id / details / created_at
    assert args[2] == TRACE_ID, f"resource_id 应为本轮 trace id,实得 {args[2]!r}"


async def test_persist_degrades_when_db_unavailable(monkeypatch):
    """⑤ 降级契约不变(阳性对照):取不到池 ⇒ 不抛、不写、内存仍在。

    这一条不是给本次改动补数,而是锁死"接上 trace"没把静默降级改成硬失败:
    _append 的 fire-and-forget 仍然只能降级,不能把 DB 不可达变成主流程异常。
    """

    async def _unavailable_get_db_pool() -> object:
        raise RuntimeError("测试隔离:不得连真实 PostgreSQL")

    monkeypatch.setattr("app.core.db.get_db_pool", _unavailable_get_db_pool)

    s = AuditService()
    with use_trace_id(TRACE_ID):
        entry = AuditEntry(action="tool_execution", details={"tool": "grep"})
    await s._persist_entry(entry)  # 不得抛出
    assert entry.trace_id == TRACE_ID, "降级不得连带把已取到的关联键丢掉"


def test_audit_user_uuid_rejects_all_zero_placeholder(monkeypatch):
    """未配置的 system_owner_uuid 是全零占位 UUID，不能写入带外键的 user_id。"""
    from app.core.config import settings
    from app.services.audit_service import _audit_user_uuid

    monkeypatch.setattr(settings, "system_owner_uuid", "00000000-0000-0000-0000-000000000000")
    assert _audit_user_uuid("system-worker") is None
    assert _audit_user_uuid("00000000-0000-0000-0000-000000000000") is None
    assert _audit_user_uuid("u-me") is None

    owner = "22222222-2222-4222-8222-222222222222"
    monkeypatch.setattr(settings, "system_owner_uuid", owner)
    assert _audit_user_uuid("system-worker") == owner


async def test_persist_entry_retries_with_null_user_on_fk_violation(monkeypatch):
    """主体 UUID 不在 users 表时，审计记录改为空主体保留，而不是整条丢掉。"""

    class _FakeForeignKeyViolation(Exception):
        sqlstate = "23503"
        constraint_name = "audit_logs_user_id_users_id_fk"

    captured: list[tuple[object, ...]] = []

    class _FakeConn:
        async def execute(self, sql: str, *args: object) -> None:
            captured.append(args)
            if len(captured) == 1:
                raise _FakeForeignKeyViolation("audit_logs_user_id_users_id_fk violated")

    class _FakeAcquire:
        async def __aenter__(self) -> _FakeConn:
            return _FakeConn()

        async def __aexit__(self, *exc: object) -> bool:
            return False

    class _FakePool:
        def acquire(self) -> _FakeAcquire:
            return _FakeAcquire()

    async def _fake_get_db_pool() -> _FakePool:
        return _FakePool()

    monkeypatch.setattr("app.core.db.get_db_pool", _fake_get_db_pool)

    user_uuid = "11111111-1111-4111-8111-111111111111"
    entry = AuditEntry(
        action="tool_execution",
        details={"tool": "grep"},
        user_id=user_uuid,
    )
    await AuditService()._persist_entry(entry)

    assert len(captured) == 2
    assert captured[0][5] == user_uuid
    assert captured[1][5] is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
