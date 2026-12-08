# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""真实截图 OCR 工程体检（不是准确率评测）。

为什么单独一件：`run_ocr_eval.py` 用的是 5 场景 × 3 档的**合成夹具**，只能测下限。
真机上真正会崩的地方不是"认错几个字"，而是——图里明明满屏文字却返回空、
某类图（长截图/深色主题/聊天记录）直接抛异常、P95 延迟失控。
这一件只量这三类可用性，**不出准确率**：没有人工标注真值就报准确率属于造数。

判据口径：
- 空结果：`ocr_image` 正常返回但去空白后字符数为 0 ⇒ 记为 empty（最要紧的失败模式）
- 异常：调用抛错 ⇒ exc，附异常类型与首行
- 有字：字符数 ≥ 1，记录字符数/行数/耗时

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/run_ocr_real.py
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/run_ocr_real.py --dir docs --limit 50
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
import traceback
from datetime import datetime
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
AI_SERVICE = REPO / "apps" / "ai-service"
sys.path.insert(0, str(AI_SERVICE))

from app.services.sag2_lexical import ocr_text  # noqa: E402

EXTS = {".png", ".jpg", ".jpeg"}
SKIP_PARTS = {"node_modules", ".next", "dist", ".turbo", "fixtures", "test-results"}


def collect(root: Path, limit: int | None) -> list[Path]:
    files: list[Path] = []
    for p in sorted(root.rglob("*")):
        if not p.is_file() or p.suffix.lower() not in EXTS:
            continue
        if SKIP_PARTS & set(p.parts):
            continue
        files.append(p)
        if limit and len(files) >= limit:
            break
    return files


def pct(values: list[float], q: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = min(len(ordered) - 1, int(round((len(ordered) - 1) * q)))
    return ordered[idx]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default="docs")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    root = (REPO / args.dir).resolve() if not Path(args.dir).is_absolute() else Path(args.dir)
    files = collect(root, args.limit or None)
    if not files:
        print(json.dumps({"error": "no images", "root": str(root)}, ensure_ascii=False))
        return 2

    # 预热：首次调用要加载 onnx 模型，冷启动不计入延迟
    try:
        ocr_text.ocr_image(str(files[0]))
        warm = True
    except Exception:  # noqa: BLE001 - 预热失败不阻断，逐图会各自记异常
        warm = False

    rows: list[dict] = []
    for p in files:
        start = time.perf_counter()
        rec: dict = {"file": p.relative_to(REPO).as_posix()}
        try:
            text, engine, reason = ocr_text.ocr_image(str(p))
            rec["ms"] = round((time.perf_counter() - start) * 1000, 1)
            stripped = "".join((text or "").split())
            rec["chars"] = len(stripped)
            rec["lines"] = len([ln for ln in (text or "").splitlines() if ln.strip()])
            rec["engine"] = engine or ""
            rec["reason"] = reason or ""
            rec["status"] = "empty" if not stripped else "ok"
        except Exception as exc:  # noqa: BLE001 - 逐图兜住，一件不许整批失败
            rec["ms"] = round((time.perf_counter() - start) * 1000, 1)
            rec["status"] = "exc"
            rec["error"] = f"{type(exc).__name__}: {traceback.format_exc(limit=1).splitlines()[-1][:200]}"
        rows.append(rec)

    ok = [r for r in rows if r["status"] == "ok"]
    empty = [r for r in rows if r["status"] == "empty"]
    exc = [r for r in rows if r["status"] == "exc"]
    ms = [r["ms"] for r in rows]
    chars = [r["chars"] for r in ok]

    summary = {
        "generatedAt": datetime.now().isoformat(timespec="seconds"),
        "root": root.as_posix(),
        "warmupOk": warm,
        "total": len(rows),
        "ok": len(ok),
        "empty": len(empty),
        "exc": len(exc),
        "emptyRate": round(len(empty) / len(rows), 4),
        "excRate": round(len(exc) / len(rows), 4),
        "avgChars": round(statistics.mean(chars), 1) if chars else 0,
        "medianChars": statistics.median(chars) if chars else 0,
        "p50Ms": round(pct(ms, 0.50), 1),
        "p95Ms": round(pct(ms, 0.95), 1),
        "maxMs": round(max(ms), 1),
        "emptyFiles": [r["file"] for r in empty][:30],
        "excFiles": [{"file": r["file"], "error": r.get("error", "")} for r in exc][:30],
        "slowest": sorted(rows, key=lambda r: -r["ms"])[:10],
        "rows": rows,
    }

    out = Path(args.out) if args.out else (
        REPO / "benchmarks" / "perception" / "reports"
        / f"ocr-real-{datetime.now().strftime('%Y%m%d-%H%M%S')}.json"
    )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(
        {k: summary[k] for k in ("total", "ok", "empty", "exc", "emptyRate", "p50Ms", "p95Ms")},
        ensure_ascii=False,
    ))
    print(f"OUT={out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
