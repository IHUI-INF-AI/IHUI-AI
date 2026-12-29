# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Piper 会话构造回归:必须关闭 onnxruntime 内存复用图,避免第二次合成起静默损坏。"""

from __future__ import annotations

import sys
import types

from app.core import tts_piper


def test_load_voice_disables_ort_mem_pattern_and_reuses_session(monkeypatch, tmp_path):
    model = tmp_path / "zh_CN-huayan-medium.onnx"
    model.write_bytes(b"fake-model")
    (tmp_path / "zh_CN-huayan-medium.onnx.json").write_text("{}", encoding="utf-8")
    monkeypatch.setenv("PIPER_MODEL_PATH", str(model))

    captured: dict[str, object] = {}

    fake_ort = types.ModuleType("onnxruntime")

    class _SessionOptions:
        def __init__(self) -> None:
            self.enable_mem_pattern = True

    class _InferenceSession:
        def __init__(self, path, sess_options, providers):
            captured["session_path"] = path
            captured["enable_mem_pattern"] = sess_options.enable_mem_pattern
            captured["providers"] = providers
            self.options = sess_options

    fake_ort.SessionOptions = _SessionOptions
    fake_ort.InferenceSession = _InferenceSession
    monkeypatch.setitem(sys.modules, "onnxruntime", fake_ort)

    fake_piper = types.ModuleType("piper")

    class _PiperConfig:
        sample_rate = 22050

        @staticmethod
        def from_dict(data):
            captured["config_data"] = data
            return _PiperConfig()

    class _PiperVoice:
        def __init__(self, config, session):
            captured["voice_config"] = config
            captured["voice_session"] = session
            captured["voice_calls"] = int(captured.get("voice_calls", 0)) + 1

    fake_piper.PiperConfig = _PiperConfig
    fake_piper.PiperVoice = _PiperVoice
    monkeypatch.setitem(sys.modules, "piper", fake_piper)

    previous = tts_piper._voice
    tts_piper._voice = None
    try:
        first = tts_piper._load_voice()
        second = tts_piper._load_voice()
    finally:
        tts_piper._voice = previous

    assert first is second
    assert captured["enable_mem_pattern"] is False
    assert captured["providers"] == ["CPUExecutionProvider"]
    assert captured["session_path"] == str(model)
    assert captured["voice_calls"] == 1


def test_serial_synthesis_gives_up_when_lock_held_too_long(monkeypatch):
    """native 合成卡住不还锁时,后续合成不能无限排队,到点返回空回落 edge-tts。"""
    monkeypatch.setattr(tts_piper, "_SYNTH_LOCK_TIMEOUT_SECONDS", 0.05)
    called: list[str] = []
    monkeypatch.setattr(tts_piper, "_synthesize_wav_sync", lambda text: called.append(text) or b"wav")
    acquired = tts_piper._synth_lock.acquire(timeout=1)
    assert acquired
    try:
        assert tts_piper._synthesize_wav_serial("你好") == b""
        assert called == []
    finally:
        tts_piper._synth_lock.release()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
