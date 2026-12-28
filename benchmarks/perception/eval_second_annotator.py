#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""第二标注器：用独立视觉模型复标真实截图，和现有真值互校。

缺口原本写的是"第二标注人"。人不能凭空造，但标注不确定性可以量：
同一批图让 `gemini-3.5-flash-lite` 独立转写一遍，和人读真值算字错率。
它不是人，所以报告必须写明"机器第二标注"；它的价值是给出**复标一致性**，
把"只有一份标注、错了也不知道"变成"两份独立结果 + 差异可查"。

用法（境外模型需要代理）：
    $env:HTTPS_PROXY="http://127.0.0.1:7897"; $env:HTTP_PROXY="http://127.0.0.1:7897"
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/eval_second_annotator.py --out <json>
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
SERVICE = REPO / "apps" / "ai-service"
sys.path.insert(0, str(SERVICE))

from app.services.sag2_lexical import vision_text  # noqa: E402
from eval_ocr_truth import cer  # noqa: E402

TRUTH = ROOT / "fixtures" / "real-truth.json"
CHAIN = (("gemini", "gemini-3.5-flash-lite", 90),)
PROMPT = (
    "逐行输出图中所有可见文字，保持从上到下、从左到右的阅读顺序；"
    "不要解释、不要总结、不要加项目符号。只输出文字本身。"
)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--pause", type=float, default=2.0)
    args = parser.parse_args()

    data = json.loads(TRUTH.read_text(encoding="utf-8"))
    rows = []
    for item in data["items"]:
        if item.get("mode") != "full":
            continue
        path = REPO / item["file"]
        got, engine, reason = None, None, None
        for attempt in range(3):
            got, engine, reason = vision_text.answer_image(str(path), PROMPT, chain=CHAIN)
            if got:
                break
            time.sleep(3 * (attempt + 1))
        score = cer(item["truth"], got or "", core=True) if got else None
        rows.append(
            {
                "scene": item["scene"],
                "file": item["file"],
                "truthChars": len(item["truth"]),
                "gotChars": len(got or ""),
                "cer": score,
                "engine": engine,
                "reason": reason,
                "got": got,
            }
        )
        print(item["scene"], "->", score, engine, reason, flush=True)
        time.sleep(args.pause)

    scored = [row["cer"] for row in rows if row["cer"] is not None]
    payload = {
        "generatedAt": time.strftime("%Y-%m-%d"),
        "annotator": "machine:gemini-3.5-flash-lite",
        "note": "机器第二标注，不是人；用于复标一致性，不冒充人工双标",
        "meanCer": round(sum(scored) / len(scored), 4) if scored else None,
        "scored": len(scored),
        "total": len(rows),
        "rows": rows,
    }
    Path(args.out).write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"meanCer={payload['meanCer']} scored={len(scored)}/{len(rows)}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
