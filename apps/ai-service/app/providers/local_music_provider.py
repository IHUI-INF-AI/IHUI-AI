# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""本地免费音乐生成 provider。

用 MusicGen-small 在本机生成纯音乐，零 API 费用、零外部 key。
只支持 instrumental；带人声歌曲不在本地模型能力范围内，调用方必须明确拒绝。
"""

from __future__ import annotations

import asyncio
import io
import os
import threading
import time
from pathlib import Path
from typing import Any

MODEL_REPO = "facebook/musicgen-small"
DEFAULT_MODEL_DIR = Path(__file__).resolve().parents[2] / "tmp" / "models" / "musicgen-small"
_MODEL_LOCK = threading.Lock()
_MODEL: Any = None
_PROCESSOR: Any = None
_DEVICE = "cpu"
_LAST_LOAD_SECONDS = 0.0


def model_dir() -> Path:
    configured = os.environ.get("LOCAL_MUSIC_MODEL_DIR", "").strip()
    return Path(configured) if configured else DEFAULT_MODEL_DIR


def is_available() -> bool:
    directory = model_dir()
    return (
        (directory / "config.json").is_file()
        and (directory / "model.safetensors").is_file()
        and (directory / "preprocessor_config.json").is_file()
    )


def _load_model() -> tuple[Any, Any, str]:
    global _MODEL, _PROCESSOR, _DEVICE, _LAST_LOAD_SECONDS
    if _MODEL is not None and _PROCESSOR is not None:
        return _MODEL, _PROCESSOR, _DEVICE
    with _MODEL_LOCK:
        if _MODEL is not None and _PROCESSOR is not None:
            return _MODEL, _PROCESSOR, _DEVICE
        directory = model_dir()
        if not is_available():
            raise FileNotFoundError(f"本地音乐模型未就绪: {directory}")
        import torch
        from transformers import AutoProcessor, MusicgenForConditionalGeneration

        started = time.time()
        torch.set_num_threads(max(1, min(12, os.cpu_count() or 4)))
        processor = AutoProcessor.from_pretrained(str(directory), local_files_only=True)
        model = MusicgenForConditionalGeneration.from_pretrained(
            str(directory),
            local_files_only=True,
            torch_dtype=torch.float32,
        )
        device = "cuda" if torch.cuda.is_available() else "cpu"
        model.to(device)
        model.eval()
        _PROCESSOR = processor
        _MODEL = model
        _DEVICE = device
        _LAST_LOAD_SECONDS = round(time.time() - started, 2)
        return _MODEL, _PROCESSOR, _DEVICE


def _generate_sync(prompt: str, duration: int, seed: int | None) -> tuple[bytes, int, dict[str, Any]]:
    import soundfile as sf
    import torch

    model, processor, device = _load_model()
    if seed is not None:
        torch.manual_seed(int(seed))
        if torch.cuda.is_available():
            torch.cuda.manual_seed_all(int(seed))
    inputs = processor(text=[prompt], padding=True, return_tensors="pt")
    inputs = {key: value.to(device) for key, value in inputs.items()}
    max_new_tokens = max(50, int(duration * 50))
    started = time.time()
    autocast = torch.autocast(
        device_type="cuda", dtype=torch.float16, enabled=(device == "cuda")
    )
    with torch.inference_mode(), autocast:
        audio_values = model.generate(
            **inputs,
            max_new_tokens=max_new_tokens,
            do_sample=True,
            guidance_scale=3.0,
            temperature=1.0,
            top_k=250,
        )
    generate_seconds = round(time.time() - started, 2)
    sampling_rate = int(getattr(model.config.audio_encoder, "sampling_rate", 32000))
    waveform = audio_values[0, 0].detach().cpu().float().numpy()
    buffer = io.BytesIO()
    sf.write(buffer, waveform, sampling_rate, format="WAV", subtype="PCM_16")
    audio = buffer.getvalue()
    meta = {
        "provider": "local-musicgen",
        "model": MODEL_REPO,
        "device": device,
        "sampling_rate": sampling_rate,
        "duration_seconds": duration,
        "max_new_tokens": max_new_tokens,
        "generate_seconds": generate_seconds,
        "load_seconds": _LAST_LOAD_SECONDS,
    }
    return audio, sampling_rate, meta


async def generate_music(
    prompt: str, duration: int = 10, seed: int | None = None
) -> tuple[bytes, int, dict[str, Any]]:
    """生成纯音乐 WAV 字节。阻塞的模型推理放到线程池，避免卡事件循环。"""
    if not is_available():
        raise FileNotFoundError(f"本地音乐模型未就绪: {model_dir()}")
    return await asyncio.to_thread(_generate_sync, prompt, duration, seed)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
