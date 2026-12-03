# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""看图转写的稳定性读数：同一张图跑多遍，分清"认错字"与"排错序"。

用法::

    apps\\ai-service\\.venv\\Scripts\\python.exe benchmarks\\perception\\eval_vision_stability.py --runs 3

两种误差分开算：

* **整段误差**（``cerCore``）：与真值逐字比，顺序错也算错——人读起来就是这个感受；
* **集合误差**（``bagCer``）：把两边字符各自排序后再比，只反映"认没认对字"。

两者拉开差距 ⇒ 字都认对了，问题在行序；两者都高 ⇒ 真的认错了字。
只跑 ``accurate`` 档（视觉），因为本地 OCR 是确定性的，重跑没有意义。
"""

from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import eval_ocr_truth as ev  # noqa: E402
from dotenv import dotenv_values  # noqa: E402

for _key, _value in (dotenv_values(ROOT / "apps" / "ai-service" / ".env") or {}).items():
    if _key and _value and (_key.endswith(("_API_KEY", "_API_BASE")) or _key == "LLM_PROVIDERS"):
        os.environ[_key] = _value

import app.core.config  # noqa: E402,F401
from app.services.sag2_lexical import ocr_text  # noqa: E402


def bag_cer(truth: str, hyp: str) -> float:
    """字符集合口径：只判认没认对字，不判顺序。"""
    return ev.cer("".join(sorted(ev.norm(truth, core=True))), "".join(sorted(ev.norm(hyp, core=True))))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--runs", type=int, default=3)
    parser.add_argument("--out", default="")
    parser.add_argument("--only", default="")
    args = parser.parse_args()

    truth = json.loads((Path(__file__).resolve().parent / "fixtures" / "real-truth.json").read_text(encoding="utf-8"))
    items = [it for it in truth["items"] if it.get("mode") == "full"]
    if args.only:
        items = [it for it in items if args.only in it["scene"]]

    rows: list[dict[str, object]] = []
    for item in items:
        path = ROOT / item["file"]
        runs: list[dict[str, object]] = []
        for _ in range(max(1, args.runs)):
            started = time.perf_counter()
            text, engine, reason = ocr_text.read_image_text(str(path), mode="accurate")
            elapsed = (time.perf_counter() - started) * 1000
            text = text or ""
            runs.append({
                "engine": engine,
                "reason": reason,
                "ms": round(elapsed),
                "cerCore": round(ev.cer(item["truth"], text, core=True), 4),
                "bagCer": round(bag_cer(item["truth"], text), 4),
                "lines": text.count("\n") + 1 if text else 0,
            })
        cores = [r["cerCore"] for r in runs]
        bags = [r["bagCer"] for r in runs]
        row = {
            "scene": item["scene"],
            "layout": item.get("layout") or "single",
            "runs": runs,
            "cerMin": min(cores), "cerMax": max(cores), "cerMedian": round(statistics.median(cores), 4),
            "bagMin": min(bags), "bagMax": max(bags),
        }
        rows.append(row)
        print(
            f"{item['scene']:26s} 整段 {row['cerMin']:.4f}~{row['cerMax']:.4f}(中位{row['cerMedian']:.4f})  "
            f"集合 {row['bagMin']:.4f}~{row['bagMax']:.4f}"
        )

    print("\n=== 汇总 ===")
    for layout in ("single", "multicol", "all"):
        subset = [r for r in rows if layout == "all" or r["layout"] == layout]
        if not subset:
            continue
        med = [r["cerMedian"] for r in subset]
        bag = [(r["bagMin"] + r["bagMax"]) / 2 for r in subset]
        print(
            f"{layout:9s} n={len(subset)}  整段中位均值={sum(med)/len(med):.4f}  "
            f"集合均值={sum(bag)/len(bag):.4f}  最大整段={max(r['cerMax'] for r in subset):.4f}"
        )

    if args.out:
        payload = {
            "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "runs": args.runs,
            "rows": rows,
        }
        Path(args.out).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"OUT={args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
