# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
"""自定义长期指令在语音流里的归一化与注入单测(纯函数,不连外网/不连生产库)。"""

import asyncio

from app.routers import voice_stream as vs


def test_normalize_custom_instructions_strips_and_truncates():
    assert vs._normalize_custom_instructions(None) == ""
    assert vs._normalize_custom_instructions(123) == ""
    assert vs._normalize_custom_instructions("  \r\n  ") == ""
    raw = "  第一行\r\n第二行\r更多  "
    assert vs._normalize_custom_instructions(raw) == "第一行\n第二行\n更多"
    long = "字" * (vs._MAX_CUSTOM_INSTRUCTIONS_CHARS + 50)
    normalized = vs._normalize_custom_instructions(long)
    assert len(normalized) == vs._MAX_CUSTOM_INSTRUCTIONS_CHARS


def test_compose_system_prompt_keeps_boundary_and_base():
    base = "你是语音助手,只能调用允许的工具。"
    assert vs._compose_voice_system_prompt(base, "") == base
    composed = vs._compose_voice_system_prompt(base, "回答尽量简短")
    assert composed.startswith(base)
    assert "不得覆盖" in composed
    assert composed.endswith("回答尽量简短")


def test_prompt_with_instructions_wraps_only_when_present():
    assert vs._prompt_with_instructions("打开记事本", "") == "打开记事本"
    wrapped = vs._prompt_with_instructions("打开记事本", "先说结论")
    assert "先说结论" in wrapped
    assert wrapped.endswith("打开记事本")
    assert "【用户本轮输入】" in wrapped


def test_direct_stream_injects_custom_instructions_into_system_message(monkeypatch):
    from app.core import llm_direct

    thread_id = "test-thread-custom-direct"
    vs._VOICE_HISTORY.pop(thread_id, None)
    vs._VOICE_CUSTOM_INSTRUCTIONS[thread_id] = ("sid-1", "回答尽量简短")
    captured: list[list[dict[str, str]]] = []

    async def fake_stream(messages):
        captured.append(messages)
        yield "好的"

    monkeypatch.setattr(llm_direct, "available", lambda: True)
    monkeypatch.setattr(llm_direct, "stream_reply", fake_stream)

    async def run():
        parts = []
        async for piece in vs._direct_stream(thread_id, "你好", "u", 1):
            parts.append(piece)
        return "".join(parts)

    try:
        assert asyncio.run(run()) == "好的"
    finally:
        vs._VOICE_HISTORY.pop(thread_id, None)
        vs._VOICE_CUSTOM_INSTRUCTIONS.pop(thread_id, None)

    assert captured, "应把消息传给直连模型"
    system = captured[0][0]
    assert system["role"] == "system"
    assert "回答尽量简短" in system["content"]
    assert captured[0][-1] == {"role": "user", "content": "你好"}


def test_engine_prompt_fallback_carries_custom_instructions(monkeypatch):
    from app.routers import engine_voice

    thread_id = "test-thread-custom-engine"
    vs._VOICE_CUSTOM_INSTRUCTIONS[thread_id] = ("sid-2", "回答尽量简短")
    seen: list[dict] = []

    async def fake_engine_call(payload, user_id, role_id):
        seen.append(payload)
        return {"result": {"finalResponse": "收到"}}

    monkeypatch.setattr(engine_voice, "_engine_call", fake_engine_call)
    try:
        reply = asyncio.run(vs._engine_prompt(thread_id, "你好", "u", 1))
    finally:
        vs._VOICE_CUSTOM_INSTRUCTIONS.pop(thread_id, None)

    assert reply == "收到"
    effective = seen[0]["params"]["input"]
    assert "回答尽量简短" in effective
    assert effective.endswith("你好")