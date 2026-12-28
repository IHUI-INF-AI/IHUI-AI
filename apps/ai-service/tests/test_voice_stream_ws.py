# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""WS 实时语音流式会话的协议级测试(不跑真模型 / 不触网 / 不做真合成)。

覆盖:
    · 未鉴权:握手直接 1008 关闭
    · 主链路:ready(带 policy)→ start(started)→ 音频帧(逐帧审计落账)→ commit →
      stt → segment_start/二进制/segment_end(逐段)→ final → turn_end(含 firstAudioMs)
      (真流式之后 segment 与 final 的先后不固定,final 只需早于 turn_end)
    · 打断:turn 在飞时 interrupt → 收 interrupted,turn 被取消
    · 协议错误:未知文本帧类型回 error 而不是断连
    · 心跳:任意阶段收到 ping 都立即回 pong,不开启对话回合、不改会话状态

刻意不测什么:不测 whisper 转写质量、不测 edge-tts 音质、不测真实引擎回复内容
——那三件属于集成测试,本文件只钉「协议与时序」。
"""

from __future__ import annotations

import asyncio
import json
import threading
import time

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.routers import voice_stream

_CANNED_REPLY = "你好,我是小汇。今天想聊点什么?"


def _make_app() -> FastAPI:
    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    return app


@pytest.fixture()
def client(monkeypatch):
    # 鉴权:任何 token 都当成已登录用户(真实验签在 jwt_auth,不在本文件射程)
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": "u1", "roleId": 1})

    async def _fake_stt(_wav: bytes, _language):
        return "你好"

    async def _fake_engine(_thread_id: str, _text: str, _user_id: str, _role_id: int) -> str:
        return "你好,我是小汇。今天想聊点什么?"

    async def _fake_direct(thread_id: str, text: str, user_id: str, role_id: int):
        """默认直连:整段吐一次。测试不触网 —— 本机 .env 里配了真凭据,
        不拦住的话 _direct_stream 会真的打 8812 网关。"""
        yield _CANNED_REPLY

    async def _fake_tts(_text: str, _voice: str) -> bytes:
        return b"ID3-fake-mp3"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_test"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_engine_prompt", _fake_engine)
    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_stream, "_tts", _fake_tts)
    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    voice_stream._VOICE_PENDING_TURNS.clear()
    # 用上下文形式让同一测试内的多条 WS 共用同一事件循环,断线后脱离的旧回合才能继续跑。
    with TestClient(_make_app()) as test_client:
        yield test_client
    voice_stream._VOICE_PENDING_TURNS.clear()


def test_requires_auth(monkeypatch):
    """无 token:握手被拒(1008),不进入会话循环。"""
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: None)
    client = TestClient(_make_app())
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/voice/stream") as ws:
            ws.receive_json()


def test_start_custom_instructions_bound_and_cleared_on_close(client):
    """start 帧里的长期指令归一到当前会话;会话收尾时只清自己写的那份。"""
    thread_id = "th_test"
    voice_stream._VOICE_CUSTOM_INSTRUCTIONS.pop(thread_id, None)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()
        ws.send_json({"type": "start", "customInstructions": " 回答尽量简短 \r\n"})
        started = ws.receive_json()
        assert started == {"type": "started", "threadId": thread_id}
        entry = voice_stream._VOICE_CUSTOM_INSTRUCTIONS.get(thread_id)
        assert entry is not None
        assert entry[1] == "回答尽量简短"
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"
    assert thread_id not in voice_stream._VOICE_CUSTOM_INSTRUCTIONS



def test_start_model_speed_bound_and_cleared_on_close(client):
    """start 帧的 modelSpeed 绑定到当前会话;选 default 或会话收尾会清掉。"""
    thread_id = "th_test"
    voice_stream._VOICE_MODEL_SPEED.pop(thread_id, None)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "modelSpeed": "fastest"})
        assert ws.receive_json() == {"type": "started", "threadId": thread_id}
        entry = voice_stream._VOICE_MODEL_SPEED.get(thread_id)
        assert entry is not None and entry[1] == "fastest"
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"
    assert thread_id not in voice_stream._VOICE_MODEL_SPEED

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()
        ws.send_json({"type": "start", "modelSpeed": "fastest"})
        ws.receive_json()
        assert voice_stream._voice_model_speed(thread_id) == "fastest"
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()
        ws.send_json({"type": "start", "modelSpeed": "default"})
        ws.receive_json()
        assert thread_id not in voice_stream._VOICE_MODEL_SPEED
        ws.send_json({"type": "close"})
        ws.receive_json()


def test_model_speed_normalization():
    assert voice_stream._normalize_model_speed("fastest") == "fastest"
    assert voice_stream._normalize_model_speed(" 最快 ") == "fastest"
    assert voice_stream._normalize_model_speed("default") == "default"
    assert voice_stream._normalize_model_speed("pro500") == "default"
    assert voice_stream._normalize_model_speed(None) == "default"


def test_fastest_model_speed_uses_fast_model_for_direct_stream(monkeypatch):
    """最快档:直连可用性检查与 stream_reply 都吃快档模型;默认档沿用旧无参调用。"""
    from app.core import llm_direct
    from app.services import master_model_tier

    seen: dict[str, object] = {}
    monkeypatch.setattr(
        master_model_tier, "resolve_master_model", lambda tier: f"fast/{tier}-model"
    )

    def _fake_available(*args):
        seen["available_args"] = args
        return True

    monkeypatch.setattr(llm_direct, "available", _fake_available)

    async def _fake_stream(messages, **kwargs):
        seen["stream_kwargs"] = kwargs
        yield "快档回答"

    monkeypatch.setattr(llm_direct, "stream_reply", _fake_stream)
    thread_id = "th_fast_direct"
    voice_stream._VOICE_HISTORY.pop(thread_id, None)
    voice_stream._VOICE_MODEL_SPEED[thread_id] = ("vsl_1", "fastest")
    try:
        async def _collect():
            parts = []
            async for piece in voice_stream._direct_stream(
                thread_id, "你好", "u1", 1
            ):
                parts.append(piece)
            return "".join(parts)

        reply = asyncio.run(_collect())
        assert reply == "快档回答"
        assert seen["available_args"] == ("fast/fast-model",)
        assert seen["stream_kwargs"] == {"model": "fast/fast-model"}

        seen.clear()
        voice_stream._VOICE_MODEL_SPEED[thread_id] = ("vsl_1", "default")
        voice_stream._VOICE_HISTORY.pop(thread_id, None)
        reply = asyncio.run(_collect())
        assert reply == "快档回答"
        assert seen["available_args"] == ()
        assert seen["stream_kwargs"] == {}
    finally:
        voice_stream._VOICE_MODEL_SPEED.pop(thread_id, None)
        voice_stream._VOICE_HISTORY.pop(thread_id, None)


def test_direct_stream_switches_to_fallback_when_primary_raises(monkeypatch):
    """主模型失败且尚未吐字时,立刻切到下一候选,不回落长链路引擎。"""
    from app.core import llm_direct

    seen_models: list[str] = []
    monkeypatch.setattr(
        voice_stream,
        "_voice_direct_chain",
        lambda _turn: ("primary/model", ["fallback/model"]),
    )
    monkeypatch.setattr(llm_direct, "available", lambda *args: True)

    async def _fake_stream(messages, **kwargs):
        model = kwargs.get("model")
        seen_models.append(str(model))
        if model == "primary/model":
            raise RuntimeError("上游 504")
        yield "备选可用"

    monkeypatch.setattr(llm_direct, "stream_reply", _fake_stream)
    thread_id = "th_fallback"
    voice_stream._VOICE_HISTORY.pop(thread_id, None)
    try:
        async def _collect() -> str:
            parts = []
            async for piece in voice_stream._direct_stream(thread_id, "你好", "u1", 1):
                parts.append(piece)
            return "".join(parts)

        assert asyncio.run(_collect()) == "备选可用"
        assert seen_models == ["primary/model", "fallback/model"]
    finally:
        voice_stream._VOICE_HISTORY.pop(thread_id, None)


def test_direct_stream_first_token_timeout_switches_to_fast_fallback(monkeypatch):
    """主模型首字迟迟不来时按首字超时切备选,不让用户等完整 read 超时。"""
    from app.core import llm_direct

    monkeypatch.setattr(
        voice_stream,
        "_voice_direct_chain",
        lambda _turn: ("slow/model", ["fast/model"]),
    )
    monkeypatch.setattr(voice_stream, "_voice_direct_timing", lambda: (0.05, 0.1, 0.4))
    monkeypatch.setattr(llm_direct, "available", lambda *args: True)

    async def _fake_stream(messages, **kwargs):
        if kwargs.get("model") == "slow/model":
            await asyncio.sleep(1.0)
            yield "慢回答"
            return
        yield "快回答"

    monkeypatch.setattr(llm_direct, "stream_reply", _fake_stream)
    thread_id = "th_first_timeout"
    voice_stream._VOICE_HISTORY.pop(thread_id, None)
    try:
        async def _collect() -> str:
            parts = []
            async for piece in voice_stream._direct_stream(thread_id, "你好", "u1", 1):
                parts.append(piece)
            return "".join(parts)

        started = time.monotonic()
        reply = asyncio.run(_collect())
        elapsed = time.monotonic() - started
        assert reply == "快回答"
        assert elapsed < 0.9
    finally:
        voice_stream._VOICE_HISTORY.pop(thread_id, None)


def test_direct_stream_stalled_mid_reply_continues_with_next_model(monkeypatch):
    """首字后流式停顿不再干等,用后续候选接着已说内容续写并去掉重叠前缀。"""
    from app.core import llm_direct

    monkeypatch.setattr(
        voice_stream,
        "_voice_direct_chain",
        lambda _turn: ("stall/model", ["continue/model"]),
    )
    monkeypatch.setattr(voice_stream, "_voice_direct_timing", lambda: (0.5, 0.05, 1.5))
    monkeypatch.setattr(llm_direct, "available", lambda *args: True)

    seen: list[tuple[str, list[dict[str, str]]]] = []

    async def _fake_stream(messages, **kwargs):
        model = kwargs.get("model")
        seen.append((str(model), list(messages)))
        if model == "stall/model":
            yield "春天来了，花开了。"
            await asyncio.sleep(0.25)
            return
        yield "花开了。"
        yield "小草绿了。"

    monkeypatch.setattr(llm_direct, "stream_reply", _fake_stream)
    thread_id = "th_stall_continue"
    voice_stream._VOICE_HISTORY.pop(thread_id, None)
    try:
        async def _collect() -> tuple[str, float]:
            started = time.monotonic()
            parts = []
            async for piece in voice_stream._direct_stream(thread_id, "你好", "u1", 1):
                parts.append(piece)
            return "".join(parts), time.monotonic() - started

        reply, elapsed = asyncio.run(_collect())
        assert reply == "春天来了，花开了。小草绿了。"
        assert [m for m, _ in seen] == ["stall/model", "continue/model"]
        continuation_messages = seen[1][1]
        assert continuation_messages[-2] == {
            "role": "assistant",
            "content": "春天来了，花开了。",
        }
        assert "继续说完" in continuation_messages[-1]["content"]
        assert elapsed < 0.5
        history = voice_stream._VOICE_HISTORY[thread_id]
        assert history[-1]["content"] == "春天来了，花开了。小草绿了。"
    finally:
        voice_stream._VOICE_HISTORY.pop(thread_id, None)


def test_direct_stream_engine_fallback_times_out_with_audible_apology(monkeypatch):
    """所有直连候选都不可用时,引擎整段回落超时后返回可朗读的说明,不无限静默。"""
    from app.core import llm_direct
    from app.core.config import settings

    monkeypatch.setattr(voice_stream, "_voice_direct_chain", lambda _turn: ("bad/model", []))
    monkeypatch.setattr(llm_direct, "available", lambda *args: False)
    monkeypatch.setattr(settings, "voice_engine_fallback_timeout_seconds", 0.5)

    async def _slow_engine(thread_id, text, user_id, role_id, screen_context=""):
        await asyncio.sleep(2.0)
        return "永远不该等到"

    monkeypatch.setattr(voice_stream, "_voice_engine_prompt", _slow_engine)
    thread_id = "th_engine_timeout"
    voice_stream._VOICE_HISTORY.pop(thread_id, None)
    try:
        async def _collect() -> str:
            parts = []
            async for piece in voice_stream._direct_stream(thread_id, "你好", "u1", 1):
                parts.append(piece)
            return "".join(parts)

        started = time.monotonic()
        reply = asyncio.run(_collect())
        elapsed = time.monotonic() - started
        assert "抱歉" in reply and "慢" in reply
        assert elapsed < 1.2
    finally:
        voice_stream._VOICE_HISTORY.pop(thread_id, None)


def test_fastest_model_speed_sets_engine_tier(monkeypatch):
    """最快档回落引擎时共享上下文切到 fast,结束后恢复 auto;默认档不动。"""
    from app.services.master_model_tier import current_tier

    seen: list[str] = []

    async def _fake_engine_prompt(thread_id, text, user_id, role_id, screen_context=""):
        seen.append(current_tier())
        return "ok"

    monkeypatch.setattr(voice_stream, "_engine_prompt", _fake_engine_prompt)
    thread_id = "th_fast_engine"
    voice_stream._VOICE_MODEL_SPEED[thread_id] = ("vsl_2", "fastest")
    try:
        assert asyncio.run(
            voice_stream._voice_engine_prompt(thread_id, "你好", "u1", 1)
        ) == "ok"
        assert seen == ["fast"]
        assert current_tier() == "auto"

        voice_stream._VOICE_MODEL_SPEED[thread_id] = ("vsl_2", "default")
        assert asyncio.run(
            voice_stream._voice_engine_prompt(thread_id, "你好", "u1", 1)
        ) == "ok"
        assert seen == ["fast", "auto"]
    finally:
        voice_stream._VOICE_MODEL_SPEED.pop(thread_id, None)


def test_happy_path_commit_and_stream(client):
    """主链路:ready → started → 音频帧 → commit → stt/final/逐段音频/turn_end。"""
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ready = ws.receive_json()
        assert ready["type"] == "ready"
        # policy 数字单一源:必须来自 voice_barge_in,不能在这里另写一份
        assert ready["policy"]["policy"] == "silence_gap_only"
        assert ready["policy"]["minVoicedMs"] == 300
        assert ready["sampleRate"] == 16000
        assert ready["frameBytes"] == 3200

        ws.send_json({"type": "start", "ttsVoice": "zh-CN-XiaoxiaoNeural", "autoCommit": False})
        started = ws.receive_json()
        assert started == {"type": "started", "threadId": "th_test"}

        # 两帧非静音 PCM(0x7FFF 满幅),应逐帧通过审计并落账
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_json({"type": "commit"})

        stt = ws.receive_json()
        assert stt["type"] == "stt" and stt["text"] == "你好"

        # 真流式后的时序契约(2026-12-01 第二刀):段音频与 final 谁先到**不固定**
        # —— 生成与合成是两个协程并行,final 要等正文收完,音频只要第一句就能出。
        # 所以按类型收到 turn_end 为止,再断言**必须成立的三件**:
        #   ① 每段音频前有 segment_start、后有 segment_end,index 递增不重复;
        #   ② final 一定在 turn_end 之前,且文本是完整回复;
        #   ③ 至少有 2 段音频(分句流水,不合并成一整段一次性合成)。
        seen: list[dict] = []
        segments: list[int] = []
        audio_count = 0
        while True:
            # TestClient 的 receive() 回的是**服务端发出**的事件,其 type 恒为
            # "websocket.send";文本在 text、二进制在 bytes(没内容时缺键)。
            msg = ws.receive()
            assert msg.get("type") == "websocket.send", f"连接提前关闭: {msg}"
            if msg.get("text"):
                ev = json.loads(msg["text"])
                seen.append(ev)
                if ev["type"] == "segment_start":
                    segments.append(ev["index"])
                if ev["type"] == "turn_end":
                    break
            elif msg.get("bytes"):
                audio_count += 1
                assert msg["bytes"] == b"ID3-fake-mp3"

        finals = [e for e in seen if e["type"] == "final"]
        assert len(finals) == 1, f"final 应恰好一条,实际 {len(finals)}"
        assert "今天想聊点什么" in finals[0]["text"]
        assert seen[-1]["type"] == "turn_end", "turn_end 必须是最后一条"
        assert segments == sorted(segments) == list(range(len(segments))), (
            f"段序号必须从 0 递增不重复,实际 {segments}"
        )
        assert len(segments) >= 2, f"分句流水至少 2 段,实际 {len(segments)}"
        assert audio_count == len(segments), (
            f"每段音频一块,段数 {len(segments)} 与音频块数 {audio_count} 不等"
        )
        starts = [i for i, e in enumerate(seen) if e["type"] == "segment_start"]
        ends = [i for i, e in enumerate(seen) if e["type"] == "segment_end"]
        assert len(starts) == len(ends) == len(segments)
        for s, e in zip(starts, ends, strict=False):
            assert s < e, "segment_start 必须早于 segment_end"

        turn_end = seen[-1]
        metrics = turn_end["metrics"]
        assert isinstance(metrics["firstAudioMs"], (int, float))
        assert metrics["segments"] == len(segments)
        assert metrics["frames"] == 2  # 两帧音频都过了审计并落账


def test_text_turn_skips_stt_and_streams_reply(client, monkeypatch):
    """文字回合:跳过转写,文字直接进引擎,回复照常分句语音下发并收 turn_end。"""
    seen_texts: list[str] = []

    async def _boom_stt(*_args, **_kwargs):
        raise AssertionError("文字回合不应调用 STT")

    async def _capture_direct(thread_id: str, text: str, user_id: str, role_id: int):
        seen_texts.append(text)
        yield "收到文字，马上回复。"

    monkeypatch.setattr(voice_stream, "_stt", _boom_stt)
    monkeypatch.setattr(voice_stream, "_direct_stream", _capture_direct)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start"})
        ws.receive_json()  # started
        ws.send_json({"type": "text", "text": "  把这句话变成一轮对话  "})
        stt = ws.receive_json()
        assert stt["type"] == "stt"
        assert stt["text"] == "把这句话变成一轮对话"
        assert stt["sttMs"] < 100

        seen: list[dict] = []
        audio_count = 0
        while True:
            msg = ws.receive()
            assert msg.get("type") == "websocket.send", f"连接提前关闭: {msg}"
            if msg.get("text"):
                ev = json.loads(msg["text"])
                seen.append(ev)
                if ev["type"] == "turn_end":
                    break
            elif msg.get("bytes"):
                audio_count += 1
        assert seen[-1]["type"] == "turn_end"
        assert seen[-1]["metrics"]["sttMs"] < 100
        finals = [e for e in seen if e["type"] == "final"]
        assert len(finals) == 1 and "收到文字" in finals[0]["text"]
        assert audio_count >= 1
    assert seen_texts == ["把这句话变成一轮对话"]


def test_text_turn_interrupts_running_voice_turn(client, monkeypatch):
    """语音回合还在生成时改打字:旧回合被取消,发 interrupted(reason=text),再开新文字回合。"""

    async def _slow_then_fast(thread_id: str, text: str, user_id: str, role_id: int):
        if text == "改用打字打断":
            yield "好的，改用文字回复。"
            return
        await asyncio.sleep(5)
        yield "迟到的回复"

    monkeypatch.setattr(voice_stream, "_direct_stream", _slow_then_fast)

    def _recv_type(ws, wanted: set[str], limit: int = 30) -> dict:
        for _ in range(limit):
            msg = ws.receive()
            if not msg.get("text"):
                continue
            ev = json.loads(msg["text"])
            if ev["type"] in wanted:
                return ev
        raise AssertionError(f"未收到 {wanted}")

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start"})
        ws.receive_json()  # started
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_json({"type": "commit"})
        assert _recv_type(ws, {"stt"})["text"] == "你好"
        ws.send_json({"type": "text", "text": "改用打字打断"})
        interrupted = _recv_type(ws, {"interrupted"})
        assert interrupted["reason"] == "text"
        typed_stt = _recv_type(ws, {"stt"})
        assert typed_stt["text"] == "改用打字打断"
        final = _recv_type(ws, {"final"})
        assert "好的，改用文字回复" in final["text"]
        assert _recv_type(ws, {"turn_end"})["type"] == "turn_end"


def test_text_turn_rejects_before_start_and_invalid_text(client):
    """文字帧校验:未开始/空文字/超长都回 error(stage=text),连接保持存活。"""
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "text", "text": "还没开始"})
        early = ws.receive_json()
        assert early["type"] == "error" and early["stage"] == "text"

        ws.send_json({"type": "start"})
        ws.receive_json()  # started
        ws.send_json({"type": "text", "text": "   "})
        empty = ws.receive_json()
        assert empty["type"] == "error" and empty["stage"] == "text"
        ws.send_json({"type": "text", "text": "字" * (voice_stream._MAX_TEXT_TURN_CHARS + 1)})
        too_long = ws.receive_json()
        assert too_long["type"] == "error" and too_long["stage"] == "text"

        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"


def test_filler_audio_while_waiting(client, monkeypatch):
    """首字迟迟不来时先补一声"嗯":体感首响靠它,不是靠假装模型变快。

    判据不是"一定有 filler",而是"filler 只出现在等待期":
    这里把直连改成 3 秒后才吐,0.32 秒的第一声填充就必然先到。

    2026-12-03 改口径:填充音只出声、不出字幕(用户不需要看见"嗯,"这两个字),
    所以等待期收到的第一个帧是**二进制音频**,不是 segment_start;段序号仍从 0
    开始给真实回复,不被填充段挤位。
    """

    async def _slow_direct(thread_id: str, text: str, user_id: str, role_id: int):
        await asyncio.sleep(3)
        yield "迟到的回复,但用户早听到嗯了。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _slow_direct)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start"})
        ws.receive_json()  # started
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_json({"type": "commit"})
        assert ws.receive_json()["type"] == "stt"

        first = ws.receive()
        assert first.get("bytes") is not None, f"等待期第一个帧应是填充音频,实际 {first}"
        assert first["bytes"], "填充音频不能是空字节"

        # 真实回复随后照常出段,index 从 0 开始,不被填充音挤位
        seen_zero = False
        while True:
            msg = ws.receive()
            if msg.get("text"):
                ev = json.loads(msg["text"])
                if ev["type"] == "segment_start":
                    assert ev["index"] >= 0, f"真实段不得是负数: {ev}"
                    seen_zero = seen_zero or ev["index"] == 0
                if ev["type"] == "turn_end":
                    break
        assert seen_zero, "填充音之后真实段必须从 0 开始编号"


def test_no_filler_when_reply_is_fast(client, monkeypatch):
    """首字很快时不补"嗯":已经在听了,再插一声反而打断。"""

    async def _fast_direct(thread_id: str, text: str, user_id: str, role_id: int):
        yield "马上就有答案了。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _fast_direct)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start"})
        ws.receive_json()  # started
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_json({"type": "commit"})
        assert ws.receive_json()["type"] == "stt"
        while True:
            msg = ws.receive()
            if msg.get("text"):
                ev = json.loads(msg["text"])
                assert ev.get("index") != -1, f"快回复不该有填充段: {ev}"
                if ev["type"] == "turn_end":
                    break


def test_interrupt_cancels_turn(client, monkeypatch):
    """turn 在飞时 interrupt:连接不回错误、回 interrupted,turn 被取消。"""

    async def _slow_direct(thread_id: str, text: str, user_id: str, role_id: int):
        await asyncio.sleep(5)
        yield "迟到的回复"

    monkeypatch.setattr(voice_stream, "_direct_stream", _slow_direct)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start"})
        ws.receive_json()  # started
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_json({"type": "commit"})
        assert ws.receive_json()["type"] == "stt"
        ws.send_json({"type": "interrupt"})
        got = ws.receive_json()
        assert got["type"] == "interrupted" and got["reason"] == "interrupt"


def test_auto_commit_runs_second_voice_turn_without_manual_commit(client, monkeypatch):
    """自动断句的连续对话:首轮自然结束后,第二轮静音间隙仍能自动提交并发新回合。"""
    seen_texts: list[str] = []

    async def _stt_by_len(wav: bytes, _language):
        # 按有声音频帧数区分两句话:首轮 2 帧,第二轮 3 帧(尾部静音帧不计)。
        voiced_frames = wav.count(b"\xff\x7f") // 1600
        return "第一轮" if voiced_frames <= 2 else "第二轮"

    async def _capture_direct(thread_id: str, text: str, user_id: str, role_id: int):
        seen_texts.append(text)
        yield f"收到{text}。"

    monkeypatch.setattr(voice_stream, "_stt", _stt_by_len)
    monkeypatch.setattr(voice_stream, "_direct_stream", _capture_direct)
    monkeypatch.setattr(voice_stream, "_FILLER_DELAY_SECONDS", 30)
    monkeypatch.setattr(voice_stream, "_FILLER_SECOND_DELAY_SECONDS", 60)

    def _drain_turn(ws) -> list[dict]:
        seen: list[dict] = []
        while True:
            msg = ws.receive()
            assert msg.get("type") == "websocket.send", f"连接提前关闭: {msg}"
            if msg.get("text"):
                ev = json.loads(msg["text"])
                seen.append(ev)
                if ev["type"] == "turn_end":
                    return seen

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "autoCommit": True})
        ws.receive_json()  # started
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_bytes(b"\xff\x7f" * 1600)
        for _ in range(7):
            ws.send_bytes(b"\x00\x00" * 1600)
        first = _drain_turn(ws)
        assert [e["text"] for e in first if e["type"] == "stt"] == ["第一轮"]
        assert first[-1]["type"] == "turn_end"

        # 不发送任何手动 commit:第二轮也必须由静音自动断句开启。
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_bytes(b"\xff\x7f" * 1600)
        for _ in range(7):
            ws.send_bytes(b"\x00\x00" * 1600)
        second = _drain_turn(ws)
        assert [e["text"] for e in second if e["type"] == "stt"] == ["第二轮"]
        finals = [e["text"] for e in second if e["type"] == "final"]
        assert finals and "收到第二轮" in finals[-1]

    assert seen_texts == ["第一轮", "第二轮"]


def test_thinking_barge_in_cancels_reply_and_uses_new_speech(client, monkeypatch):
    """思考中(尚未出声)用户再次开口:取消旧回合,保留新发言并按静音断句开新回合。"""
    seen_texts: list[str] = []

    async def _stt_by_len(wav: bytes, _language):
        voiced_frames = wav.count(b"\xff\x7f") // 1600
        return "第一问" if voiced_frames <= 2 else "改口问题"

    async def _slow_or_fast(thread_id: str, text: str, user_id: str, role_id: int):
        seen_texts.append(text)
        if text == "第一问":
            await asyncio.sleep(10)
            yield "迟到的旧回复"
            return
        yield "好的，按你改口的来。"

    monkeypatch.setattr(voice_stream, "_stt", _stt_by_len)
    monkeypatch.setattr(voice_stream, "_direct_stream", _slow_or_fast)
    # 本用例要测「尚未出声」的思考阶段,把等待填充音推迟到测试窗口之外。
    monkeypatch.setattr(voice_stream, "_FILLER_DELAY_SECONDS", 30)
    monkeypatch.setattr(voice_stream, "_FILLER_SECOND_DELAY_SECONDS", 60)

    def _recv_type(ws, wanted: set[str], limit: int = 40) -> dict:
        for _ in range(limit):
            msg = ws.receive()
            if not msg.get("text"):
                continue
            ev = json.loads(msg["text"])
            if ev["type"] in wanted:
                return ev
        raise AssertionError(f"未收到 {wanted}")

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "autoCommit": True})
        ws.receive_json()  # started
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_bytes(b"\xff\x7f" * 1600)
        for _ in range(7):
            ws.send_bytes(b"\x00\x00" * 1600)
        assert _recv_type(ws, {"stt"})["text"] == "第一问"

        # 首轮还在等待模型(没有任何音频下发)时直接改口:连续 3 帧人声触发服务端打断。
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_bytes(b"\xff\x7f" * 1600)
        ws.send_bytes(b"\xff\x7f" * 1600)
        interrupted = _recv_type(ws, {"interrupted"})
        assert interrupted["reason"] == "barge_in"
        for _ in range(7):
            ws.send_bytes(b"\x00\x00" * 1600)
        stt = _recv_type(ws, {"stt"})
        assert stt["text"] == "改口问题"
        final = _recv_type(ws, {"final"})
        assert "按你改口的来" in final["text"]
        assert _recv_type(ws, {"turn_end"})["type"] == "turn_end"

    assert seen_texts == ["第一问", "改口问题"]


def test_unknown_text_frame_reports_error(client):
    """未知文本帧:回 error,连接存活(不静默丢弃也不断连)。"""
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "whatever"})
        err = ws.receive_json()
        assert err["type"] == "error" and err["stage"] == "protocol"


def test_disconnect_while_generating_replays_reply_on_same_thread(client, monkeypatch):
    """生成中连接断开:服务端不取消该轮,重连带回同一 threadId 时补齐完整回复。"""
    tid = "th_resume_done"
    started = threading.Event()
    release = threading.Event()

    async def _slow_direct(thread_id: str, text: str, user_id: str, role_id: int):
        started.set()
        while not release.is_set():
            await asyncio.sleep(0.01)
        yield "断线前已经开始的第一段。"
        yield "断线后继续说完的第二段。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _slow_direct)
    monkeypatch.setattr(voice_stream, "_FILLER_DELAY_SECONDS", 30)
    monkeypatch.setattr(voice_stream, "_FILLER_SECOND_DELAY_SECONDS", 60)

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "threadId": tid, "autoCommit": False})
        assert ws.receive_json() == {"type": "started", "threadId": tid}
        ws.send_json({"type": "text", "text": "断线测试"})
        assert ws.receive_json()["type"] == "stt"
        assert started.wait(2), "生成器没有启动"

    deadline = time.time() + 2
    sink = None
    while time.time() < deadline:
        sink = voice_stream._VOICE_PENDING_TURNS.get(tid)
        if sink is not None and not sink.attached:
            break
        time.sleep(0.01)
    assert sink is not None and not sink.attached

    release.set()
    deadline = time.time() + 2
    while time.time() < deadline and not sink.done:
        time.sleep(0.01)
    assert sink.done, "断线后生成应继续完成并暂存"

    seen: list[dict] = []
    audio_count = 0
    with client.websocket_connect("/api/voice/stream?token=t") as ws2:
        ws2.receive_json()  # ready
        ws2.send_json({"type": "start", "threadId": tid})
        assert ws2.receive_json() == {"type": "started", "threadId": tid}
        while True:
            msg = ws2.receive()
            assert msg.get("type") == "websocket.send", f"连接提前关闭: {msg}"
            if msg.get("text"):
                ev = json.loads(msg["text"])
                seen.append(ev)
                if ev["type"] == "turn_end":
                    break
            elif msg.get("bytes"):
                audio_count += 1
                assert msg["bytes"] == b"ID3-fake-mp3"
    finals = [e for e in seen if e["type"] == "final"]
    assert len(finals) == 1
    assert "第一段" in finals[0]["text"] and "第二段" in finals[0]["text"]
    assert audio_count >= 1
    assert seen[-1]["type"] == "turn_end"
    assert tid not in voice_stream._VOICE_PENDING_TURNS


def test_reconnect_attaches_running_turn_and_streams_remaining_chunks(client, monkeypatch):
    """重连赶上仍在一轮生成:先接上管线,后续音频与 final 直接续送到新连接。"""
    tid = "th_resume_live"
    waiting = threading.Event()
    release = threading.Event()

    async def _gated_direct(thread_id: str, text: str, user_id: str, role_id: int):
        yield "前半句先到。"
        waiting.set()
        while not release.is_set():
            await asyncio.sleep(0.01)
        yield "后半句重连后继续。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _gated_direct)
    monkeypatch.setattr(voice_stream, "_FILLER_DELAY_SECONDS", 30)
    monkeypatch.setattr(voice_stream, "_FILLER_SECOND_DELAY_SECONDS", 60)

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "threadId": tid, "autoCommit": False})
        assert ws.receive_json() == {"type": "started", "threadId": tid}
        ws.send_json({"type": "text", "text": "进行中续接"})
        assert ws.receive_json()["type"] == "stt"
        assert waiting.wait(2), "生成器没有进入等待点"

    deadline = time.time() + 2
    sink = None
    while time.time() < deadline:
        sink = voice_stream._VOICE_PENDING_TURNS.get(tid)
        if sink is not None and not sink.attached:
            break
        time.sleep(0.01)
    assert sink is not None and not sink.attached and not sink.done

    seen: list[dict] = []
    audio_count = 0
    with client.websocket_connect("/api/voice/stream?token=t") as ws2:
        ws2.receive_json()  # ready
        ws2.send_json({"type": "start", "threadId": tid})
        assert ws2.receive_json() == {"type": "started", "threadId": tid}
        assert sink.attached, "重连 start 应接管仍在生成的回合"
        release.set()
        while True:
            msg = ws2.receive()
            assert msg.get("type") == "websocket.send", f"连接提前关闭: {msg}"
            if msg.get("text"):
                ev = json.loads(msg["text"])
                seen.append(ev)
                if ev["type"] == "turn_end":
                    break
            elif msg.get("bytes"):
                audio_count += 1
                assert msg["bytes"] == b"ID3-fake-mp3"
    finals = [e for e in seen if e["type"] == "final"]
    assert len(finals) == 1
    assert "后半句重连后继续" in finals[0]["text"]
    assert audio_count >= 1
    assert seen[-1]["type"] == "turn_end"
    assert tid not in voice_stream._VOICE_PENDING_TURNS


def test_pre_stt_hang_times_out_instead_of_blocking_turn(client, monkeypatch):
    """预转写卡死时不能无限 await:超时后改走整段重转,回合照常收尾。"""
    calls = {"n": 0}

    async def _fake_stt(_wav: bytes, _language):
        calls["n"] += 1
        if calls["n"] == 1:
            await asyncio.Event().wait()  # 永远挂起,模拟原生线程卡死
        return "超时后重转"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_STT_TIMEOUT_SECONDS", 0.2)

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "autoCommit": False})
        ws.receive_json()  # started
        # 至少 1 秒有声帧进入 buffer,再用 3 帧静音(300ms)触发预转写。
        for _ in range(10):
            ws.send_bytes(b"\xff\x7f" * 1600)
        for _ in range(3):
            ws.send_bytes(b"\x00\x00" * 1600)
        ws.send_json({"type": "commit"})
        stt = None
        final = None
        for _ in range(40):
            msg = ws.receive()
            if not msg.get("text"):
                continue
            ev = json.loads(msg["text"])
            if ev["type"] == "stt":
                stt = ev
            if ev["type"] == "final":
                final = ev
            if ev["type"] == "turn_end":
                break
        assert stt is not None and stt["text"] == "超时后重转"
        assert stt["preStt"] is False
        assert final is not None and "你好" in final["text"]
        assert calls["n"] >= 2


def test_stt_fallback_and_pending_pre_stt_hang_bounded(client, monkeypatch):
    """主转写和待回落的预转写都卡死时,回合必须有界收尾(error),不能无限 await。"""

    async def _always_hang(_wav: bytes, _language):
        await asyncio.Event().wait()
        return "永远不会返回"

    monkeypatch.setattr(voice_stream, "_stt", _always_hang)
    monkeypatch.setattr(voice_stream, "_STT_TIMEOUT_SECONDS", 0.15)
    monkeypatch.setattr(voice_stream, "_PRE_STT_FALLBACK_TIMEOUT_SECONDS", 0.15)

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "autoCommit": False})
        ws.receive_json()  # started
        for _ in range(10):
            ws.send_bytes(b"\xff\x7f" * 1600)
        for _ in range(3):
            ws.send_bytes(b"\x00\x00" * 1600)
        ws.send_json({"type": "commit"})
        started = time.monotonic()
        outcome = None
        for _ in range(30):
            msg = ws.receive()
            if not msg.get("text"):
                continue
            ev = json.loads(msg["text"])
            if ev["type"] in ("error", "turn_end"):
                outcome = ev
                break
        elapsed = time.monotonic() - started
        assert outcome is not None and outcome["type"] == "error"
        assert outcome["stage"] == "stt"
        # TestClient 的 portal 调度本身带一两秒抖动;关键是有界收尾,而不是无限挂住。
        assert elapsed < 8.0, f"转写双超时收尾耗时过长:{elapsed:.2f}s"


def test_close_marks_session_closed(client):
    """close:回 closed 并正常收尾会话(账本状态置 closed 后才退出循环)。"""
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "close"})
        closed = ws.receive_json()
        assert closed["type"] == "closed"
        assert closed["sessionId"].startswith("vsl_")


def test_auto_commit_ignores_pure_silence_and_tail_commit(client, monkeypatch):
    """回归:纯静音不能被自动断句提交成假发言;自动回合开始后补 commit 也不能打断它。

    真实故障(2026-12-27 物理麦克风 E2E):开会静音 0.6 秒就触发 STT,识别出
    “Yeah.”/“。”并让模型拒答;音频文件自测结束时再补一条 commit 还会把对话
    中正在生成的回合打断,又拿尾部静音开一轮新回合。
    """
    import struct

    calls: list[int] = []

    async def _counting_stt(wav: bytes, _language):
        calls.append(len(wav))
        return "你好"

    monkeypatch.setattr(voice_stream, "_stt", _counting_stt)

    def _recv_until(ws, wanted: str, limit: int = 60) -> dict:
        for _ in range(limit):
            msg = ws.receive()
            if not msg.get("text"):
                continue
            ev = json.loads(msg["text"])
            if ev["type"] == wanted:
                return ev
        raise AssertionError(f"未收到 {wanted}")

    def _frame(amp: int, salt: int = 0) -> bytes:
        samples = [amp] * 1600
        samples[0] = amp - salt
        return struct.pack("<1600h", *samples)

    silence = b"\x00" * 3200
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start", "autoCommit": True})
        assert ws.receive_json()["type"] == "started"
        # 1) 连续 1.2 秒纯静音:不得启动 STT 或任何回合
        for _ in range(12):
            ws.send_bytes(silence)
        ws.send_json({"type": "ping"})
        _recv_until(ws, "pong")
        time.sleep(0.2)
        assert calls == [], "纯静音不应触发 STT"

        # 2) 5 帧人声(约 0.5 秒)+ 尾部静音 0.7 秒:自动断句提交一次
        for i in range(5):
            ws.send_bytes(_frame(2500 + i * 10))
        for _ in range(7):
            ws.send_bytes(silence)
        stt = _recv_until(ws, "stt")
        assert stt["text"] == "你好"
        final = _recv_until(ws, "final")
        assert "小汇" in final["text"]
        _recv_until(ws, "turn_end")
        assert len(calls) == 1

        # 3) 回合结束后继续发纯静音+补 commit:不取消/不新开回合、不再转写
        for _ in range(10):
            ws.send_bytes(silence)
        ws.send_json({"type": "commit"})
        ws.send_json({"type": "ping"})
        _recv_until(ws, "pong")
        time.sleep(0.2)
        assert len(calls) == 1, "纯静音 + commit 不得再起新回合"

        ws.send_json({"type": "close"})
        _recv_until(ws, "closed")


def test_ping_returns_pong_before_and_after_start(client):
    """心跳探测:任意阶段 ping 都立即回 pong,不开启回复回合,也不影响后续 start/close。"""
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "ping"})
        assert ws.receive_json() == {"type": "pong"}
        ws.send_json({"type": "ping"})
        assert ws.receive_json() == {"type": "pong"}
        ws.send_json({"type": "start"})
        assert ws.receive_json()["type"] == "started"
        ws.send_json({"type": "ping"})
        assert ws.receive_json() == {"type": "pong"}
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
