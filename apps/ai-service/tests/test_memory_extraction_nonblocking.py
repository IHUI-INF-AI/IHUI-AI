# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""记忆提炼非阻塞 / 超时回归锁(2026-12-16)。

背景:AgentLoopV2 成功后同步 await _persist_memory_insights,内部用 settings.litellm_model
(nvidia/nemotron-3-ultra-550b-a55b,实测 404/长挂)额外调一次 LLM;上游长时间无响应时
把整个 /api/agents/execute 响应拖到 3~5 分钟(013 等 allow_no_call 用例超时即此因)。
本文件钉住:
1. 记忆提炼挂起不阻塞 run() 返回(改为 fire-and-forget);
2. save_insights_from_conversation 的 LLM 提炼受 MEMORY_EXTRACT_TIMEOUT_SECONDS 硬超时约束。
"""

from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, MagicMock

from app.services.agent_loop_v2 import AgentLoopV2


def _default_messages() -> list[dict[str, str]]:
    return [{"role": "user", "content": "帮我创建一个叫数据助手的新智能体"}]


async def test_persist_memory_insights_does_not_block_run(monkeypatch: object) -> None:
    import app.services.agent_loop_v2 as agent_loop_mod

    monkeypatch.setattr(  # type: ignore[attr-defined]
        "app.services.user_profile.user_profile_builder.build_system_prompt_snippet",
        lambda _uid: "",
    )
    # 隔离真实 Redis 的 hook_engine 连接超时,只验证记忆提炼不被 await
    monkeypatch.setattr(agent_loop_mod.hook_engine, "emit", AsyncMock(return_value=None))
    monkeypatch.setattr(agent_loop_mod.hook_engine, "publish_observation", MagicMock())
    started = asyncio.Event()
    release = asyncio.Event()

    async def hanging_insights(**_kwargs: object) -> dict[str, str]:
        started.set()
        await release.wait()
        return {"status": "ok"}

    mem_svc = MagicMock()
    mem_svc.load_context_for_conversation = AsyncMock(return_value="")
    mem_svc.save_insights_from_conversation = AsyncMock(side_effect=hanging_insights)

    async def ok_llm(messages: list[object], tools: list[object], **_kwargs: object) -> dict[str, object]:
        return {"content": "完成", "tool_calls": None}

    loop = AgentLoopV2(
        ok_llm,
        [],
        max_iterations=3,
        user_id="u-nonblock",
        enable_memory=True,
        memory_svc=mem_svc,
    )
    result = await asyncio.wait_for(loop.run(_default_messages()), timeout=3.0)
    assert result.success is True
    # fire-and-forget 任务应已启动但尚未完成
    await asyncio.sleep(0)
    assert started.is_set()
    assert mem_svc.save_insights_from_conversation.called
    # 放行并回收后台任务,避免测试结束挂起
    release.set()
    await asyncio.sleep(0)
    await asyncio.sleep(0)


async def test_memory_extraction_llm_call_has_hard_timeout(
    monkeypatch: object,
) -> None:
    import app.services.memory_service as memory_mod

    async def hanging_complete(*_args: object, **_kwargs: object) -> dict[str, str]:
        await asyncio.sleep(30)
        return {"content": "[]"}

    gw = MagicMock()
    gw.complete = AsyncMock(side_effect=hanging_complete)
    svc = memory_mod.MemoryService(gateway=gw)
    monkeypatch.setattr(  # type: ignore[attr-defined]
        type(svc), "_is_auto_memory_enabled", AsyncMock(return_value=True)
    )
    monkeypatch.setattr(  # type: ignore[attr-defined]
        memory_mod, "MEMORY_EXTRACT_TIMEOUT_SECONDS", 0.05
    )
    loop = asyncio.get_running_loop()
    t0 = loop.time()
    await svc.save_insights_from_conversation(
        "00000000-0000-4000-8000-00000000000a",
        [{"role": "user", "content": "我喜欢 Python"}],
    )
    elapsed = loop.time() - t0
    assert elapsed < 1.0, f"记忆提炼超时未生效,耗时 {elapsed:.2f}s"
    gw.complete.assert_awaited_once()
