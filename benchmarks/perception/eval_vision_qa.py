#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""图表理解的读数：合成图表（真值由生成参数确定）→ 视觉模型问答 → 命中率与延迟。

为什么不拿真实界面截图自评：截图没有"这张图说明了什么"的真值，自评等于自己给自己打分。
图表真值唯一确定（见 `gen_chart_fixtures.py`），能复现、能对账。

口径：
- 命中 = 去过空白/百分号/单位后，真值出现在答案里（"210" 命中 "210 件"）；
- 拒答（「图中未显示」）算不命中，并单独计数——它至少诚实，比编一个数好。

用法（境外模型需要代理）：
    $env:HTTPS_PROXY="http://127.0.0.1:7897"; $env:HTTP_PROXY="http://127.0.0.1:7897"
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/eval_vision_qa.py --out <json>
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SERVICE = ROOT.parents[1] / "apps" / "ai-service"
sys.path.insert(0, str(SERVICE))

from app.services.sag2_lexical import vision_text  # noqa: E402

TRUTH = ROOT / "fixtures" / "chart-truth.json"
REAL_TRUTH = ROOT / "fixtures" / "real-ui-truth.json"
IMG_DIR = ROOT / "fixtures" / "images"
REPO = ROOT.parents[1]

#: 只按需问的几档：商用闪速档（余额随时可能归零）、免费档、以及号池里的 Google 档
#: （2026-12-03 实测：号池 gemini 键有余量，gemini-2.5-flash 已下线 404，3.5-flash-lite 可用）。
CHAINS = {
    "agnes-3.0-flash": (("agnes", "agnes-3.0-flash", 60),),
    "nemotron-free": (("openrouter", "nvidia/nemotron-3.5-super-vl:free", 180),),
    "gemini-3.5-flash-lite": (("gemini", "gemini-3.5-flash-lite", 90),),
    "gemini-3.8-flash": (("gemini", "gemini-3.8-flash", 90),),
}


def _norm(text: str) -> str:
    body = (text or "").strip()
    for unit in ("万元", "毫秒", "件", "元", "个", "%", "％", "，", "。", "、", " "):
        body = body.replace(unit, "")
    return body.lower()


def _answer_with_retry(path: Path, question: str, chain: tuple, *, attempts: int = 3, pause: float = 4.0):
    """429/超时不是"答不出来"，而是"这一档现在排不上"——必须重试，且要把重试次数记下来。

    免费档（nemotron）实测每分钟只放少量请求：连打 12 条会整片 429。不重试就会把
    "被限流"误记成"看不懂图"，那是量具在骗人。
    """
    last = (None, "none", "no-attempt")
    for index in range(attempts):
        answer, engine, reason = vision_text.answer_image(str(path), question, chain=chain)
        if answer is not None:
            return answer, engine, reason, index
        last = (answer, engine, reason)
        retryable = any(tag in reason for tag in ("http-429", "http-503", "Timeout", "URLError", "http-500"))
        if not retryable or index == attempts - 1:
            break
        time.sleep(pause * (index + 1))
    return (*last, attempts)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default=str(Path(r"D:\DevCaches\Temp\vision-qa.json")))
    parser.add_argument("--models", default="agnes-3.0-flash,nemotron-free")
    parser.add_argument("--attempts", type=int, default=3)
    parser.add_argument("--pause", type=float, default=3.0, help="每条之间的间隔秒数（免费档限流）")
    parser.add_argument(
        "--truth",
        default="",
        help="换真值文件：relative-to-fixtures 的 chart-truth.json，或 real-ui 表示真实界面截图那一档",
    )
    args = parser.parse_args()

    if args.truth == "real-ui":
        truth = json.loads(REAL_TRUTH.read_text(encoding="utf-8"))["images"]
    elif args.truth:
        truth = json.loads(Path(args.truth).read_text(encoding="utf-8"))["images"]
    else:
        truth = json.loads(TRUTH.read_text(encoding="utf-8"))["images"]
    result: dict = {"providers": list(CHAINS), "truth": args.truth or "chart", "models": []}
    for name in [part.strip() for part in args.models.split(",") if part.strip()]:
        chain = CHAINS.get(name)
        if not chain:
            result["models"].append({"model": name, "reason": "unknown-chain"})
            continue
        rows = []
        for item in truth:
            raw = item["file"]
            path = Path(raw) if Path(raw).is_absolute() else (REPO / raw if "/" in raw else IMG_DIR / raw)
            for qa in item["questions"]:
                started = time.perf_counter()
                answer, engine, reason, tries = _answer_with_retry(path, qa["q"], chain, attempts=args.attempts)
                cost = round(time.perf_counter() - started, 2)
                hit = answer is not None and _norm(qa["answer"]) in _norm(answer)
                rows.append(
                    {
                        "file": item["file"],
                        "kind": item["kind"],
                        "q": qa["q"],
                        "truth": qa["answer"],
                        "answer": answer or "",
                        "engine": engine,
                        "reason": reason,
                        "sec": cost,
                        "tries": tries,
                        "hit": hit,
                        "refused": "图中未显示" in (answer or ""),
                    }
                )
                time.sleep(args.pause)
        total = len(rows)
        result["models"].append(
            {
                "model": name,
                "rows": rows,
                "hit": sum(1 for r in rows if r["hit"]),
                "total": total,
                "acc": round(sum(1 for r in rows if r["hit"]) / total, 4) if total else 0.0,
                "refused": sum(1 for r in rows if r["refused"]),
                "secAvg": round(sum(r["sec"] for r in rows) / total, 2) if total else None,
            }
        )
    Path(args.out).write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print("done")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
