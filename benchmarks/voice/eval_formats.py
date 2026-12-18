#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""容器格式与长音频的读数：mp3 / m4a(AAC 44.1k 立体声) / WAV 三容器同一内容，
转写逐字是否一致；再把六条拼成 39 秒「会议」量整段与流式两条腿的耗时与字错率。

为什么单独量这一层：2026-12-03 修的那个缺陷是「mp3/m4a 会议录音 100% 失败」，
修完只证明了「不报错」，没证明「换个容器读数不变」。真实会议室里拿到的可能是
手机 m4a、也可能是 44.1k 立体声，必须先证明解码链对容器不敏感。

本机 `ffmpeg` 只是占位脚本（不是真转码器），所以转码用 PyAV 自己做。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/voice/eval_formats.py --out <json>
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import wave
from pathlib import Path

import av
import numpy as np

ROOT = Path(__file__).resolve().parent
SERVICE = ROOT.parents[1] / "apps" / "ai-service"
sys.path.insert(0, str(SERVICE))
sys.path.insert(0, str(ROOT))

os.environ.setdefault("WHISPER_MODEL_DIR", r"D:\IHUI-AI-models\faster-whisper\small")

from app.routers import voice_stt as vs  # noqa: E402
from app.services.sag2_lexical.media_text import transcribe_media  # noqa: E402

import eval_asr_truth as bench  # noqa: E402

TRUTH = ROOT / "fixtures" / "asr-truth.json"
AUDIO_DIR = ROOT / "fixtures" / "audio"


def transcode(src: Path, dst: Path, codec: str, rate: int = 44100, layout: str = "stereo") -> None:
    """PyAV 转码：mp3 → aac(m4a) / pcm_s16le(wav)，刻意改成 44.1k 立体声以覆盖重采样。"""
    sample_fmt = "fltp" if codec == "aac" else "s16"
    inp = av.open(str(src))
    out = av.open(str(dst), mode="w")
    try:
        stream = out.add_stream(codec, rate=rate)
        stream.layout = layout
        resampler = av.AudioResampler(format=sample_fmt, layout=layout, rate=rate)
        for frame in inp.decode(audio=0):
            for rf in resampler.resample(frame) or []:
                for packet in stream.encode(rf):
                    out.mux(packet)
        for packet in stream.encode(None):
            out.mux(packet)
    finally:
        out.close()
        inp.close()


def build_long(items: list[dict], dst: Path, gap: float = 0.4) -> float:
    """六条之间留 0.4 秒静音拼成一条长音频，返回秒数。"""
    parts: list[np.ndarray] = []
    for item in items:
        parts.append(vs._decode_with_av(str(AUDIO_DIR / item["file"])))
        parts.append(np.zeros(int(16000 * gap), dtype=np.float32))
    long = np.concatenate(parts)
    with wave.open(str(dst), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(16000)
        handle.writeframes((np.clip(long, -1, 1) * 32767).astype("<i2").tobytes())
    return round(len(long) / 16000, 1)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default=str(Path(r"D:\DevCaches\Temp\asr-formats.json")))
    parser.add_argument("--repeats", type=int, default=2, help="长音频两条腿各跑几次（冷启动另记）")
    args = parser.parse_args()

    payload = json.loads(TRUTH.read_text(encoding="utf-8"))
    items = payload["items"]
    work = Path(r"D:\DevCaches\Temp\asr-formats")
    work.mkdir(parents=True, exist_ok=True)

    # 预热：首载模型不算进耗时
    transcribe_media(str(AUDIO_DIR / items[0]["file"]))

    result: dict = {"prompt": vs._WHISPER_INITIAL_PROMPT, "formats": [], "long": {}}

    for name, codec, ext in (
        ("mp3", None, ""),
        ("m4a-aac-44k-stereo", "aac", ".m4a"),
        ("wav-44k-stereo", "pcm_s16le", ".wav"),
    ):
        rows = []
        for item in items:
            src = AUDIO_DIR / item["file"]
            path = src
            if codec:
                path = work / f"{src.stem}.{name}{ext}"
                if not path.exists():
                    transcode(src, path, codec=codec)
            started = time.perf_counter()
            text, engine, reason = transcribe_media(str(path))
            rows.append(
                {
                    "file": item["file"],
                    "cer": round(
                        bench.cer(bench.fold_numerals(item["text"]), bench.fold_numerals(text or ""), core=True), 4
                    ),
                    "text": text or "",
                    "chars": bench.norm(text or "", core=True),
                    "engine": engine,
                    "reason": reason,
                    "sec": round(time.perf_counter() - started, 2),
                    "bytes": path.stat().st_size,
                }
            )
        result["formats"].append(
            {
                "format": name,
                "rows": rows,
                "cerAvg": round(sum(r["cer"] for r in rows) / len(rows), 4),
                "empty": sum(1 for r in rows if not r["chars"]),
                "secAvg": round(sum(r["sec"] for r in rows) / len(rows), 2),
                "charsSameAsMp3": [
                    r["chars"] == result["formats"][0]["rows"][i]["chars"] for i, r in enumerate(rows)
                ]
                if result["formats"]
                else None,
            }
        )

    long_path = work / "long-meeting.wav"
    seconds = build_long(items, long_path)
    truth = "".join(item["text"] for item in items)
    model = vs._get_whisper_model()
    transcribe_media(str(long_path))  # 长音频自身再预热一次

    whole, stream = [], []
    for _ in range(max(1, args.repeats)):
        started = time.perf_counter()
        text, _engine, _reason = transcribe_media(str(long_path))
        whole.append(
            {
                "sec": round(time.perf_counter() - started, 2),
                "cer": round(bench.cer(bench.fold_numerals(truth), bench.fold_numerals(text or ""), core=True), 4),
            }
        )

        started = time.perf_counter()
        frames = list(vs.iter_transcribe_segments(model, str(long_path)))
        tail = frames[-1]
        stream.append(
            {
                "sec": round(time.perf_counter() - started, 2),
                "segments": tail["segmentCount"],
                "firstSegEnd": frames[0]["end"],
                "monotonic": all(frames[i]["start"] <= frames[i + 1]["start"] for i in range(len(frames) - 2)),
                "cer": round(
                    bench.cer(bench.fold_numerals(truth), bench.fold_numerals(tail["fullText"]), core=True), 4
                ),
            }
        )

    result["long"] = {
        "audioSec": seconds,
        "whole": whole,
        "wholeRTF": [round(r["sec"] / seconds, 3) for r in whole],
        "stream": stream,
        "streamRTF": [round(r["sec"] / seconds, 3) for r in stream],
    }

    Path(args.out).write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print("done")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
