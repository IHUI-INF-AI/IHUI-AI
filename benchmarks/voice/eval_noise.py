#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""加噪鲁棒性读数：干净的 3.48% 是上限，会议现场会掉到多少。

做法：同一批六条合成语音，按目标信噪比混入高斯白噪与"其他人说话"的拼接噪声
（babble 用同批另外五条语音循环移位叠加），再交给本地 small 转写、算字错率。
这不是真实会议录音，只说清一件事：噪声从 20 dB 降到 5 dB 时读数怎么变。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/voice/eval_noise.py --out <json> [--snr 20,10,5]
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
SERVICE = ROOT.parents[1] / "apps" / "ai-service"
sys.path.insert(0, str(SERVICE))
sys.path.insert(0, str(ROOT.parents[0] / "perception"))

from eval_asr_truth import TRUTH, fold_numerals  # noqa: E402
from eval_ocr_truth import cer  # noqa: E402

MODEL_ROOT = Path(r"D:\IHUI-AI-models\faster-whisper")
OUT_DIR = Path(r"D:\DevCaches\Temp\noise-audio")


def _write_wav(path: Path, data: np.ndarray) -> None:
    with wave.open(str(path), "wb") as fh:
        fh.setnchannels(1)
        fh.setsampwidth(2)
        fh.setframerate(16000)
        fh.writeframes((np.clip(data, -1.0, 1.0) * 32767).astype(np.int16).tobytes())


def _mix(speech: np.ndarray, noise: np.ndarray, snr_db: float) -> np.ndarray:
    noise = np.tile(noise, int(np.ceil(len(speech) / len(noise))))[: len(speech)]
    sp = float(np.mean(speech.astype(np.float64) ** 2))
    nz = float(np.mean(noise.astype(np.float64) ** 2)) or 1e-9
    return (speech + noise * np.sqrt(sp / (nz * 10 ** (snr_db / 10)))).astype(np.float32)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--snr", default="20,10,5")
    args = parser.parse_args()

    from app.routers import voice_stt  # noqa: PLC0415

    model_dir = MODEL_ROOT / "small"
    os.environ["WHISPER_MODEL_DIR"] = str(model_dir)
    voice_stt._WHISPER_MODEL_DIR = str(model_dir)
    voice_stt._whisper_model = None
    from app.services.sag2_lexical.media_text import transcribe_media  # noqa: PLC0415

    items = json.loads(TRUTH.read_text(encoding="utf-8"))["items"]
    out_dir = OUT_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    audio = {}
    for item in items:
        arr = voice_stt._decode_with_av(str(TRUTH.parent / "audio" / item["file"]))
        rms = float(np.sqrt(np.mean(arr.astype(np.float64) ** 2))) or 1.0
        audio[item["file"]] = (arr / rms * 0.08).astype(np.float32)

    rng = np.random.default_rng(20261203)
    rows = []
    for snr in [float(part) for part in args.snr.split(",") if part.strip()]:
        for item in items:
            speech = audio[item["file"]]
            white = rng.standard_normal(len(speech)).astype(np.float32)
            babble = np.zeros(len(speech), dtype=np.float32)
            for other, arr in audio.items():
                if other != item["file"]:
                    babble += np.roll(np.tile(arr, int(np.ceil(len(speech) / len(arr))))[: len(speech)], int(rng.integers(0, max(1, len(speech)))))
            babble = (babble / 5.0).astype(np.float32)
            for kind, noise in (("white", white), ("babble", babble)):
                path = out_dir / f"{Path(item['file']).stem}-{kind}-{int(snr)}.wav"
                _write_wav(path, _mix(speech, noise, snr))
                text, _engine, reason = transcribe_media(str(path))
                rows.append(
                    {
                        "file": item["file"],
                        "kind": kind,
                        "snr": snr,
                        "truth": item["text"],
                        "text": text or "",
                        "reason": reason,
                        "cer": round(cer(fold_numerals(item["text"]), fold_numerals(text or ""), core=True), 4),
                    }
                )

    summary = {}
    for snr in sorted({row["snr"] for row in rows}):
        summary[str(snr)] = {}
        for kind in ("white", "babble"):
            vals = [row["cer"] for row in rows if row["snr"] == snr and row["kind"] == kind]
            summary[str(snr)][kind] = round(sum(vals) / len(vals), 4)
    payload = {"model": "small", "snr": summary, "rows": rows}
    Path(args.out).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
