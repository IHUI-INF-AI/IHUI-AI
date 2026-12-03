# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""真实截图 OCR 准确率评测（基于人工/半人工标注真值）。

与 `run_ocr_real.py` 的分工：那个只量可用性（异常/空结果/延迟），这个量**认对没认对**，
前提是有真值。真值在 `fixtures/real-truth.json`，标注口径见该文件 `_comment`。

两种口径，分开报，不合并成一个数字：
- full：全文 CER。先去掉所有空白；再分「全字符」与「核心字符」（只保留中文/字母/数字）两档，
  避免标点写法差异把分数打花。CER = 编辑距离 / 真值长度。
  **只对单栏排版成立**：多栏界面（左右分栏、侧边栏+主区）OCR 会按视觉块交错输出，
  内容全对也会把编辑距离拉到 0.5 以上 —— 那不是认错，是阅读顺序不同。
- multicol：多栏排版用行级召回 + 字符重合度。真值逐行去空白后在 OCR 行集合里找近似行
  （编辑距离 ≤ 该行 20%），另算核心字符的多重集重合比。CER 在这一列只作参考、不进均值。
- fields：字段命中率。逐字段去空白后判断是否出现在 OCR 结果里（忽略大小写），
  适用于文字过密、逐字转写成本不合理的整页截图。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/eval_ocr_truth.py
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/eval_ocr_truth.py --only agents-20261201
"""

from __future__ import annotations

import argparse
import json
import re
import statistics
import sys
import time
from datetime import datetime
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
AI_SERVICE = REPO / "apps" / "ai-service"
sys.path.insert(0, str(AI_SERVICE))

from app.services.sag2_lexical import ocr_text  # noqa: E402

TRUTH = Path(__file__).resolve().parent / "fixtures" / "real-truth.json"
CORE_RE = re.compile(r"[\u4e00-\u9fffA-Za-z0-9]")


def norm(text: str, core: bool = False) -> str:
    s = "".join((text or "").split())
    return "".join(CORE_RE.findall(s)) if core else s


def edit_distance(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def cer(truth: str, hyp: str, core: bool = False) -> float:
    t = norm(truth, core)
    h = norm(hyp, core)
    if not t:
        return 0.0
    return round(edit_distance(t, h) / len(t), 4)


def line_recall(truth_lines: list[str], hyp_text: str) -> tuple[float, list[str]]:
    """真值每行是否在 OCR 行集合里找到近似行（容许 20% 编辑距离）。"""
    hyp_lines = [norm(ln) for ln in (hyp_text or "").splitlines() if norm(ln)]
    hits, missed = 0, []
    for raw in truth_lines:
        t = norm(raw)
        if not t:
            continue
        best = min((edit_distance(t, h) for h in hyp_lines), default=len(t))
        if t in norm(hyp_text):
            hits += 1
            continue
        if best <= max(1, int(len(t) * 0.2)):
            hits += 1
        else:
            missed.append(raw)
    total = len([x for x in truth_lines if norm(x)])
    return (round(hits / total, 4) if total else 0.0), missed


def char_jaccard(truth: str, hyp: str) -> float:
    """核心字符多重集重合比：不看顺序，只看字有没有认全。"""
    from collections import Counter

    a = Counter(norm(truth, core=True))
    b = Counter(norm(hyp, core=True))
    inter = sum((a & b).values())
    union = sum((a | b).values())
    return round(inter / union, 4) if union else 0.0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    spec = json.loads(TRUTH.read_text(encoding="utf-8"))
    items = spec["items"]
    if args.only:
        items = [i for i in items if args.only in i["file"]]
    if not items:
        print(json.dumps({"error": "no matched items"}, ensure_ascii=False))
        return 2

    ocr_text.ocr_image(str(REPO / items[0]["file"]))  # 预热

    rows = []
    for it in items:
        path = REPO / it["file"]
        start = time.perf_counter()
        text, engine, reason = ocr_text.ocr_image(str(path))
        ms = round((time.perf_counter() - start) * 1000, 1)
        row = {
            "file": it["file"],
            "scene": it["scene"],
            "mode": it["mode"],
            "engine": engine or "",
            "ms": ms,
            "ocrChars": len(norm(text)),
            "ocrText": text,
        }
        if it["mode"] == "full":
            row["truthChars"] = len(norm(it["truth"]))
            row["cerAll"] = cer(it["truth"], text, core=False)
            row["cerCore"] = cer(it["truth"], text, core=True)
            row["exactAll"] = norm(it["truth"]) == norm(text)
            # 标注约定敏感度：同一读数在"内容区优先"与"几何左→右"两套真值下各是多少。
            # 没有 truthGeo 的条目沿用 truth。实测三栏那张两套约定差 35 个百分点，
            # 所以任何一个多栏数字都必须说明它对着哪套约定，否则无法比较。
            geo = it.get("truthGeo") or it["truth"]
            row["cerCoreGeo"] = cer(geo, text, core=True)
            row["conventionGap"] = round(abs(row["cerCore"] - row["cerCoreGeo"]), 4)
            row["layout"] = it.get("layout", "single")
            if row["layout"] == "multicol":
                # 多栏：CER 只作参考，主判据是行召回与字符重合度
                lines = it.get("truthLines") or it["truth"].split("  ")
                recall, missed = line_recall(lines, text)
                row["lineRecall"] = recall
                row["missedLines"] = missed
                row["charJaccard"] = char_jaccard(it["truth"], text)
        else:
            hyp = norm(text).lower()
            hits = [f for f in it["fields"] if norm(f).lower() in hyp]
            missed = [f for f in it["fields"] if f not in hits]
            row["fieldTotal"] = len(it["fields"])
            row["fieldHit"] = len(hits)
            row["fieldRecall"] = round(len(hits) / len(it["fields"]), 4)
            row["missedFields"] = missed
        rows.append(row)

    full = [r for r in rows if r["mode"] == "full"]
    single = [r for r in full if r.get("layout", "single") == "single"]
    multi = [r for r in full if r.get("layout") == "multicol"]
    fld = [r for r in rows if r["mode"] == "fields"]
    summary = {
        "generatedAt": datetime.now().isoformat(timespec="seconds"),
        "annotator": spec["annotator"],
        "total": len(rows),
        "fullCount": len(full),
        "singleCount": len(single),
        "multicolCount": len(multi),
        "fieldCount": len(fld),
        "cerAllAvg": round(statistics.mean([r["cerAll"] for r in single]), 4) if single else None,
        "cerCoreAvg": round(statistics.mean([r["cerCore"] for r in single]), 4) if single else None,
        "cerCoreWorst": max((r["cerCore"] for r in single), default=None),
        "exactRate": round(sum(1 for r in single if r["exactAll"]) / len(single), 4) if single else None,
        "multicolLineRecallAvg": round(statistics.mean([r["lineRecall"] for r in multi]), 4) if multi else None,
        "multicolJaccardAvg": round(statistics.mean([r["charJaccard"] for r in multi]), 4) if multi else None,
        "cerCoreGeoAvg": round(statistics.mean([r["cerCoreGeo"] for r in full]), 4) if full else None,
        "maxConventionGap": max((r["conventionGap"] for r in full), default=None),
        "fieldRecallAvg": round(statistics.mean([r["fieldRecall"] for r in fld]), 4) if fld else None,
        "rows": rows,
    }

    out = Path(args.out) if args.out else (
        REPO / "benchmarks" / "perception" / "reports"
        / f"ocr-truth-{datetime.now().strftime('%Y%m%d-%H%M%S')}.json"
    )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    for r in rows:
        if r["mode"] == "full" and r.get("layout", "single") == "single":
            print(f'{r["scene"]:<24} CER全={r["cerAll"]:<7} CER核心={r["cerCore"]:<7} '
                  f'真值{r["truthChars"]}字/OCR{r["ocrChars"]}字')
        elif r["mode"] == "full":
            print(f'{r["scene"]:<24} 多栏 行召回={r["lineRecall"]} 字符重合={r["charJaccard"]} '
                  f'CER核心={r["cerCore"]}(内容约定)/{r["cerCoreGeo"]}(几何约定)'
                  + (f' 漏行={"、".join(r["missedLines"])}' if r["missedLines"] else ""))
        else:
            print(f'{r["scene"]:<24} 字段召回={r["fieldRecall"]} ({r["fieldHit"]}/{r["fieldTotal"]})'
                  + (f' 漏={"、".join(r["missedFields"])}' if r["missedFields"] else ""))
    print(f'单栏 {len(single)} 张: CER核心均值={summary["cerCoreAvg"]} 最差={summary["cerCoreWorst"]} '
          f'完全正确率={summary["exactRate"]}')
    if multi:
        print(f'多栏 {len(multi)} 张: 行召回均值={summary["multicolLineRecallAvg"]} '
              f'字符重合均值={summary["multicolJaccardAvg"]}')
    print(f'字段级 {len(fld)} 张: 召回均值={summary["fieldRecallAvg"]}')
    print(f"OUT={out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
