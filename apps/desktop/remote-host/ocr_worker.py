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

def _ink_height(img, bb):
    """Measured ink height (pixels) of the glyphs inside bb; stable font-size cue."""
    if img is None or bb is None:
        return None
    try:
        h, w = img.shape[:2]
        x0 = max(0, int(bb[0]))
        x1 = min(w, int(bb[2]) + 1)
        y0 = max(0, int(bb[1]) - 1)
        y1 = min(h, int(bb[3]) + 2)
        if x1 - x0 < 2 or y1 - y0 < 3:
            return None
        crop = img[y0:y1, x0:x1]
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        mn = float(gray.min()); mx = float(gray.max())
        if mx - mn < 25.0:
            return None
        rows = (gray < mn + (mx - mn) * 0.86).any(axis=1)
        ys = np.where(rows)[0]
        if len(ys) == 0:
            return None
        return float(ys[-1] - ys[0] + 1)
    except Exception:
        return None

def _effective_ink_h(ink_h, text):
    """Normalize cap-height-only ink measurements when no descender glyph exists."""
    if not ink_h:
        return ink_h
    if text and not any(c in "gjpqy" for c in text):
        return float(ink_h) * 1.30
    return float(ink_h)

# ---- exact visual font calibration (identify the rendered font/size, then
# ---- predict how many space advances a measured blank gap contains) --------
_WIN_FONTS = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")
_EXACT_FONT_LAT = (
    ("arial", os.path.join(_WIN_FONTS, "arial.ttf"), 0),
    ("calibri", os.path.join(_WIN_FONTS, "calibri.ttf"), 0),
    ("consola", os.path.join(_WIN_FONTS, "consola.ttf"), 0),
    ("tahoma", os.path.join(_WIN_FONTS, "tahoma.ttf"), 0),
    ("segoeui", os.path.join(_WIN_FONTS, "segoeui.ttf"), 0),
    ("verdana", os.path.join(_WIN_FONTS, "verdana.ttf"), 0),
    ("arialbd", os.path.join(_WIN_FONTS, "arialbd.ttf"), 0),
    ("calibrib", os.path.join(_WIN_FONTS, "calibrib.ttf"), 0),
    ("consolab", os.path.join(_WIN_FONTS, "consolab.ttf"), 0),
    ("tahomabd", os.path.join(_WIN_FONTS, "tahomabd.ttf"), 0),
    ("segoeuib", os.path.join(_WIN_FONTS, "segoeuib.ttf"), 0),
    ("verdanab", os.path.join(_WIN_FONTS, "verdanab.ttf"), 0),
)
_EXACT_FONT_CJK = (
    ("msyh", os.path.join(_WIN_FONTS, "msyh.ttc"), 0),
    ("msyh1", os.path.join(_WIN_FONTS, "msyh.ttc"), 1),
    ("msyhbd", os.path.join(_WIN_FONTS, "msyhbd.ttc"), 0),
    ("msyhbd1", os.path.join(_WIN_FONTS, "msyhbd.ttc"), 1),
    ("simsun", os.path.join(_WIN_FONTS, "simsun.ttc"), 0),
    ("simhei", os.path.join(_WIN_FONTS, "simhei.ttf"), 0),
)
_EXACT_PIL = None
_EXACT_FONT_OBJ = {}
_EXACT_TPL = {}
_EXACT_GAPS = {}
_EXACT_REF_ADV = {}

def _exact_pil_modules():
    global _EXACT_PIL
    if _EXACT_PIL is None:
        try:
            from PIL import Image, ImageDraw, ImageFont
            _EXACT_PIL = (Image, ImageDraw, ImageFont)
        except Exception:
            _EXACT_PIL = False
    return _EXACT_PIL or None

def _exact_font(fontcal):
    key = (fontcal["path"], fontcal["index"], fontcal["size"])
    f = _EXACT_FONT_OBJ.get(key)
    if f is None:
        mods = _exact_pil_modules()
        if not mods:
            return None
        try:
            f = mods[2].truetype(fontcal["path"], fontcal["size"], index=fontcal["index"])
        except Exception:
            return None
        _EXACT_FONT_OBJ[key] = f
    return f

def _exact_template(token, path, idx, size):
    key = (token, path, idx, size)
    if key in _EXACT_TPL:
        return _EXACT_TPL[key]
    mods = _exact_pil_modules()
    tpl = None
    if mods:
        Image, ImageDraw, ImageFont = mods
        try:
            f = _EXACT_FONT_OBJ.get((path, idx, size))
            if f is None:
                f = ImageFont.truetype(path, size, index=idx)
                _EXACT_FONT_OBJ[(path, idx, size)] = f
            bb = f.getbbox(token)
            w = max(1, bb[2] - bb[0]); h = max(1, bb[3] - bb[1])
            im = Image.new("L", (w + 12, h + 12), 255)
            ImageDraw.Draw(im).text((6 - bb[0], 6 - bb[1]), token, font=f, fill=0)
            arr = np.array(im)
            ys, xs = np.where(arr < 230)
            if len(xs):
                tpl = arr[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        except Exception:
            tpl = None
    _EXACT_TPL[key] = tpl
    return tpl

def _exact_gap_for(fontcal, a, b, n):
    key = (fontcal["path"], fontcal["index"], fontcal["size"], a, b, n)
    if key in _EXACT_GAPS:
        return _EXACT_GAPS[key]
    mods = _exact_pil_modules()
    gap = None
    if mods:
        Image, ImageDraw, ImageFont = mods
        f = _exact_font(fontcal)
        try:
            txt = a + " " * n + b
            bb = f.getbbox(txt)
            w = max(1, bb[2] - bb[0]); h = max(1, bb[3] - bb[1])
            im = Image.new("L", (w + 24, h + 20), 255)
            ImageDraw.Draw(im).text((8 - bb[0], 8 - bb[1]), txt, font=f, fill=0)
            arr = np.array(im)
            col = (arr < 219.0).any(axis=0)
            runs = []
            st = None
            for i, v in enumerate(col):
                if v and st is None:
                    st = i
                elif not v and st is not None:
                    runs.append((st, i - 1)); st = None
            if st is not None:
                runs.append((st, len(col) - 1))
            if len(runs) >= 2:
                gap = max(runs[i + 1][0] - runs[i][1] - 1 for i in range(len(runs) - 1))
        except Exception:
            gap = None
    _EXACT_GAPS[key] = gap
    return gap

def _exact_count_spaces(fontcal, px, prev_ch, next_ch):
    if not fontcal or px is None or not prev_ch or not next_ch:
        return None
    try:
        g8 = _exact_gap_for(fontcal, prev_ch, next_ch, 8)
        if g8 is None or float(px) > float(g8) + max(2.0, float(fontcal.get("space_adv") or 5.0) * 0.5):
            return None
        best_n = None; best_d = None
        for n in range(1, 9):
            gp = _exact_gap_for(fontcal, prev_ch, next_ch, n)
            if gp is None:
                return None
            d = abs(float(px) - float(gp))
            if best_d is None or d < best_d:
                best_d = d; best_n = n
        if best_n is not None:
            return int(best_n)
    except Exception:
        return None
    return None

def _exact_ref_adv(path, idx, token):
    """Advance width of token at a cached reference size (for linear size prediction)."""
    key = (path, idx, token)
    val = _EXACT_REF_ADV.get(key)
    if val is None:
        try:
            f = _exact_font({"path": path, "index": idx, "size": 32})
            val = float(f.getlength(token)) if f is not None else -1.0
        except Exception:
            val = -1.0
        _EXACT_REF_ADV[key] = val
    return val

def _font_family_name(name):
    s = str(name or "").rstrip("0123456789")
    if s.endswith("bd"):
        s = s[:-2]
    return s

def _match_font_visual(img, band_bb, token, tok_bb, specs):
    mods = _exact_pil_modules()
    if not mods or img is None or not token:
        return None
    try:
        h, w = img.shape[:2]
        ly0 = max(0, int(round(band_bb[1])) - 3)
        ly1 = min(h, int(round(band_bb[3])) + 4)
        if ly1 - ly0 < 3:
            return None
        crop = cv2.cvtColor(img[ly0:ly1, :], cv2.COLOR_BGR2GRAY)
        xc = (tok_bb[0] + tok_bb[2]) * 0.5
        bw = max(1.0, tok_bb[2] - tok_bb[0])
        pad = max(10.0, bw * 0.5)
        rx0 = max(0, int(xc - bw * 0.5 - pad))
        rx1 = min(w, int(xc + bw * 0.5 + pad))
        if rx1 - rx0 < 4:
            return None
        reg = crop[:, rx0:rx1]
        ink_h = _ink_height(img, band_bb) or 14.0
        lo = max(6, int(ink_h * 0.70) - 1)
        hi = max(lo, min(160, int(ink_h * 2.25) + 3))
        best = None
        fam_scores = {}
        early = False
        tol = max(6.0, bw * 0.18)
        for name, path, idx in specs:
            if not os.path.isfile(path):
                continue
            ref_adv = _exact_ref_adv(path, idx, token)
            if ref_adv > 0.0:
                s_lo = max(lo, int(32.0 * max(0.0, bw - tol) / ref_adv) - 1)
                s_hi = min(hi, int(32.0 * (bw + tol) / ref_adv) + 2)
            else:
                s_lo, s_hi = lo, hi
            if s_lo > s_hi:
                continue
            for size in range(s_lo, s_hi + 1):
                f = _exact_font({"path": path, "index": idx, "size": size})
                if f is None:
                    continue
                try:
                    if abs(float(f.getlength(token)) - bw) > tol:
                        continue
                except Exception:
                    pass
                tpl = _exact_template(token, path, idx, size)
                if tpl is None:
                    continue
                th, tw = tpl.shape[:2]
                if th > reg.shape[0] or tw > reg.shape[1]:
                    continue
                try:
                    res = cv2.matchTemplate(reg, tpl, cv2.TM_CCOEFF_NORMED)
                    sc = float(res.max())
                except Exception:
                    continue
                if best is None or sc > best[0]:
                    best = (sc, path, idx, size, name)
                fam = _font_family_name(name)
                if sc > fam_scores.get(fam, -1.0):
                    fam_scores[fam] = sc
                if sc >= 0.9985:
                    early = True
                    break
            if early:
                break
        if not best:
            return None
        sc0 = best[0]
        fam = _font_family_name(best[4])
        other = max((v for k, v in fam_scores.items() if k != fam), default=-1.0)
        if not (sc0 >= 0.992 or (sc0 >= 0.70 and sc0 - other >= 0.04)):
            return None
        sc, path, idx, size, name = best
        f = _exact_font({"path": path, "index": idx, "size": size})
        if f is None:
            return None
        sp = float(f.getlength(" "))
        if sp <= 0.5:
            return None
        return {"path": path, "index": idx, "size": size, "name": name,
                "score": round(sc, 4), "space_adv": max(1.0, round(sp, 2))}
    except Exception:
        return None

_VIS_BRACKET_PAIRS = (
    "()", "[]", "{}", "<>",
    "（）", "【】", "《》", "〈〉", "「」", "『』", "“”", "‘’", "\"\"", "''",
)
_VIS_SINGLE_CANDS = (
    "0", "O", "o", "D", "Q", "C", "G", "U", "8", "B", "6", "9", "1", "l", "I", "|",
)
_VIS_CONFUSABLE = set("0Oo")

def _vis_tpl_corr(patch, tpl):
    patch = patch.astype(np.float32); tpl = tpl.astype(np.float32)
    ph, pw = patch.shape; th, tw = tpl.shape
    best = -9.0
    for dy in range(-1, 2):
        for dx in range(-2, 3):
            H = max(ph, th) + 6; W = max(pw, tw) + 6
            A = np.full((H, W), 255.0, np.float32); B = np.full((H, W), 255.0, np.float32)
            ay = (H - ph) // 2; ax = (W - pw) // 2
            A[ay:ay + ph, ax:ax + pw] = patch
            by = (H - th) // 2 + dy; bx = (W - tw) // 2 + dx
            if by < 0 or bx < 0 or by + th > H or bx + tw > W:
                continue
            B[by:by + th, bx:bx + tw] = tpl
            a = A.ravel() - A.mean(); b = B.ravel() - B.mean()
            den = float(np.linalg.norm(a) * np.linalg.norm(b))
            if den <= 1e-9:
                continue
            s = float((a * b).sum() / den)
            if s > best:
                best = s
    return best

def _visual_repair_confusables(text, chars, img, bb, fontcal):
    """Re-read tiny bracket pairs that the recognizer collapsed into 0/O/o.

    At ~12px, adjacent () [] {} merge into one narrow ink blob and the recognizer
    often outputs digit zero(s). The row font is already calibrated, so compare
    the real ink blob against exact glyph templates of brackets and single
    digits/letters; only replace when a bracket pair is clearly the best match.
    """
    if not text or not chars or not fontcal or img is None or bb is None:
        return text
    try:
        size = int(fontcal.get("size") or 0)
        if size < 6 or size > 48:
            return text
        pos = [i for i, c in enumerate(text) if not c.isspace()]
        if len(pos) != len(chars):
            return text
        # Only zero/O/o runs that sit next to ASCII symbols can be collapsed
        # bracket pairs; plain numbers and decimals are never touched.
        eligible_pos = set()
        p = 0
        while p < len(pos):
            ch = text[pos[p]]
            if ch not in _VIS_CONFUSABLE:
                p += 1
                continue
            q = p
            while q + 1 < len(pos) and text[pos[q + 1]] in _VIS_CONFUSABLE:
                q += 1
            prev_ch = text[pos[p - 1]] if p > 0 else ""
            next_ch = text[pos[q + 1]] if q + 1 < len(pos) else ""
            sym = set("@#%&*+-=<>?~^|/\\")
            if prev_ch in sym or next_ch in sym:
                for k in range(p, q + 1):
                    eligible_pos.add(pos[k])
            p = q + 1
        targets = []
        for idx, c in enumerate(chars):
            try:
                och = str(c[0]).strip()
            except Exception:
                continue
            if len(och) != 1 or och not in _VIS_CONFUSABLE:
                continue
            ti = pos[idx]
            if text[ti] != och or ti not in eligible_pos:
                continue
            cb = quad_bbox(c[2])
            targets.append((ti, och, cb))
        if not targets:
            return text
        h, w = img.shape[:2]
        x0 = max(0, int(bb[0]) - 2); x1 = min(w, int(bb[2]) + 3)
        y0 = max(0, int(bb[1]) - 2); y1 = min(h, int(bb[3]) + 3)
        if x1 - x0 < 3 or y1 - y0 < 3:
            return text
        crop = img[y0:y1, x0:x1]
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        mn = float(gray.min()); mx = float(gray.max())
        if mx - mn < 25.0:
            return text
        thr = mn + (mx - mn) * 0.80
        mask = (gray < thr).astype(np.uint8)
        n, lab, stats, cent = cv2.connectedComponentsWithStats(mask, 8)
        comps = []
        for ci in range(1, n):
            cx, cy, cw, ch, area = [int(v) for v in stats[ci]]
            if ch < 0.42 * size or ch > 1.65 * size or cw > 1.45 * size:
                continue
            if area < max(4, int(0.10 * size * size)):
                continue
            comps.append((x0 + cx, y0 + cy, cw, ch, x0 + float(cent[ci][0])))
        if not comps:
            return text
        path = fontcal["path"]; fidx = fontcal["index"]
        tpls = {}
        for c in _VIS_SINGLE_CANDS + _VIS_BRACKET_PAIRS:
            tp = _exact_template(c, path, fidx, size)
            if tp is not None:
                tpls[c] = tp
        pairs = [c for c in _VIS_BRACKET_PAIRS if c in tpls]
        singles = [c for c in _VIS_SINGLE_CANDS if c in tpls]
        if not pairs or not singles:
            return text
        replaces = {}
        for ti, och, cb in targets:
            tcx = (cb[0] + cb[2]) * 0.5
            if not comps:
                break
            bi = min(range(len(comps)), key=lambda k: abs(comps[k][4] - tcx))
            comp = comps[bi]
            if abs(comp[4] - tcx) > 0.95 * size:
                continue
            comps.pop(bi)
            px, py, pw, ph = comp[0], comp[1], comp[2], comp[3]
            patch = gray[py - y0:py - y0 + ph, px - x0:px - x0 + pw]
            if patch.size == 0:
                continue
            best_pair = None; best_ps = -9.0
            for c in pairs:
                tp = tpls[c]
                if abs(tp.shape[1] - pw) > max(2, int(0.35 * pw)):
                    continue
                if abs(tp.shape[0] - ph) > 3:
                    continue
                s = _vis_tpl_corr(patch, tp)
                if s > best_ps:
                    best_ps = s; best_pair = c
            best_single = -9.0
            for c in singles:
                tp = tpls[c]
                if abs(tp.shape[1] - pw) > max(2, int(0.45 * pw)):
                    continue
                if abs(tp.shape[0] - ph) > 3:
                    continue
                s = _vis_tpl_corr(patch, tp)
                if s > best_single:
                    best_single = s
            if best_pair and best_ps >= 0.86 and best_ps - best_single >= 0.10:
                replaces[ti] = best_pair
        if not replaces:
            return text
        out = []
        for i, ch in enumerate(text):
            out.append(replaces.get(i, ch))
        return "".join(out)
    except Exception:
        return text

def _identify_row_font(img, row_items):
    """Pick the strongest readable token in a visual row and match its rendered font."""
    specs = None
    best_tok = None
    for it in row_items:
        t = str(it.get("t") or "").strip()
        chars = it.get("chars") or ()
        if not t or not chars:
            continue
        toks = t.split()
        # Latin token boxes (one box per token)
        if len(chars) == len(toks) and toks:
            for tk, chb in zip(toks, chars):
                letters = sum(1 for c in tk if c.isascii() and c.isalpha())
                if letters >= 3 and len(tk) >= 4:
                    score = letters * 10 + len(tk)
                    if best_tok is None or score > best_tok[0]:
                        best_tok = (score, tk, quad_bbox(chb[2]), _EXACT_FONT_LAT)
        # CJK per-character boxes
        nonspace = "".join(c for c in t if not c.isspace())
        if len(chars) == len(nonspace) and nonspace:
            for m in re.finditer(r"[\u3400-\u9fff]{3,}", nonspace):
                tok = m.group(0)
                b0 = quad_bbox(chars[m.start()][2])
                b1 = quad_bbox(chars[m.end() - 1][2])
                bb = (min(b0[0], b1[0]), min(b0[1], b1[1]), max(b0[2], b1[2]), max(b0[3], b1[3]))
                score = len(tok) * 12
                if best_tok is None or score > best_tok[0]:
                    best_tok = (score, tok, bb, _EXACT_FONT_CJK)
    if best_tok is None:
        return None
    _, tok, tok_bb, specs = best_tok
    band = (
        min(it["bb"][0] for it in row_items),
        min(it["bb"][1] for it in row_items),
        max(it["bb"][2] for it in row_items),
        max(it["bb"][3] for it in row_items),
    )
    return _match_font_visual(img, band, tok, tok_bb, specs)

def _sep_gap_px(img, bb, x_left, x_right):
    """Widest ink-free column run between two x positions in the line band.

    Robust when OCR item/token boxes overlap or include padding: scanning the
    real pixels finds the whitespace separating the two glyph groups.
    """
    if img is None or bb is None:
        return None
    try:
        h, w = img.shape[:2]
        xa = max(0, int(np.floor(x_left)))
        xb = min(w, int(np.ceil(x_right)) + 1)
        y0 = max(0, int(bb[1]) - 2)
        y1 = min(h, int(bb[3]) + 3)
        if xb - xa < 4 or y1 - y0 < 2:
            return None
        crop = img[y0:y1, xa:xb]
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        mn = float(gray.min()); mx = float(gray.max())
        if mx - mn < 25.0:
            return None
        col = (gray < mn + (mx - mn) * 0.86).any(axis=0)
        best = 0
        run = 0
        seen_ink = False
        for ink in col:
            if ink:
                if seen_ink and run > best:
                    best = run
                seen_ink = True
                run = 0
            elif seen_ink:
                run += 1
        return float(best) if best > 0 else None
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
def count_spaces_px(px_gap, em, cjk=True, prev_ch="", mh=0.0, ink_h=None, cjk_adv=None, space_adv=None, off=None):
    if px_gap is None or not em:
        return 1
    if prev_ch in _NARROW_RIGHT:
        px_gap = max(2.0, px_gap - max(1.0, em * 0.16))
    if cjk:
        sw = 0.30 * em
        if cjk_adv and float(cjk_adv) > sw:
            sw = float(cjk_adv)
        if sw < 1.5:
            return 1
        raw = (px_gap - 0.5) / sw
        if raw < 1.65:
            return 1
        k = int(raw + 0.5)
        return max(1, min(8, k))
    # Latin/proportional fonts: derive the integer space advance from the
    # measured glyph ink height (stable across OCR box padding variations).
    if space_adv:
        adv = max(2.0, float(space_adv))
        off_px = 1.0 if off is None else float(off)
    elif ink_h and ink_h >= 4.0:
        adv = max(3, int(0.27 * float(ink_h) + 0.05 + 0.5))
        if adv <= 3.0:
            off_px = 1.0 if ink_h and ink_h >= 10.0 else 0.0
        else:
            off_px = min(2.0, float(adv - 3))
    else:
        em_est = max(4.0, float(mh) * 0.83) if mh else em
        adv = max(1.0, float(int(em_est * 0.27 + 0.5)))
        off_px = 1.0 if adv <= 3.0 else 2.0
    raw = (px_gap - off_px) / float(adv)
    if raw < 0.6:
        return 1
    k = int(raw + 0.5)
    return max(1, min(8, k))

def _latin_space_cal(toks, boxes, ink_h):
    """Detect monospace-like lines (e.g. Consolas): space advance == glyph pitch."""
    if not ink_h or ink_h < 4.0:
        return None, None
    if len(toks) < 2:
        return None, None
    per = []
    tw = 0.0; tc = 0
    for tk, (_, bb) in zip(toks, boxes):
        n = len(tk)
        if n <= 0:
            continue
        w = max(0.0, bb[2] - bb[0])
        per.append(w / n)
        tw += w; tc += n
    if not per or tc < 4:
        return None, None
    mc = tw / tc
    if mc <= 0.0:
        return None, None
    cv = (max(per) - min(per)) / mc
    if cv <= 0.09 and mc / float(ink_h) >= 0.57:
        return float(max(3, int(round(mc)))), 1.0
    return None, None

def _mono_from_samples(samples, ink_h):
    """Monospace cue aggregated over split OCR items of one visual line."""
    if not samples or not ink_h or ink_h < 4.0:
        return None, None
    vals = [float(p) for p, n in samples if n > 0 and p > 0]
    if len(vals) < 2:
        return None, None
    mc = sum(float(p) * int(n) for p, n in samples if n > 0 and p > 0) / sum(int(n) for p, n in samples if n > 0 and p > 0)
    if mc <= 0.0:
        return None, None
    cv = (max(vals) - min(vals)) / mc
    if cv <= 0.09 and mc / float(ink_h) >= 0.57:
        return float(max(3, int(round(mc)))), 1.0
    return None, None

def _cjk_space_adv(text, raw_boxes, img, line_bb, em):
    """Calibrate CJK/Latin separator width from a single date-time space.

    SimSun/SimHei use half-em ASCII spaces while Microsoft YaHei uses ~0.3em;
    measuring the known single space between ISO date and time tells them apart.
    """
    if not text or img is None or line_bb is None:
        return None
    boxes = []
    for item in raw_boxes or ():
        try:
            ch = str(item[0])
            if ch.isspace():
                continue
            boxes.append((ch, quad_bbox(item[2])))
        except Exception:
            return None
    nonspace = [c for c in text if not c.isspace()]
    if len(boxes) != len(nonspace):
        return None
    m = re.search(r"(\d{4}-\d{2}-\d{2})(\s*)(\d{2}:\d{2}:\d{2})", text)
    if not m or len(m.group(2)) > 1:
        return None
    pos = m.start(3)
    ns_idx = len([c for c in text[:pos] if not c.isspace()])
    if ns_idx <= 0 or ns_idx >= len(boxes):
        return None
    prev_ch, prev_bb = boxes[ns_idx - 1]
    _, next_bb = boxes[ns_idx]
    px = _blank_gap_px(img, line_bb, (prev_bb[2] + next_bb[0]) * 0.5, max(6.0, em))
    if px is None or px < 2.0:
        return None
    if prev_ch in _NARROW_RIGHT:
        px = max(2.0, px - max(1.0, em * 0.16))
    adv = px - 0.5
    if adv < 0.30 * em:
        return None
    # Separate half-width CJK spaces (SimSun/SimHei, ~= digit pitch) from
    # Microsoft YaHei's narrower space (~0.6 of digit pitch).
    dp = []
    for i in range(len(boxes) - 1):
        c1, b1 = boxes[i]; c2, b2 = boxes[i + 1]
        if c1.isdigit() and c2.isdigit():
            if min(b1[3], b2[3]) - max(b1[1], b2[1]) > 0.5 * min(max(1.0, b1[3] - b1[1]), max(1.0, b2[3] - b2[1])):
                dp.append((b2[0] + b2[2] - b1[0] - b1[2]) * 0.5)
    if dp:
        dp.sort()
        pitch = dp[len(dp) // 2]
        if pitch > 0 and adv < 0.80 * pitch:
            return None
    return float(min(1.0 * max(em, 6.0), adv))

def recon_token_spaces(text, raw_boxes, img, line_bb, space_adv=None, off=None, fontcal=None):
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
    ink_h = _effective_ink_h(_ink_height(img, line_bb), text)
    if space_adv is None:
        space_adv, off = _latin_space_cal(toks, boxes, ink_h)
    toks = list(toks)
    for idx, tk in enumerate(toks):
        if re.search(r"\d{2}:\d{2}:\d{2}[A-Za-z]", tk):
            bx = boxes[idx][1]
            px_in = _sep_gap_px(img, line_bb, bx[0], bx[2])
            if px_in is not None:
                mrg = re.search(r"(\d{2}:\d{2}:\d{2})(?=[A-Za-z])", tk)
                kin = None
                if fontcal and mrg and mrg.end() < len(tk):
                    kin = _exact_count_spaces(fontcal, px_in, tk[mrg.end(1) - 1], tk[mrg.end()])
                if kin is None:
                    kin = count_spaces_px(px_in, em, False, "8", mh, ink_h, space_adv=space_adv, off=off)
                toks[idx] = re.sub(
                    r"(\d{2}:\d{2}:\d{2})(?=[A-Za-z])",
                    lambda m: m.group(1) + " " * max(1, kin),
                    tk,
                    count=1,
                )
    out = [toks[0]]
    for j in range(1, len(toks)):
        prev_bb = boxes[j - 1][1]; bb = boxes[j][1]
        gap = bb[0] - prev_bb[2]
        px = None
        if gap > 0.5:
            px = _blank_gap_px(img, line_bb, (prev_bb[2] + bb[0]) * 0.5, max(6.0, mh))
        if px is None:
            px = _sep_gap_px(
                img, line_bb,
                (prev_bb[0] + prev_bb[2]) * 0.5,
                (bb[0] + bb[2]) * 0.5,
            )
        k = None
        if px is not None:
            if fontcal:
                pc = toks[j - 1][-1]; nc = toks[j][0]
                g0 = _exact_gap_for(fontcal, pc, nc, 0)
                g1 = _exact_gap_for(fontcal, pc, nc, 1)
                if g0 is not None and g1 is not None and g1 > g0 and float(px) <= float(g0) + (float(g1) - float(g0)) * 0.45:
                    k = 0
                else:
                    k = _exact_count_spaces(fontcal, px, pc, nc)
            if k is None:
                k = count_spaces_px(px, em, False, toks[j - 1][-1], mh, ink_h, space_adv=space_adv, off=off)
        if k is None:
            k = 1
        out.append((" " * k if k > 0 else "") + toks[j])
    return "".join(out).strip()

def recon_text_with_gaps(text, raw_boxes, img=None, line_bb=None, cjk_adv=None, fontcal=None):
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
    ink_h = _effective_ink_h(_ink_height(img, line_bb), text)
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
                ke = _exact_count_spaces(fontcal, px, prev_ch, boxes[bi][0]) if (fontcal and px is not None) else None
                if ke is not None:
                    k = ke
                elif px is not None and px >= max(2.0, em * 0.18):
                    k = count_spaces_px(px, em, has_cjk or is_cjk(prev_ch) or is_cjk(boxes[bi][0]), prev_ch, ink_h=ink_h, cjk_adv=cjk_adv if has_cjk else None)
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
                spaced = gap > max(3.5, med_h * 0.30)
            if spaced and prev_ch not in NO_SPACE_AFTER and ch not in NO_SPACE_BEFORE:
                px = _blank_gap_px(img, line_bb, (prev_bb[2] + bb[0]) * 0.5, em)
                ke = _exact_count_spaces(fontcal, px, prev_ch, ch) if (fontcal and px is not None) else None
                if ke is not None:
                    k = ke
                else:
                    k = count_spaces_px(px, em, has_cjk or both_cjk, prev_ch, ink_h=ink_h, cjk_adv=cjk_adv if has_cjk else None)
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

_LATIN_FULLWIDTH_MAP = str.maketrans({
    "：": ":", "；": ";", "！": "!", "？": "?", "，": ",",
    "（": "(", "）": ")", "【": "[", "】": "]", "　": " ",
})

def normalize_punct(text):
    """Normalize ASCII punctuation that is full-width in CJK context."""
    if not text:
        return text
    out = []
    stack = []
    n = len(text)
    has_cjk = any(_is_cjk(c) for c in text)
    if not has_cjk:
        return text.translate(_LATIN_FULLWIDTH_MAP)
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

def _repair_token_spacing(text):
    """Restore spaces where OCR glued obvious Latin/date/time token boundaries."""
    if not text:
        return text
    t = re.sub(r"(\d{4}-\d{2}-\d{2})(?=\d{2}:\d{2})", r"\1 ", text)
    t = re.sub(r"(\d{2}:\d{2}:\d{2})(?=[A-Za-z])", r"\1 ", t)
    t = re.sub(r"(?<=[A-Za-z]):(?=[A-Za-z0-9])", ": ", t)
    return t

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
    t = _repair_token_spacing(t)
    # ISO date + time is always separated by a single space (collapse OCR/box
    # over-count like "2027-01-01  14:25:08" that would break copy-paste).
    t = re.sub(r"(\d{4}-\d{2}-\d{2})[ \t]+(\d{2}:\d{2}:\d{2})", r"\1 \2", t)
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

def _trim_blank_border(img):
    """Crop uniform blank margins so small text in a large canvas is not downscaled away."""
    h, w = img.shape[:2]
    if max(h, w) < 2500 or h < 32 or w < 32:
        return img, 0, 0
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    border = np.concatenate((g[0, :], g[-1, :], g[:, 0], g[:, -1]))
    bg = int(np.median(border))
    diff = cv2.absdiff(g, np.full_like(g, bg))
    mask = diff > 18
    frac = float(mask.mean())
    if frac < 0.0002 or frac > 0.30:
        return img, 0, 0
    ys = np.where(mask.any(axis=1))[0]
    xs = np.where(mask.any(axis=0))[0]
    if ys.size == 0 or xs.size == 0:
        return img, 0, 0
    pad = max(16, min(48, int(min(h, w) * 0.06)))
    x0 = max(0, int(xs[0]) - pad)
    x1 = min(w, int(xs[-1]) + 1 + pad)
    y0 = max(0, int(ys[0]) - pad)
    y1 = min(h, int(ys[-1]) + 1 + pad)
    if (x1 - x0) * (y1 - y0) > 0.92 * w * h:
        return img, 0, 0
    if (x1 - x0) < 16 or (y1 - y0) < 16:
        return img, 0, 0
    return img[y0:y1, x0:x1], x0, y0

def recognize(engine, raw):
    img = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("decode failed")
    orig_img = img
    if is_dark_image(orig_img):
        img = cv2.bitwise_not(orig_img)
    h, w = orig_img.shape[:2]
    det_img, off_x, off_y = _trim_blank_border(img)
    out = engine(det_img)
    txts = list(out.txts or ())
    boxes = list(out.boxes if out.boxes is not None else ())
    scores = list(out.scores or ())
    word_results = list(out.word_results or ()) if getattr(out, "word_results", None) else []
    if off_x or off_y:
        boxes = [np.asarray(b, dtype=np.float64) + np.array([off_x, off_y]) for b in boxes]
        shifted = []
        for chars_i in word_results:
            arr = []
            for ch in chars_i:
                try:
                    quad = [[float(p[0]) + off_x, float(p[1]) + off_y] for p in ch[2]]
                    arr.append((ch[0], ch[1], quad))
                except Exception:
                    arr.append(ch)
            shifted.append(tuple(arr))
        word_results = shifted
    # collect surviving raw detections first (used for font calibration prepass)
    raw_items = []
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
        raw_items.append({"i": i, "t": t, "bb": bb, "chars": chars, "sc": sc})
    # group raw detections into visual rows (also used to drop overlapping duplicates)
    raw_rows = []
    for it in sorted(raw_items, key=lambda x: ((x["bb"][1] + x["bb"][3]) / 2.0, x["bb"][0])):
        x0, y0, x1, y1 = it["bb"]
        placed = False
        for row in raw_rows:
            ry0, ry1 = row["y0"], row["y1"]
            overlap = max(0.0, min(y1, ry1) - max(y0, ry0))
            min_h = max(1.0, min(y1 - y0, ry1 - ry0))
            if overlap / min_h >= 0.55:
                row["items"].append(it)
                row["y0"] = min(ry0, y0); row["y1"] = max(ry1, y1)
                placed = True
                break
        if not placed:
            raw_rows.append({"y0": y0, "y1": y1, "items": [it]})
    font_by_idx = {}
    for row in raw_rows:
        row_items = sorted(row["items"], key=lambda x: x["bb"][0])
        # Drop a duplicated glyph when two neighboring detector boxes overlap
        # (very wide separators can make the next box include the previous glyph).
        prev_raw = None
        for it in row_items:
            if prev_raw is not None and it["bb"][0] < prev_raw["bb"][2] - 1.0:
                ptxt = prev_raw["t"].strip(); itxt = it["t"].strip()
                k = 0
                for kk in range(1, min(len(ptxt), len(itxt), 8) + 1):
                    if itxt[:kk] == ptxt[-kk:]:
                        k = kk
                if k > 0:
                    rem = itxt[k:].lstrip()
                    toks_old = itxt.split()
                    toks_new = rem.split()
                    old_chars = list(it.get("chars") or ())
                    if len(old_chars) == len(toks_old):
                        chars_new = old_chars[len(toks_old) - len(toks_new):] if toks_new else []
                    elif len(old_chars) == len("".join(c for c in itxt if not c.isspace())):
                        chars_new = old_chars[k:]
                    else:
                        chars_new = old_chars
                    it["t"] = rem
                    it["chars"] = tuple(chars_new)
                    if chars_new:
                        nb = quad_bbox(chars_new[0][2])
                        it["bb"] = (nb[0], min(it["bb"][1], nb[1]), max(it["bb"][2], nb[2]), max(it["bb"][3], nb[3]))
            prev_raw = it
        cal = _identify_row_font(img, row_items)
        if cal:
            for it in row_items:
                font_by_idx[it["i"]] = cal
    items = []
    for rit in raw_items:
        i = rit["i"]
        t = rit["t"]
        sc = rit["sc"]
        bb = rit["bb"]
        chars = rit["chars"]
        item_fontcal = font_by_idx.get(i)
        if t and not any(_is_cjk(c) for c in t):
            t = t.translate(_LATIN_FULLWIDTH_MAP)
        item_em, item_cjk, item_mh = estimate_em(chars) if chars else (12.0, False, 12.0)
        item_cjk_adv = None
        item_space_adv = None
        item_space_off = None
        item_samples = []
        if chars:
            ns_n = len([c for c in t if not c.isspace()])
            toks_n = len(t.split())
            if not item_cjk:
                toks0 = t.split()
                if toks_n > 1 and len(chars) == toks_n:
                    for tk, chbox in zip(toks0, chars):
                        if tk:
                            b0 = quad_bbox(chbox[2])
                            item_samples.append((max(1.0, b0[2] - b0[0]) / len(tk), len(tk)))
                    boxes0 = [(str(ch[0]), quad_bbox(ch[2])) for ch in chars]
                    ink0 = _effective_ink_h(_ink_height(img, bb), t)
                    item_space_adv, item_space_off = _latin_space_cal(toks0, boxes0, ink0)
                elif toks_n == 1 and t.strip():
                    item_samples.append((max(1.0, bb[2] - bb[0]) / max(1, len(t.strip())), max(1, len(t.strip()))))
            if len(chars) != ns_n:
                repaired = _repair_token_spacing(t)
                if repaired != t and len(repaired.split()) == len(chars):
                    t = repaired
                    toks_n = len(t.split())
            recon_done = False
            if not item_cjk and len(chars) > 1:
                ctoks = [str(c[0]).strip() for c in chars]
                token_boxes = any(len(ct) > 1 for ct in ctoks)
                if token_boxes and all(ctoks) and "".join(ctoks) == "".join(t.split()) and len(ctoks) == len(chars):
                    t = recon_token_spaces(" ".join(ctoks), chars, img, bb, space_adv=item_space_adv, off=item_space_off, fontcal=item_fontcal)
                    recon_done = True
            if not recon_done:
                if item_cjk:
                    item_cjk_adv = _cjk_space_adv(t, chars, img, bb, item_em)
                if len(chars) != ns_n and len(chars) == toks_n and toks_n > 1:
                    t = recon_token_spaces(t, chars, img, bb, space_adv=item_space_adv, off=item_space_off, fontcal=item_fontcal)
                else:
                    t = recon_text_with_gaps(t, chars, img, bb, cjk_adv=item_cjk_adv, fontcal=item_fontcal)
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
        if item_fontcal and chars:
            t = _visual_repair_confusables(t, chars, img, bb, item_fontcal)
        items.append({"text": t, "score": round(sc, 4), "bbox": bb, "em": item_em, "cjk": item_cjk, "mh": item_mh, "cjk_adv": item_cjk_adv, "space_adv": item_space_adv, "space_off": item_space_off, "samples": item_samples, "fontcal": item_fontcal})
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
        row_all_bb = (
            min(it["bbox"][0] for it in row_items),
            min(it["bbox"][1] for it in row_items),
            max(it["bbox"][2] for it in row_items),
            max(it["bbox"][3] for it in row_items),
        )
        row_all_text = " ".join(it.get("text") or "" for it in row_items)
        row_ink_h = _effective_ink_h(_ink_height(img, row_all_bb), row_all_text)
        row_samples = []
        for it in row_items:
            row_samples.extend(it.get("samples") or ())
        row_sadv, row_soff = _mono_from_samples(row_samples, row_ink_h)
        parts = []
        prev = None
        for it in row_items:
            if prev is not None:
                gap = it["bbox"][0] - prev["bbox"][2]
                mh = max(1.0, max(prev["bbox"][3]-prev["bbox"][1], it["bbox"][3]-it["bbox"][1]))
                pl = prev["text"][-1] if prev["text"] else ""
                cf = it["text"][0] if it["text"] else ""
                em_pair = max(prev.get("em", 0.0) or 0.0, it.get("em", 0.0) or 0.0)
                mh_pair = max(prev.get("mh", 0.0) or 0.0, it.get("mh", 0.0) or 0.0, mh)
                cjk_pair = bool(prev.get("cjk") or it.get("cjk"))
                row_bb = (
                    min(prev["bbox"][0], it["bbox"][0]),
                    min(prev["bbox"][1], it["bbox"][1]),
                    max(prev["bbox"][2], it["bbox"][2]),
                    max(prev["bbox"][3], it["bbox"][3]),
                )
                x_left = (prev["bbox"][0] + prev["bbox"][2]) * 0.5
                x_right = (it["bbox"][0] + it["bbox"][2]) * 0.5
                fcal_pair = prev.get("fontcal") or it.get("fontcal")
                px = None
                if fcal_pair is not None:
                    px = _blank_gap_px(img, row_bb, (prev["bbox"][2] + it["bbox"][0]) * 0.5, max(em_pair, mh_pair))
                if px is None:
                    px = _sep_gap_px(img, row_bb, x_left, x_right)
                if px is None and gap > mh * 0.45:
                    px = _blank_gap_px(img, row_bb, (prev["bbox"][2] + it["bbox"][0]) * 0.5, max(em_pair, mh_pair))
                ink_h = _effective_ink_h(_ink_height(img, row_bb), (prev.get("text") or "") + (it.get("text") or ""))
                scale = max(em_pair, ink_h or 0.0, mh_pair)
                strong_gap = gap > mh * 0.45
                visual_gap = px is not None and px >= max(2.3, 0.17 * scale)
                if (strong_gap or visual_gap) and pl not in NO_SPACE_AFTER and cf not in NO_SPACE_BEFORE:
                    ke = _exact_count_spaces(fcal_pair, px, pl, cf) if (fcal_pair is not None and px is not None) else None
                    if ke is not None:
                        k = ke
                    elif px is not None and px <= max(16.0, mh_pair * 3.0):
                        cjk_adv_pair = max(prev.get("cjk_adv") or 0.0, it.get("cjk_adv") or 0.0) or None
                        sadv = row_sadv or prev.get("space_adv") or it.get("space_adv")
                        soff = row_soff if row_sadv else (prev.get("space_off") if prev.get("space_adv") else it.get("space_off"))
                        k = count_spaces_px(px, em_pair, cjk_pair, pl, mh_pair, ink_h, cjk_adv=cjk_adv_pair, space_adv=sadv if not cjk_pair else None, off=soff if not cjk_pair else None)
                    else:
                        k = 1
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



