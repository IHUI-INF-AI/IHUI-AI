# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

r"""B04(2026-10-27 立)工具调用明细账摄入腿回归。

载体先例:`tests/test_mcp_status_d154.py`(monkeypatch `_dispatch` 成记录器 +
autouse 清计数);接线先例:`tests/test_agent_security_prefs_per_user.py`
(直接实例化 AgentLoopV2 并调 `_maybe_record_step`)。

钉住的格子,每格对应一种"账面与循环面脱节"的失效:
 A 词汇封闭集镜像:与 apps/api tool-approval-audit.ts / ledger schema 逐项对应;
   越界 decision/state **不得**派发(发出去也是服务端 400,整行丢)。
 B 主体纪律:user_id 非 UUID ⇒ 视同拿不到主体,跳过并计数,绝不编造。
 C 空 session/tool ⇒ 就地拒(必 400 的请求不浪费),计数出声。
 D 越界 cause ⇒ 降级为"无成因"但**行照派**(denied 事实本身仍是证据)。
 E 载荷形态:camelCase 键、input 恒在(哪怕 None)、traceId 只带 32 位小写 hex、
   includeRaw 不下发(原文不出进程,服务端默认只存摘要)。
 F invocation_id 每次 uuid4 唯一(账侧幂等键)。
 G `_dispatch` 网络失败/非 2xx ⇒ 吞掉 + 计数,绝不穿透。
 H 端到端(循环面):摄入与 `_pipeline_record_active` 开关无关(证据面独立);
   权限词汇从既有 hint/error_type 面取;派发入口炸了也不许打断 `_maybe_record_step`。

不连库、不发真网络(§5 测试隔离铁律)。
"""

from __future__ import annotations

import asyncio
from typing import Any
from uuid import uuid4

import pytest

from app.services import agent_loop_v2 as alv2
from app.services import agent_step_recorder as asr
from app.services import tool_invocation_ledger as tll
from app.services.agent_loop_v2 import (
    AgentLoopV2,
    ToolCall,
    ToolDefinition,
    ToolResult,
    _LoopInterrupted,
)
from app.services.agent_step_recorder import AgentStepRecorder

USER = str(uuid4())


@pytest.fixture(autouse=True)
def _clean_stats():
    tll.reset_dispatch_ledger()
    yield
    tll.reset_dispatch_ledger()


@pytest.fixture
def recorder(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    """把网络派发换成记录器:只留"这一行交出去了没有"的信号。"""
    sent: list[dict[str, Any]] = []

    async def _fake(principal: str, payload: dict[str, Any]) -> None:
        sent.append({"principal": principal, **payload})

    monkeypatch.setattr(tll, "_dispatch", _fake)
    return sent


def _good(**over: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "user_id": USER,
        "session_id": "sess-1",
        "invocation_id": str(uuid4()),
        "tool_name": "shell",
        "permission_decision": "approved",
        "state": "settled",
        "ok": True,
        "input_summary": "ls -la",
        "output_summary": "total 3",
    }
    base.update(over)
    return base


@pytest.mark.asyncio
async def test_a_closed_set_mirrors_ts(recorder: list[dict[str, Any]]) -> None:
    """A 词汇封闭集与 TS 权威逐项对应;越界档不派发且计数。"""
    assert tll.TOOL_APPROVAL_ROUTES == ("flag", "approved", "denied")
    assert tll.TOOL_APPROVAL_DENY_CAUSES == (
        "no-prompt",
        "prompt-declined",
        "prompt-empty",
        "prompt-error",
    )
    assert tll.LEDGER_STATES == ("registered", "started", "settled", "lost")
    await asyncio.sleep(0)
    assert tll.record_tool_invocation(**_good(permission_decision="always_allow")) is False
    assert tll.record_tool_invocation(**_good(state="finished")) is False
    assert tll.dispatch_stats()["rejected_vocab"] == 2
    assert recorder == []


@pytest.mark.asyncio
async def test_b_non_uuid_principal_skipped_and_counted(
    recorder: list[dict[str, Any]]
) -> None:
    """B 非 UUID 主体(含空)⇒ 跳过 + 计数,绝不派发。"""
    await asyncio.sleep(0)
    assert tll.record_tool_invocation(**_good(user_id="user-victim")) is False
    assert tll.record_tool_invocation(**_good(user_id=None)) is False
    assert recorder == []
    assert tll.dispatch_stats()["skipped_no_principal"] == 2, "跳过必须留痕,不得静默"


@pytest.mark.asyncio
async def test_c_incomplete_identity_rejected(recorder: list[dict[str, Any]]) -> None:
    """C 空 session/tool ⇒ 必 400 的请求不发,计数出声。"""
    await asyncio.sleep(0)
    assert tll.record_tool_invocation(**_good(session_id="  ")) is False
    assert tll.record_tool_invocation(**_good(tool_name="")) is False
    assert recorder == []
    assert tll.dispatch_stats()["rejected_incomplete"] == 2


@pytest.mark.asyncio
async def test_d_unknown_cause_degrades_but_row_still_goes(
    recorder: list[dict[str, Any]]
) -> None:
    """D 越界 cause ⇒ 按无成因落账,denied 事实本身不许丢。"""
    await asyncio.sleep(0)
    assert (
        tll.record_tool_invocation(
            **_good(permission_decision="denied", permission_cause="timeout")
        )
        is True
    )
    await asyncio.sleep(0)
    assert len(recorder) == 1
    assert recorder[0]["permissionDecision"] == "denied"
    assert "permissionCause" not in recorder[0]


@pytest.mark.asyncio
async def test_e_payload_shape(recorder: list[dict[str, Any]]) -> None:
    """E 载荷形态:camelCase、input 恒在、脏 traceId 不带、includeRaw 不下发。"""
    await asyncio.sleep(0)
    assert tll.record_tool_invocation(
        **_good(input_summary=None, output_summary=None, trace_id="XYZ-not-hex")
    ) is True
    assert (
        tll.record_tool_invocation(
            **_good(invocation_id=str(uuid4()), trace_id="a" * 32, output_summary=None)
        )
        is True
    )
    await asyncio.sleep(0)
    assert len(recorder) == 2
    first, second = recorder
    assert "input" in first and first["input"] is None, "input 键必须恒在(schema refine 硬要求)"
    assert "traceId" not in first, "非 32 位小写 hex 的 trace 不得外发"
    assert "output" not in first
    assert "includeRaw" not in first and "includeRaw" not in second, "原文落库是显式 opt-in,默认关"
    assert second["traceId"] == "a" * 32
    assert second["sessionId"] == "sess-1"
    assert second["principal"] == USER


@pytest.mark.asyncio
async def test_f_invocation_ids_are_unique(recorder: list[dict[str, Any]]) -> None:
    """F 循环侧每次调用 uuid4 现生成:同参数两行也必须不同 id(幂等键不撞)。"""
    await asyncio.sleep(0)
    assert tll.record_tool_invocation(**_good()) is True
    assert tll.record_tool_invocation(**_good()) is True
    await asyncio.sleep(0)
    ids = [r["invocationId"] for r in recorder]
    assert len(ids) == 2 and ids[0] != ids[1]


@pytest.mark.asyncio
async def test_g_dispatch_failure_swallowed_and_counted(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """G 真 `_dispatch`:网络炸/非 2xx 只计数,绝不向上抛;2xx 计 sent。

    打桩只动 `tll` 命名空间里的 `httpx` 名字(不碰全局 httpx 模块属性,
    避免跨用例串染)。
    """

    class _BoomClient:
        def __init__(self, *_a: Any, **_k: Any) -> None:
            pass

        async def __aenter__(self) -> _BoomClient:
            return self

        async def __aexit__(self, *_e: Any) -> bool:
            return False

        async def post(self, *_a: Any, **_k: Any) -> Any:
            raise RuntimeError("网络断了")

    class _HttpxStub:
        AsyncClient = _BoomClient

    monkeypatch.setattr(tll, "httpx", _HttpxStub)
    await tll._dispatch(USER, {"toolName": "shell"})
    assert tll.dispatch_stats()["failed"] == 1

    class _Status400(_BoomClient):
        async def post(self, *_a: Any, **_k: Any) -> Any:
            class _R:
                status_code = 400

            return _R()

    class _HttpxStub400:
        AsyncClient = _Status400

    monkeypatch.setattr(tll, "httpx", _HttpxStub400)
    await tll._dispatch(USER, {"toolName": "shell"})
    assert tll.dispatch_stats()["failed"] == 2
    assert tll.dispatch_stats()["sent"] == 0


def _make_loop(user_id: str | None) -> AgentLoopV2:
    async def executor(args: dict) -> dict:
        return {"ok": True}

    tool = ToolDefinition(
        name="echo_tool", description="echo", parameters={"type": "object"}, executor=executor
    )

    async def mock_llm(messages, tools, tool_choice=None):  # noqa: ANN001, ANN202
        return {"content": "done", "tool_calls": None}

    return AgentLoopV2(
        mock_llm, [tool], max_iterations=1, approval_enabled=False, user_id=user_id
    )


@pytest.mark.asyncio
async def test_h_loop_ingests_regardless_of_record_switch(
    recorder: list[dict[str, Any]]
) -> None:
    """H1 账是证据面:`_pipeline_record_active` 关着也照派(step 录制与账行正交)。"""
    loop = _make_loop(USER)
    loop._session_id = "sess-loop"
    loop._pipeline_record_active = False
    tc = ToolCall(id="c1", name="echo_tool", args={"q": "hi"})
    tr = ToolResult(tool_call_id=tc.id, name=tc.name, result={"ok": True}, duration_ms=1.0)
    loop._maybe_record_step(tc, tr)
    await asyncio.sleep(0)
    assert len(recorder) == 1
    assert recorder[0]["sessionId"] == "sess-loop"
    assert recorder[0]["permissionDecision"] == "approved"
    assert recorder[0]["state"] == "settled"
    assert recorder[0]["ok"] is True


@pytest.mark.asyncio
async def test_h2_permission_vocabulary_from_existing_surfaces(
    recorder: list[dict[str, Any]]
) -> None:
    """H2 权限词汇只从既有 hint/error_type 面取:拒绝⇒denied+prompt-declined,
    plan 拦截⇒denied 无成因,免审批⇒flag。"""
    loop = _make_loop(USER)
    loop._session_id = "sess-vocab"

    tc = ToolCall(id="c1", name="echo_tool", args={})
    tr_reject = ToolResult(
        tool_call_id="c1", name="echo_tool", result=None, error="用户拒绝", error_type="user_rejected"
    )
    loop._maybe_record_step(tc, tr_reject)

    tc2 = ToolCall(id="c2", name="echo_tool", args={})
    tr_plan = ToolResult(
        tool_call_id="c2", name="echo_tool", result=None, error="plan 拦截", error_type="permission_denied"
    )
    loop._maybe_record_step(tc2, tr_plan)

    tc3 = ToolCall(id="c3", name="echo_tool", args={})
    tr_ok = ToolResult(tool_call_id="c3", name="echo_tool", result={"ok": True})
    loop._decision_hints[tc3.id] = ("auto_skip_approval", "auto 模式只读免审批")
    loop._maybe_record_step(tc3, tr_ok)

    await asyncio.sleep(0)
    assert [r["permissionDecision"] for r in recorder] == ["denied", "denied", "flag"]
    assert recorder[0]["permissionCause"] == "prompt-declined"
    assert "permissionCause" not in recorder[1], "词汇无对应档 ⇒ 不冒充成因"
    assert recorder[2]["ok"] is True


@pytest.mark.asyncio
async def test_h3_ingest_entry_exception_does_not_pierce_loop(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """H3 派发入口本身炸(而非派发腿炸)也不许打断 _maybe_record_step。"""

    def _boom(**_kw: Any) -> bool:
        raise RuntimeError("摄入腿构造失败")

    monkeypatch.setattr(alv2, "record_tool_invocation", _boom)
    loop = _make_loop(USER)
    tc = ToolCall(id="c1", name="echo_tool", args={})
    tr = ToolResult(tool_call_id=tc.id, name=tc.name, result={"ok": True})
    loop._maybe_record_step(tc, tr)  # 不抛 = 通过


# =============================================================================
# I 录制面回指(2026-10-28 立):step 录制行与账行按同一 invocation_id 对齐
# =============================================================================
#
# 此前 uuid4 在 `_maybe_ingest_tool_ledger` 里现生成后即丢弃:两个证据面(JSON
# step 回放 / DB 明细账)无法按编号对齐,"可追溯"只能靠时间戳猜。四要素的落点:
#  - 编号:账行与 step 行同值;**派发被拒时留空**(不挂一个查不到账行的编号);
#  - 权限决策/操作者身份:循环侧算一次、两处引用(不写第二份判定);
#  - 输入/输出哈希:只住服务端账行(单源),录制侧不自算第二份(见 recorder 头注)。


def _capture_dispatch(
    monkeypatch: pytest.MonkeyPatch, dispatched: bool = True
) -> list[dict[str, Any]]:
    """把派发入口换成记录器,并按需决定"派发腿收下了没有"。"""
    calls: list[dict[str, Any]] = []

    def _fake(**kw: Any) -> bool:
        calls.append(kw)
        return dispatched

    monkeypatch.setattr(alv2, "record_tool_invocation", _fake)
    return calls


@pytest.mark.asyncio
async def test_i1_step_record_points_at_the_same_invocation_id(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Any
) -> None:
    """I1 录制行与账行同编号;权限决策/操作者身份同源,fail 侧不编造编号。"""
    calls = _capture_dispatch(monkeypatch)
    rec = AgentStepRecorder(file_path=tmp_path / "steps.json")
    loop = _make_loop(USER)
    loop._session_id = "sess-rec"
    loop._step_recorder = rec
    loop._pipeline_record_active = True

    tc = ToolCall(id="c1", name="echo_tool", args={"q": "hi"})
    tr = ToolResult(tool_call_id="c1", name="echo_tool", result={"ok": True})
    loop._maybe_record_step(tc, tr)

    assert len(calls) == 1, "账行照派(证据面不跟录制开关走)"
    step = rec.replay("sess-rec")["steps"][0]
    assert step["invocation_id"] == calls[0]["invocation_id"] != ""
    assert step["permission_decision"] == calls[0]["permission_decision"] == "approved"
    assert step["permission_cause"] == ""
    assert step["operator_id"] == USER, "操作者身份必须是令牌主体,不是空串"


@pytest.mark.asyncio
async def test_i2_rejected_dispatch_leaves_no_dangling_id(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Any
) -> None:
    """I2 派发被拒 ⇒ 录制行编号留空(不造查不到账行的 id),权限决策仍如实落。"""
    _capture_dispatch(monkeypatch, dispatched=False)
    rec = AgentStepRecorder(file_path=tmp_path / "steps.json")
    loop = _make_loop(USER)
    loop._session_id = "sess-rej"
    loop._step_recorder = rec
    loop._pipeline_record_active = True

    tc = ToolCall(id="c1", name="echo_tool", args={})
    tr = ToolResult(tool_call_id="c1", name="echo_tool", result={"ok": True})
    loop._maybe_record_step(tc, tr)

    step = rec.replay("sess-rej")["steps"][0]
    assert step["invocation_id"] == "", "拒派就留空:编号必须指得到一行"
    assert step["permission_decision"] == "approved"


def test_i3_recorder_keeps_evidence_keys() -> None:
    """I3 归一化白名单必须保住四键(chain/model 同型事故不回潮)+ 上限镜像不漂。"""
    assert asr.EVIDENCE_FIELD_MAX == tll._MAX_INVOCATION_ID, "上限镜像漂了就会写出账侧拒收的值"
    step = asr._normalize_step(
        {
            "invocation_id": "inv-1",
            "permission_decision": "denied",
            "permission_cause": "no-prompt",
            "operator_id": USER,
            "unknown_key_should_drop": 1,
        },
        0,
    )
    assert step["invocation_id"] == "inv-1"
    assert step["permission_decision"] == "denied"
    assert step["permission_cause"] == "no-prompt"
    assert step["operator_id"] == USER
    assert "unknown_key_should_drop" not in step
    # 超长字段截断到上限(不炸审计载荷预算,也不截变枚举档)
    clipped = asr._normalize_step({"invocation_id": "x" * 400}, 0)
    assert len(clipped["invocation_id"]) == asr.EVIDENCE_FIELD_MAX
    # 缺省 = 空串(未标注/未派发),不是 None
    blank = asr._normalize_step({}, 0)
    assert blank["invocation_id"] == "" and blank["operator_id"] == ""


@pytest.mark.asyncio
async def test_i4_interrupt_batch_keeps_finished_sibling_evidence(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """I4 并行批中断:已完成的兄弟调用必须留证据;被打断的那枚不编造行;中断照常上抛。"""
    calls = _capture_dispatch(monkeypatch)
    loop = _make_loop(USER)
    loop._session_id = "sess-abort"

    async def fake_single(tc: ToolCall) -> ToolResult:
        if tc.name == "int_tool":
            raise _LoopInterrupted("interrupted")
        return ToolResult(tool_call_id=tc.id, name=tc.name, result={"ok": True}, duration_ms=1)

    monkeypatch.setattr(loop, "_execute_single", fake_single)

    with pytest.raises(_LoopInterrupted):
        await loop._execute_tools(
            [ToolCall(id="a", name="ok_tool", args={}), ToolCall(id="b", name="int_tool", args={})]
        )

    assert [c["tool_name"] for c in calls] == ["ok_tool"], "只补已终态的那一枚"
    assert calls[0]["state"] == "settled" and calls[0]["ok"] is True


@pytest.mark.asyncio
async def test_i5_interrupt_batch_ingest_failure_does_not_block_abort(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """I5 补录自身炸也不许影响中断上抛(证据面 fail-open)。"""

    def _boom(**_kw: Any) -> bool:
        raise RuntimeError("补录炸了")

    monkeypatch.setattr(alv2, "record_tool_invocation", _boom)
    loop = _make_loop(USER)

    async def fake_single(tc: ToolCall) -> ToolResult:
        if tc.name == "int_tool":
            raise _LoopInterrupted("interrupted")
        return ToolResult(tool_call_id=tc.id, name=tc.name, result={"ok": True})

    monkeypatch.setattr(loop, "_execute_single", fake_single)
    with pytest.raises(_LoopInterrupted):
        await loop._execute_tools(
            [ToolCall(id="a", name="ok_tool", args={}), ToolCall(id="b", name="int_tool", args={})]
        )


# =============================================================================
# J 执行事实(2026-11-06 批2立):cwd/exitCode/outputComplete/terminalReason
# =============================================================================
#
# 此前账行只有"谁在什么会话调用了什么工具",没有"在哪执行、退出码多少、输出是否
# 完整、为什么收尾"。这四列是工具执行纵深的最小证据面;词汇越界不得伪造邻近档。


def test_j_terminal_reasons_mirror_ts() -> None:
    """J 收尾原因封闭集与 apps/api TOOL_INVOCATION_TERMINAL_REASONS 逐值同集。"""
    assert tll.TERMINAL_REASONS == (
        "completed",
        "error",
        "rejected_by_user",
        "approval_timeout",
        "blocked",
        "cancelled",
        "timeout",
        "unknown",
    )


@pytest.mark.asyncio
async def test_j2_execution_facts_payload(recorder: list[dict[str, Any]]) -> None:
    """J2 执行事实原样进载荷;exitCode 只认整数、越界 terminalReason 降级不外发。"""
    await asyncio.sleep(0)
    assert (
        tll.record_tool_invocation(
            **_good(
                cwd="/repo",
                exit_code=2,
                output_complete=False,
                terminal_reason="completed",
            )
        )
        is True
    )
    assert (
        tll.record_tool_invocation(
            **_good(
                invocation_id=str(uuid4()),
                cwd="x" * 1500,
                exit_code=True,
                terminal_reason="finished",
            )
        )
        is True
    )
    await asyncio.sleep(0)
    first, second = recorder
    assert first["cwd"] == "/repo"
    assert first["exitCode"] == 2
    assert first["outputComplete"] is False, "False 必须外发(缺省 ≠ 未观测)"
    assert first["terminalReason"] == "completed"
    assert len(second["cwd"]) == tll._MAX_CWD
    assert "exitCode" not in second, "bool 是 int 子类,不得冒充退出码"
    assert "terminalReason" not in second, "越界词汇不得折叠成邻近档"


@pytest.mark.asyncio
async def test_j3_signed_int32_exit_code_only(recorder: list[dict[str, Any]]) -> None:
    """J3 exitCode 是 int32 列:越界值不带(整行 400 比丢一列更糟)。"""
    await asyncio.sleep(0)
    assert tll.record_tool_invocation(**_good(exit_code=2_147_483_648)) is True
    assert tll.record_tool_invocation(**_good(invocation_id=str(uuid4()), exit_code=-2)) is True
    await asyncio.sleep(0)
    assert "exitCode" not in recorder[0]
    assert recorder[1]["exitCode"] == -2


@pytest.mark.parametrize(
    ("error_type", "hint", "error", "want"),
    [
        ("user_rejected", None, "用户拒绝", "rejected_by_user"),
        (None, ("rejected_by_user", ""), None, "rejected_by_user"),
        ("approval_timeout", None, "审批超时", "approval_timeout"),
        ("permission_denied", None, "plan 拦截", "blocked"),
        (None, ("security_blocked", ""), None, "blocked"),
        ("timeout", None, "执行超时", "timeout"),
        ("cancelled", None, "已取消", "cancelled"),
        ("boom", None, "炸了", "error"),
        (None, None, None, "completed"),
    ],
)
def test_k_terminal_reason_mapping(
    error_type: str | None, hint: tuple[str, str] | None, error: str | None, want: str
) -> None:
    """K 终态映射只读既有事实(error_type/hint/error),不新造判定。"""
    tr = ToolResult(
        tool_call_id="c1", name="echo_tool", result=None, error=error, error_type=error_type
    )
    assert alv2._ledger_terminal_reason(tr, hint) == want


def test_l_execution_facts_prefer_result_then_args() -> None:
    """L cwd 优先结果回报、其次入参;exitCode 只从结果取;bool 不算退出码。"""
    tc = ToolCall(id="c1", name="run_command", args={"cwd": "/from-args"})
    tr = ToolResult(
        tool_call_id="c1",
        name="run_command",
        result={"cwd": " /from-result ", "exit_code": 3},
    )
    cwd, exit_code, output_complete, reason = alv2._ledger_execution_facts(tc, tr, None)
    assert cwd == "/from-result"
    assert exit_code == 3
    assert output_complete is True
    assert reason == "completed"

    tc2 = ToolCall(id="c2", name="run_command", args={"cwd": "/from-args"})
    tr2 = ToolResult(tool_call_id="c2", name="run_command", result={"exitCode": True})
    cwd2, exit_code2, _, _ = alv2._ledger_execution_facts(tc2, tr2, None)
    assert cwd2 == "/from-args"
    assert exit_code2 is None


def test_l2_output_complete_false_when_artifact_attached() -> None:
    """L2 输出落盘分页 ⇒ outputComplete=False(上下文没拿到完整输出)。"""
    tc = ToolCall(id="c1", name="run_command", args={})
    tr = ToolResult(
        tool_call_id="c1",
        name="run_command",
        result={"ok": True},
        output_artifact={"artifactId": "a" * 32},
    )
    _, _, output_complete, reason = alv2._ledger_execution_facts(tc, tr, None)
    assert output_complete is False
    assert reason == "completed"


@pytest.mark.asyncio
async def test_j_invocation_id_is_deterministic_per_attempt(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """J 确定性幂等键:同 session + 同 tool_call + 同 attempt 跨进程同编号。

    随机 uuid4 让"服务端按 invocationId 去重"形同虚设;续跑重试必须是
    attempt_seq+1,不能每次换一个随机编号。
    """
    calls = _capture_dispatch(monkeypatch)
    tc = ToolCall(id="c1", name="echo_tool", args={"q": "hi"})
    tr = ToolResult(tool_call_id="c1", name="echo_tool", result={"ok": True})

    loop = _make_loop(USER)
    loop._session_id = "sess-det"
    loop._note_tool_attempt(tc.id)
    loop._maybe_record_step(tc, tr)
    loop._note_tool_attempt(tc.id)
    loop._maybe_record_step(tc, tr)
    loop._note_tool_attempt(tc.id)
    loop._maybe_record_step(tc, tr)

    # 另一个进程里的同一次执行(同 session/tool_call/attempt)必须得到同一个键
    other = _make_loop(USER)
    other._session_id = "sess-det"
    other._note_tool_attempt(tc.id)
    other._maybe_record_step(tc, tr)

    ids = [c["invocation_id"] for c in calls]
    assert ids[:3] == [
        "agent:sess-det:c1:1",
        "agent:sess-det:c1:2",
        "agent:sess-det:c1:3",
    ]
    assert ids[3] == ids[0]
