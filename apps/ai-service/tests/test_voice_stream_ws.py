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

刻意不测什么:不测 whisper 转写质量、不测 edge-tts 音质、不测真实引擎回复内容
——那三件属于集成测试,本文件只钉「协议与时序」。
"""

from __future__ import annotations

import asyncio
import json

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
    return TestClient(_make_app())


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


def test_unknown_text_frame_reports_error(client):
    """未知文本帧:回 error,连接存活(不静默丢弃也不断连)。"""
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "whatever"})
        err = ws.receive_json()
        assert err["type"] == "error" and err["stage"] == "protocol"


def test_close_marks_session_closed(client):
    """close:回 closed 并正常收尾会话(账本状态置 closed 后才退出循环)。"""
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "close"})
        closed = ws.receive_json()
        assert closed["type"] == "closed"
        assert closed["sessionId"].startswith("vsl_")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
