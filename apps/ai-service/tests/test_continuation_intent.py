# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""续步守卫判据的钉子测试(2026-12-08)。

覆盖:三条成立条件各自的否决分支、四类排除(停止/礼貌/纯问答/第一人称自指)、
上限、以及"软查看词与主表是并集不复制"的单一真相源约束。
"""

from __future__ import annotations

import pytest

from app.core.continuation_intent import (
    MAX_CONTINUATION_NUDGES,
    ContinuationReason,
    classify_continuation,
    has_action_intent_loose,
    messages_have_prior_tool_activity,
)


def _verdict(text: str, *, prior: bool = True, nudged: int = 0):
    return classify_continuation(
        text,
        has_prior_tool_activity=prior,
        already_nudged=nudged,
        tools_hint="query_inventory、query_orders",
    )


@pytest.mark.parametrize(
    "text",
    [
        "再帮我查一下上个月的库存",
        "接着把剩下的订单也查了",
        "然后看看客户名单里有没有重复的",
        "另外核对一下这周的报销单",
    ],
)
def test_succession_with_action_and_history_hits(text: str) -> None:
    verdict = _verdict(text)
    assert verdict is not None
    assert verdict.reason == ContinuationReason.SUCCESSION
    assert verdict.evidence
    assert "调用" in verdict.nudge


@pytest.mark.parametrize(
    "text",
    [
        "把刚才那份报表里的欠费人数列一下",
        "这个客户还有多少欠款，确认一下",
        "剩下的也都发给他",
    ],
)
def test_reference_with_action_hits(text: str) -> None:
    verdict = _verdict(text)
    assert verdict is not None
    assert verdict.reason in {ContinuationReason.REFERENCE, ContinuationReason.SUCCESSION}


def test_without_prior_tool_activity_never_hits() -> None:
    """没有历史动作 ⇒ 归 evidence_gap 管，本层不越界。"""
    assert _verdict("再帮我查一下上个月的库存", prior=False) is None


@pytest.mark.parametrize(
    "text",
    [
        "不用了，先这样",
        "停止，别查了",
        "算了，取消吧",
    ],
)
def test_stop_words_veto(text: str) -> None:
    assert _verdict(text) is None


@pytest.mark.parametrize(
    "text",
    [
        "谢谢，刚才的报表很清楚",
        "好的，明白了",
        "辛苦了，没问题",
    ],
)
def test_polite_close_without_action_never_hits(text: str) -> None:
    assert _verdict(text) is None


@pytest.mark.parametrize(
    "text",
    [
        "这个是什么意思",
        "为什么会出现这种情况",
        "它和上一个有什么区别",
    ],
)
def test_pure_question_without_action_never_hits(text: str) -> None:
    assert _verdict(text) is None


def test_self_view_is_excluded() -> None:
    """第一人称自指是用户自己要看，不该逼助手再调一轮。"""
    assert _verdict("谢谢，我看看") is None
    assert _verdict("刚才那份我自己看一下") is None


def test_soft_view_word_hits_with_reference() -> None:
    """软查看词负责"有动作意图"，顺承/指代负责"续步信号"，两者缺一不命中。"""
    verdict = _verdict("再看看刚才那个表")
    assert verdict is not None
    assert verdict.reason == ContinuationReason.SUCCESSION
    assert "再" in verdict.evidence


def test_nudge_budget_is_enforced() -> None:
    assert _verdict("再查一下库存", nudged=0) is not None
    assert _verdict("再查一下库存", nudged=MAX_CONTINUATION_NUDGES) is None
    assert _verdict("再查一下库存", nudged=MAX_CONTINUATION_NUDGES + 1) is None


def test_empty_message_never_hits() -> None:
    assert classify_continuation(
        "   ", has_prior_tool_activity=True
    ) is None


def test_soft_view_table_does_not_duplicate_main_action_table() -> None:
    """主表已覆盖的动作动词不得再抄进软查看表(否则两表必然漂移)。"""
    from app.core import continuation_intent as module

    for word in ("查", "读", "写", "导出", "发送", "更新", "删除"):
        assert module._SOFT_VIEW_RE.search(word) is None
        assert has_action_intent_loose(word) is True


@pytest.mark.parametrize(
    "messages, expected",
    [
        ([], False),
        ([{"role": "user", "content": "hi"}], False),
        ([{"role": "tool", "content": "{}"}], True),
        ([{"role": "assistant", "content": "", "tool_calls": [{"id": "1"}]}], True),
        ([{"role": "user", "content": [{"type": "tool_result", "content": "x"}]}], True),
        ("not-a-list", False),
        ([None, 42, "x"], False),
    ],
)
def test_messages_have_prior_tool_activity(messages, expected: bool) -> None:
    assert messages_have_prior_tool_activity(messages) is expected


def test_wired_into_agent_loop_v2() -> None:
    """接线钉子:判据必须真被主循环调用,不能"造好没装车"。"""
    from app.services.agent_loop_v2 import AgentLoopV2

    loop = object.__new__(AgentLoopV2)
    loop._continuation_nudges = 0
    loop.max_iterations = 10
    loop._run_goal = "再帮我查一下上个月的库存"

    nudge = loop._maybe_continuation_nudge(
        1,
        [{"role": "tool", "content": "{}"}],
        [{"function": {"name": "query_inventory"}}],
    )
    assert nudge is not None
    assert "调用" in nudge


def test_wired_budget_and_env_switch(monkeypatch) -> None:
    from app.services.agent_loop_v2 import AgentLoopV2

    loop = object.__new__(AgentLoopV2)
    loop.max_iterations = 10
    loop._run_goal = "再帮我查一下上个月的库存"

    loop._continuation_nudges = MAX_CONTINUATION_NUDGES
    assert loop._maybe_continuation_nudge(1, [{"role": "tool"}], []) is None

    loop._continuation_nudges = 0
    monkeypatch.setenv("AGENT_CONTINUATION_GUARD", "off")
    assert loop._maybe_continuation_nudge(1, [{"role": "tool"}], []) is None


@pytest.fixture(autouse=True)
def _strip_guidance_injections(monkeypatch):
    """端到端用例只量续步行为:关掉 run() 的入口指导语注入(与压缩用例同口径)。"""
    import app.services.agent_loop_v2 as _loop_mod

    for name in (
        "_inject_deliverable_guidance",
        "_inject_tool_self_service_guidance",
        "_inject_ptc_auto_nudge",
        "_inject_sandbox_policy_context",
        "_inject_context_fragments",
        "_inject_world_state_sections",
        "_inject_additional_context",
        "_inject_guardian_context",
        "_inject_session_prefix",
        "_inject_instructional_fragments",
        "_inject_workspace_instructions",
    ):
        monkeypatch.setattr(
            _loop_mod.AgentLoopV2, name, lambda self, messages: None, raising=False
        )


@pytest.mark.asyncio
async def test_cross_turn_continuation_nudges_end_to_end() -> None:
    """第一轮真调工具、第二轮纯文本收尾 → 守卫补两步后放行。"""
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    calls: list[dict] = []

    async def _executor(args):
        return {"ok": True, "month": args.get("month"), "sales": 120}

    tool = ToolDefinition(
        name="query_inventory",
        description="查询库存与销量",
        parameters={
            "type": "object",
            "properties": {"month": {"type": "string"}},
            "required": ["month"],
        },
        executor=_executor,
    )

    async def mock_llm(messages, tools, tool_choice=None):
        calls.append(
            {
                "messages": [dict(m) for m in messages],
                "tool_choice": tool_choice,
            }
        )
        if len(calls) == 1:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c1", "name": "query_inventory", "args": {"month": "2026-11"}}
                ],
            }
        return {"content": "上个月销量 120 件。", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [tool], max_iterations=6)
    result = await loop.run(
        [
            {"role": "system", "content": "你是库存助手"},
            {"role": "user", "content": "再帮我查一下上个月的销量"},
        ]
    )

    assert result.success is True
    # 1 次工具调用 + 2 次补步 + 1 次放行收尾
    assert len(calls) == 4

    first_nudge = calls[2]["messages"][-1]
    assert first_nudge["role"] == "user"
    assert "上一轮已有真实工具结果" in first_nudge["content"]
    assert calls[2]["tool_choice"] == "required"

    second_nudge = calls[3]["messages"][-1]
    assert "上一轮已有真实工具结果" in second_nudge["content"]
    assert calls[3]["tool_choice"] is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
