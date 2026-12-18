#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""号池云端转写的对照读数：同一批合成语音交给 Gemini 转写档，算字错率。

为什么单列一条：本地 faster-whisper small 是默认（免费、离线、3.48%），
但号池里有一条 Google 的转写专用档，得量出它到底比本地好多少、代价是什么。
代价已知且要写明：免费额度小（实测第 6 条撞 429），必须走代理，音频要出本机。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/voice/eval_cloud_asr.py --out <json> [--model gemini-3.5-transcribe]
"""

from __future__ import annotations

import argparse
import base64
import json
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent
SERVICE = ROOT.parents[1] / "apps" / "ai-service"
sys.path.insert(0, str(SERVICE))
sys.path.insert(0, str(ROOT.parents[0] / "perception"))

from eval_asr_truth import TRUTH, fold_numerals  # noqa: E402
from eval_ocr_truth import cer  # noqa: E402

PROMPT = "请把这段音频逐字转写成简体中文，只输出转写文本，不要标点以外的任何说明。"


def _native_root() -> tuple[str, str]:
    from app.services.sag2_lexical.vision_text import _credential  # noqa: PLC0415

    base, key = _credential("gemini")
    if not key:
        raise SystemExit("gemini:missing-key（号池里没有可用的 Google 键）")
    return base.removesuffix("/openai").rstrip("/"), key


def _transcribe(path: Path, root: str, key: str, model: str, attempts: int, pause: float):
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": PROMPT},
                    {
                        "inline_data": {
                            "mime_type": "audio/mp3",
                            "data": base64.b64encode(path.read_bytes()).decode(),
                        }
                    },
                ]
            }
        ]
    }
    url = f"{root}/models/{model}:generateContent?key={key}"
    last = ""
    for attempt in range(1, attempts + 1):
        started = time.perf_counter()
        try:
            res = requests.post(url, json=payload, timeout=120)
        except requests.RequestException as exc:
            last = f"network:{type(exc).__name__}"
        else:
            body = res.json()
            if res.status_code == 200:
                text = ""
                for cand in body.get("candidates") or []:
                    for part in (cand.get("content") or {}).get("parts") or []:
                        text += part.get("text") or ""
                return text.strip(), round(time.perf_counter() - started, 2), attempt, ""
            last = f"http-{res.status_code}"
            if res.status_code not in (429, 500, 502, 503, 504):
                return "", round(time.perf_counter() - started, 2), attempt, str(body)[:240]
        if attempt < attempts:
            time.sleep(pause * attempt)
    return "", 0.0, attempts, last


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="gemini-3.5-transcribe")
    parser.add_argument("--out", required=True)
    parser.add_argument("--attempts", type=int, default=4)
    parser.add_argument("--pause", type=float, default=8.0)
    args = parser.parse_args()

    root, key = _native_root()
    items = json.loads(TRUTH.read_text(encoding="utf-8"))["items"]
    rows = []
    for item in items:
        audio = TRUTH.parent / "audio" / item["file"]
        text, sec, tries, error = _transcribe(audio, root, key, args.model, args.attempts, args.pause)
        rows.append(
            {
                "file": item["file"],
                "kind": item["kind"],
                "truth": item["text"],
                "text": text,
                "cer": round(cer(fold_numerals(item["text"]), fold_numerals(text), core=True), 4) if text else None,
                "sec": sec,
                "tries": tries,
                "error": error,
            }
        )

    ok = [row for row in rows if row["cer"] is not None]
    payload = {
        "model": args.model,
        "endpoint": root,
        "cerAvg": round(sum(row["cer"] for row in ok) / len(ok), 4) if ok else None,
        "ok": len(ok),
        "total": len(rows),
        "rows": rows,
    }
    Path(args.out).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{args.model}: {len(ok)}/{len(rows)} cerAvg={payload['cerAvg']}")
    for row in rows:
        print(f"{row['file']} cer={row['cer']} tries={row['tries']} err={row['error'] or '-'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
