# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""语音链路两条修复的钉子：非 WAV 解码腿、简体引导词。

为什么需要这两条：
- 2026-12-03 实测六条 mp3 全部 `asr-failed:TypeError` —— 模型自带的 `decode_audio()`
  在本机 PyAV 19 上必抛（它传了 `metadata_errors="ignore"`），只有 WAV 能转；
- 不给引导词时 Whisper 会把中文写成繁体，且把「纪要/兜底」听成「既要/都底」。
"""

from __future__ import annotations

import struct
import wave

import pytest

from app.routers import voice_stt


def _write_wav(path, *, seconds: float = 0.3, rate: int = 16000, channels: int = 1) -> str:
    frames = int(seconds * rate)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(channels)
        handle.setsampwidth(2)
        handle.setframerate(rate)
        handle.writeframes(b"".join(struct.pack("<h", int(3000 * (i % 40 - 20) / 20)) for i in range(frames)))
    return str(path)


def test_decode_with_av_reads_pcm_wav(tmp_path):
    wav = _write_wav(tmp_path / "tone.wav")
    pytest.importorskip("av")
    arr = voice_stt._decode_with_av(wav)
    assert arr.dtype.name == "float32"
    assert arr.ndim == 1
    assert arr.size > 0


def test_audio_source_falls_back_to_path_for_non_audio(tmp_path):
    junk = tmp_path / "note.txt"
    junk.write_text("不是音频", encoding="utf-8")
    # 两条解码腿都失败时必须原样回路径，交给模型自己报错，绝不能在这里抛。
    assert voice_stt._audio_source(str(junk)) == str(junk)


def test_audio_source_returns_array_for_wav(tmp_path):
    wav = _write_wav(tmp_path / "tone.wav")
    arr = voice_stt._audio_source(wav)
    assert getattr(arr, "size", 0) > 0


class _FakeSegment:
    def __init__(self, text: str) -> None:
        self.text = text


class _FakeModel:
    def __init__(self) -> None:
        self.calls: list[dict] = []

    def transcribe(self, audio, **kwargs):
        self.calls.append(kwargs)
        return iter([_FakeSegment("测试")]), None


def test_transcribe_sync_passes_simplified_prompt(tmp_path, monkeypatch):
    wav = _write_wav(tmp_path / "tone.wav")
    model = _FakeModel()
    text = voice_stt._transcribe_sync(model, wav, None)
    assert text == "测试"
    assert model.calls[0]["initial_prompt"] == voice_stt._WHISPER_INITIAL_PROMPT
    assert "简体中文" in voice_stt._WHISPER_INITIAL_PROMPT


def test_transcribe_sync_prompt_can_be_disabled(tmp_path, monkeypatch):
    wav = _write_wav(tmp_path / "tone.wav")
    monkeypatch.setattr(voice_stt, "_WHISPER_INITIAL_PROMPT", "")
    model = _FakeModel()
    voice_stt._transcribe_sync(model, wav, None)
    assert model.calls[0]["initial_prompt"] is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
