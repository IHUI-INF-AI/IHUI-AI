#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""语音转写的可复现读数：合成语音（真值已知）→ 本地 faster-whisper → 字符错误率。

为什么用合成语音当尺子：
- 会议录音没有真值，量出来的"感觉还行"不能当验收；
- edge-tts 是仓库既有的免费合成通道（零 key 零成本），文本就是真值；
- 代价必须说清：合成语音干净，量到的是**上限**，不是嘈杂现场的下限。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/voice/eval_asr_truth.py --out <json> [--models small,tiny]
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SERVICE = ROOT.parents[1] / "apps" / "ai-service"
sys.path.insert(0, str(SERVICE))
sys.path.insert(0, str(ROOT.parents[0] / "perception"))

from eval_ocr_truth import cer, norm  # noqa: E402

TRUTH = ROOT / "fixtures" / "asr-truth.json"
AUDIO_DIR = ROOT / "fixtures" / "audio"
MODEL_ROOT = Path(r"D:\IHUI-AI-models\faster-whisper")

#: 中文数字 → 阿拉伯数字：不折一下，量到的是"写法不同"而不是"听错"。
#: 真值写「三千六百毫秒」，模型输出「3600毫秒」——两者都对，直接比会凭空多出 33%。
_DIGITS = {"零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}
_UNITS = {"十": 10, "百": 100, "千": 1000}


def _cn_run(match: re.Match) -> str:
    total = section = digit = 0
    for ch in match.group(0):
        if ch in _DIGITS:
            digit = _DIGITS[ch]
        elif ch in _UNITS:
            section += (digit or 1) * _UNITS[ch]
            digit = 0
        elif ch == "万":
            total = (total + section + digit) * 10000
            section = digit = 0
    return str(total + section + digit)


def fold_numerals(text: str) -> str:
    return re.sub(r"[零一二两三四五六七八九十百千万]+", _cn_run, text or "")


async def synthesize(text: str, path: Path, voice: str, rate: str = "+0%") -> None:
    import edge_tts  # noqa: PLC0415 - 免费合成，惰性导入

    communicate = edge_tts.Communicate(text, voice=voice, rate=rate)
    await communicate.save(str(path))


def ensure_audio(items: list[dict], voice: str) -> list[str]:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    missing = [item for item in items if not (AUDIO_DIR / item["file"]).exists()]
    for item in missing:
        asyncio.run(synthesize(item["text"], AUDIO_DIR / item["file"], voice))
    return [item["file"] for item in missing]


def duration_seconds(path: Path) -> float | None:
    """mp3 时长：先问 PyAV（转写链路本来就依赖它），没有再试 mutagen；都量不到就 None。"""
    try:
        import av  # noqa: PLC0415

        with av.open(str(path)) as container:
            if container.duration:
                return round(float(container.duration) / 1_000_000, 2)
    except Exception:  # noqa: BLE001 - 量不到不是错误
        pass
    try:
        from mutagen.mp3 import MP3  # noqa: PLC0415

        return round(float(MP3(str(path)).info.length), 2)
    except Exception:  # noqa: BLE001 - 缺包/坏文件都当作量不到
        return None


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default=str(Path(r"D:\DevCaches\Temp\asr-truth.json")))
    parser.add_argument("--models", default="small,tiny")
    args = parser.parse_args()

    payload = json.loads(TRUTH.read_text(encoding="utf-8"))
    items = payload["items"]
    voice = payload.get("voice", "zh-CN-XiaoxiaoNeural")
    synthesized = ensure_audio(items, voice)
    from app import routers as _routers_pkg  # noqa: PLC0415 - 只为复位模型单例
    from app.routers import voice_stt as _voice_stt  # noqa: PLC0415

    result: dict = {
        "voice": voice,
        "synthesized": synthesized,
        "prompt": _voice_stt._WHISPER_INITIAL_PROMPT,
        "models": [],
    }
    for size in [part.strip() for part in args.models.split(",") if part.strip()]:
        model_dir = MODEL_ROOT / size
        if not (model_dir / "model.bin").exists():
            result["models"].append({"size": size, "reason": f"missing-model:{model_dir}"})
            continue
        os.environ["WHISPER_MODEL_DIR"] = str(model_dir)
        # 换模型必须清单例 + 重指目录：模块级 `_whisper_model` 一旦加载就不再看环境变量，
        # 而 `_WHISPER_MODEL_DIR` 是**导入时**读的常量。只改 env 不重指常量，第二个尺寸
        # 会悄悄复用第一个模型，量出一模一样的假读数（实测踩过：small 与 tiny 读数逐字相同）。
        _voice_stt._WHISPER_MODEL_DIR = str(model_dir)
        _voice_stt._whisper_model = None
        from app.services.sag2_lexical.media_text import transcribe_media  # noqa: PLC0415

        # 预热：模型首次加载要几十秒，算进单条耗时会污染 P50/P95。预热耗时单独记。
        warm_started = time.perf_counter()
        transcribe_media(str(AUDIO_DIR / items[0]["file"]))
        warmup = round(time.perf_counter() - warm_started, 2)

        rows = []
        for item in items:
            path = AUDIO_DIR / item["file"]
            started = time.perf_counter()
            text, engine, reason = transcribe_media(str(path))
            cost = round(time.perf_counter() - started, 2)
            seconds = duration_seconds(path)
            rows.append(
                {
                    "file": item["file"],
                    "kind": item["kind"],
                    "truth": item["text"],
                    "text": text or "",
                    "engine": engine,
                    "reason": reason,
                    "sec": cost,
                    "audioSec": seconds,
                    "rtf": round(cost / seconds, 2) if seconds else None,
                    "cer": round(cer(fold_numerals(item["text"]), fold_numerals(text or ""), core=True), 4),
                    "cerRaw": round(cer(item["text"], text or "", core=True), 4),
                }
            )
        avg = round(sum(row["cer"] for row in rows) / len(rows), 4)
        avg_raw = round(sum(row["cerRaw"] for row in rows) / len(rows), 4)
        result["models"].append(
            {
                "size": size,
                "rows": rows,
                "cerAvg": avg,
                "cerAvgRaw": avg_raw,
                "warmupSec": warmup,
                "secAvg": round(sum(row["sec"] for row in rows) / len(rows), 2),
                "empty": sum(1 for row in rows if not norm(row["text"], core=True)),
            }
        )
    Path(args.out).write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print("done")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
