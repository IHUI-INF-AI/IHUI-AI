"""后置学习闭环总开关回归：评测态关闭记忆/图谱/自进化/meta 自评，生产默认不变。"""

from __future__ import annotations

import asyncio

from app.services.agent_loop_v2 import AgentLoopV2
from app.services.meta_learner import meta_learner


def test_post_run_learning_env_off_is_honored(monkeypatch) -> None:
    monkeypatch.setenv("AGENT_POST_RUN_LEARNING_ENABLED", "false")

    async def llm(messages, tools, tool_choice=None):
        return {"content": "ok", "tool_calls": None}

    loop = AgentLoopV2(llm, [], approval_enabled=False, enable_checkpoint=False)
    assert loop._enable_post_run_learning is False


async def test_post_run_learning_disabled_skips_all_closures(monkeypatch) -> None:
    closure_calls: list[str] = []
    meta_calls: list[str] = []

    async def fake_eval(*args, **kwargs):
        meta_calls.append("meta")

    monkeypatch.setattr(meta_learner, "evaluate_and_record", fake_eval)

    async def llm(messages, tools, tool_choice=None):
        return {"content": "done", "tool_calls": None}

    loop = AgentLoopV2(
        llm,
        [],
        approval_enabled=False,
        enable_checkpoint=False,
        enable_memory=True,
        user_id="u-test",
        enable_post_run_learning=False,
    )
    loop._persist_memory_insights = lambda messages: closure_calls.append("memory")  # type: ignore[method-assign]
    loop._fire_post_success_closures = lambda messages: closure_calls.append("success")  # type: ignore[method-assign]

    result = await loop.run([{"role": "user", "content": "hi"}])
    await asyncio.sleep(0)
    assert result.success is True
    assert closure_calls == []
    assert meta_calls == []
