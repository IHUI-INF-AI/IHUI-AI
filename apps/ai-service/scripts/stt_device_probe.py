# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""STT 设备探针:同一段语音在 CPU 与 GPU 上各转一遍,量真实耗时与可用性。

为什么要这个探针:实时对话的首响里 STT 是最大的一块 —— 本机 CPU int8 转写一句
9 秒语音实测 2707ms,而 RTX 3060 上的同模型通常快 5~10 倍。但 CUDA 能不能真跑起来
取决于 cuDNN/cuBLAS 的 DLL 是否齐,只有实跑才知道,不能靠"ctranslate2 报了 1 个
CUDA 设备"就下结论。

用法:
    .venv\\Scripts\\python.exe scripts\\stt_device_probe.py
"""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

MODEL_DIR = os.environ.get("WHISPER_MODEL_DIR", r"D:\IHUI-AI-models\faster-whisper\tiny")
SAMPLE_TEXT = (
    "李总,这条语音是专门用来测量转写耗时的,内容本身没有意义,"
    "请忽略里面提到的任何数字和结论。"
)
TMP_WAV = Path(r"D:\IHUI-AI-models\tmp-stt-probe.wav")


def synth_sample() -> Path:
    """用本地合成做一段测试语音(不依赖网络,和真实用户说话的音色分布接近)。"""
    from app.core import tts_piper

    if not tts_piper.available():
        raise SystemExit(f"本地合成模型不在位: {tts_piper.model_path()}")
    data = tts_piper._synthesize_wav_sync(SAMPLE_TEXT)
    TMP_WAV.parent.mkdir(parents=True, exist_ok=True)
    TMP_WAV.write_bytes(data)
    return TMP_WAV


def probe(device: str, compute: str) -> dict:
    from faster_whisper import WhisperModel

    if device == "cuda":
        from app.routers.voice_stt import _ensure_nvidia_dll_dirs

        _ensure_nvidia_dll_dirs()

    started = time.perf_counter()
    try:
        model = WhisperModel(MODEL_DIR, device=device, compute_type=compute)
    except Exception as exc:  # noqa: BLE001 - 本机 DLL 情况只能实跑
        return {
            "device": device,
            "compute": compute,
            "ok": False,
            "load_ms": int((time.perf_counter() - started) * 1000),
            "error": f"{type(exc).__name__}: {exc}",
        }
    load_ms = int((time.perf_counter() - started) * 1000)

    started = time.perf_counter()
    segments, _info = model.transcribe(str(TMP_WAV), language="zh", vad_filter=True)
    text = "".join(seg.text for seg in segments).strip()
    asr_ms = int((time.perf_counter() - started) * 1000)
    return {
        "device": device,
        "compute": compute,
        "ok": True,
        "load_ms": load_ms,
        "asr_ms": asr_ms,
        "text": text,
    }


def main() -> int:
    wav = synth_sample()
    print(f"[probe] 测试语音: {wav} ({wav.stat().st_size} 字节)")
    print(f"[probe] 模型目录: {MODEL_DIR}")

    results = []
    for device, compute in (("cpu", "int8"), ("cuda", "float16")):
        result = probe(device, compute)
        results.append(result)
        if result["ok"]:
            print(
                f"[ok  ] {device:<4} {compute:<8} 加载 {result['load_ms']}ms "
                f"转写 {result['asr_ms']}ms"
            )
            print(f"       {result['text'][:60]}")
        else:
            print(
                f"[fail] {device:<4} {compute:<8} 加载 {result['load_ms']}ms "
                f"{result['error'][:120]}"
            )

    cpu = next((r for r in results if r["device"] == "cpu" and r["ok"]), None)
    gpu = next((r for r in results if r["device"] == "cuda" and r["ok"]), None)
    if cpu and gpu:
        speedup = cpu["asr_ms"] / max(gpu["asr_ms"], 1)
        print(f"\n=== 结论 ===\nGPU 可用,转写加速 {speedup:.1f}x")
    elif gpu is None:
        print("\n=== 结论 ===\nGPU 不可用(多半是 cuDNN/cuBLAS DLL 缺失),STT 只能留 CPU")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
