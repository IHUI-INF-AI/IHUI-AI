# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""任务交付契约单测（2026-12-11 立）。

判据：
1. 明确要求"发给/排日程/审批/导出"的目标能派生对应要求；
2. 问句（"怎么把…"）不派生要求，避免把咨询题当执行题；
3. 工具面里没有同类工具时要求被丢掉，不拿不存在的能力逼模型；
4. 已成功执行同类工具即满足；只做了前半段时能点名缺口；
5. 主链端到端：读完数据就文字收尾会被补一轮，补步后调用 send_message 才完成。
"""

from __future__ import annotations

import pytest

from app.services.task_contract import (
    build_contract_nudge,
    derive_requirements,
    missing_requirements,
    requirement_tool_names,
)

TOOLS = {"read_file", "send_message", "email_send", "schedule_task", "approve_request", "generate_report"}


def test_send_goal_derives_send_requirement() -> None:
    reqs = derive_requirements("把这份报告发给李总", TOOLS)
    assert [req.kind for req in reqs] == ["send"]
    assert "send_message" in reqs[0].tools
    assert "email_send" in reqs[0].tools


def test_question_goal_does_not_derive() -> None:
    assert derive_requirements("怎么把这份报告发给李总？", TOOLS) == ()
    assert derive_requirements("如何发送邮件给客户", TOOLS) == ()


def test_requirement_dropped_when_tool_absent() -> None:
    reqs = derive_requirements("把这份报告发给李总", {"read_file"})
    assert reqs == ()
    assert requirement_tool_names("send", {"read_file"}) == ()


def test_missing_until_same_family_succeeds() -> None:
    reqs = derive_requirements("把这份报告发给李总", TOOLS)
    missing = missing_requirements(reqs, {"read_file"})
    assert [req.kind for req in missing] == ["send"]
    assert missing_requirements(reqs, {"read_file", "email_send"}) == ()


def test_nudge_names_gap_and_tools() -> None:
    reqs = derive_requirements("把这份报告发给李总", TOOLS)
    missing = missing_requirements(reqs, {"read_file"})
    text = build_contract_nudge(missing, {"read_file"})
    assert text is not None
    assert "发送" in text
    assert "send_message" in text
    assert "read_file" in text


@pytest.mark.asyncio
async def test_loop_nudges_send_after_partial_work() -> None:
    """读完数据就收尾 → 补步提示 → 调 send_message → 完成。"""
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    calls = {"llm": 0, "send": 0}

    async def read_data(args):
        return {"ok": True, "content": "报告正文"}

    async def send_message(args):
        calls["send"] += 1
        return {"ok": True, "sent_to": args.get("to"), "content": args.get("content")}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        if calls["llm"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c1", "name": "read_data", "args": {"path": "report.md"}}
                ],
            }
        if calls["llm"] == 2:
            return {"content": "报告已经整理好了。"}
        if calls["llm"] == 3:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c2",
                        "name": "send_message",
                        "args": {"to": "李总", "content": "报告正文"},
                    }
                ],
            }
        return {"content": "已发送给李总。"}

    tools = [
        ToolDefinition(
            name="read_data",
            description="读报告",
            parameters={
                "type": "object",
                "properties": {"path": {"type": "string"}},
                "required": ["path"],
                "additionalProperties": False,
            },
            executor=read_data,
        ),
        ToolDefinition(
            name="send_message",
            description="发消息",
            parameters={
                "type": "object",
                "properties": {
                    "to": {"type": "string"},
                    "content": {"type": "string"},
                },
                "required": ["to", "content"],
                "additionalProperties": False,
            },
            executor=send_message,
        ),
    ]
    loop = AgentLoopV2(mock_llm, tools, max_iterations=6)
    result = await loop.run([{"role": "user", "content": "把报告发给李总"}])

    assert result.success is True
    assert calls["send"] == 1, "交付契约必须把发送动作真正做掉"
    assert calls["llm"] >= 4, "文字收尾后必须补一轮，而不是直接 completed"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
