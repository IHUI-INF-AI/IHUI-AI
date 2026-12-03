#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

r"""真实会议录音读数：AISHELL-4 远场多人会议，用人工 TextGrid 当真值。

为什么必须补这一条：此前所有会议读数都是 TTS 合成（双人轮流），没有抢话、口音、
远场混响。AISHELL-4 是真会议室里 8 人阵列录的 6 人讨论，TextGrid 是人工转写，
两者一起才能回答"真实会议到底掉到多少"。

口径：
- 真值 = TextGrid 六个说话人层里所有非空、非 `<%>` 噪声标记的区间，按开始时间拼接；
- 预测 = faster-whisper small 整段转写（默认 VAD）；
- 字错率 = 去标点/空白、数字归一后的 Levenshtein / 真值字数（rapidfuzz 加速）。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/voice/eval_real_meeting.py \
        --flac D:\DevCaches\Temp\aishell4-L_R004S01C01.flac \
        --textgrid D:\DevCaches\Temp\aishell4-L_R004S01C01.TextGrid \
        --out D:\DevCaches\Temp\real-meeting.json
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import wave
from pathlib import Path

import numpy as np

try:  # 有 rapidfuzz 走 C++，没有就退回纯 Python（9k 字约几十秒，仍可复现）
    from rapidfuzz.distance import Levenshtein

    def _distance(a: str, b: str) -> int:
        return int(Levenshtein.distance(a, b))

except ImportError:  # pragma: no cover - 只在没装加速库的环境走
    def _distance(a: str, b: str) -> int:
        from eval_ocr_truth import edit_distance

        return edit_distance(a, b)

ROOT = Path(__file__).resolve().parent
SERVICE = ROOT.parents[1] / "apps" / "ai-service"
sys.path.insert(0, str(SERVICE))
sys.path.insert(0, str(ROOT.parents[0] / "perception"))

from eval_asr_truth import fold_numerals  # noqa: E402
from eval_ocr_truth import norm  # noqa: E402

MODEL_ROOT = Path(r"D:\IHUI-AI-models\faster-whisper")
ID_RE = re.compile(r"^[零幺一二三四五六七八九十]+$")


def _write_wav(path: Path, data: np.ndarray, sr: int = 16000) -> None:
    with wave.open(str(path), "wb") as fh:
        fh.setnchannels(1)
        fh.setsampwidth(2)
        fh.setframerate(sr)
        fh.writeframes((np.clip(data, -1, 1) * 32767).astype(np.int16).tobytes())


def read_textgrid(path: str) -> tuple[list[dict], float]:
    """解析 TextGrid 的 IntervalTier：返回区间与总时长。"""
    lines = Path(path).read_text(encoding="utf-8", errors="replace").splitlines()
    xmax = 0.0
    rows: list[dict] = []
    speaker = ""
    current: dict | None = None
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("xmax =") and xmax == 0.0:
            xmax = float(stripped.split("=", 1)[1])
        elif stripped.startswith("name ="):
            speaker = stripped.split("=", 1)[1].strip().strip('"')
        elif stripped.startswith("intervals ["):
            current = {"speaker": speaker, "start": 0.0, "end": 0.0, "text": ""}
        elif current is not None and stripped.startswith("xmin ="):
            current["start"] = float(stripped.split("=", 1)[1])
        elif current is not None and stripped.startswith("xmax ="):
            current["end"] = float(stripped.split("=", 1)[1])
        elif current is not None and stripped.startswith("text ="):
            text = stripped.split("=", 1)[1].strip()
            if text.startswith('"') and text.endswith('"'):
                text = text[1:-1]
            text = re.sub(r"<[^>]+>", "", text.replace('""', '"')).strip()
            # 前 7 个区间是说话人报编号（"零零幺"…），不是会议内容，按短数字区间剔除
            if text and not (ID_RE.match(text) and current["end"] - current["start"] < 3):
                current["text"] = text
                rows.append(current)
            current = None
    rows.sort(key=lambda row: (row["start"], row["end"]))
    return rows, xmax


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--flac", required=True)
    parser.add_argument("--textgrid", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--model", default="small")
    args = parser.parse_args()

    from app.routers import voice_stt  # noqa: PLC0415

    voice_stt._WHISPER_MODEL_DIR = str(MODEL_ROOT / args.model)
    voice_stt._whisper_model = None
    model = voice_stt._get_whisper_model()

    wav = Path(args.flac).with_suffix(".16k.wav")
    if not wav.exists():
        started = time.perf_counter()
        _write_wav(wav, voice_stt._decode_with_av(args.flac))
        decode_sec = round(time.perf_counter() - started, 2)
    else:
        decode_sec = 0.0

    rows, total_sec = read_textgrid(args.textgrid)
    truth = "".join(row["text"] for row in rows)

    started = time.perf_counter()
    hyp = voice_stt._transcribe_sync(model, str(wav), "zh")
    whole_sec = round(time.perf_counter() - started, 2)

    ref = norm(fold_numerals(truth), core=True)
    got = norm(fold_numerals(hyp), core=True)
    cer = round(_distance(ref, got) / len(ref), 4) if ref else 0.0

    seg_started = time.perf_counter()
    segments = 0
    first_at = None
    stream_text = ""
    for frame in voice_stt.iter_transcribe_segments(model, str(wav), "zh"):
        if frame.get("done"):
            stream_text = frame.get("fullText") or stream_text
            continue
        if first_at is None:
            first_at = round(time.perf_counter() - seg_started, 2)
        segments += 1

    stream_cer = round(
        _distance(ref, norm(fold_numerals(stream_text), core=True)) / len(ref), 4
    ) if ref else 0.0

    payload = {
        "source": "AISHELL-4",
        "session": Path(args.flac).stem,
        "model": args.model,
        "durationSec": round(total_sec, 2),
        "speakers": sorted({row["speaker"] for row in rows}),
        "speechIntervals": len(rows),
        "truthChars": len(ref),
        "decodeSec": decode_sec,
        "whole": {"sec": whole_sec, "rtf": round(whole_sec / total_sec, 3), "cer": cer, "text": hyp},
        "stream": {
            "sec": round(time.perf_counter() - seg_started, 2),
            "segments": segments,
            "firstSegSec": first_at,
            "cer": stream_cer,
        },
        "truth": truth[:2000],
    }
    Path(args.out).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: payload[k] for k in ("durationSec", "truthChars", "whole", "stream")}, ensure_ascii=False)[:500])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
