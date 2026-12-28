#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""感知层 OCR 体检：用真实 OCR 链路量字符错误率与字段召回。

只调用产品自身链路 `app.services.sag2_lexical.ocr_text.ocr_image`，
不另起一套识别逻辑——否则测的不是产品能力。

判据：
- CER（字符错误率）= 编辑距离 / 真值字符数，先把空白去掉；再给一档
  只保留中文/字母/数字的「核心字符」口径，避免标点差异把分数打花；
- 逐行召回：真值每一行是否被识别出来（核心字符子串命中）；
- 字段召回：表格类按单元格逐个查，不按阅读顺序拼接，避免错判；
- 延迟：每张图的墙面时间，给中位数与最大。

诚实边界：合成图只代表「下限」，不代表真实拍照/扫描分布；样本量小，
结论只能当冒烟读数，不能当对外指标。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/run_ocr_eval.py
"""

from __future__ import annotations

import json
import re
import statistics
import sys
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
AI_SERVICE = REPO / "apps" / "ai-service"
sys.path.insert(0, str(AI_SERVICE))

from app.services.sag2_lexical import ocr_text  # noqa: E402

GT_PATH = ROOT / "fixtures" / "ground-truth.json"
IMG_DIR = ROOT / "fixtures" / "images"
REPORTS_DIR = ROOT / "reports"


def norm_ws(text: str) -> str:
    return re.sub(r"\s+", "", text or "")


def norm_core(text: str) -> str:
    return re.sub(r"[^\u4e00-\u9fffA-Za-z0-9]", "", text or "")


def edit_distance(a: str, b: str) -> int:
    if len(a) < len(b):
        a, b = b, a
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def cer(truth: str, got: str) -> float:
    t = norm_core(truth)
    if not t:
        return 0.0
    return edit_distance(t, norm_core(got)) / len(t)


def line_recall(truth: str, got: str) -> tuple[int, int]:
    lines = [norm_core(line) for line in truth.splitlines() if norm_core(line)]
    hit = sum(1 for line in lines if line in norm_core(got))
    return hit, len(lines)


def field_recall(fields: list[str], got: str) -> tuple[int, int]:
    got_core = norm_core(got)
    hit = sum(1 for field in fields if norm_core(field) in got_core)
    return hit, len(fields)


def main() -> int:
    available = ocr_text.ocr_available()
    engines = available.get("engines") or available.get("available") or []
    print(f"[env] engines={engines} detail={available}")

    gt = json.loads(GT_PATH.read_text(encoding="utf-8"))

    # 冷启动单独计：RapidOCR 首次调用要加载 onnx 模型（秒级），
    # 混进 P50/P95 会把「模型加载」算成「识别慢」，读数失真。
    warm = gt["images"][0]
    warm_start = time.perf_counter()
    ocr_text.ocr_image(str(IMG_DIR / warm["file"]))
    warm_ms = (time.perf_counter() - warm_start) * 1000
    print(f"[warmup] {warm['file']} {warm_ms:.0f}ms（不计入延迟统计）")

    rows = []
    for item in gt["images"]:
        path = IMG_DIR / item["file"]
        start = time.perf_counter()
        text, engine, reason = ocr_text.ocr_image(str(path))
        elapsed_ms = (time.perf_counter() - start) * 1000
        got = text or ""
        row = {
            "file": item["file"],
            "scene": item["scene"],
            "variant": item["variant"],
            "kind": item["kind"],
            "engine": engine,
            "reason": reason,
            "ok": text is not None,
            "chars": len(norm_core(got)),
            "cer": round(cer(item["text"], got), 4),
            "latencyMs": round(elapsed_ms, 1),
            "textPreview": got.replace("\n", " / ")[:400],
        }
        if item["kind"] == "prose":
            hit, total = line_recall(item["text"], got)
            row["lineRecall"] = f"{hit}/{total}"
            row["lineRecallRate"] = round(hit / total, 4) if total else 0.0
        else:
            hit, total = field_recall(item.get("fields") or [], got)
            row["fieldRecall"] = f"{hit}/{total}"
            row["fieldRecallRate"] = round(hit / total, 4) if total else 0.0
        rows.append(row)
        print(f"[ocr] {item['file']:<26} engine={engine} ok={row['ok']} cer={row['cer']:.3f} {row.get('lineRecall') or row.get('fieldRecall')} {row['latencyMs']}ms")

    scenes = {}
    for row in rows:
        scenes.setdefault(row["scene"], []).append(row)

    scene_summary = []
    for scene, items in sorted(scenes.items()):
        valid = [i for i in items if i["ok"]]
        scene_summary.append(
            {
                "scene": scene,
                "images": len(items),
                "recognized": len(valid),
                "avgCer": round(statistics.mean(i["cer"] for i in valid), 4) if valid else None,
                "worstCer": round(max(i["cer"] for i in valid), 4) if valid else None,
                "recallRate": round(
                    statistics.mean(
                        (i["lineRecallRate"] if i["kind"] == "prose" else i["fieldRecallRate"]) for i in valid
                    ),
                    4,
                )
                if valid
                else None,
                "p50LatencyMs": round(statistics.median(i["latencyMs"] for i in valid), 1) if valid else None,
            }
        )

    latency = [i["latencyMs"] for i in rows if i["ok"]]
    prose = [i for i in rows if i["ok"] and i["kind"] == "prose"]
    summary = {
        "generatedAt": datetime.now().isoformat(timespec="seconds"),
        "engines": engines,
        "engineDetail": available,
        "images": len(rows),
        "recognized": sum(1 for i in rows if i["ok"]),
        "avgCer": round(statistics.mean(i["cer"] for i in prose), 4) if prose else None,
        "exactRate": round(sum(1 for i in prose if i["cer"] == 0) / len(prose), 4) if prose else None,
        "fieldRate": round(
            statistics.mean(i["fieldRecallRate"] for i in rows if i["ok"] and i["kind"] == "fields"), 4
        )
        if any(i["kind"] == "fields" for i in rows)
        else None,
        "p50LatencyMs": round(statistics.median(latency), 1) if latency else None,
        "p95LatencyMs": round(sorted(latency)[max(0, int(len(latency) * 0.95) - 1)], 1) if latency else None,
    }

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    json_path = REPORTS_DIR / f"ocr-{stamp}.json"
    json_path.write_text(
        json.dumps({"summary": summary, "scenes": scene_summary, "rows": rows}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    md = [
        "# 感知层 OCR 体检（合成图冒烟）",
        "",
        f"- 生成时间：{summary['generatedAt']}",
        f"- 引擎：{', '.join(engines) if engines else '无可用引擎'}",
        f"- 样本：{summary['images']} 张，识别成功 {summary['recognized']} 张",
        f"- 正文类平均 CER：{summary['avgCer']}（越低越好，0 为全对；表格类不计入）",
        f"- 正文类完全正确率：{summary['exactRate']}",
        f"- 表格类字段召回：{summary['fieldRate']}（按单元格查，不看顺序）",
        f"- 延迟：P50 {summary['p50LatencyMs']} ms / P95 {summary['p95LatencyMs']} ms",
        "",
        "| 场景 | 图数 | 识别成功 | 平均 CER | 最差 CER | 行/字段召回 | P50 延迟 |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for s in scene_summary:
        md.append(
            f"| {s['scene']} | {s['images']} | {s['recognized']} | {s['avgCer']} | {s['worstCer']} | {s['recallRate']} | {s['p50LatencyMs']} ms |"
        )
    md += [
        "",
        "## 边界",
        "",
        "- 合成图是下限体检，不代表真实拍照、发票、扫描件分布；",
        f"- 样本 {summary['images']} 张，只够做冒烟，不能对外当准确率指标；",
        "- 表格场景按单元格召回计分，不按阅读顺序拼接，避免把「顺序不同」误判成「认错」。",
        "",
        f"机器可读版：`{json_path.relative_to(REPO)}`",
    ]
    md_path = REPORTS_DIR / f"ocr-{stamp}.md"
    md_path.write_text("\n".join(md) + "\n", encoding="utf-8")

    print("\n" + "\n".join(md))
    print(f"\n[report] {json_path}\n[report] {md_path}")
    if not summary["recognized"]:
        print("[fatal] 没有一张图被识别：先确认引擎可用（rapidocr / tesseract）")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
