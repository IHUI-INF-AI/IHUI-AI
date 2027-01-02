# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
"""语音极速优化判据的纯函数测试(不真跑模型/不触网)。"""

from __future__ import annotations

import asyncio

from app.routers import voice_stream
from app.services import voice_desktop_actions


def test_is_complete_desktop_command_accepts_full_rejects_half() -> None:
    for text in ("鼠标移到右边一点。", "复制全文。", "打开记事本。"):
        assert voice_desktop_actions.is_complete_desktop_command(text) is True, text
    for text in ("打开。", "鼠标移到。", "开饭时间早上9点至下午5点。", ""):
        assert voice_desktop_actions.is_complete_desktop_command(text) is False, text


def test_pre_stt_fast_desktop_ready_requires_done_task_and_complete_text() -> None:
    async def _make(text: str) -> asyncio.Task[str]:
        async def _coro() -> str:
            return text

        task = asyncio.create_task(_coro())
        await task
        return task

    async def _run() -> None:
        desktop = await _make("鼠标移到右边一点。")
        half = await _make("打开。")
        chat = await _make("你好。")
        pending = asyncio.create_task(asyncio.sleep(1, result="鼠标移到右边一点。"))
        try:
            assert voice_stream._pre_stt_fast_desktop_ready((b"a", desktop)) is True
            assert voice_stream._pre_stt_fast_desktop_ready((b"a", half)) is False
            assert voice_stream._pre_stt_fast_desktop_ready((b"a", chat)) is False
            assert voice_stream._pre_stt_fast_desktop_ready((b"a", pending)) is False
            assert voice_stream._pre_stt_fast_desktop_ready(None) is False
        finally:
            pending.cancel()

    asyncio.run(_run())


def test_speed_thresholds_fast_desktop_shorter_than_default() -> None:
    assert voice_stream.UPLINK_FRAME_MS == 20
    assert voice_stream.FRAME_BYTES == 640
    assert voice_stream._FAST_DESKTOP_COMMIT_SILENCE_MS == 200
    assert voice_stream._AUTO_COMMIT_SILENCE_MS == 600
    assert voice_stream._PRE_STT_SILENCE_MS == 100


def test_pcm_frame_ms_counts_actual_bytes_for_new_and_legacy_frames() -> None:
    """服务端按实际字节计帧时长:20ms=640B、50ms=1600B、100ms=3200B 都按真实时长计,兼容旧客户端。"""
    assert voice_stream._pcm_frame_ms(b"\x00" * 640) == 20
    assert voice_stream._pcm_frame_ms(b"\x00" * 1600) == 50
    assert voice_stream._pcm_frame_ms(b"\x00" * 3200) == 100
    assert voice_stream._pcm_frame_ms(b"") == 0
    assert voice_stream._pcm_frame_ms(b"\x00" * 2048) == 64


def test_cut_speakable_splits_ack_prefix_only_for_fast_first_segment() -> None:
    """固定开场确认词可单独成首段提前合成;非确认词的短碎片仍不提前切。"""
    pieces, rest = voice_stream._cut_speakable("好了，把鼠标往右挪了一点。", first=True)
    assert pieces == ["好了，", "把鼠标往右挪了一点。"]
    assert rest == ""
    pieces_again, _ = voice_stream._cut_speakable("春天来了，冰雪消融，柳树发芽。", first=True)
    assert pieces_again[0] != "春天来了，"
    assert len(pieces_again[0]) >= 7


def test_prepare_speak_prewarm_audio_caches_fixed_opening_phrases(monkeypatch) -> None:
    """启动期预合成开场短句并缓存;重复调用不重复合成。"""
    from app.core import tts_piper

    calls: list[str] = []

    async def _fake_warmup() -> bool:
        return True

    async def _fake_synth(text: str) -> bytes:
        calls.append(text)
        return b"WAV:" + text.encode("utf-8")

    monkeypatch.setattr(tts_piper, "warmup", _fake_warmup)
    monkeypatch.setattr(tts_piper, "synthesize_wav", _fake_synth)
    monkeypatch.setattr(voice_stream, "_speak_prewarm_audio", {})
    asyncio.run(voice_stream.prepare_speak_prewarm_audio())
    assert calls == list(voice_stream._TTS_PREWARM_PHRASES)
    assert voice_stream._speak_prewarm_audio["好了，"] == b"WAV:" + "好了，".encode("utf-8")
    calls.clear()
    asyncio.run(voice_stream.prepare_speak_prewarm_audio())
    assert calls == [], "已缓存的开场短句不应重复合成"
