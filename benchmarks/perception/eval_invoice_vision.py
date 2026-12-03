#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""票据字段的视觉兜底读数：几何重排救不了倾斜件时，模型能不能把字段读对。

与 `eval_invoice_fields.py` 分工：
- 那个量的是**整页行序**（CER，几何/表单两条路），病根是竖排窄条被当栏间沟；
- 这个只问**四个自足字段**（号码、价税合计、税额、开票人），看视觉模型在
  clean/tilt/photo 三档上能否直接答对。它不证明"模型能替代 OCR 读数"，
  只回答"字段级兜底值不值得留"。

用法（境外模型需要代理）：
    $env:HTTPS_PROXY="http://127.0.0.1:7897"; $env:HTTP_PROXY="http://127.0.0.1:7897"
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/eval_invoice_vision.py --out <json>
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

IMGS = ROOT / "fixtures" / "images"
CHAIN = (("gemini", "gemini-3.5-flash-lite", 90),)
CASES = [
    ("发票号码是多少？只输出号码。", ["24312000000123456789"]),
    ("价税合计（小写）是多少？只输出金额。", ["1,376.94", "1376.94"]),
    ("税额是多少？只输出金额。", ["77.94"]),
    ("开票人是谁？只输出姓名。", ["李春川"]),
]
VARIANTS = ("clean", "tilt", "photo")


def _norm(text: str) -> str:
    return re.sub(r"[\s,，¥￥]", "", text or "")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--attempts", type=int, default=3)
    parser.add_argument("--pause", type=float, default=2.0)
    args = parser.parse_args()

    rows = []
    for variant in VARIANTS:
        img = IMGS / f"invoice-layout__{variant}.jpg"
        for question, expects in CASES:
            got, engine, reason = None, None, None
            for attempt in range(args.attempts):
                got, engine, reason = vision_text.answer_image(str(img), question, chain=CHAIN)
                if got:
                    break
                time.sleep(3 * (attempt + 1))
            ok = any(_norm(expect) in _norm(got or "") for expect in expects)
            rows.append(
                {"variant": variant, "question": question, "got": got, "engine": engine, "reason": reason, "ok": ok}
            )
            print(variant, question, "->", got, engine, ok, flush=True)
            time.sleep(args.pause)

    hits = sum(row["ok"] for row in rows)
    payload = {"generatedAt": time.strftime("%Y-%m-%d"), "chain": CHAIN[0][1], "hits": hits, "total": len(rows), "rows": rows}
    Path(args.out).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"score {hits}/{len(rows)}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
