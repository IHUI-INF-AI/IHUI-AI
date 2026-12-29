#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""发票夹具的字段级读数：值召回 + 整段字符错误率 + 是否被换行切开。

口径（判据不在这里另立，全部从 eval_ocr_truth.py 借）：
- `cer` / `norm` 直接 import 单源实现；
- 值召回 = 去掉空白后真值字段原样出现在读图文本里（顺序连续、无错字）；
- `split` = 只有把换行也去掉才找得到 —— 说明字符都在，但被切成了两行（字段被拆开）。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/eval_invoice_fields.py --out <json>
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SERVICE = ROOT.parents[1] / "apps" / "ai-service"
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(SERVICE))

from eval_ocr_truth import cer, norm  # noqa: E402

from app.services.sag2_lexical.ocr_text import read_image_text  # noqa: E402

TRUTH = ROOT / "fixtures" / "invoice-truth.json"
IMG_DIR = ROOT / "fixtures" / "images"


def _fold(value: str) -> str:
    """币种符号先折成全角再交给 ``norm``。

    RapidOCR 把票面上的全角「￥」读成半角「¥」，而 ``norm`` 只折叠中文标点、不动货币符号，
    于是同一串字符被判成「缺」——这是量具的口径问题，不是识别错。
    """
    return norm(value).replace("¥", "￥")


def value_state(value: str, text: str) -> str:
    if _fold(value) in _fold(text):
        return "ok"
    if _fold(value) in "".join(_fold(text).split()):
        return "split"
    return "missing"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default=str(Path(r"D:\DevCaches\Temp\ocr-invoice-20261203.json")))
    args = parser.parse_args()

    records = json.loads(TRUTH.read_text(encoding="utf-8"))["images"]
    rows = []
    for record in records:
        path = IMG_DIR / record["file"]
        started = time.perf_counter()
        text, engine, reason = read_image_text(path, mode="fast")
        cost = round((time.perf_counter() - started) * 1000, 1)
        states = {value: value_state(value, text) for value in record["fields"]}
        ok = sum(1 for state in states.values() if state == "ok")
        split = sum(1 for state in states.values() if state == "split")
        missing = sum(1 for state in states.values() if state == "missing")
        row = {
            "file": record["file"],
            "engine": engine,
            "reason": reason,
            "ms": cost,
            "chars": len(norm(text, core=True)),
            "cer": round(cer(record["text"], text), 4),
            "valueOk": ok,
            "valueTotal": len(states),
            "valueSplit": split,
            "valueMissing": missing,
            "detail": {k: v for k, v in states.items() if v != "ok"},
        }
        rows.append(row)
        print(
            f"{row['file']:<28} ms={cost:>7} chars={row['chars']:>4} CER={row['cer'] * 100:5.2f}% "
            f"值召回={ok}/{len(states)} 切开={split} 缺={missing}"
        )
        if row["detail"]:
            for value, state in row["detail"].items():
                print(f"    [{state}] {value}")
    summary = {
        "count": len(rows),
        "cerAvg": round(sum(r["cer"] for r in rows) / len(rows), 4),
        "valueOk": sum(r["valueOk"] for r in rows),
        "valueTotal": sum(r["valueTotal"] for r in rows),
        "msAvg": round(sum(r["ms"] for r in rows) / len(rows), 1),
    }
    print("SUMMARY " + json.dumps(summary, ensure_ascii=False))
    Path(args.out).write_text(json.dumps({"summary": summary, "rows": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
