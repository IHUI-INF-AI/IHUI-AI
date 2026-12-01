# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""本地合成(piper)首块探针:对比 edge-tts 的往返抖动。

要回答的问题只有一个:换成完全本地的合成之后,第一块音频离"说完最后一个音节"
还有多远。edge-tts 实测首字节 1.0~3.4 秒(往返抖动主导);如果本地合成能压到几十毫秒,
首响的天花板就不再是网络,而是模型本身。

用法:
    apps/ai-service/.venv/Scripts/python.exe scripts/tts_piper_probe.py
"""

from __future__ import annotations

import os
import time
from pathlib import Path

DEFAULT_MODEL = Path(r"D:\IHUI-AI-models\piper\zh\zh_CN\huayan\medium\zh_CN-huayan-medium.onnx")

SHORT = "你好,我在这儿。"
LONG = "晚上适合做轻度有氧,比如快走二十分钟。"


def main() -> int:
    model_path = os.environ.get("PIPER_MODEL_PATH") or str(DEFAULT_MODEL)
    if not Path(model_path).is_file():
        print(f"[probe] 模型不在位: {model_path}")
        return 2

    from piper import PiperVoice

    t = time.perf_counter()
    voice = PiperVoice.load(model_path)
    load_ms = int((time.perf_counter() - t) * 1000)
    print(f"[probe] 模型加载 {load_ms} 毫秒 ({Path(model_path).name})")

    for label, text in (("短句", SHORT), ("长句", LONG)):
        t = time.perf_counter()
        first_chunk_ms: int | None = None
        total_bytes = 0
        chunks = 0
        for chunk in voice.synthesize(text):
            chunks += 1
            total_bytes += len(chunk.audio_int16_bytes)
            if first_chunk_ms is None:
                first_chunk_ms = int((time.perf_counter() - t) * 1000)
        total_ms = int((time.perf_counter() - t) * 1000)
        print(
            f"[probe] {label}({len(text)} 字): 首块 {first_chunk_ms} ms / "
            f"全段 {total_ms} ms / {chunks} 块 / {total_bytes} 字节"
        )

    t = time.perf_counter()
    first_chunk_ms = None
    for chunk in voice.synthesize(SHORT):
        if first_chunk_ms is None:
            first_chunk_ms = int((time.perf_counter() - t) * 1000)
            break
    print(f"[probe] 热态短句首块: {first_chunk_ms} ms")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
