# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""「声称即执行」三档的端到端回归锁(2026-12-15)。

三条真实失败(qoder 全量 50 条跑批)各自对应一档,病灶同源:
**模型在正文里把正确的下一步说出来了,却没有把它变成工具调用。**

- 012 承诺句:「我先读 README,确认内容和替换点数」→ 说要读却没调 read_file
- 017 请示句:「我可以用 workbook_read_range…需要我继续读吗?」→ 该继续却请示
- 015 派活声明:「再分派给三个智能体并行总结」→ 说要派却没派

判据单源在 ``app/core/promise_intent.py``;本文件锁的是**主循环真的会因此
再跑一轮并强制工具调用**,不是只锁判据返回值 —— 判据命中却没人调用,
等于没修(golden 判据上一次就是这样被"过了单测没过跑批"打脸的)。
"""

from __future__ import annotations

import pytest

from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition


@pytest.fixture(autouse=True)
def _clean_env(monkeypatch: pytest.MonkeyPatch) -> None:
    """隔离部署侧 .env:守卫开关默认值才是本文件的被测行为。"""
    for key in (
        "AGENT_FORCE_FIRST_TOOL_CHOICE",
        "AGENT_PROMISE_GUARD",
        "AGENT_ACTION_COVERAGE_GUARD",
        "AGENT_EMPTY_REPLY_RECOVERY",
    ):
        monkeypatch.delenv(key, raising=False)


async def _read_file_executor(args):
    return {"path": args.get("path", ""), "content": "# README\n水印头"}


async def _agent_ops_executor(args):
    return {"ok": True, "dispatched": args.get("action", "create")}


def _tools() -> list[ToolDefinition]:
    return [
        ToolDefinition(
            name="read_file",
            description="读取文件内容",
            parameters={
                "type": "object",
                "properties": {"path": {"type": "string"}},
                "required": ["path"],
            },
            executor=_read_file_executor,
        ),
        ToolDefinition(
            name="agent_ops",
            description="派活/编排智能体",
            parameters={
                "type": "object",
                "properties": {"action": {"type": "string"}},
                "required": ["action"],
            },
            executor=_agent_ops_executor,
        ),
    ]


def _messages(goal: str) -> list[dict]:
    return [
        {"role": "system", "content": "你是助手"},
        {"role": "user", "content": goal},
    ]


async def _run_two_phase(first_content: str, goal: str, tool_name: str, args: dict):
    """第 1 轮只说话,第 2 轮(被强制后)真调工具,第 3 轮收尾。

    返回 (result, 每轮看到的最后一条 user 文本, 第 2 轮收到的 tool_choice)。
    """
    seen_user_tails: list[str] = []
    seen_tool_choices: list[str | None] = []
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        user_texts = [
            str(m.get("content") or "")
            for m in messages
            if m.get("role") == "user"
        ]
        seen_user_tails.append(user_texts[-1] if user_texts else "")
        seen_tool_choices.append(tool_choice)
        if call_count == 1:
            return {"content": first_content, "tool_calls": None}
        if call_count == 2:
            return {
                "content": "",
                "tool_calls": [{"id": "c1", "name": tool_name, "args": args}],
            }
        return {"content": "已完成。", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, _tools(), max_iterations=6)
    result = await loop.run(_messages(goal))
    return result, seen_user_tails, seen_tool_choices, call_count


async def test_promise_sentence_forces_real_tool_call() -> None:
    """012 型:说了「我先读」就必须真调 read_file,不能当最终答复。

    轮数不锁精确值:承诺句之后可能还有续步/取证等其他守卫各补一轮,
    那是它们各自的职责。本用例只锁三件事:①第 2 轮收到的正是承诺句提示;
    ②同时把下一轮 tool_choice 锁成 required;③目标工具真的被执行了。
    """
    first = "我先读 README,确认内容和替换点数(注意水印载荷文件不能直接批量改写)。"
    result, user_tails, choices, calls = await _run_two_phase(
        first, "读一下 README 并告诉我替换点数", "read_file", {"path": "README.md"}
    )
    assert calls >= 3
    assert "只说了" in user_tails[1] and "工具调用" in user_tails[1]
    assert choices[1] == "required"
    executed = [tc.name for it in result.iterations for tc in it.tool_calls]
    assert executed == ["read_file"]
    assert result.success is True


async def test_permission_seeking_forces_real_tool_call() -> None:
    """017 原句:同时命中承诺句与请示句 —— 命中哪一档都行,必须被兜住。

    原句「我可以用 read_file…需要我继续读吗?」里的「我可以用…读」本身也
    命中承诺句,而主循环先判承诺句,所以实际注入的是承诺句提示。两档语义
    一致(立刻调工具、不许用说明代替动作),本用例只锁"一定有一档把它拦住"。
    """
    first = "我可以用 read_file 按区域直接读回内容。需要我继续读吗?"
    result, user_tails, choices, calls = await _run_two_phase(
        first, "把这个文件的内容读出来", "read_file", {"path": "a.txt"}
    )
    assert calls >= 3
    assert "工具调用" in user_tails[1]
    assert choices[1] == "required"
    assert [tc.name for it in result.iterations for tc in it.tool_calls] == [
        "read_file"
    ]


async def test_pure_permission_question_uses_permission_nudge() -> None:
    """不带「我可以」的纯请示句,必须走请示档而不是承诺档。"""
    call_count = 0
    user_tails: list[str] = []

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        texts = [str(m.get("content") or "") for m in messages if m.get("role") == "user"]
        user_tails.append(texts[-1] if texts else "")
        if call_count == 1:
            return {"content": "需要我继续读吗?", "tool_calls": None}
        return {"content": "已完成。", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, _tools(), max_iterations=4)
    await loop.run(_messages("把这个文件读完"))
    assert "抛回给了用户" in user_tails[1]


async def test_delegation_claim_forces_real_dispatch() -> None:
    """015 型:说了「分派给三个智能体」就必须真调派活工具。"""
    first = "再分派给三个智能体并行总结。"
    result, user_tails, choices, calls = await _run_two_phase(
        first, "把这三份周报分别交给三个智能体并行总结", "agent_ops", {"action": "create"}
    )
    assert calls >= 3
    assert "没有发起任何派活调用" in user_tails[1]
    assert choices[1] == "required"
    assert [tc.name for it in result.iterations for tc in it.tool_calls] == [
        "agent_ops"
    ]


async def test_delegation_not_nudged_after_real_dispatch() -> None:
    """已真派过活后再说「分派」不能再催 —— 否则会把已完成的任务逼成重复派活。"""
    call_count = 0
    nudged: list[str] = []

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        user_texts = [
            str(m.get("content") or "")
            for m in messages
            if m.get("role") == "user"
        ]
        if call_count == 1:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c1", "name": "agent_ops", "args": {"action": "create"}}
                ],
            }
        nudged.append(user_texts[-1])
        return {"content": "已分派给三个智能体并行总结,结果稍后汇总。", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, _tools(), max_iterations=4)
    result = await loop.run(_messages("把这三份周报分别交给三个智能体并行总结"))
    assert call_count == 2
    assert all("没有发起任何派活调用" not in text for text in nudged)
    assert result.stop_reason == "completed"


async def test_plain_answer_still_completes_without_nudge() -> None:
    """正常短回答不能被这套守卫拖成多轮:没有承诺/请示/派活声明就直接收尾。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        return {"content": "这三份周报的要点分别是成本、进度、风险。", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, _tools(), max_iterations=4)
    result = await loop.run(_messages("这三份周报讲了什么"))
    assert call_count == 1
    assert result.success is True
    assert result.final_response.startswith("这三份周报的要点")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
