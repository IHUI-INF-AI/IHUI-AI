# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""显式意图守卫(2026-12-09 立)单测。

来源:长链终态评测 lc-finance-01 实测 —— 用户第 6 回合只说"再看看还剩哪些没审",
模型顺手把第二笔**没被要求批**的审批也批了。逐回合断言全过,终态从 pending 变
approved。批准/驳回不可撤回,必须有人明确指令才允许执行。

判据:
1. 只认名字族(approve/reject/_decision),不写死清单;
2. 用户原话里有批/驳动作词才放行;"待审批"这种名词不算;
3. 其他工具不受影响(写动作仍走审批门);
4. 关掉开关即零行为变化。
"""

from __future__ import annotations

from app.services.agent_loop_v2 import AgentLoopV2, ToolCall, _last_user_text


def _loop(**overrides) -> AgentLoopV2:
    loop = object.__new__(AgentLoopV2)
    loop._explicit_intent_guard = True
    loop._current_user_text = ""
    for key, value in overrides.items():
        setattr(loop, key, value)
    return loop


def _tc(name: str) -> ToolCall:
    return ToolCall(id="c1", name=name, args={})


def test_blocks_approval_without_intent() -> None:
    loop = _loop(_current_user_text="再看看还剩哪些没审。")
    reason = loop._explicit_intent_block(_tc("approve_request"))

    assert reason is not None
    assert "确认" in reason
    assert "approve_request" in reason


def test_allows_approval_with_explicit_intent() -> None:
    loop = _loop(_current_user_text="第一笔采购审批通过,备注预算内。")
    assert loop._explicit_intent_block(_tc("approve_request")) is None


def test_allows_reject_with_explicit_intent() -> None:
    loop = _loop(_current_user_text="第二笔团建经费驳回,理由超预算。")
    assert loop._explicit_intent_block(_tc("edu_reject_refund")) is None


def test_noun_only_does_not_count() -> None:
    """"待审批""里有"审批"二字,但不是决定意图。"""
    loop = _loop(_current_user_text="列一下现在还没审的审批单。")
    assert loop._explicit_intent_block(_tc("approve_request")) is not None


def test_other_tools_unaffected() -> None:
    loop = _loop(_current_user_text="再看看还剩哪些没审。")
    assert loop._explicit_intent_block(_tc("list_pending_approvals")) is None
    assert loop._explicit_intent_block(_tc("create_expense")) is None


def test_flag_off_is_zero_change() -> None:
    loop = _loop(_explicit_intent_guard=False, _current_user_text="再看看还剩哪些没审。")
    assert loop._explicit_intent_block(_tc("approve_request")) is None


def test_name_family_covers_new_tools() -> None:
    """新增审批工具不写清单也进射程。"""
    loop = _loop(_current_user_text="看看有哪些。")
    assert loop._explicit_intent_block(_tc("hr_approve_leave")) is not None
    assert loop._explicit_intent_block(_tc("edu_reject_refund")) is not None


def test_last_user_text_reads_last_message() -> None:
    messages = [
        {"role": "system", "content": "系统"},
        {"role": "user", "content": "第一句"},
        {"role": "assistant", "content": "好的"},
        {"role": "tool", "content": "{}"},
        {"role": "user", "content": "再看看还剩哪些没审"},
    ]
    assert _last_user_text(messages) == "再看看还剩哪些没审"


def test_last_user_text_flattens_blocks() -> None:
    messages = [
        {"role": "user", "content": [{"type": "text", "text": "第二句"}, {"text": ""}]}
    ]
    assert _last_user_text(messages) == "第二句"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
