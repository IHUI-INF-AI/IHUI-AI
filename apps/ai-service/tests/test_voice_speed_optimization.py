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
    assert voice_stream.UPLINK_FRAME_MS == 50
    assert voice_stream.FRAME_BYTES == 1600
    assert voice_stream._FAST_DESKTOP_COMMIT_SILENCE_MS == 200
    assert voice_stream._AUTO_COMMIT_SILENCE_MS == 600
    assert voice_stream._PRE_STT_SILENCE_MS == 100


def test_pcm_frame_ms_counts_actual_bytes_for_new_and_legacy_frames() -> None:
    """服务端按实际字节计帧时长:50ms 新帧与旧 100ms 帧都准,兼容不重配的旧客户端。"""
    assert voice_stream._pcm_frame_ms(b"\x00" * 1600) == 50
    assert voice_stream._pcm_frame_ms(b"\x00" * 3200) == 100
    assert voice_stream._pcm_frame_ms(b"") == 0
    assert voice_stream._pcm_frame_ms(b"\x00" * 2048) == 64
