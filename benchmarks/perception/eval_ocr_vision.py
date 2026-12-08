# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""读图三档的真实读数（评测必须跑产品函数，不另写一套）。

用法::

    apps\\ai-service\\.venv\\Scripts\\python.exe benchmarks\\perception\\eval_ocr_vision.py --out <path>

三档：``fast``（本地 OCR）/ ``accurate``（看图转写，失败回落 OCR）/ ``auto``（OCR 先，读不到再视觉）。
每张图最多试 ``--attempts`` 次（默认 2）：上游偶发空结果不该被算成引擎质量，
但**试了几次会记进结果**，不许悄悄美化。
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import eval_ocr_truth as ev  # noqa: E402

# 与生产同口径地装载凭据：服务的工作目录是 apps/ai-service，Settings 从那里的
# .env 取 LLM_PROVIDERS；评测在仓库根跑，相对路径的 .env 会读不到，于是回落到
# 机器级环境变量——实测那里躺着一把**过期**的 AGNES 密钥（与 .env 指纹不同、
# 长度相同），拿它去请求只会得到 401，读数就变成"视觉全挂"。这里显式点名文件。
from dotenv import dotenv_values  # noqa: E402

for _key, _value in (dotenv_values(ROOT / "apps" / "ai-service" / ".env") or {}).items():
    if _key and _value and (_key.endswith(("_API_KEY", "_API_BASE")) or _key == "LLM_PROVIDERS"):
        os.environ[_key] = _value

import app.core.config  # noqa: E402,F401
from app.services.sag2_lexical import ocr_text  # noqa: E402

TRUTH_PATH = Path(__file__).resolve().parent / "fixtures" / "real-truth.json"
MODES = ("fast", "accurate", "auto")


def read_once(path: Path, mode: str) -> tuple[str | None, str, str, float]:
    started = time.perf_counter()
    text, engine, reason = ocr_text.read_image_text(str(path), mode=mode)
    return text, engine, reason, (time.perf_counter() - started) * 1000


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="")
    parser.add_argument("--attempts", type=int, default=2)
    parser.add_argument("--only", default="", help="只跑某个场景（子串匹配）")
    args = parser.parse_args()

    truth = json.loads(TRUTH_PATH.read_text(encoding="utf-8"))
    items = [it for it in truth["items"] if it.get("mode") == "full"]
    if args.only:
        items = [it for it in items if args.only in it["scene"]]

    rows: list[dict[str, object]] = []
    for item in items:
        path = ROOT / item["file"]
        row: dict[str, object] = {"scene": item["scene"], "layout": item.get("layout") or "single"}
        for mode in MODES:
            attempts = 0
            text = None
            engine = "none"
            reason = ""
            elapsed = 0.0
            while attempts < max(1, args.attempts):
                attempts += 1
                text, engine, reason, elapsed = read_once(path, mode)
                if text is not None:
                    break
            row[mode] = {
                "engine": engine,
                "reason": reason,
                "attempts": attempts,
                "ms": round(elapsed),
                "chars": len((text or "").replace("\n", "")),
                "cerCore": round(ev.cer(item["truth"], text or "", core=True), 4),
                "cerAll": round(ev.cer(item["truth"], text or ""), 4),
                "ok": text is not None,
            }
        rows.append(row)
        line = "  ".join(
            f"{mode}={row[mode]['cerCore']:.4f}({(row[mode]['ms']):5d}ms)"
            for mode in MODES
        )
        print(f"{item['scene']:26s} {line}")

    print("\n=== 汇总（核心字符口径）===")
    summary: dict[str, dict[str, float | int]] = {}
    for mode in MODES:
        values = [r[mode]["cerCore"] for r in rows if r[mode]["ok"]]
        single = [r[mode]["cerCore"] for r in rows if r[mode]["ok"] and r["layout"] == "single"]
        multicol = [r[mode]["cerCore"] for r in rows if r[mode]["ok"] and r["layout"] == "multicol"]
        fails = sum(0 if r[mode]["ok"] else 1 for r in rows)
        summary[mode] = {
            "okCount": len(values),
            "failCount": fails,
            "cerCoreAvg": round(sum(values) / len(values), 4) if values else None,
            "cerCoreWorst": round(max(values), 4) if values else None,
            "singleAvg": round(sum(single) / len(single), 4) if single else None,
            "multicolAvg": round(sum(multicol) / len(multicol), 4) if multicol else None,
            "msAvg": round(sum(r[mode]["ms"] for r in rows) / len(rows)),
        }
        s = summary[mode]
        print(
            f"{mode:9s} 成功 {s['okCount']}/{len(rows)}  均值={s['cerCoreAvg']}  "
            f"最差={s['cerCoreWorst']}  单栏={s['singleAvg']}  多栏={s['multicolAvg']}  "
            f"平均耗时={s['msAvg']}ms"
        )

    payload = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "truth": str(TRUTH_PATH.relative_to(ROOT)),
        "attemptsAllowed": args.attempts,
        "summary": summary,
        "rows": rows,
    }
    if args.out:
        Path(args.out).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"OUT={args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
