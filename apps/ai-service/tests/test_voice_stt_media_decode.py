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
    samples = frames * channels  # 立体声要按"帧×声道"写，否则实际时长只有一半
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(channels)
        handle.setsampwidth(2)
        handle.setframerate(rate)
        handle.writeframes(b"".join(struct.pack("<h", int(3000 * (i % 40 - 20) / 20)) for i in range(samples)))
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


def test_audio_source_resamples_stereo_44k_wav(tmp_path):
    """44.1k 立体声手机录音也要能用：WAV 腿自己下混 + 重采样到 16k 单声道。"""
    wav = _write_wav(tmp_path / "stereo.wav", seconds=0.3, rate=44100, channels=2)
    arr = voice_stt._audio_source(wav)
    assert arr.dtype.name == "float32"
    assert arr.ndim == 1
    assert abs(arr.size - int(0.3 * 16000)) <= 32


def _write_m4a(path, *, seconds: float = 0.4, rate: int = 44100) -> str:
    """用 PyAV 造一条 AAC/m4a（本机没有真 ffmpeg，只有占位脚本）。编码器缺失时跳过。"""
    av = pytest.importorskip("av")
    import numpy as np

    try:
        out = av.open(str(path), mode="w")
        stream = out.add_stream("aac", rate=rate)
    except Exception as exc:  # noqa: BLE001 - 该构建没带 aac 编码器
        pytest.skip(f"本机 PyAV 无 aac 编码器: {type(exc).__name__}")
    stream.layout = "stereo"
    t = np.arange(int(seconds * rate)) / rate
    tone = (0.2 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
    frame = av.AudioFrame.from_ndarray(np.stack([tone, tone]), format="fltp", layout="stereo")
    frame.sample_rate = rate
    for packet in stream.encode(frame):
        out.mux(packet)
    for packet in stream.encode(None):
        out.mux(packet)
    out.close()
    return str(path)


def test_decode_with_av_reads_m4a_aac(tmp_path):
    """修的就是这一类：手机会议录音常见 m4a/AAC，模型自带解码层必抛，必须自己解。"""
    m4a = _write_m4a(tmp_path / "meeting.m4a")
    arr = voice_stt._decode_with_av(m4a)
    assert arr.dtype.name == "float32"
    assert arr.ndim == 1
    assert arr.size > 0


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


def test_transcribe_sync_passes_beam_size_default_one(tmp_path):
    """2026-12-16 实测后定档:默认束宽 1(比 5 快约 18%,CER 只差 0.24 个百分点)。"""
    wav = _write_wav(tmp_path / "tone.wav")
    model = _FakeModel()
    voice_stt._transcribe_sync(model, wav, None)
    assert voice_stt._WHISPER_BEAM_SIZE == 1
    assert model.calls[0]["beam_size"] == 1


def test_get_whisper_model_auto_falls_back_to_cpu_when_cuda_inference_fails(monkeypatch):
    """auto 档 cuda 构造成功但首跑缺 cublas 时必须丢弃并回落 CPU,不能把坏单例留在线。"""
    import sys
    import types

    created: list[tuple[str, str]] = []

    class _BrokenCudaModel:
        def __init__(self, model_ref, *, device, compute_type):
            self.device = device
            created.append((device, compute_type))

        def transcribe(self, audio, **kwargs):
            if self.device == "cuda":
                def _broken():
                    raise RuntimeError(
                        "Library cublas64_12.dll is not found or cannot be loaded"
                    )
                    yield  # pragma: no cover

                return _broken(), None
            return iter(()), None

    monkeypatch.setitem(
        sys.modules, "faster_whisper", types.SimpleNamespace(WhisperModel=_BrokenCudaModel)
    )
    monkeypatch.setattr(voice_stt, "_whisper_model", None)
    monkeypatch.setattr(voice_stt, "_WHISPER_DEVICE", "auto")
    monkeypatch.setattr(voice_stt, "_WHISPER_COMPUTE_TYPE", "")
    monkeypatch.setattr(voice_stt, "_WHISPER_MODEL_DIR", "")
    monkeypatch.setattr(voice_stt, "_WHISPER_SIZE", "small")
    monkeypatch.setattr(voice_stt, "_ensure_nvidia_dll_dirs", lambda: None)

    try:
        model = voice_stt._get_whisper_model()
        assert isinstance(model, _BrokenCudaModel)
        assert model.device == "cpu"
        assert created == [("cuda", "float16"), ("cpu", "int8")]
    finally:
        voice_stt._whisper_model = None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
