# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]: desktop-screenshot-ocr-ppocrv6-small

# -*- coding: utf-8 -*-
"""Desktop screenshot OCR worker (PP-OCRv6 small + targeted refinement, offline)."""
from __future__ import annotations
import base64, json, os, re, sys, time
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

def _blank_gap_px(img, bb, x_mid, em):
    """Measure blank pixel run width around a column boundary (inverted image)."""
    if img is None or bb is None:
        return None
    try:
        h, w = img.shape[:2]
        y0 = max(0, int(bb[1]) - 2)
        y1 = min(h, int(bb[3]) + 3)
        rad = max(6, int(round(em * 1.4)))
        xa = max(0, int(round(x_mid)) - 2 * rad)
        xb = min(w, int(round(x_mid)) + 2 * rad)
        if xb - xa < 5 or y1 - y0 < 2:
            return None
        crop = img[y0:y1, xa:xb]
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        mn = float(gray.min()); mx = float(gray.max())
        if mx - mn < 25.0:
            return None
        thr = mn + (mx - mn) * 0.86
        col = (gray < thr).any(axis=0)
        xi = min(max(0, int(round(x_mid)) - xa), len(col) - 1)
        if col[xi]:
            found = None
            for d in range(1, rad + 1):
                if xi - d >= 0 and not col[xi - d]:
                    found = xi - d; break
                if xi + d < len(col) and not col[xi + d]:
                    found = xi + d; break
            if found is None:
                return None
            xi = found
        l = xi
        while l > 0 and not col[l - 1]:
            l -= 1
        rr = xi
        while rr < len(col) - 1 and not col[rr + 1]:
            rr += 1
        if l <= 0 or rr >= len(col) - 1:
            return None
        return float(rr - l + 1)
    except Exception:
        return None

def estimate_em(raw_boxes):
    boxes = []
    for item in raw_boxes or ():
        try:
            ch = str(item[0]); bb = quad_bbox(item[2])
        except Exception:
            continue
        if ch.isspace():
            continue
        boxes.append((ch, bb))
    if not boxes:
        return 12.0, False, 12.0
    heights = sorted(max(1.0, bb[3] - bb[1]) for _, bb in boxes)
    med_h = heights[len(heights) // 2]
    def is_cjk(c):
        if len(c) != 1:
            return False
        o = ord(c)
        return 0x3400 <= o <= 0x9FFF or 0xF900 <= o <= 0xFAFF
    pitches = []
    for (c1, b1), (c2, b2) in zip(boxes, boxes[1:]):
        if is_cjk(c1) and is_cjk(c2):
            step = ((b2[0] + b2[2]) - (b1[0] + b1[2])) * 0.5
            if med_h * 0.4 <= step <= med_h * 2.0:
                pitches.append(step)
    if pitches:
        pitches.sort(); pm = len(pitches)
        return max(4.0, (pitches[(pm - 1) // 2] + pitches[pm // 2]) * 0.5), True, med_h
    cj_w = sorted(b[2] - b[0] for c, b in boxes if is_cjk(c))
    if cj_w:
        cm = len(cj_w)
        return max(4.0, (cj_w[(cm - 1) // 2] + cj_w[cm // 2]) * 0.5 * 1.15), True, med_h
    return max(4.0, med_h * 0.62), False, med_h

_NARROW_RIGHT = set("1Iil!.,:;'`|")
def count_spaces_px(px_gap, em, cjk=True, prev_ch="", mh=0.0):
    if px_gap is None or not em:
        return 1
    if prev_ch in _NARROW_RIGHT:
        px_gap = max(2.0, px_gap - max(1.0, em * 0.16))
    if cjk:
        sw = 0.30 * em
        if sw < 1.5:
            return 1
        raw = (px_gap - 1.0) / sw
        if raw < 1.65:
            return 1
        k = int(round(raw))
        return max(1, min(8, k))
    # Latin/proportional fonts: space advance is an integer pixel step that
    # tracks the measured glyph-box height closely (~0.27em).
    em_est = max(4.0, float(mh) * 0.83) if mh else em
    sw = max(1.0, float(int(em_est * 0.27 + 0.5)))
    off = 1.0 if sw <= 3.0 else 2.0
    raw = (px_gap - off) / sw
    if raw < 0.7:
        return 1
    k = int(round(raw))
    return max(1, min(8, k))

def recon_token_spaces(text, raw_boxes, img, line_bb):
    """Restore multi-space separators for Latin/token-box OCR results."""
    toks = text.split()
    boxes = []
    for item in raw_boxes or ():
        try:
            ch = str(item[0]); bb = quad_bbox(item[2])
        except Exception:
            return text
        if ch.isspace():
            continue
        boxes.append((ch, bb))
    if not toks or len(boxes) != len(toks):
        return text
    em, _cjk, mh = estimate_em(raw_boxes)
    out = [toks[0]]
    for j in range(1, len(toks)):
        prev_bb = boxes[j - 1][1]; bb = boxes[j][1]
        gap = bb[0] - prev_bb[2]
        if gap <= 0.5:
            k = 1
        else:
            px = _blank_gap_px(img, line_bb, (prev_bb[2] + bb[0]) * 0.5, max(6.0, mh))
            k = count_spaces_px(px, em, False, toks[j - 1][-1], mh) if px is not None else 1
        out.append(" " * max(1, k) + toks[j])
    return "".join(out).strip()

def recon_text_with_gaps(text, raw_boxes, img=None, line_bb=None):
    """Insert spaces detected by character-box gaps, preserving multi-space columns."""
    if not text:
        return ""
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
    em, has_cjk, _mh = estimate_em(raw_boxes)
    # Typical non-space inter-character gap on this line.
    adj_gaps = sorted(
        g for (_, b1), (_, b2) in zip(boxes, boxes[1:])
        for g in (b2[0] - b1[2],) if 0.5 < g < em * 3.0
    )
    med_gap = adj_gaps[len(adj_gaps) // 2] if adj_gaps else 0.0
    out = []
    def append_spaces(k):
        cur = 0
        j = len(out) - 1
        while j >= 0 and out[j] == " ":
            cur += 1
            j -= 1
        if j >= 0 and cur < k:
            out.extend([" "] * (k - cur))
    bi = 0
    prev_bb = None
    prev_ch = ""
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if ch.isspace():
            while i < n and text[i].isspace():
                i += 1
            if prev_bb is not None and bi < len(boxes):
                gap = boxes[bi][1][0] - prev_bb[2]
                ratio = gap / em
                xmid = (prev_bb[2] + boxes[bi][1][0]) * 0.5
                px = _blank_gap_px(img, line_bb, xmid, em)
                if px is not None and px >= max(2.0, em * 0.18):
                    k = count_spaces_px(px, em, has_cjk or is_cjk(prev_ch) or is_cjk(boxes[bi][0]), prev_ch)
                    if k == 1 and ratio >= 0.55 and (ratio >= 0.90 or gap >= med_gap * 2.6):
                        k = max(2, min(8, int(round(gap / (0.33 * em) - 0.36))))
                elif ratio >= 0.55 and (ratio >= 0.90 or gap >= med_gap * 2.6):
                    k = int(round(gap / (0.33 * em) - 0.36))
                    k = max(2, min(8, k))
                else:
                    k = 1
                append_spaces(k)
            prev_bb = None
            prev_ch = ""
            continue
        _, bb = boxes[bi]
        bi += 1
        if prev_bb is not None and out and out[-1] != " ":
            gap = bb[0] - prev_bb[2]
            both_cjk = is_cjk(prev_ch) and is_cjk(ch)
            if both_cjk:
                center_step = ((bb[0] + bb[2]) - (prev_bb[0] + prev_bb[2])) * 0.5
                spaced = center_step > med_h * 1.08
            else:
                spaced = gap > max(5.0, med_h * 0.30)
            if spaced and prev_ch not in NO_SPACE_AFTER and ch not in NO_SPACE_BEFORE:
                px = _blank_gap_px(img, line_bb, (prev_bb[2] + bb[0]) * 0.5, em)
                k = count_spaces_px(px, em, has_cjk or both_cjk, prev_ch)
                append_spaces(max(1, k))
        out.append(ch)
        prev_bb = bb
        prev_ch = ch
        i += 1
    return "".join(out).strip()

_YI_PAIRS = {
    "统一", "第一", "唯一", "一键", "一起", "一个", "一些", "一样", "一直", "一定",
    "一般", "一次", "一种", "一致", "一旦", "一边", "一块", "一点", "一下", "一面",
    "一律", "一向", "一时", "一事", "一番", "一味", "一贯", "一生", "一体", "一同",
    "一共", "一经", "一览", "一半", "一年", "一月", "一日", "一号", "一批", "一线",
    "一套", "一条", "一张", "一位", "一名", "一句", "一字", "一对", "一双", "一心",
    "一意", "一路", "一带", "一旁", "一头", "一脚", "一手", "一笔", "一页", "一阵",
    "一场", "一段", "一丝", "一连", "一再", "一概", "一度", "一轮", "一栏", "一层",
}

def _is_cjk(ch):
    o = ord(ch) if ch else 0
    return 0x3400 <= o <= 0x9FFF or 0xF900 <= o <= 0xFAFF

def normalize_punct(text):
    """Normalize ASCII punctuation that is full-width in CJK context."""
    if not text:
        return text
    out = []
    stack = []
    n = len(text)
    has_cjk = any(_is_cjk(c) for c in text)
    for i, ch in enumerate(text):
        prev = text[i - 1] if i > 0 else ""
        nxt = text[i + 1] if i + 1 < n else ""
        if ch == ":":
            convert = _is_cjk(prev)
            if not convert and has_cjk and prev.isascii() and prev.isalnum() and nxt not in "/\\":
                k = i - 1
                while k >= 0 and text[k].isascii() and (text[k].isalnum() or text[k] == "_"):
                    k -= 1
                tok = text[k + 1:i]
                if 1 <= len(tok) <= 8 and tok.isupper():
                    convert = True
            if convert:
                ch = "："
        elif ch == ";" and _is_cjk(prev):
            ch = "；"
        elif ch == "!" and _is_cjk(prev):
            ch = "！"
        elif ch == "?" and _is_cjk(prev):
            ch = "？"
        elif ch == "(":
            force = _is_cjk(prev) or (i == 0 and _is_cjk(nxt))
            if not force and has_cjk:
                j = text.find(")", i + 1)
                inner = text[i + 1:j] if j > i else ""
                if 0 < len(inner) <= 16 and any(c in inner for c in "+%"):
                    force = True
            if force:
                ch = "（"
                stack.append("）")
        elif ch == "（":
            stack.append("）")
        elif ch == ")" and stack:
            ch = stack.pop()
        out.append(ch)
    return "".join(out)

_DATE_RE = re.compile(r"\d{4}年(?:\d{1,2}月(?:\d{1,2}日)?)?|\d{1,2}月\d{1,2}日")

def space_mixed(text):
    """Add typographic spacing between CJK and Latin/digits, protecting dates."""
    if not text:
        return text
    protected = []
    def _keep(m):
        protected.append(m.group(0))
        return "\x00" + str(len(protected) - 1) + "\x00"
    t = _DATE_RE.sub(_keep, text)
    out = []
    for ch in t:
        if out and not out[-1].isspace():
            prev = out[-1]
            if (_is_cjk(prev) and ch.isascii() and ch.isalnum()) or (prev.isascii() and prev.isalnum() and _is_cjk(ch)):
                out.append(" ")
            elif _is_cjk(prev) and ch == "/" and len(out) > 1:
                pass
        out.append(ch)
    t = "".join(out)
    # path-like slash after CJK: 路径/api -> 路径 /api
    t = re.sub(r"([\u3400-\u9fff])/(?=[A-Za-z0-9])", r"\1 /", t)
    # date followed directly by time: 2027-01-01 14:25:08
    t = re.sub(r"(\d{4}-\d{2}-\d{2})(\d{2}:\d{2})", r"\1 \2", t)
    # brand names that are written without a space
    t = t.replace("智汇 AI", "智汇AI")
    # spaced middle dot in mixed Latin/digit lines (UI separators), keep pure CJK names intact
    if "·" in t and any(c.isascii() and c.isalnum() for c in t):
        t = re.sub(r"\s*·\s*", " · ", t)
    def _restore(m):
        idx = int(m.group(1))
        return protected[idx] if 0 <= idx < len(protected) else m.group(0)
    t = re.sub(r"\x00(\d+)\x00", _restore, t)
    if "\x00" in t:
        for i, val in enumerate(protected):
            t = t.replace("\x00" + str(i) + "\x00", val)
    return t

def _needs_dash_check(text):
    if "—" in text or "–" in text:
        return True
    for i, ch in enumerate(text):
        if ch != "一":
            continue
        left = text[i - 1] if i > 0 else ""
        right = text[i + 1] if i + 1 < len(text) else ""
        if not (_is_cjk(left) and _is_cjk(right)):
            continue
        if (left + "一") in _YI_PAIRS or ("一" + right) in _YI_PAIRS:
            continue
        return True
    return False

def _crop_item(img, bb):
    h, w = img.shape[:2]
    x0, y0, x1, y1 = bb
    pad_x = max(2, int(round((y1 - y0) * 0.25)))
    pad_y = max(2, int(round((y1 - y0) * 0.20)))
    cx0 = max(0, int(x0) - pad_x)
    cy0 = max(0, int(y0) - pad_y)
    cx1 = min(w, int(x1) + pad_x)
    cy1 = min(h, int(y1) + pad_y)
    return img[cy0:cy1, cx0:cx1]

def _rec_only(engine, crop, scale):
    if crop is None or crop.size == 0:
        return None
    im = crop
    if scale != 1.0:
        im = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    im = cv2.copyMakeBorder(im, 6, 6, 8, 8, cv2.BORDER_REPLICATE)
    out = engine.recognize_txt([im])
    txt = str(out.txts[0]).strip() if out.txts else ""
    sc = float(out.scores[0]) if out.scores else 0.0
    if not txt:
        return None
    return txt, round(sc, 4)

def refine_short_item(engine, img, bb, text, sc):
    crop = _crop_item(img, bb)
    base_n = len([c for c in text if not c.isspace()])
    best = None
    for scale in (2.0, 4.0):
        r = _rec_only(engine, crop, scale)
        if not r:
            continue
        ct, cs = r
        ct = clean_duplicate_punct(ct)
        if len([c for c in ct if not c.isspace()]) < base_n:
            continue
        if cs <= sc + 0.004:
            continue
        if best is None or cs > best[1]:
            best = (ct, cs)
    return best

def refine_dash(engine, img, bb, text, sc):
    crop = _crop_item(img, bb)
    if crop is None or crop.size == 0:
        return None
    has_em = ("—" in text or "–" in text)
    base_ns = "".join(c for c in text if not c.isspace())
    best = None
    for scale in (1.0, 2.0, 4.0):
        r = _rec_only(engine, crop, scale)
        if not r:
            continue
        ct, cs = r
        ct = clean_duplicate_punct(ct)
        ns = "".join(c for c in ct if not c.isspace())
        if not has_em:
            if ("—" not in ct and "–" not in ct) or abs(len(ns) - len(base_ns)) > 2:
                continue
            if best is None or cs > best[1]:
                best = (ct, cs)
        else:
            if ns == base_ns or len(ns) != len(base_ns):
                continue
            if cs <= sc + 0.004:
                continue
            if best is None or cs > best[1]:
                best = (ct, cs)
    return best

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
        item_em, item_cjk, item_mh = estimate_em(chars) if chars else (12.0, False, 12.0)
        if chars:
            ns_n = len([c for c in t if not c.isspace()])
            toks_n = len(t.split())
            if len(chars) != ns_n and len(chars) == toks_n and toks_n > 1:
                t = recon_token_spaces(t, chars, img, bb)
            else:
                t = recon_text_with_gaps(t, chars, img, bb)
        t = clean_duplicate_punct(t)
        nospace_n = len([c for c in t if not c.isspace()])
        if nospace_n <= 8 and sc < 0.993:
            refined = refine_short_item(engine, img, bb, t, sc)
            if refined:
                t, sc = refined
        elif _needs_dash_check(t):
            refined = refine_dash(engine, img, bb, t, sc)
            if refined:
                t, sc = refined
        t = normalize_punct(t)
        t = space_mixed(t)
        items.append({"text": t, "score": round(sc, 4), "bbox": bb, "em": item_em, "cjk": item_cjk, "mh": item_mh})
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
                    em_pair = max(prev.get("em", 0.0) or 0.0, it.get("em", 0.0) or 0.0)
                    mh_pair = max(prev.get("mh", 0.0) or 0.0, it.get("mh", 0.0) or 0.0, mh)
                    cjk_pair = bool(prev.get("cjk") or it.get("cjk"))
                    row_bb = (0.0, min(prev["bbox"][1], it["bbox"][1]), 0.0, max(prev["bbox"][3], it["bbox"][3]))
                    px = _blank_gap_px(img, row_bb, (prev["bbox"][2] + it["bbox"][0]) * 0.5, max(em_pair, mh_pair))
                    k = count_spaces_px(px, em_pair, cjk_pair, pl, mh_pair) if px is not None else 1
                    parts.append(" " * max(1, k))
            parts.append(it["text"])
            prev = it
        text = "".join(parts).strip()
        text = re.sub(r"\t+", " ", text)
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



