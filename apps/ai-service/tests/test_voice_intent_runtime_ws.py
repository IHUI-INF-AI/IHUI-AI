"""WS 协议级测试:意图先行运行时在说话结束前先动鼠标,最终一致提交/不一致回滚。"""

from __future__ import annotations

import asyncio
import json
import time

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers import voice_stream
from app.services import mcp_server

_CANNED_REPLY = "你好,我是小汇。今天想聊点什么?"
_VOICE_FRAME = b"\xff\x7f" * 320  # 20ms 16k mono s16le
_SILENCE_FRAME = b"\x00" * 640


def _make_app() -> FastAPI:
    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    return app


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": "u1", "roleId": 1})

    async def _fake_stt(_wav: bytes, _language):
        return "你好"

    async def _fake_engine(_thread_id: str, _text: str, _user_id: str, _role_id: int) -> str:
        return _CANNED_REPLY

    async def _fake_direct(_thread_id: str, _text: str, _user_id: str, _role_id: int):
        yield _CANNED_REPLY

    async def _fake_tts(_text: str, _voice: str) -> bytes:
        return b"ID3-fake-mp3"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_spec"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_engine_prompt", _fake_engine)
    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_stream, "_tts", _fake_tts)
    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    voice_stream._VOICE_PENDING_TURNS.clear()
    with TestClient(_make_app()) as test_client:
        yield test_client
    voice_stream._VOICE_PENDING_TURNS.clear()


def _recv_text_until(ws, wanted: str, *, limit: int = 120) -> tuple[dict, list[dict]]:
    seen: list[dict] = []
    for _ in range(limit):
        msg = ws.receive()
        if not msg.get("text"):
            continue
        ev = json.loads(msg["text"])
        seen.append(ev)
        if ev.get("type") == wanted:
            return ev, seen
    raise AssertionError(f"未收到 {wanted}: {seen[-8:]}")


def _wait_for_actions(actions: list[dict], *, timeout: float = 2.0) -> None:
    deadline = time.monotonic() + timeout
    while not actions and time.monotonic() < deadline:
        time.sleep(0.02)


def test_ws_speculative_desktop_applies_before_speech_end_and_commits(client, monkeypatch):
    """40 帧人声(800ms)期间分片转写识别出“鼠标移到右边”→ 立即先动,最终一致不再执行第二次。"""
    actions: list[dict] = []

    async def _fake_act(payload: dict) -> dict:
        if payload.get("action") == "active_window":
            return {"ok": True, "result": {"window": {"bounds": [100, 100, 800, 600], "maximized": False}}}
        actions.append(payload)
        return {"ok": True}

    durations: list[int] = []

    async def _staged_stt(wav: bytes, _language):
        duration_ms = max(0, (len(wav) - 44) * 1000 // (16000 * 2))
        durations.append(duration_ms)
        if duration_ms < 950:
            return "鼠标移到右边"
        return "鼠标移到右边一点。"

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", _fake_act)
    monkeypatch.setattr(voice_stream, "_stt", _staged_stt)

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ready = ws.receive_json()
        assert ready["frameMs"] == 20 and ready["frameBytes"] == 640
        ws.send_json({"type": "start", "autoCommit": True, "speculativeDesktop": True})
        assert ws.receive_json()["type"] == "started"
        for _ in range(40):  # 800ms 人声,尚未结束
            ws.send_bytes(_VOICE_FRAME)
        _wait_for_actions(actions)
        assert actions == [{"action": "mouse_move", "x": 80, "y": 0, "absolute": False}], (
            "分片转写应在说话结束前先执行可逆的相对鼠标移动"
        )
        # 先行动作已发生;稍等片刻后再补最后 200ms 人声,让 leadMs 在假时钟的快速测试里也稳定为正
        time.sleep(0.03)
        # 再补最后 200ms 人声
        for _ in range(10):
            ws.send_bytes(_VOICE_FRAME)
        # 第 1~5 帧静音(100ms)还不满 120ms 投机快提交阈值,不应提前提交
        for _ in range(5):
            ws.send_bytes(_SILENCE_FRAME)
        time.sleep(0.05)
        ws.send_json({"type": "ping"})
        _pong, before_commit = _recv_text_until(ws, "pong")
        assert not any(ev.get("type") == "stt" for ev in before_commit), "100ms 静音时不应提前提交"
        # 第 6 帧静音 → 120ms,预转写与已先行目标完全一致,投机快提交(比普通桌控快通道早 80ms)
        ws.send_bytes(_SILENCE_FRAME)
        stt, _ = _recv_text_until(ws, "stt")
        assert stt["text"] == "鼠标移到右边一点。"
        assert stt["preStt"] is True
        final, _ = _recv_text_until(ws, "final")
        assert final["text"] == "好了，把鼠标往右挪了一点。"
        turn_end, _ = _recv_text_until(ws, "turn_end")
        speculation = turn_end["metrics"].get("speculation")
        assert speculation is not None
        assert speculation["status"] == "committed"
        assert speculation["leadMs"] is not None and speculation["leadMs"] > 0
        assert actions == [{"action": "mouse_move", "x": 80, "y": 0, "absolute": False}], (
            "最终转写与先行一致时直接提交,不能再重复移动一次"
        )
        assert any(d < 950 for d in durations), "应确实发生过说话中的分片转写"
        assert any(d >= 950 for d in durations), "段尾预转写仍应正常复用"
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"


def test_ws_speculative_verified_partial_skips_silence_pre_stt(client, monkeypatch):
    """触发先行的分片本身就是完整可逆口令 → 静音 120ms 直接用该完整句提交,不再跑段尾预转写。"""
    actions: list[dict] = []
    durations: list[int] = []

    async def _fake_act(payload: dict) -> dict:
        if payload.get("action") == "active_window":
            return {"ok": True, "result": {"window": {"bounds": [100, 100, 800, 600], "maximized": False}}}
        actions.append(payload)
        return {"ok": True}

    async def _verified_stt(wav: bytes, _language):
        duration_ms = max(0, (len(wav) - 44) * 1000 // (16000 * 2))
        durations.append(duration_ms)
        return "鼠标往右挪一点。"

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", _fake_act)
    monkeypatch.setattr(voice_stream, "_stt", _verified_stt)

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "autoCommit": True, "speculativeDesktop": True})
        assert ws.receive_json()["type"] == "started"
        for _ in range(30):  # 600ms 人声;450ms 处首片就是完整口令,尾差仍在新鲜窗口内
            ws.send_bytes(_VOICE_FRAME)
        _wait_for_actions(actions)
        assert actions == [{"action": "mouse_move", "x": 80, "y": 0, "absolute": False}]
        for _ in range(5):  # 100ms 静音:不应提前提交
            ws.send_bytes(_SILENCE_FRAME)
        time.sleep(0.05)
        ws.send_json({"type": "ping"})
        _pong, before = _recv_text_until(ws, "pong")
        assert not any(ev.get("type") == "stt" for ev in before)
        ws.send_bytes(_SILENCE_FRAME)  # 第 6 帧静音 120ms → 用已核实完整句直接提交
        stt, _ = _recv_text_until(ws, "stt")
        assert stt["text"] == "鼠标往右挪一点。"
        assert stt["preStt"] is True
        final, _ = _recv_text_until(ws, "final")
        assert final["text"] == "好了，把鼠标往右挪了一点。"
        turn_end, _ = _recv_text_until(ws, "turn_end")
        speculation = turn_end["metrics"].get("speculation")
        assert speculation is not None
        assert speculation["status"] == "committed"
        assert speculation["verifiedFinal"] is True
        assert actions == [{"action": "mouse_move", "x": 80, "y": 0, "absolute": False}]
        assert len(durations) == 1 and durations[0] < 760, (
            f"已核实完整句后静音期不应再起预转写,实际 STT 调用时长: {durations}"
        )
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"


def test_ws_speculative_window_move_applies_before_speech_end_and_commits(client, monkeypatch):
    """V0.1:窗口相对平移也进入意图先行运行时,说话结束前先移动,最终一致只执行一次。"""
    actions: list[dict] = []

    async def _fake_act(payload: dict) -> dict:
        if payload.get("action") == "active_window":
            return {"ok": True, "result": {"window": {"bounds": [100, 100, 800, 600], "maximized": False}}}
        actions.append(payload)
        return {"ok": True}

    async def _staged_stt(wav: bytes, _language):
        duration_ms = max(0, (len(wav) - 44) * 1000 // (16000 * 2))
        if duration_ms < 950:
            return "窗口往右"
        return "窗口往右挪一点。"

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", _fake_act)
    monkeypatch.setattr(voice_stream, "_stt", _staged_stt)

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "autoCommit": True, "speculativeDesktop": True})
        assert ws.receive_json()["type"] == "started"
        for _ in range(40):
            ws.send_bytes(_VOICE_FRAME)
        _wait_for_actions(actions)
        assert actions == [{"action": "move_window", "dx": 80}], (
            "分片转写识别出窗口相对平移后,应在说话结束前先移动窗口"
        )
        time.sleep(0.03)
        for _ in range(10):
            ws.send_bytes(_VOICE_FRAME)
        for _ in range(10):
            ws.send_bytes(_SILENCE_FRAME)
        stt, _ = _recv_text_until(ws, "stt")
        assert stt["text"] == "窗口往右挪一点。"
        final, _ = _recv_text_until(ws, "final")
        assert final["text"] == "好了，把窗口往右挪了一点。"
        turn_end, _ = _recv_text_until(ws, "turn_end")
        speculation = turn_end["metrics"].get("speculation")
        assert speculation is not None
        assert speculation["status"] == "committed"
        assert speculation["kind"] == "window_move"
        assert speculation["appliedDx"] == 80
        assert speculation["leadMs"] is not None and speculation["leadMs"] > 0
        assert actions == [{"action": "move_window", "dx": 80}], "最终一致时不能再重复移动窗口"
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"


def test_ws_speculative_desktop_rolls_back_when_final_is_plain_chat(client, monkeypatch):
    """分片先动了鼠标,最终转写其实是“你好”→ 反向回滚,再走普通聊天回复。"""
    actions: list[dict] = []

    async def _fake_act(payload: dict) -> dict:
        if payload.get("action") == "active_window":
            return {"ok": True, "result": {"window": {"bounds": [100, 100, 800, 600], "maximized": False}}}
        actions.append(payload)
        return {"ok": True}

    async def _staged_stt(wav: bytes, _language):
        duration_ms = max(0, (len(wav) - 44) * 1000 // (16000 * 2))
        if duration_ms < 950:
            return "鼠标移到右边"
        return "你好"

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", _fake_act)
    monkeypatch.setattr(voice_stream, "_stt", _staged_stt)

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "autoCommit": True, "speculativeDesktop": True})
        assert ws.receive_json()["type"] == "started"
        for _ in range(40):
            ws.send_bytes(_VOICE_FRAME)
        _wait_for_actions(actions)
        assert actions == [{"action": "mouse_move", "x": 80, "y": 0, "absolute": False}]
        for _ in range(10):
            ws.send_bytes(_VOICE_FRAME)
        for _ in range(30):  # 普通聊天要等 600ms 尾静音
            ws.send_bytes(_SILENCE_FRAME)
        stt, _ = _recv_text_until(ws, "stt")
        assert stt["text"] == "你好"
        final, _ = _recv_text_until(ws, "final")
        assert final["text"] == _CANNED_REPLY
        turn_end, _ = _recv_text_until(ws, "turn_end")
        speculation = turn_end["metrics"].get("speculation")
        assert speculation is not None
        assert speculation["status"] == "rolled_back"
        assert actions == [
            {"action": "mouse_move", "x": 80, "y": 0, "absolute": False},
            {"action": "mouse_move", "x": -80, "y": 0, "absolute": False},
        ], "最终变成普通聊天时必须按反向位移回滚先行动作"
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"


def test_ws_speculative_window_maximize_via_maximized_state_field(client, monkeypatch):
    """V0.4:桌面端报告未最大化 → 说话中先 maximize_window,最终一致只执行一次。"""
    actions: list[dict] = []

    async def _fake_act(payload: dict) -> dict:
        if payload.get("action") == "active_window":
            return {
                "ok": True,
                "result": {
                    "window": {"bounds": [100, 100, 800, 600], "maximized": False},
                },
            }
        actions.append(payload)
        return {"ok": True}

    async def _maximize_stt(wav: bytes, _language):
        return "窗口最大化。"

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", _fake_act)
    monkeypatch.setattr(voice_stream, "_stt", _maximize_stt)

    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        ws.receive_json()  # ready
        ws.send_json({"type": "start", "autoCommit": True, "speculativeDesktop": True})
        assert ws.receive_json()["type"] == "started"
        for _ in range(30):  # 600ms 人声,450ms 分片即可识别完整口令
            ws.send_bytes(_VOICE_FRAME)
        _wait_for_actions(actions)
        assert actions == [{"action": "maximize_window"}], "窗口最大化应在说话结束前先行"
        for _ in range(6):  # 120ms 静音,完整句候选新鲜,直接提交
            ws.send_bytes(_SILENCE_FRAME)
        stt, _ = _recv_text_until(ws, "stt")
        assert stt["text"] == "窗口最大化。"
        final, _ = _recv_text_until(ws, "final")
        assert final["text"] == "好了，把窗口最大化了。"
        turn_end, _ = _recv_text_until(ws, "turn_end")
        speculation = turn_end["metrics"].get("speculation")
        assert speculation is not None
        assert speculation["status"] == "committed"
        assert speculation["kind"] == "window_maximize"
        assert speculation["verifiedFinal"] is True
        assert actions == [{"action": "maximize_window"}], "最终一致时不能再重复最大化"
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"
