# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]: desktop-screenshot-ocr-ppocrv6-small

# -*- coding: utf-8 -*-
"""Desktop screenshot OCR worker (PP-OCRv6 small, offline)."""
from __future__ import annotations
import base64, json, os, sys, time
from pathlib import Path
import cv2, numpy as np

HERE = Path(__file__).resolve().parent
MODELS = HERE / "ocr_models"
# fallback if models placed alongside script in proto
if not MODELS.is_dir():
    MODELS = HERE
NO_SPACE_AFTER = set("：:，,。.．；;！!？?、）（()【】[]《》“”\"—-/|")
NO_SPACE_BEFORE = set("，,。.．；;：:！!？?、）”」】》%％|()（）【】[]")

_DUP_PUNCT = ("，,", ",，", "：:", ":：", "；;", ";；", "！!", "!！", "？?", "?？")

def clean_duplicate_punct(text):
    """Collapse duplicate comma/colon/semicolon marks produced by tiny text."""
    if not text:
        return text
    for pair in _DUP_PUNCT:
        if pair in text:
            keep = "，" if "，" in pair else ("：" if "：" in pair else ("；" if "；" in pair else ("！" if "！" in pair else "？")))
            text = text.replace(pair, keep)
    return text

def is_dark_image(img):
    """Dark-theme screenshots OCR more reliably after inversion to dark-on-light."""
    try:
        h, w = img.shape[:2]
        sy = max(1, h // 96)
        sx = max(1, w // 96)
        small = img[::sy, ::sx]
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        return float(gray.mean()) < 88.0
    except Exception:
        return False

def log(msg):
    print(msg, file=sys.stderr, flush=True)

def build_engine():
    from rapidocr import RapidOCR, ModelType, OCRVersion
    for f in ("PP-OCRv6_det_small.onnx", "PP-OCRv6_rec_small.onnx", "ch_ppocr_mobile_v2.0_cls_mobile.onnx"):
        p = MODELS / f
        if not p.is_file():
            raise FileNotFoundError(f"missing OCR model: {p}")
    params = {
        "Global.log_level": "error",
        "Global.max_side_len": 3000,
        "Global.return_word_box": True,
        "Det.model_type": ModelType.SMALL,
        "Rec.model_type": ModelType.SMALL,
        "Det.ocr_version": OCRVersion.PPOCRV6,
        "Rec.ocr_version": OCRVersion.PPOCRV6,
        "Cls.model_type": ModelType.MOBILE,
        "Cls.ocr_version": OCRVersion.PPOCRV4,
        "Det.model_path": str(MODELS / "PP-OCRv6_det_small.onnx"),
        "Rec.model_path": str(MODELS / "PP-OCRv6_rec_small.onnx"),
        "Cls.model_path": str(MODELS / "ch_ppocr_mobile_v2.0_cls_mobile.onnx"),
        "EngineConfig.onnxruntime.intra_op_num_threads": 4,
    }
    eng = RapidOCR(params=params)
    # warmup so first real OCR is fast
    warm = np.full((96, 320, 3), 255, dtype=np.uint8)
    try:
        eng(warm)
    except Exception as exc:
        log(f"warmup failed: {exc}")
    return eng

def quad_bbox(points):
    xs = [float(p[0]) for p in points]
    ys = [float(p[1]) for p in points]
    return min(xs), min(ys), max(xs), max(ys)

def recon_text_with_gaps(text, raw_boxes):
    """Insert spaces detected by character-box gaps while preserving existing whitespace."""
    if not text:
        return ""
    # char boxes correspond to non-space chars in text in order
    boxes = []
    for item in raw_boxes or ():
        try:
            ch = str(item[0])
            bb = quad_bbox(item[2])
        except Exception:
            return text
        if ch.isspace():
            continue
        boxes.append((ch, bb))
    nonspace = [c for c in text if not c.isspace()]
    if len(boxes) != len(nonspace):
        return text
    heights = sorted(max(1.0, bb[3] - bb[1]) for _, bb in boxes)
    med_h = heights[len(heights) // 2] if heights else 12.0
    def is_cjk(c):
        o = ord(c)
        return 0x3400 <= o <= 0x9FFF or 0xF900 <= o <= 0xFAFF
    out = []
    bi = 0
    prev_bb = None
    prev_ch = ""
    for ch in text:
        if ch.isspace():
            if out and out[-1] != " ":
                out.append(" ")
            prev_bb = None
            prev_ch = ""
            continue
        _, bb = boxes[bi]
        bi += 1
        if prev_bb is not None and out and out[-1] != " ":
            gap = bb[0] - prev_bb[2]
            both_cjk = is_cjk(prev_ch) and is_cjk(ch)
            if both_cjk:
                # 汉字墨迹宽度随字形变化很大（窄字如「机」两侧留白天然偏大），
                # 用字框中心距判断空格更稳：正常相邻汉字中心距≈0.8~1.0 字高，
                # 有空格时≈1.15 字高；阈值 1.08 可避免把「手机号」拆成「手机 号」。
                center_step = ((bb[0] + bb[2]) - (prev_bb[0] + prev_bb[2])) * 0.5
                spaced = center_step > med_h * 1.08
            else:
                spaced = gap > max(5.0, med_h * 0.30)
            if spaced and prev_ch not in NO_SPACE_AFTER and ch not in NO_SPACE_BEFORE:
                out.append(" ")
        out.append(ch)
        prev_bb = bb
        prev_ch = ch
    return "".join(out).strip()

def recognize(engine, raw):
    img = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("decode failed")
    orig_img = img
    if is_dark_image(orig_img):
        img = cv2.bitwise_not(orig_img)
    h, w = orig_img.shape[:2]
    out = engine(img)
    txts = list(out.txts or ())
    boxes = list(out.boxes if out.boxes is not None else ())
    scores = list(out.scores or ())
    word_results = list(out.word_results or ()) if getattr(out, "word_results", None) else []
    items = []
    for i, txt in enumerate(txts):
        t = str(txt or "").strip()
        if not t or i >= len(boxes):
            continue
        try:
            sc = float(scores[i]) if i < len(scores) else 0.0
        except Exception:
            sc = 0.0
        bb = quad_bbox(boxes[i])
        # Filter window-close icon recognized as X in top-right corner.
        if len(t) == 1 and t.lower() in ("x", "×", "✕", "╳") and sc < 0.95 and bb[0] > w * 0.85 and bb[1] < h * 0.12:
            continue
        chars = word_results[i] if i < len(word_results) and word_results[i] else ()
        if chars:
            t = recon_text_with_gaps(t, chars)
        t = clean_duplicate_punct(t)
        items.append({"text": t, "score": round(sc, 4), "bbox": bb})
    # group into visual lines
    items.sort(key=lambda it: ((it["bbox"][1] + it["bbox"][3]) / 2.0, it["bbox"][0]))
    rows = []
    for it in items:
        x0, y0, x1, y1 = it["bbox"]
        placed = False
        for row in rows:
            ry0, ry1 = row["y0"], row["y1"]
            overlap = max(0.0, min(y1, ry1) - max(y0, ry0))
            min_h = max(1.0, min(y1 - y0, ry1 - ry0))
            if overlap / min_h >= 0.55:
                row["items"].append(it)
                row["y0"] = min(ry0, y0); row["y1"] = max(ry1, y1)
                placed = True
                break
        if not placed:
            rows.append({"y0": y0, "y1": y1, "items": [it]})
    rows.sort(key=lambda r: (r["y0"], r["y1"]))
    lines = []
    for row in rows:
        row_items = sorted(row["items"], key=lambda it: it["bbox"][0])
        parts = []
        prev = None
        for it in row_items:
            if prev is not None:
                gap = it["bbox"][0] - prev["bbox"][2]
                mh = max(1.0, max(prev["bbox"][3]-prev["bbox"][1], it["bbox"][3]-it["bbox"][1]))
                pl = prev["text"][-1] if prev["text"] else ""
                cf = it["text"][0] if it["text"] else ""
                if gap > mh * 0.45 and pl not in NO_SPACE_AFTER and cf not in NO_SPACE_BEFORE:
                    parts.append(" ")
            parts.append(it["text"])
            prev = it
        text = " ".join("".join(parts).split())
        if not text:
            continue
        x0 = min(it["bbox"][0] for it in row_items)
        y0 = min(it["bbox"][1] for it in row_items)
        x1 = max(it["bbox"][2] for it in row_items)
        y1 = max(it["bbox"][3] for it in row_items)
        avg_score = sum(it["score"] for it in row_items) / max(1, len(row_items))
        lines.append({
            "text": text,
            "x": int(round(max(0.0, x0))),
            "y": int(round(max(0.0, y0))),
            "width": int(round(max(1.0, x1 - x0))),
            "height": int(round(max(1.0, y1 - y0))),
            "score": round(avg_score, 4),
        })
    return {
        "text": "\n".join(l["text"] for l in lines),
        "lines": lines,
        "lineCount": len(lines),
        "width": w,
        "height": h,
        "engine": "rapidocr-ppocrv6-small",
    }

def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8")
    try:
        engine = build_engine()
    except Exception as exc:
        log(f"engine init failed: {type(exc).__name__}: {exc}")
        print(json.dumps({"error": f"{type(exc).__name__}: {exc}"}, ensure_ascii=False), flush=True)
        return 1
    print(json.dumps({"ready": True, "engine": "rapidocr-ppocrv6-small"}, ensure_ascii=False), flush=True)
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            payload = json.loads(line)
            if payload.get("exit"):
                break
            raw = base64.b64decode(payload.get("image") or "", validate=True)
            if not raw:
                raise ValueError("empty image")
            res = recognize(engine, raw)
            print(json.dumps(res, ensure_ascii=False), flush=True)
        except Exception as exc:
            print(json.dumps({"error": f"{type(exc).__name__}: {exc}"}, ensure_ascii=False), flush=True)
    return 0

if __name__ == "__main__":
    raise SystemExit(main())



