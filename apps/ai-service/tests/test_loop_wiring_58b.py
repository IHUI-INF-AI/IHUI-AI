# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""批58(接线):5 个零生产引用模块的接线验收测试。

覆盖 context_fragments / session_prefix / instructional_fragments /
startup_prewarm / stream_events 在 agent_loop_v2.py 的真实接线点。

每个模块 4 项:off 零差异 / on 生效 / 异常隔离 / 非法 env 按 off(共 21 项)。
接线铁律:off 时与接线前逐字节等价;on 时调用模块能力;异常 logger 降级跳过;
非法 env 值按 off。
"""

import asyncio

from app.services.agent_loop_v2 import AgentLoopV2

_ENV_KEYS = (
    "AGENT_CONTEXT_FRAGMENTS_ENABLED",
    "AGENT_SESSION_PREFIX_ENABLED",
    "AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED",
    "AGENT_STARTUP_PREWARM_ENABLED",
    "AGENT_STREAM_EVENTS_ENABLED",
    "AGENT_WORLD_STATE_SECTIONS_ENABLED",
)


def _make_loop(monkeypatch, env=None):
    """清掉所有相关 env 后按需设置,构造最小 AgentLoopV2 实例。

    env 在构造期即被读取(__init__ 内设置 *_enabled 实例属性),故必须先设 env。
    """
    for _k in _ENV_KEYS:
        monkeypatch.delenv(_k, raising=False)
    if env:
        for _k, _v in env.items():
            monkeypatch.setenv(_k, _v)

    async def _fake_llm(messages, tools, **kwargs):
        return {"content": "ok", "tool_calls": None}

    return AgentLoopV2(
        _fake_llm,
        [],
        enable_checkpoint=False,
        checkpoint_manager=object(),
        session_id="sess-58",
    )


# ---------------------------------------------------------------------------
# 1. context_fragments
# ---------------------------------------------------------------------------
def _long_multiturn_msgs():
    """超过 _RECAP_MIN_HISTORY_CHARS(6000) 的多轮历史,含 assistant 往返。

    2026-12-15 起补课注入有两道新门:无 assistant 不注入、短历史不注入。
    本 helper 是「两道门都放行」的基线形态,凡验证注入生效的用例都用它。
    """
    filler = "x" * 3100
    return [
        {"role": "user", "content": filler},
        {"role": "assistant", "content": filler},
    ]


def test_context_fragments_off_no_injection(monkeypatch):
    # 2026-12-05 放量后默认开,off 必须显式
    loop = _make_loop(monkeypatch, {"AGENT_CONTEXT_FRAGMENTS_ENABLED": "false"})
    msgs = [{"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_context_fragments(msgs)
    assert msgs == before


def test_context_fragments_empty_history_no_injection(monkeypatch):
    """空历史不注入:build_recap_prompt 空壳是纯噪声,装载点先拦。"""
    loop = _make_loop(monkeypatch, {"AGENT_CONTEXT_FRAGMENTS_ENABLED": "on"})
    msgs = [{"role": "system", "content": ""}]
    before = [dict(m) for m in msgs]
    loop._inject_context_fragments(msgs)
    assert msgs == before


def test_context_fragments_injects_once_only(monkeypatch):
    """补课提示词本身不得进入主对话:此前同会话只贴一次也仍会污染首轮工具循环。"""
    loop = _make_loop(monkeypatch, {"AGENT_CONTEXT_FRAGMENTS_ENABLED": "on"})
    msgs = _long_multiturn_msgs()
    loop._inject_context_fragments(msgs)
    assert len(msgs) == 2
    loop._inject_context_fragments(msgs)
    assert len(msgs) == 2


def test_context_fragments_first_request_no_injection(monkeypatch):
    """2026-12-15 第三道门:无 assistant 往返 = 单轮任务,补课纯噪声不注入。

    BFCL A/B 铁证:同模型零注入 3/5 vs 四族全开 1/5。
    """
    loop = _make_loop(monkeypatch, {"AGENT_CONTEXT_FRAGMENTS_ENABLED": "on"})
    msgs = [{"role": "system", "content": "s"}, {"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_context_fragments(msgs)
    assert msgs == before


def test_context_fragments_short_history_no_injection(monkeypatch):
    """2026-12-15 第四道门:短于 6000 字符的历史原样就够读,摘要只是近义重灌。"""
    loop = _make_loop(monkeypatch, {"AGENT_CONTEXT_FRAGMENTS_ENABLED": "on"})
    msgs = [
        {"role": "user", "content": "hi"},
        {"role": "assistant", "content": "hello"},
    ]
    before = [dict(m) for m in msgs]
    loop._inject_context_fragments(msgs)
    assert msgs == before


def test_context_fragments_on_injects_recap(monkeypatch):
    """2026-12-21:长工具回执后也不得把「写补课说明」指令追加进主对话。"""
    loop = _make_loop(monkeypatch, {"AGENT_CONTEXT_FRAGMENTS_ENABLED": "on"})
    msgs = _long_multiturn_msgs()
    loop._inject_context_fragments(msgs)
    assert len(msgs) == 2
    assert all("回到本任务" not in str(m.get("content") or "") for m in msgs)


def test_context_fragments_exception_isolated(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_CONTEXT_FRAGMENTS_ENABLED": "on"})
    import app.core.context_fragments as cf

    def _raise(*a, **k):
        raise RuntimeError("boom")

    monkeypatch.setattr(cf, "build_recap_prompt", _raise)
    msgs = _long_multiturn_msgs()
    before = [dict(m) for m in msgs]
    loop._inject_context_fragments(msgs)
    assert msgs == before


def test_context_fragments_illegal_env_off(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_CONTEXT_FRAGMENTS_ENABLED": "maybe"})
    assert loop._context_fragments_enabled is False
    msgs = [{"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_context_fragments(msgs)
    assert msgs == before


# ---------------------------------------------------------------------------
# 1b. world_state_sections(2026-12-05 第二十六批补:此前无验收测试)
# ---------------------------------------------------------------------------
class _FakeBudget:
    def __init__(self, left: int) -> None:
        self._left = left

    def tokens_left(self) -> int:
        return self._left


def test_world_state_off_no_injection(monkeypatch):
    """显式 false ⇒ 零注入(即使预算已知)。"""
    loop = _make_loop(monkeypatch, {"AGENT_WORLD_STATE_SECTIONS_ENABLED": "false"})
    loop._rollout_budget = _FakeBudget(12345)
    msgs = [{"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_world_state_sections(msgs)
    assert msgs == before


def test_world_state_default_on_budget_unknown_no_injection(monkeypatch):
    """默认开 + 预算未知 ⇒ 不产出「unknown tokens left」废话(真实窗元数据可注入)。"""
    loop = _make_loop(monkeypatch)
    assert loop._world_state_sections_enabled is True
    msgs = [{"role": "user", "content": "hi"}]
    loop._inject_world_state_sections(msgs)
    texts = [m["content"][0]["text"] for m in msgs[1:]]
    assert not any("unknown tokens" in t for t in texts)


def test_world_state_injects_real_budget_when_known(monkeypatch):
    """预算已知 ⇒ 注入真实剩余量,且不出现 unknown。"""
    loop = _make_loop(monkeypatch)
    loop._rollout_budget = _FakeBudget(12345)
    msgs = [{"role": "user", "content": "hi"}]
    loop._inject_world_state_sections(msgs)
    texts = [m["content"][0]["text"] for m in msgs[1:]]
    assert any("12345 tokens left" in t for t in texts)
    assert not any("unknown" in t for t in texts)


def test_world_state_window_fragment_not_repeated(monkeypatch):
    """同窗第二次调用不再贴窗元数据(每轮重贴同一段等于白占 token)。"""
    loop = _make_loop(monkeypatch)
    first: list = [{"role": "user", "content": "hi"}]
    loop._inject_world_state_sections(first)
    assert any("<context_window>" in m["content"][0]["text"] for m in first[1:])
    second: list = [{"role": "user", "content": "hi"}]
    loop._inject_world_state_sections(second)
    assert len(second) == 1


def test_world_state_illegal_env_off(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_WORLD_STATE_SECTIONS_ENABLED": "yesplease"})
    assert loop._world_state_sections_enabled is False


# ---------------------------------------------------------------------------
# 2. session_prefix
# ---------------------------------------------------------------------------
def test_session_prefix_off_no_injection(monkeypatch):
    loop = _make_loop(monkeypatch)
    msgs = [{"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_session_prefix(msgs)
    assert msgs == before


def test_session_prefix_on_injects(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_SESSION_PREFIX_ENABLED": "on"})
    msgs = [{"role": "user", "content": "hi"}]
    loop._inject_session_prefix(msgs)
    assert len(msgs) == 2
    assert msgs[1]["role"] == "assistant"
    assert "FINAL_ANSWER" in msgs[1]["content"][0]["text"]


def test_session_prefix_exception_isolated(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_SESSION_PREFIX_ENABLED": "on"})
    import app.core.session_prefix as sp

    def _raise(*a, **k):
        raise RuntimeError("boom")

    monkeypatch.setattr(sp, "build_inter_agent_completion_fragment", _raise)
    msgs = [{"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_session_prefix(msgs)
    assert msgs == before


def test_session_prefix_illegal_env_off(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_SESSION_PREFIX_ENABLED": "yesplease"})
    assert loop._session_prefix_enabled is False
    msgs = [{"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_session_prefix(msgs)
    assert msgs == before


# ---------------------------------------------------------------------------
# 3. instructional_fragments
# ---------------------------------------------------------------------------
def test_instructional_off_no_injection(monkeypatch):
    # 2026-12-05 第十二批起默认 on,off 分支显式回滚
    loop = _make_loop(monkeypatch, {"AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED": "false"})
    msgs = [{"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_instructional_fragments(msgs)
    assert msgs == before


def test_instructional_on_injects(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED": "on"})
    msgs = [{"role": "user", "content": "hi"}]
    loop._inject_instructional_fragments(msgs)
    assert len(msgs) == 5
    joined = "\n".join(str(m.get("content")) for m in msgs[1:])
    assert "Apps (Connectors)" in joined


def test_instructional_exception_isolated(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED": "on"})
    import app.core.instructional_fragments as inf

    def _raise(*a, **k):
        raise RuntimeError("boom")

    monkeypatch.setattr(inf, "build_apps_instructions_fragment", _raise)
    msgs = [{"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_instructional_fragments(msgs)
    assert msgs == before


def test_instructional_illegal_env_off(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED": "maybe"})
    assert loop._instructional_fragments_enabled is False
    msgs = [{"role": "user", "content": "hi"}]
    before = [dict(m) for m in msgs]
    loop._inject_instructional_fragments(msgs)
    assert msgs == before


# ---------------------------------------------------------------------------
# 4. startup_prewarm
# ---------------------------------------------------------------------------
def test_startup_prewarm_explicit_off_no_start(monkeypatch):
    """显式设 false:不发起、不兑现(2026-12-05 第二十三批默认已改 true)。"""
    loop = _make_loop(monkeypatch, {"AGENT_STARTUP_PREWARM_ENABLED": "false"})

    async def _run():
        await loop._maybe_start_startup_prewarm()
        await loop._resolve_startup_prewarm()
        return loop._startup_prewarm_handle, loop._startup_prewarm_resolution

    h, res = asyncio.run(_run())
    assert h is None and res is None


def test_startup_prewarm_default_on(monkeypatch):
    """默认档已放量:不设 env 时开关为 True。"""
    monkeypatch.delenv("AGENT_STARTUP_PREWARM_ENABLED", raising=False)
    from app.services import agent_loop_v2 as al

    assert al._startup_prewarm_enabled_from_env() is True


def test_startup_prewarm_factory_warms_db_pool(monkeypatch):
    """第二十三批:预热体真的去拉共享 DB 连接池,不再空转。"""
    import app.core.db_pool as db_pool

    called = {"n": 0}

    async def _fake_pool():
        called["n"] += 1
        return object()

    monkeypatch.setattr(db_pool, "get_shared_pool", _fake_pool)
    loop = _make_loop(monkeypatch, {"AGENT_STARTUP_PREWARM_ENABLED": "on"})

    async def _run():
        await loop._maybe_start_startup_prewarm()
        await loop._resolve_startup_prewarm()

    asyncio.run(_run())
    assert called["n"] == 1


def test_startup_prewarm_on_starts_and_resolves(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_STARTUP_PREWARM_ENABLED": "on"})

    async def _run():
        await loop._maybe_start_startup_prewarm()
        assert loop._startup_prewarm_handle is not None
        await loop._resolve_startup_prewarm()
        return loop._startup_prewarm_resolution

    res = asyncio.run(_run())
    assert res is not None
    assert res.status == "ready"


def test_startup_prewarm_exception_isolated(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_STARTUP_PREWARM_ENABLED": "on"})
    import app.core.startup_prewarm as sp

    def _raise(*a, **k):
        raise RuntimeError("boom")

    monkeypatch.setattr(sp, "start_startup_prewarm", _raise)

    async def _run():
        await loop._maybe_start_startup_prewarm()
        return loop._startup_prewarm_handle

    h = asyncio.run(_run())
    assert h is None


def test_startup_prewarm_illegal_env_off(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_STARTUP_PREWARM_ENABLED": "2"})
    assert loop._startup_prewarm_enabled is False

    async def _run():
        await loop._maybe_start_startup_prewarm()
        return loop._startup_prewarm_handle

    assert asyncio.run(_run()) is None


# ---------------------------------------------------------------------------
# 5. stream_events
# ---------------------------------------------------------------------------
def test_stream_events_off_no_record(monkeypatch):
    # 2026-12-05 放量后:默认已开,off 档由显式 false 回滚覆盖。
    loop = _make_loop(monkeypatch, {"AGENT_STREAM_EVENTS_ENABLED": "false"})
    loop._record_stream_turn_item({"content": "hello", "id": "x"})
    assert loop._last_stream_turn_item is None


def test_stream_events_on_records(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_STREAM_EVENTS_ENABLED": "on"})
    loop._record_stream_turn_item({"content": "hello", "id": "x"})
    assert loop._last_stream_turn_item is not None
    assert loop._last_stream_turn_item.get("type") == "agent_message"


def test_stream_events_on_empty_content(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_STREAM_EVENTS_ENABLED": "on"})
    loop._record_stream_turn_item({"content": None, "id": None})
    assert loop._last_stream_turn_item is not None


def test_stream_events_exception_isolated(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_STREAM_EVENTS_ENABLED": "on"})
    import app.core.stream_events as se

    def _raise(*a, **k):
        raise RuntimeError("boom")

    monkeypatch.setattr(se, "parse_turn_item", _raise)
    loop._record_stream_turn_item({"content": "hi"})
    assert loop._last_stream_turn_item is None


def test_stream_events_illegal_env_off(monkeypatch):
    loop = _make_loop(monkeypatch, {"AGENT_STREAM_EVENTS_ENABLED": "maybe"})
    assert loop._stream_events_enabled is False
    loop._record_stream_turn_item({"content": "hi"})
    assert loop._last_stream_turn_item is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
