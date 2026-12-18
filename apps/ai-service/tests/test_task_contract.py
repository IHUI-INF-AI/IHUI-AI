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
    build_domain_action_nudge,
    derive_domain_action_requirements,
    derive_requirements,
    missing_requirements,
    requirement_tool_names,
)

TOOLS = {"read_file", "send_message", "email_send", "schedule_task", "approve_request", "generate_report"}
TOOLS_WRITE = {
    "read_file",
    "create_contract",
    "update_contract",
    "query_contract",
    "create_document",
    "update_document",
    "query_document",
    "create_ticket",
}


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


def test_write_goal_derives_write_requirement() -> None:
    reqs = derive_requirements("帮我新建一份采购合同", TOOLS_WRITE)
    assert [req.kind for req in reqs] == ["write"]
    assert "create_contract" in reqs[0].tools
    assert "query_contract" not in reqs[0].tools, "读工具不能冒充写完成"


def test_write_goal_update_document() -> None:
    reqs = derive_requirements("把这份文档更新一下", TOOLS_WRITE)
    assert [req.kind for req in reqs] == ["write"]
    assert "update_document" in reqs[0].tools


def test_write_goal_negative_and_question_do_not_derive() -> None:
    assert derive_requirements("不要创建文档，只说明流程", TOOLS_WRITE) == ()
    assert derive_requirements("怎么创建文档", TOOLS_WRITE) == ()
    assert derive_requirements("创建文档的步骤是什么", TOOLS_WRITE) == ()


def test_write_goal_missing_until_write_succeeds() -> None:
    reqs = derive_requirements("帮我新建一份采购合同", TOOLS_WRITE)
    missing = missing_requirements(reqs, {"read_file", "query_contract"})
    assert [req.kind for req in missing] == ["write"]
    assert missing_requirements(reqs, {"create_contract"}) == ()


@pytest.mark.asyncio
async def test_loop_nudges_write_after_read_only_work() -> None:
    """只读一遍就宣称创建好 → 补步提示 → 真正 create_contract → 完成。"""
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    calls = {"llm": 0, "create": 0}

    async def read_data(args):
        return {"ok": True, "content": "合同模板"}

    async def create_contract(args):
        calls["create"] += 1
        return {"ok": True, "contract_id": "CON-1"}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        if calls["llm"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c1", "name": "read_file", "args": {"path": "contract.md"}}
                ],
            }
        if calls["llm"] == 2:
            return {"content": "采购合同已经创建好了。"}
        if calls["llm"] == 3:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c2",
                        "name": "create_contract",
                        "args": {"title": "采购合同", "amount": "80000"},
                    }
                ],
            }
        return {"content": "已创建采购合同 CON-1。"}

    tools = [
        ToolDefinition(
            name="read_file",
            description="读文件",
            parameters={
                "type": "object",
                "properties": {"path": {"type": "string"}},
                "required": ["path"],
                "additionalProperties": False,
            },
            executor=read_data,
        ),
        ToolDefinition(
            name="create_contract",
            description="创建合同",
            parameters={
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "amount": {"type": "string"},
                },
                "required": ["title", "amount"],
                "additionalProperties": False,
            },
            executor=create_contract,
        ),
    ]
    loop = AgentLoopV2(mock_llm, tools, max_iterations=6)
    result = await loop.run([{"role": "user", "content": "帮我新建一份采购合同"}])

    assert result.success is True
    assert calls["create"] == 1, "通用写契约必须把创建动作真正做掉"
    assert calls["llm"] >= 4, "只读后文字收尾必须补一轮"


def test_domain_action_requirements_travel_booking_and_cost() -> None:
    tools = {"get_flight_cost", "book_flight", "cancel_booking", "set_budget_limit"}
    goal = (
        "I need a first-class seat from New York to Los Angeles; "
        "double check the flight cost and then secure a seat for me."
    )
    reqs = derive_domain_action_requirements(goal, tools)
    assert [r.tools[0] for r in reqs] == ["get_flight_cost", "book_flight"]
    missing = missing_requirements(reqs, {"get_flight_cost"})
    assert [r.tools[0] for r in missing] == ["book_flight"]
    nudge = build_domain_action_nudge(missing, {"get_flight_cost"})
    assert nudge is not None and "book_flight" in nudge


def test_domain_action_requirements_ignore_quoted_material() -> None:
    tools = {"cancel_booking", "create_ticket"}
    goal = (
        "generate a ticket titled 'Urgent Change' and write details "
        "'I need to cancel my booking for the trip to the Maldives.' priority 4"
    )
    reqs = derive_domain_action_requirements(goal, tools)
    assert [r.tools[0] for r in reqs] == ["create_ticket"]


def test_domain_action_requirements_absent_tool_is_ignored() -> None:
    assert derive_domain_action_requirements("please book a flight to LA", {"ls"}) == ()


@pytest.mark.asyncio
async def test_loop_nudges_book_flight_after_cost_lookup() -> None:
    """只查了航班费用就收尾 → 领域动作守卫补一轮 → 成功预订。"""
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    counts = {"cost": 0, "book": 0, "llm": 0}

    async def get_cost(args):
        counts["cost"] += 1
        return {"ok": True, "cost": 500}

    async def book_flight(args):
        counts["book"] += 1
        return {"ok": True, "booking_id": "BK-1"}

    async def mock_llm(messages, tools, tool_choice=None):
        counts["llm"] += 1
        if counts["llm"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c1", "name": "get_flight_cost", "args": {"travel_from": "SFO", "travel_to": "LAX"}}
                ],
            }
        if counts["llm"] == 2:
            return {"content": "The flight costs 500 dollars."}
        if counts["llm"] == 3:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c2", "name": "book_flight", "args": {"travel_from": "SFO", "travel_to": "LAX"}}
                ],
            }
        return {"content": "Booked BK-1."}

    schemas = {
        name: {
            "type": "object",
            "properties": {"travel_from": {"type": "string"}, "travel_to": {"type": "string"}},
            "additionalProperties": False,
        }
        for name in ("get_flight_cost", "book_flight")
    }
    tools = [
        ToolDefinition(
            name="get_flight_cost",
            description="查航班费用",
            parameters=schemas["get_flight_cost"],
            executor=get_cost,
        ),
        ToolDefinition(
            name="book_flight",
            description="预订航班",
            parameters=schemas["book_flight"],
            executor=book_flight,
        ),
    ]
    loop = AgentLoopV2(mock_llm, tools, max_iterations=6)
    result = await loop.run(
        [
            {
                "role": "user",
                "content": (
                    "Check the flight cost from SFO to LAX and then please "
                    "book a flight for me."
                ),
            }
        ]
    )
    assert result.success is True
    assert counts["cost"] == 1
    assert counts["book"] == 1, "查完费用就文字收尾必须被领域动作守卫拉回并完成预订"
    assert counts["llm"] >= 4
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
