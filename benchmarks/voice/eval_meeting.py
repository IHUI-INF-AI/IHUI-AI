#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""双人会议模拟读数：单句的 3.48% 不能外推到业务会议。

做法：七轮"评审会"对话，男女两把免费 TTS 声线轮流，中间留 0.35 秒停顿，
拼成 45 秒音频；整段与流式两条腿各转一次。再做一条**同一文本、单人朗读**的对照，
用来分开"轮流发言"与"文本本身术语密度高"这两个变量。

这不是真实会议录音：没有抢话、口音、远场混响；它只回答一件事——
把业务术语（翻拍件/字错率/兜底/OCR）放进连续对话，读数会掉到哪。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/voice/eval_meeting.py --out <json>
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import time
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
SERVICE = ROOT.parents[1] / "apps" / "ai-service"
sys.path.insert(0, str(SERVICE))
sys.path.insert(0, str(ROOT.parents[0] / "perception"))

from eval_asr_truth import fold_numerals  # noqa: E402
from eval_ocr_truth import cer  # noqa: E402

MODEL_ROOT = Path(r"D:\IHUI-AI-models\faster-whisper")
OUT_DIR = Path(r"D:\DevCaches\Temp\meeting")
DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"
TURNS = [
    ("zh-CN-XiaoxiaoNeural", "各位，今天这场评审只定三件事，范围、排期和风险。"),
    ("zh-CN-YunxiNeural", "范围里最麻烦的是多栏票据，几何重排之后字错率从百分之五十六降到了百分之十五。"),
    ("zh-CN-XiaoxiaoNeural", "这个数字是翻拍件还是扫描件？"),
    ("zh-CN-YunxiNeural", "翻拍件。扫描件是百分之三点三，差距主要在行首的星号。"),
    ("zh-CN-XiaoxiaoNeural", "排期上我建议先上本地 OCR，视觉模型只做关系题兜底。"),
    ("zh-CN-YunxiNeural", "风险是模型额度随时会归零，所以必须有免费档接力，不能把充值当方案。"),
    ("zh-CN-XiaoxiaoNeural", "好，结论是范围不变、排期两周、风险走免费链。"),
]


def _write_wav(path: Path, data: np.ndarray) -> None:
    with wave.open(str(path), "wb") as fh:
        fh.setnchannels(1)
        fh.setsampwidth(2)
        fh.setframerate(16000)
        fh.writeframes((np.clip(data, -1, 1) * 32767).astype(np.int16).tobytes())


async def _synth(text: str, path: Path, voice: str) -> None:
    import edge_tts  # noqa: PLC0415 - 免费合成，惰性导入

    await edge_tts.Communicate(text, voice).save(str(path))


async def _build(name: str, turns: list[tuple[str, str]]) -> Path:
    from app.routers import voice_stt  # noqa: PLC0415 - 与主流程共用同一模型/解码层

    out = OUT_DIR
    out.mkdir(parents=True, exist_ok=True)
    chunks = []
    for idx, (voice, text) in enumerate(turns):
        mp3 = out / f"{name}-{idx}.mp3"
        if not mp3.exists():
            await _synth(text, mp3, voice)
        chunks.append(voice_stt._decode_with_av(str(mp3)).astype(np.float32))
        chunks.append(np.zeros(int(16000 * 0.35), dtype=np.float32))
    path = out / f"{name}.wav"
    _write_wav(path, np.concatenate(chunks))
    return path


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    from app.routers import voice_stt  # noqa: PLC0415

    voice_stt._WHISPER_MODEL_DIR = str(MODEL_ROOT / "small")
    voice_stt._whisper_model = None

    duo = asyncio.run(_build("meeting-duo", TURNS))
    single = asyncio.run(_build("meeting-single", [(DEFAULT_VOICE, text) for _voice, text in TURNS]))
    truth = "。".join(text for _voice, text in TURNS) + "。"

    model = voice_stt._get_whisper_model()
    started = time.perf_counter()
    duo_text = voice_stt._transcribe_sync(model, str(duo), "zh")
    duo_sec = round(time.perf_counter() - started, 2)

    seg_started = time.perf_counter()
    segments: list[dict] = []
    first_at = None
    full = ""
    for frame in voice_stt.iter_transcribe_segments(model, str(duo), "zh"):
        if frame.get("done"):
            full = frame.get("fullText") or full
            continue
        if first_at is None:
            first_at = round(time.perf_counter() - seg_started, 2)
        segments.append({"start": frame.get("start"), "end": frame.get("end"), "text": frame.get("text")})

    single_text = voice_stt._transcribe_sync(model, str(single), "zh")
    payload = {
        "durationSec": round(len(voice_stt._decode_with_av(str(duo))) / 16000, 2),
        "turns": len(TURNS),
        "truth": truth,
        "duo": {
            "text": duo_text,
            "cer": round(cer(fold_numerals(truth), fold_numerals(duo_text), core=True), 4),
            "sec": duo_sec,
            "streamCer": round(cer(fold_numerals(truth), fold_numerals(full), core=True), 4),
            "segments": segments,
            "firstSegSec": first_at,
        },
        "single": {
            "text": single_text,
            "cer": round(cer(fold_numerals(truth), fold_numerals(single_text), core=True), 4),
        },
    }
    Path(args.out).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"duo": payload["duo"]["cer"], "single": payload["single"]["cer"], "segments": len(segments)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
