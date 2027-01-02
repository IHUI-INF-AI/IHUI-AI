# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""SenseVoice 本地转写引擎的接线与回落钉子(2026-12-18)。

覆盖:
- 控制标签清理(<|zh|>/<|NEUTRAL|>/<|Speech|> 不能进最终文本)
- 配置判定:开关 ∧ 模型目录 ∧ 两个文件都在位
- 懒加载 from_sense_voice 的参数与单例复用
- 16k 单声道解码 + 推理走锁
- transcribe_path_sync 首选 SenseVoice、异常自动回落 faster-whisper
- /api/voice/stt 响应 model 标识随实际引擎变化
"""

from __future__ import annotations

import struct
import sys
import types
import wave
from unittest.mock import MagicMock

import pytest

from app.routers import voice_stt


@pytest.fixture(autouse=True)
def _bypass_jwt(monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "jwt_secret", "")
    monkeypatch.setattr(settings, "node_env", "development")


def _write_wav(path, *, seconds: float = 0.2, rate: int = 16000) -> str:
    frames = int(seconds * rate)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(rate)
        handle.writeframes(b"".join(struct.pack("<h", 1000) for _ in range(frames)))
    return str(path)


class _FakeResult:
    def __init__(self, text: str) -> None:
        self.text = text


class _FakeStream:
    def __init__(self, text: str) -> None:
        self.result = _FakeResult(text)
        self.accepted: tuple[int, object] | None = None

    def accept_waveform(self, sample_rate: int, samples: object) -> None:
        self.accepted = (sample_rate, samples)


class _FakeRecognizer:
    def __init__(self, text: str = "<|zh|><|NEUTRAL|><|Speech|>你好世界。") -> None:
        self._text = text
        self.streams: list[_FakeStream] = []
        self.decoded = 0

    def create_stream(self) -> _FakeStream:
        stream = _FakeStream(self._text)
        self.streams.append(stream)
        return stream

    def decode_stream(self, stream: _FakeStream) -> None:
        self.decoded += 1


def test_clean_sensevoice_text_strips_control_tags() -> None:
    raw = "<|zh|><|NEUTRAL|><|Speech|>开饭时间早上9点至下午5点。<|itn|>"
    assert voice_stt._clean_sensevoice_text(raw) == "开饭时间早上9点至下午5点。"


def test_sensevoice_configured_requires_enabled_dir_and_files(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(voice_stt, "_SENSEVOICE_MODEL_DIR", str(tmp_path))
    monkeypatch.setattr(voice_stt, "_sensevoice_missing_warned", False)
    monkeypatch.setattr(voice_stt, "_SENSEVOICE_ENABLED", False)
    assert voice_stt._sensevoice_configured() is False

    monkeypatch.setattr(voice_stt, "_SENSEVOICE_ENABLED", True)
    assert voice_stt._sensevoice_configured() is False

    (tmp_path / voice_stt._SENSEVOICE_MODEL_FILE).write_bytes(b"onnx")
    (tmp_path / voice_stt._SENSEVOICE_TOKENS_FILE).write_text("tokens", encoding="utf-8")
    assert voice_stt._sensevoice_configured() is True


def test_get_sensevoice_model_lazy_loads_and_reuses_singleton(tmp_path, monkeypatch) -> None:
    (tmp_path / "model.int8.onnx").write_bytes(b"onnx")
    (tmp_path / "tokens.txt").write_text("tokens", encoding="utf-8")
    monkeypatch.setattr(voice_stt, "_SENSEVOICE_MODEL_DIR", str(tmp_path))
    monkeypatch.setattr(voice_stt, "_SENSEVOICE_MODEL_FILE", "model.int8.onnx")
    monkeypatch.setattr(voice_stt, "_SENSEVOICE_TOKENS_FILE", "tokens.txt")
    monkeypatch.setattr(voice_stt, "_SENSEVOICE_NUM_THREADS", 2)
    monkeypatch.setattr(voice_stt, "_sensevoice_model", None)

    calls: list[dict] = []

    class _FakeOfflineRecognizer:
        @staticmethod
        def from_sense_voice(**kwargs):
            calls.append(kwargs)
            return MagicMock(name="recognizer")

    fake_mod = types.ModuleType("sherpa_onnx")
    fake_mod.OfflineRecognizer = _FakeOfflineRecognizer
    monkeypatch.setitem(sys.modules, "sherpa_onnx", fake_mod)

    first = voice_stt._get_sensevoice_model()
    second = voice_stt._get_sensevoice_model()
    assert first is second
    assert len(calls) == 1
    assert calls[0]["num_threads"] == 2
    assert calls[0]["use_itn"] is True
    assert calls[0]["language"] == "auto"
    assert calls[0]["model"].endswith("model.int8.onnx")
    assert calls[0]["tokens"].endswith("tokens.txt")


def test_sensevoice_transcribe_sync_decodes_wav_and_cleans_text(tmp_path, monkeypatch) -> None:
    wav = _write_wav(tmp_path / "zh.wav")
    fake_recognizer = _FakeRecognizer()
    monkeypatch.setattr(voice_stt, "_get_sensevoice_model", lambda: fake_recognizer)

    text = voice_stt._sensevoice_transcribe_sync(wav, "zh")
    assert text == "你好世界。"
    assert fake_recognizer.decoded == 1
    stream = fake_recognizer.streams[0]
    assert stream.accepted is not None
    rate, samples = stream.accepted
    assert rate == 16000
    assert getattr(samples, "size", 0) == int(0.2 * 16000)


def test_sensevoice_transcribe_sync_rejects_undecodable_file(tmp_path, monkeypatch) -> None:
    junk = tmp_path / "not_audio.bin"
    junk.write_bytes(b"not audio at all")
    monkeypatch.setattr(voice_stt, "_get_sensevoice_model", lambda: _FakeRecognizer())
    with pytest.raises(ValueError):
        voice_stt._sensevoice_transcribe_sync(str(junk), None)


def test_transcribe_path_sync_prefers_sensevoice(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(voice_stt, "_sensevoice_configured", lambda: True)
    monkeypatch.setattr(
        voice_stt,
        "_sensevoice_transcribe_sync",
        lambda path, language: "SenseVoice 结果",
    )

    def _must_not_load_whisper():
        raise AssertionError("SenseVoice 成功时不应加载 faster-whisper")

    monkeypatch.setattr(voice_stt, "_get_whisper_model", _must_not_load_whisper)
    text, model = voice_stt.transcribe_path_sync(str(tmp_path / "a.wav"), "zh")
    assert (text, model) == ("SenseVoice 结果", voice_stt._SENSEVOICE_MODEL_NAME)


def test_transcribe_path_sync_falls_back_to_whisper_on_sensevoice_error(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(voice_stt, "_sensevoice_configured", lambda: True)

    def _boom(path: str, language: str | None) -> str:
        raise RuntimeError("sensevoice boom")

    monkeypatch.setattr(voice_stt, "_sensevoice_transcribe_sync", _boom)
    whisper_model = MagicMock()
    monkeypatch.setattr(voice_stt, "_get_whisper_model", lambda: whisper_model)
    captured: dict[str, object] = {}

    def _fake_transcribe(model, tmp_path, language, *, vad=True):
        captured.update(model=model, language=language, vad=vad)
        return "Whisper 结果"

    monkeypatch.setattr(voice_stt, "_transcribe_sync", _fake_transcribe)
    text, model = voice_stt.transcribe_path_sync(str(tmp_path / "a.wav"), "en")
    assert (text, model) == ("Whisper 结果", voice_stt._DEFAULT_STT_MODEL)
    assert captured == {"model": whisper_model, "language": "en", "vad": True}


async def test_endpoint_uses_sensevoice_and_reports_model(client, monkeypatch) -> None:
    monkeypatch.setattr(voice_stt, "_sensevoice_configured", lambda: True)
    monkeypatch.setattr(
        voice_stt, "_sensevoice_transcribe_sync", lambda path, language: "你好世界"
    )

    def _must_not_load_whisper():
        raise AssertionError("SenseVoice 成功时不应加载 faster-whisper")

    monkeypatch.setattr(voice_stt, "_get_whisper_model", _must_not_load_whisper)
    files = {"file": ("test.wav", b"RIFFfake-wav", "audio/wav")}
    resp = await client.post("/api/voice/stt", files=files)
    assert resp.status_code == 200
    data = resp.json()
    assert data["stub"] is False
    assert data["text"] == "你好世界"
    assert data["model"] == voice_stt._SENSEVOICE_MODEL_NAME


async def test_endpoint_falls_back_to_whisper_when_sensevoice_raises(client, monkeypatch) -> None:
    monkeypatch.setattr(voice_stt, "_sensevoice_configured", lambda: True)

    def _boom(path: str, language: str | None) -> str:
        raise RuntimeError("sensevoice boom")

    monkeypatch.setattr(voice_stt, "_sensevoice_transcribe_sync", _boom)
    whisper_model = MagicMock()
    segment = MagicMock()
    segment.text = "whisper 兜底"
    whisper_model.transcribe.return_value = ([segment], {"language": "zh"})
    monkeypatch.setattr(voice_stt, "_get_whisper_model", lambda: whisper_model)
    files = {"file": ("test.wav", b"RIFFfake-wav", "audio/wav")}
    resp = await client.post("/api/voice/stt", files=files)
    assert resp.status_code == 200
    data = resp.json()
    assert data["stub"] is False
    assert data["text"] == "whisper 兜底"
    assert data["model"] == voice_stt._DEFAULT_STT_MODEL
    whisper_model.transcribe.assert_called_once()


def test_warmup_stt_engine_prefers_sensevoice(tmp_path, monkeypatch) -> None:
    fake_recognizer = _FakeRecognizer("<|zh|>")
    monkeypatch.setattr(voice_stt, "_sensevoice_configured", lambda: True)
    monkeypatch.setattr(voice_stt, "_get_sensevoice_model", lambda: fake_recognizer)

    def _must_not_load_whisper():
        raise AssertionError("SenseVoice 预热成功时不应加载 faster-whisper")

    monkeypatch.setattr(voice_stt, "_get_whisper_model", _must_not_load_whisper)
    assert voice_stt.warmup_stt_engine() == voice_stt._SENSEVOICE_MODEL_NAME
    assert fake_recognizer.decoded == 1


def test_config_syncs_sensevoice_env_from_dotenv(tmp_path, monkeypatch) -> None:
    import os

    from app.core import config

    env_file = tmp_path / ".env"
    env_file.write_text(
        "SENSEVOICE_ENABLED=true\nSENSEVOICE_MODEL_DIR=D:\\models\\sensevoice\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(config, "ENV_FILE", env_file)
    monkeypatch.delenv("SENSEVOICE_ENABLED", raising=False)
    monkeypatch.delenv("SENSEVOICE_MODEL_DIR", raising=False)
    config._sync_env_file_to_os()
    assert os.environ.get("SENSEVOICE_ENABLED") == "true"
    assert os.environ.get("SENSEVOICE_MODEL_DIR") == "D:\\models\\sensevoice"

async def test_transcribe_bytes_wav_fast_path_skips_temp_file(monkeypatch) -> None:
    """实时语音流的 WAV 字节走 SenseVoice 内存直转,不落临时文件。"""
    wav = b"RIFFfake-wav"
    monkeypatch.setattr(voice_stt, "_sensevoice_configured", lambda: True)
    monkeypatch.setattr(
        voice_stt, "_sensevoice_transcribe_wav_bytes_sync", lambda data, lang: "内存直转"
    )

    def _must_not_write_temp(*_args, **_kwargs):
        raise AssertionError("WAV 快路径不应写临时文件")

    monkeypatch.setattr(voice_stt, "write_bytes_to_tempfile", _must_not_write_temp)
    text, model = await voice_stt.transcribe_bytes(wav, "turn.wav", "zh", vad=False)
    assert (text, model) == ("内存直转", voice_stt._SENSEVOICE_MODEL_NAME)


async def test_transcribe_bytes_falls_back_to_unified_path_on_fast_error(monkeypatch) -> None:
    """内存直转异常时回落既有临时文件 + transcribe_path_sync 链路。"""
    monkeypatch.setattr(voice_stt, "_sensevoice_configured", lambda: True)

    def _boom(_data: bytes, _lang: str | None) -> str:
        raise ValueError("bad wav")

    monkeypatch.setattr(voice_stt, "_sensevoice_transcribe_wav_bytes_sync", _boom)
    monkeypatch.setattr(voice_stt, "write_bytes_to_tempfile", lambda _d, _s: "C:/tmp/x.wav")
    monkeypatch.setattr(
        voice_stt,
        "transcribe_path_sync",
        lambda path, language, *, vad=True: ("统一链路", voice_stt._DEFAULT_STT_MODEL),
    )
    calls: list[str] = []
    monkeypatch.setattr(voice_stt.os, "unlink", lambda p: calls.append(str(p)))
    text, model = await voice_stt.transcribe_bytes(b"bad", "turn.wav", "zh", vad=False)
    assert (text, model) == ("统一链路", voice_stt._DEFAULT_STT_MODEL)
    assert calls == ["C:/tmp/x.wav"]


def test_warmup_sensevoice_skips_repeat_decode_when_already_warmed(monkeypatch) -> None:
    """已加载且已预热的 SenseVoice 不再每条连接都跑空音频解码。"""
    fake_recognizer = _FakeRecognizer("")
    monkeypatch.setattr(voice_stt, "_sensevoice_configured", lambda: True)
    monkeypatch.setattr(voice_stt, "_get_sensevoice_model", lambda: fake_recognizer)
    monkeypatch.setattr(voice_stt, "_sensevoice_model", fake_recognizer)
    monkeypatch.setattr(voice_stt, "_sensevoice_warmed", True)
    assert voice_stt.warmup_stt_engine() == voice_stt._SENSEVOICE_MODEL_NAME
    assert fake_recognizer.decoded == 0
