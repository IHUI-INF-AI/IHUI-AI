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
        # Screenshot OCR is upright; disable the 180-degree classifier which
        # falsely flips small symbol-heavy lines and makes recognition garble
        # the row in reverse order.
        "Global.use_cls": False,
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
_OCR_FONT_DIRS = (
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts"),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fonts"),
)

def _ocr_font_path(name):
    for d in _OCR_FONT_DIRS:
        p = os.path.abspath(os.path.join(d, name))
        if os.path.isfile(p):
            return p
    return os.path.join(_WIN_FONTS, name)

_HARMONY_SC = _ocr_font_path("HarmonyOS_Sans_SC.ttf")
_HARMONY_SC_BD = _ocr_font_path("HarmonyOS_Sans_SC_Bold.ttf")
_HARMONY_SC_MD = _ocr_font_path("HarmonyOS_Sans_SC_Medium.ttf")
_HARMONY_SC_LT = _ocr_font_path("HarmonyOS_Sans_SC_Light.ttf")
_EXACT_FONT_LAT = (
    ("harmonyos", _HARMONY_SC, 0),
    ("harmonyosbd", _HARMONY_SC_BD, 0),
    ("harmonyosmd", _HARMONY_SC_MD, 0),
    ("harmonyoslt", _HARMONY_SC_LT, 0),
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
    ("harmonyos", _HARMONY_SC, 0),
    ("harmonyosbd", _HARMONY_SC_BD, 0),
    ("harmonyosmd", _HARMONY_SC_MD, 0),
    ("harmonyoslt", _HARMONY_SC_LT, 0),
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
        tol = max(6.0, bw * (0.32 if specs == _EXACT_FONT_CJK else 0.18))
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

# ---- exact-font symbol-cluster template decoder --------------------------
_SYM_RUN_CHARS = set("()[]{}<>（）【】《》@#%&*0Oo1lI日Π·")
_SYM_TOKEN_CHARS = _SYM_RUN_CHARS | set("ε")
_SYM_BRACKET_CHARS = set("()[]{}<>（）【】《》")
_SYM_DECODE_ALPHA = "()[]{}<>@#%&*0Oo1lI|"
_SYM_FULL2ASCII = str.maketrans({"（": "(", "）": ")", "【": "[", "】": "]", "《": "<", "》": ">"})
_SYM_TPL_CACHE = {}

def _sym_render(s, path, idx, size):
    key = (s, path, idx, size)
    if key in _SYM_TPL_CACHE:
        return _SYM_TPL_CACHE[key]
    tpl = None
    mods = _exact_pil_modules()
    if mods:
        Image, ImageDraw, ImageFont = mods
        try:
            f = _EXACT_FONT_OBJ.get((path, idx, size))
            if f is None:
                f = ImageFont.truetype(path, size, index=idx)
                _EXACT_FONT_OBJ[(path, idx, size)] = f
            bb = f.getbbox(s)
            w = max(1, bb[2] - bb[0]); h = max(1, bb[3] - bb[1])
            im = Image.new("L", (w + 12, h + 12), 255)
            ImageDraw.Draw(im).text((6 - bb[0], 6 - bb[1]), s, font=f, fill=0)
            arr = np.array(im)
            ys, xs = np.where(arr < 230)
            if len(xs):
                tpl = arr[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        except Exception:
            tpl = None
    if len(_SYM_TPL_CACHE) > 12000:
        _SYM_TPL_CACHE.clear()
    _SYM_TPL_CACHE[key] = tpl
    return tpl

def _sym_left_corr(P, T):
    hp, wp = P.shape; ht, wt = T.shape
    if wt > wp + 1:
        return None
    w = min(wt, wp)
    if w <= 0:
        return None
    A = P[:, :w].astype(np.float32)
    a = A.ravel() - A.mean()
    na = float(np.linalg.norm(a))
    if na <= 1e-9:
        return 0.0
    best = -9.0
    max_dy = max(1, hp - ht + 3)
    for dy in range(-1, max_dy + 1):
        y0 = max(0, dy); y1 = min(hp, dy + ht)
        if y1 <= y0:
            continue
        B = np.full((hp, w), 255.0, np.float32)
        B[y0:y1, :] = T[y0 - dy:y1 - dy, :w]
        b = B.ravel() - B.mean()
        den = na * float(np.linalg.norm(b))
        if den <= 1e-9:
            continue
        s = float((a * b).sum() / den)
        if s > best:
            best = s
    return best

def _sym_full_corr(P, T):
    hp, wp = P.shape; ht, wt = T.shape
    best = -9.0
    max_dy = max(1, hp - ht + 2)
    for dy in range(-1, max_dy + 1):
        for dx in range(-2, 3):
            h = max(hp, ht + max(0, dy)) + 2
            w = max(wp, wt + max(0, dx)) + 2
            A = np.full((h, w), 250.0, np.float32); B = np.full((h, w), 255.0, np.float32)
            A[:hp, :wp] = P
            ty = 1 + dy; tx = 1 + dx
            if ty < 0 or tx < 0 or ty + ht > h or tx + wt > w:
                continue
            B[ty:ty + ht, tx:tx + wt] = T
            a = A.ravel() - A.mean(); b = B.ravel() - B.mean()
            den = float(np.linalg.norm(a) * np.linalg.norm(b))
            if den <= 1e-9:
                continue
            s = float((a * b).sum() / den)
            if s > best:
                best = s
    return best

def _symbol_template_decode(P, fontcal, hint=""):
    """Decode a pure punctuation/bracket ink patch with the calibrated exact font."""
    try:
        path = fontcal["path"]; idx = int(fontcal.get("index") or 0); size = int(fontcal.get("size") or 0)
        if size < 6 or size > 64:
            return None
        hp, wp = P.shape
        alpha = _SYM_DECODE_ALPHA
        hint_ascii = "".join(ch for ch in str(hint or "").translate(_SYM_FULL2ASCII) if ch in alpha)
        s0 = ""
        for L in range(1, min(len(hint_ascii), 26) + 1):
            T = _sym_render(hint_ascii[:L], path, idx, size)
            if T is None or T.shape[1] > wp + 2 or abs(T.shape[0] - hp) > 3:
                break
            c = _sym_left_corr(P, T)
            if c is not None and c >= 0.99:
                s0 = hint_ascii[:L]
            else:
                break
        T0 = _sym_render(s0, path, idx, size) if s0 else None
        if T0 is not None and T0.shape[0] == hp and abs(T0.shape[1] - wp) <= 0:
            fc0 = _sym_full_corr(P, T0)
            if fc0 >= 0.992:
                return s0, float(fc0), -9.0
        beam = [(1.0, s0, T0.shape[1] if T0 is not None else 0)]
        done = []
        maxlen = min(30, len(s0) + 18)
        for _depth in range(len(s0) + 1, maxlen + 1):
            cand = []
            for _sc, s, _wt0 in beam:
                for ch in alpha:
                    s2 = s + ch
                    T = _sym_render(s2, path, idx, size)
                    if T is None:
                        continue
                    wt = T.shape[1]
                    if wt > wp + 2:
                        continue
                    pcs = _sym_left_corr(P, T)
                    if pcs is None or pcs < 0.90:
                        continue
                    if pcs >= 0.992 and abs(T.shape[0] - hp) <= 3 and wt <= wp and _sym_balanced(s2):
                        done.append((float(pcs), s2, wt))
                    if wt > wp:
                        continue
                    cand.append((pcs, s2, wt))
            if not cand:
                break
            cand.sort(key=lambda x: -x[0])
            top = cand[0][0]
            seen = set(); beam = []
            for it in cand:
                if it[1] in seen:
                    continue
                seen.add(it[1])
                if it[0] >= top - 0.06:
                    beam.append(it)
                if len(beam) >= 5:
                    break
            if not beam:
                break
        if not done:
            return None
        # dedupe identical strings, then prefer exactness and maximal ink coverage
        best_by_str = {}
        for sc, s2, wt in done:
            key = s2
            if key not in best_by_str or (sc, wt) > (best_by_str[key][0], best_by_str[key][2]):
                best_by_str[key] = (sc, s2, wt)
        uniq = list(best_by_str.values())
        uniq.sort(key=lambda x: (-round(x[0], 4), -x[2], -x[0]))
        best = uniq[0]
        second = -9.0
        for sc, s2, wt in uniq[1:]:
            if abs(wt - best[2]) <= 2:
                if sc > second:
                    second = sc
        return best[1], float(best[0]), float(second)
    except Exception:
        return None

def _decode_symbol_patch_raw(P, fontcal, hint):
    res = _symbol_template_decode(P, fontcal, hint)
    if not res:
        return None
    decoded, best, second = res
    if best < 0.992:
        return None
    if best - second < 0.004:
        return None
    return decoded, float(best), float(second)

def _sym_balanced(s):
    pairs = {')': '(', ']': '[', '}': '{', '>': '<'}
    st = []
    for ch in s:
        if ch in "([{<":
            st.append(ch)
        elif ch in pairs:
            if not st or st[-1] != pairs[ch]:
                return False
            st.pop()
    return not st

def _decode_symbol_patch(P, fontcal, hint):
    try:
        r = _decode_symbol_patch_raw(P, fontcal, hint)
    except Exception:
        r = None
    if r is not None:
        h = "".join(ch for ch in str(hint or "").translate(_SYM_FULL2ASCII) if ch in _SYM_DECODE_ALPHA)
        # If the untrimmed patch already yields a balanced cluster, keep it.
        if _sym_balanced(r[0]) and (not h or r[0].startswith(h[:2]) or len(h) < 2):
            return r[0]
    try:
        mask = P < 230
        col = mask.any(axis=0)
        runs = []; st = None
        for i, v in enumerate(col):
            if v and st is None:
                st = i
            elif not v and st is not None:
                runs.append((st, i - 1)); st = None
        if st is not None:
            runs.append((st, len(col) - 1))
        if len(runs) < 3:
            return r[0] if r is not None else None
        h = "".join(ch for ch in str(hint or "").translate(_SYM_FULL2ASCII) if ch in _SYM_DECODE_ALPHA)
        cands = []
        for ldrop in range(0, 3):
            for rdrop in range(0, 3):
                if ldrop == 0 and rdrop == 0:
                    continue
                if len(runs) <= ldrop + rdrop + 1:
                    continue
                xa = runs[ldrop][0]; xb = runs[len(runs) - 1 - rdrop][1]
                V = P[:, xa:xb + 1]
                ys = np.where((V < 230).any(axis=1))[0]
                if len(ys) < 4:
                    continue
                V = V[ys.min():ys.max() + 1, :]
                if V.shape[0] < 4 or V.shape[1] < 4:
                    continue
                rr = _decode_symbol_patch_raw(V, fontcal, hint)
                if rr is None:
                    continue
                dec, sc, second = rr
                if not _sym_balanced(dec):
                    continue
                cp = 0
                for a, b in zip(dec, h):
                    if a != b:
                        break
                    cp += 1
                # prefer a long shared prefix with the OCR hint, then fewer trims, then score
                cands.append((cp, -(ldrop + rdrop), sc, second, dec))
        if cands:
            cands.sort(reverse=True)
            return cands[0][4]
    except Exception:
        pass
    return r[0] if r is not None else None

def _sym_match_offset(P, fontcal, dec):
    try:
        T = _sym_render(dec, fontcal["path"], int(fontcal.get("index") or 0), int(fontcal["size"]))
        if T is None:
            return None
        hp, wp = P.shape; ht, wt = T.shape
        if ht > hp or wt > wp:
            return None
        B = T.astype(np.float32); b = B.ravel() - B.mean(); nb = float(np.linalg.norm(b))
        if nb <= 1e-9:
            return None
        best = -9.0; best_xy = None
        for dy in range(0, hp - ht + 1):
            for dx in range(0, wp - wt + 1):
                A = P[dy:dy + ht, dx:dx + wt].astype(np.float32)
                a = A.ravel() - A.mean(); na = float(np.linalg.norm(a))
                if na <= 1e-9:
                    continue
                sc = float((a * b).sum() / (na * nb))
                if sc > best:
                    best = sc; best_xy = (dx, dy)
        if best_xy is None:
            return None
        dx, dy = best_xy
        return dx, dy, wt, ht
    except Exception:
        return None

def _trim_ink_patch(gray, x0, x1, y0, y1, size=0, drop_trailing_short=False, drop_after_x=None, with_pos=False):
    h, w = gray.shape
    x0 = max(0, int(round(x0))); y0 = max(0, int(round(y0)))
    x1 = min(w, int(round(x1))); y1 = min(h, int(round(y1)))
    if x1 - x0 < 3 or y1 - y0 < 3:
        return (None, None) if with_pos else None
    sub = gray[y0:y1, x0:x1]
    mask = sub < 230
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return (None, None) if with_pos else None
    xa = int(xs.min()); xb = int(xs.max())
    if drop_trailing_short or drop_after_x is not None:
        col = mask.any(axis=0)
        runs = []; st = None
        for i, v in enumerate(col):
            if v and st is None:
                st = i
            elif not v and st is not None:
                runs.append((st, i - 1)); st = None
        if st is not None:
            runs.append((st, len(col) - 1))
        while len(runs) > 1 and drop_after_x is not None and (x0 + runs[-1][0]) >= drop_after_x:
            runs.pop()
        while len(runs) > 1 and drop_trailing_short and size >= 6:
            a, b = runs[-1]
            seg = mask[:, a:b + 1]
            ry = np.where(seg.any(axis=1))[0]
            rh = int(ry.max() - ry.min() + 1) if len(ry) else 0
            if rh <= max(3, int(round(size * 0.45))):
                runs.pop()
            else:
                break
        if runs:
            xa = runs[0][0]; xb = runs[-1][1]
    P = sub[:, xa:xb + 1]
    ys2 = np.where((P < 230).any(axis=1))[0]
    if len(ys2) == 0:
        return (None, None) if with_pos else None
    P = P[ys2.min():ys2.max() + 1, :]
    if P.shape[0] < 4 or P.shape[1] < 4:
        return (None, None) if with_pos else None
    if with_pos:
        return P, (x0 + xa, y0 + int(ys2.min()), x0 + xb, y0 + int(ys2.max()))
    return P

def _extract_latin_symbol_patch(gray, bb, size, with_pos=False):
    h, w = gray.shape
    x0, y0, x1, y1 = [float(v) for v in bb]
    pad = max(3, int(round(size * 0.25)))
    ya = max(0, int(round(y0)) - pad); yb = min(h, int(round(y1)) + pad + 1)
    if yb - ya < 3:
        return (None, None) if with_pos else None
    xa = max(0, int(round(x0 - 2.0 * size))); xb = min(w, int(round(x1 + 2.0 * size)))
    band = gray[ya:yb, xa:xb]
    col = (band < 230).any(axis=0)
    runs = []; st = None
    for i, v in enumerate(col):
        if v and st is None:
            st = i
        elif not v and st is not None:
            runs.append([st + xa, i - 1 + xa]); st = None
    if st is not None:
        runs.append([st + xa, len(col) - 1 + xa])
    if not runs:
        return (None, None) if with_pos else None
    mg = max(1, int(round(size * 0.18)))
    merged = []
    for r in runs:
        if merged and r[0] - merged[-1][1] - 1 <= mg:
            merged[-1][1] = r[1]
        else:
            merged.append(r[:])
    cx = 0.5 * (x0 + x1)
    seg = None; best = None
    for a, b in merged:
        ov = min(b + 1, x1) - max(a, x0)
        if ov < 0:
            ov = 0
        key = (ov, -abs(0.5 * (a + b) - cx))
        if best is None or key > best:
            best = key; seg = (a, b)
    if seg is None:
        return (None, None) if with_pos else None
    return _trim_ink_patch(gray, seg[0], seg[1] + 1, ya, yb, with_pos=with_pos)

_SYM_INK_METRIC = {}

def _sym_ink_metric(fontcal, ch):
    key = (fontcal.get("path"), fontcal.get("index"), fontcal.get("size"), ch)
    v = _SYM_INK_METRIC.get(key)
    if v is not None:
        return v
    mods = _exact_pil_modules(); f = _exact_font(fontcal)
    if mods is None or f is None:
        return None
    Image, ImageDraw, ImageFont = mods
    try:
        size = int(fontcal.get("size") or 12)
        adv = float(f.getlength(ch))
        bb = f.getbbox(ch)
        w = max(1, bb[2] - bb[0]); h = max(1, bb[3] - bb[1])
        im = Image.new("L", (w + 12, h + 12), 255)
        ImageDraw.Draw(im).text((6 - bb[0], 6 - bb[1]), ch, font=f, fill=0)
        arr = np.asarray(im)
        ys, xs = np.where(arr < 230)
        if len(xs) == 0:
            v = (adv, 0.0, adv)
        else:
            pen_x = 6 - bb[0]
            v = (adv, float(xs.min() - pen_x), float(xs.max() + 1 - pen_x))
    except Exception:
        v = (float(f.getlength(ch)) if f is not None else 0.0, 0.0, float(f.getlength(ch)) if f is not None else 0.0)
    _SYM_INK_METRIC[key] = v
    return v

def _sym_expected_gap(fontcal, a, b, n):
    try:
        f = _exact_font(fontcal)
        if f is None or not a or not b:
            return None
        ma = _sym_ink_metric(fontcal, a)
        mb = _sym_ink_metric(fontcal, b)
        if ma is None or mb is None:
            return None
        sp = float(f.getlength(" "))
        return float(ma[0] - ma[2] + mb[1] + n * sp)
    except Exception:
        return None

def _sym_space_choice(actual_blank, fontcal, a, b, prev_ch, next_ch, no_after, no_before):
    """Decide 0/1 space from the real blank gap between two ink blobs."""
    if actual_blank is None or not a or not b:
        return None
    try:
        g0 = _sym_expected_gap(fontcal, a, b, 0)
        g1 = _sym_expected_gap(fontcal, a, b, 1)
        if g0 is None or g1 is None:
            return None
        val = float(actual_blank) - 1.0
        d0 = abs(val - g0); d1 = abs(val - g1)
        # far from one space => definitely no space; close to one => one space
        return 1 if d1 < d0 else 0
    except Exception:
        return None

def _neighbor_ink_cols(gray, left, right, y0, y1, size):
    h, w = gray.shape
    y0 = max(0, int(round(y0))); y1 = min(h, int(round(y1)))
    if y1 - y0 < 2:
        return None, None
    band = gray[y0:y1]
    scan = max(4 * size, 24)
    prev_col = None
    x = min(w - 1, int(round(left)) - 1)
    stop = max(0, x - scan)
    while x >= stop:
        if (band[:, x] < 230).any():
            prev_col = x; break
        x -= 1
    next_col = None
    x = max(0, int(round(right)) + 1)
    stop = min(w - 1, x + scan)
    while x <= stop:
        if (band[:, x] < 230).any():
            next_col = x; break
        x += 1
    return prev_col, next_col

def _glyph_corr(P, T):
    if P is None or T is None:
        return -9.0
    hp, wp = P.shape; ht, wt = T.shape
    if hp < 2 or wp < 2 or ht < 2 or wt < 2:
        return -9.0
    H = max(hp, ht) + 10; W = max(wp, wt) + 10
    A = np.full((H, W), 250.0, np.float32)
    ay = (H - hp) // 2; ax = (W - wp) // 2
    A[ay:ay + hp, ax:ax + wp] = P
    a = A.ravel() - A.mean(); na = float(np.linalg.norm(a))
    if na <= 1e-9:
        return -9.0
    B0 = np.full((H, W), 250.0, np.float32)
    best = -9.0
    for dy in range(-4, 5):
        for dx in range(-4, 5):
            by = ay + dy; bx = ax + dx
            if by < 0 or bx < 0 or by + ht > H or bx + wt > W:
                continue
            B = B0.copy()
            B[by:by + ht, bx:bx + wt] = T
            b = B.ravel() - B.mean(); nb = float(np.linalg.norm(b))
            if nb <= 1e-9:
                continue
            sc = float((a * b).sum() / (na * nb))
            if sc > best:
                best = sc
    return best

def _extract_punct_patch(gray, chars, idx, size):
    h, w = gray.shape
    cb = quad_bbox(chars[idx][2])
    cx = 0.5 * (cb[0] + cb[2])
    pad_y = max(3, int(round(size * 0.4)))
    y0 = max(0, int(round(cb[1])) - pad_y); y1 = min(h, int(round(cb[3])) + pad_y + 1)
    win = max(6, int(round(size * 1.1)))
    xa = max(0, int(round(cb[0])) - win); xb = min(w, int(round(cb[2])) + win + 1)
    if y1 - y0 < 3 or xb - xa < 3:
        return None
    band = gray[y0:y1, xa:xb]
    col = (band < 230).any(axis=0)
    runs = []; st = None
    for i, v in enumerate(col):
        if v and st is None:
            st = i
        elif not v and st is not None:
            runs.append((st + xa, i - 1 + xa)); st = None
    if st is not None:
        runs.append((st + xa, len(col) - 1 + xa))
    if not runs:
        return None
    best = None; seg = None
    for a, b in runs:
        ov = max(0, min(b + 1, cb[2]) - max(a, cb[0]))
        key = (ov, -abs(0.5 * (a + b) - cx))
        if best is None or key > best:
            best = key; seg = (a, b)
    if seg is None:
        return None
    # if punctuation is isolated in a narrow box, ignore runs far from the box center
    if abs(0.5 * (seg[0] + seg[1]) - cx) > max(size * 1.6, (cb[2] - cb[0]) * 1.2):
        return None
    return _trim_ink_patch(gray, seg[0], seg[1] + 1, y0, y1)

_PUNCT_GROUPS = {
    "(": ("(", "（"), "（": ("(", "（"),
    ")": (")", "）"), "）": (")", "）"),
    "?": ("?", "？"), "？": ("?", "？"),
    "~": ("~", "～"), "～": ("~", "～"), "∼": ("~", "～"),
}

def _punct_crop(gray, chars, idx, size):
    h, w = gray.shape
    cb = quad_bbox(chars[idx][2])
    pad_y = max(3, int(round(size * 0.55)))
    y0 = max(0, int(round(cb[1])) - pad_y); y1 = min(h, int(round(cb[3])) + pad_y + 1)
    pad_x = max(6, int(round(size * 1.15)))
    xa = max(0, int(round(cb[0])) - pad_x); xb = min(w, int(round(cb[2])) + pad_x + 1)
    if y1 - y0 < 4 or xb - xa < 4:
        return None
    return gray[y0:y1, xa:xb]

def _best_tpl_in_crop(crop, T):
    try:
        h, w = crop.shape
        th, tw = T.shape
        if th > h or tw > w or th < 2 or tw < 2:
            return -9.0
        C = crop.astype(np.float32)
        B = T.astype(np.float32); b0 = B.ravel() - B.mean(); nb = float(np.linalg.norm(b0))
        if nb <= 1e-9:
            return -9.0
        best = -9.0
        for y in range(0, h - th + 1):
            for x in range(0, w - tw + 1):
                W = C[y:y + th, x:x + tw]
                a = W.ravel() - W.mean(); na = float(np.linalg.norm(a))
                if na <= 1e-9:
                    continue
                sc = float((a * b0).sum() / (na * nb))
                if sc > best:
                    best = sc
        return best
    except Exception:
        return -9.0

def _visual_repair_punct(text, chars, img, bb, fontcal):
    if not text or not chars or img is None or not fontcal:
        return text
    try:
        size = int(fontcal.get("size") or 0)
        if size < 6 or size > 64:
            return text
        pos = [i for i, c in enumerate(text) if not c.isspace()]
        if len(pos) != len(chars):
            return text
        out = list(text)
        path = fontcal["path"]; idx = int(fontcal.get("index") or 0)
        gray = img if img.ndim == 2 else cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        for k, ti in enumerate(pos):
            ch = text[ti]
            grp = _PUNCT_GROUPS.get(ch)
            if not grp:
                continue
            crop = _punct_crop(gray, chars, k, size)
            if crop is None:
                continue
            scores = []
            for cand in grp:
                T = _sym_render(cand, path, idx, size)
                if T is None:
                    continue
                scores.append((_best_tpl_in_crop(crop, T), cand))
            if len(scores) < 2:
                continue
            scores.sort(reverse=True)
            if scores[0][0] >= 0.965 and scores[0][0] - scores[1][0] >= 0.015:
                out[ti] = scores[0][1]
        return "".join(out)
    except Exception:
        return text

def _visual_repair_symbol_runs(text, chars, img, bb, fontcal):
    """Rebuild tiny bracket/symbol clusters with exact calibrated font templates."""
    if not text or not chars or not fontcal or img is None or bb is None:
        return text
    try:
        size = int(fontcal.get("size") or 0)
        if size < 6 or size > 48:
            return text
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        # -- Case 1: word_results gives one box per non-space character (CJK rows)
        single_chars = True
        for c in chars:
            try:
                if len(str(c[0]).strip()) != 1:
                    single_chars = False; break
            except Exception:
                single_chars = False; break
        if single_chars:
            pos = [i for i, ch in enumerate(text) if not ch.isspace()]
            if len(pos) != len(chars):
                return text
            replaces = []
            i = 0; npos = len(pos)
            while i < npos:
                if text[pos[i]] not in _SYM_RUN_CHARS:
                    i += 1; continue
                j = i
                while j + 1 < npos and text[pos[j + 1]] in _SYM_RUN_CHARS:
                    j += 1
                run = "".join(text[pos[k]] for k in range(i, j + 1))
                if len(run) >= 2 and (any(ch in _SYM_BRACKET_CHARS for ch in run) or (len(run) >= 6 and any(ch in "@#%&*" for ch in run))):
                    try:
                        cb0 = quad_bbox(chars[i][2]); cb1 = quad_bbox(chars[j][2])
                        prev_x1 = quad_bbox(chars[i - 1][2])[2] if i > 0 else cb0[0] - 4 * size
                        next_x0 = quad_bbox(chars[j + 1][2])[0] if j + 1 < len(chars) else cb1[2] + 4 * size
                        xL = max(prev_x1 + 0.5, cb0[0] - max(2.5, size * 0.28))
                        xR = cb1[2] + max(3.0, size * 0.30)
                        if j + 1 < len(chars) and next_x0 > cb1[2] + 1.0:
                            # OCR may omit trailing bracket glyphs from the last
                            # box of a symbol run (e.g. "(){}[]" -> box ends at "}").
                            # Extend to just before the next real character and
                            # let ink trimming find the actual cluster extent.
                            xR = max(xR, next_x0 - 1.0)
                        if xR - xL >= 3:
                            P, ppos = _trim_ink_patch(gray, xL, xR, bb[1] - max(2, size * 0.25), bb[3] + max(2, size * 0.25), size=size, drop_trailing_short=True, drop_after_x=None, with_pos=True)
                            if P is not None:
                                dec = _decode_symbol_patch(P, fontcal, run)
                                if dec:
                                    off = _sym_match_offset(P, fontcal, dec)
                                    if off:
                                        dx, dy, tw, th = off
                                        ppos = (ppos[0] + dx, ppos[1] + dy, ppos[0] + dx + tw - 1, ppos[1] + dy + th - 1)
                                    a = pos[i]; b = pos[j]
                                    replaces.append((a, b, dec, ppos))
                    except Exception:
                        pass
                i = j + 1
            if replaces:
                out = text
                for a, b, dec, ppos in sorted(replaces, key=lambda x: -x[0]):
                    ls = a
                    while ls > 0 and out[ls - 1] == " ":
                        ls -= 1
                    rs = b + 1
                    while rs < len(out) and out[rs] == " ":
                        rs += 1
                    prev_ch = out[ls - 1] if ls > 0 else ""
                    next_ch = out[rs] if rs < len(out) else ""
                    nL = None; nR = None
                    try:
                        prev_col, next_col = _neighbor_ink_cols(gray, ppos[0], ppos[2], bb[1] - max(2, size * 0.25), bb[3] + max(2, size * 0.25), size)
                        if prev_ch and prev_col is not None:
                            nL = _sym_space_choice(ppos[0] - prev_col - 1, fontcal, prev_ch, dec[0], prev_ch, dec[0], NO_SPACE_AFTER, NO_SPACE_BEFORE)
                        if next_ch and next_col is not None:
                            nR = _sym_space_choice(next_col - ppos[2] - 1, fontcal, dec[-1], next_ch, dec[-1], next_ch, NO_SPACE_AFTER, NO_SPACE_BEFORE)
                    except Exception:
                        pass
                    left_s = (" " * (a - ls)) if nL is None else (" " * nL if nL > 0 else "")
                    right_s = (" " * (rs - b - 1)) if nR is None else (" " * nR if nR > 0 else "")
                    out = out[:ls] + left_s + dec + right_s + out[rs:]
                return out
            return text
        # -- Case 2: one box per word/token (Latin rows)
        out = text
        groups = []
        for ci, c in enumerate(chars):
            try:
                och = str(c[0]).strip()
                if len(och) < 2:
                    continue
                if not all(ch in _SYM_TOKEN_CHARS for ch in och):
                    continue
                if not (any(ch in _SYM_BRACKET_CHARS for ch in och) or len(och) >= 4 and any(ch in "@#%&*" for ch in och)):
                    continue
                if och not in out:
                    continue
                cb = quad_bbox(c[2])
                if groups:
                    g = groups[-1]
                    if ci == g["last"] + 1 and cb[0] <= g["bb"][2] + max(2.0, size * 0.8):
                        g["hint"] += och; g["last"] = ci
                        g["bb"] = (min(g["bb"][0], cb[0]), min(g["bb"][1], cb[1]),
                                   max(g["bb"][2], cb[2]), max(g["bb"][3], cb[3]))
                        continue
                groups.append({"hint": och, "last": ci, "bb": cb})
            except Exception:
                continue
        for g in groups:
            try:
                och = g["hint"]
                if och not in out:
                    continue
                P = _extract_latin_symbol_patch(gray, g["bb"], size)
                if P is None:
                    continue
                dec = _decode_symbol_patch(P, fontcal, och)
                if dec and dec != och:
                    out = out.replace(och, dec, 1)
            except Exception:
                continue
        return out
    except Exception:
        return text

_EXACT_LAYOUT_ALPHA = list("!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ")
_EXACT_LAYOUT_ALPHA += list("（）【】《》，。；：！？、“”‘’")
_EXACT_ALT_CHARS = {
    "一": ("—",),
    "—": ("一",),
    "0": ("9", "8", "6", "(", ")", "[", "]", "{", "}"),
    "9": ("0",),
    "8": ("0", "9", "6"),
    "6": ("8", "0"),
    "<": ("《", "〈"), "《": ("<", "〈"), "〈": ("<", "《"),
    ">": ("》", "〉"), "》": (">", "〉"), "〉": (">", "》"),
    "[": ("{", "【"), "{": ("[", "【"), "【": ("[", "{"),
    "]": ("}", "】"), "}": ("]", "】"), "】": ("]", "}"),
    "(": ("（", "{"), "（": ("(", "{"), ")": ("）", "}"), "）": (")", "}"),
    ".": (",", "。", "，"), ",": (".", "，", "。"),
    "。": (".", ",", "，"), "，": (",", "。", "."),
    ":": (";", "："), ";": (":", "；"),
    "·": ("(", ")", "[", "]", "{", "}"),
}
_PUNCT_OVERLAP_MAP = str.maketrans({
    "：": ":", "，": ",", "；": ";", "。": ".",
    "（": "(", "）": ")", "！": "!", "？": "?", "、": ",",
})

def _exact_layout_tpl(fontcal, ch):
    try:
        return _sym_render(ch, fontcal["path"], int(fontcal.get("index") or 0), int(fontcal["size"]))
    except Exception:
        return None

def _exact_layout_best_pos(gray, fontcal, ch, x_min, x_max, y0, y1, min_score=0.94):
    T = _exact_layout_tpl(fontcal, ch)
    if T is None:
        return None
    th, tw = T.shape
    Ta = (255.0 - T.astype(np.float32)) / 255.0
    xa = max(0, int(x_min)); xb = min(gray.shape[1], int(x_max) + tw)
    ya = max(0, int(y0)); yb = min(gray.shape[0], int(y1))
    if xb - xa < tw or yb - ya < th:
        return None
    crop = gray[ya:yb, xa:xb].astype(np.float32)
    try:
        res = cv2.matchTemplate(crop, Ta, cv2.TM_SQDIFF)
    except Exception:
        return None
    mn, mx, mnl, ml = cv2.minMaxLoc(res)
    area = float(T.size)
    best = 1.0 - float(mn) / area
    if best < min_score:
        return None
    ys, xs = np.where(res <= mn + max(1e-6, 0.0015 * area))
    if len(xs):
        idx = np.lexsort((ys, xs))[0]
        lx = int(xs[idx]); ly = int(ys[idx])
    else:
        lx, ly = ml
    return (xa + lx, ya + ly, tw, th, float(best))

def _pick_exact_win(wins):
    """Choose a template hit while stopping a 1px sub-template like ".".

    A tiny dot/period template can fit one pixel inside a real comma/fullstop
    and score a fraction higher.  Only prefer a larger template when it really
    covers much more ink and its score is within 0.01 of the best one.
    """
    best_sc = max(r[4] for r, _ in wins)
    top = [(r, ch) for r, ch in wins if r[4] >= best_sc - 0.01]
    by_score = max(top, key=lambda z: (z[0][4], -z[0][0]))
    by_area = max(top, key=lambda z: (z[0][2] * z[0][3], z[0][4], -z[0][0]))
    small_area = max(1, by_score[0][2] * by_score[0][3])
    big_area = by_area[0][2] * by_area[0][3]
    if big_area >= 1.8 * small_area and by_area[0][4] >= best_sc - 0.01:
        return by_area
    return by_score

def _exact_layout_center_pos(gray, fontcal, ch, center, rad, px1, y0, y1, min_score=0.94):
    T = _exact_layout_tpl(fontcal, ch)
    if T is None:
        return None
    th, tw = T.shape
    Ta = (255.0 - T.astype(np.float32)) / 255.0
    xa = max(0, int(np.floor(center - rad - 1)))
    xb = min(gray.shape[1], int(np.ceil(center + rad + tw + 1)))
    ya = max(0, int(y0)); yb = min(gray.shape[0], int(y1))
    if xb - xa < tw or yb - ya < th:
        return None
    crop = gray[ya:yb, xa:xb].astype(np.float32)
    try:
        res = cv2.matchTemplate(crop, Ta, cv2.TM_SQDIFF)
    except Exception:
        return None
    area = float(T.size)
    hres, wres = res.shape
    xs = np.arange(wres) + xa
    dist = np.abs(xs - float(center))
    ok = (dist <= rad) & (xs >= px1 - 1)
    if not ok.any():
        return None
    cols = np.where(ok)[0]
    sub = res[:, cols]
    mn = float(sub.min())
    score = 1.0 - mn / area
    if score < min_score:
        return None
    tol = max(1e-6, 0.0015 * area)
    ys, cs = np.where(sub <= mn + tol)
    best_key = None; best_idx = None
    for yy, ci in zip(ys.tolist(), cs.tolist()):
        col = int(cols[ci])
        key = (float(dist[col]), int(col), int(yy))
        if best_key is None or key < best_key:
            best_key = key; best_idx = (yy, col)
    if best_idx is None:
        return None
    yy, col = best_idx
    return (xa + col, ya + yy, tw, th, float(score))

def _visual_exact_layout(text, chars, img, bb, fontcal):
    """Re-segment an exact-font line with per-glyph template matching.

    Only commits when every expected glyph is located with a near-perfect
    template score; gaps are then measured from real glyph ink boxes and turned
    into 0..4 spaces using the calibrated font advances. Missing glyphs whose
    ink is present between two matched glyphs are recovered from the ASCII /
    common full-width punctuation pool. Any mismatch leaves the text untouched.
    """
    if not text or not chars or img is None or bb is None or not fontcal:
        return text
    try:
        size = int(fontcal.get("size") or 0)
        if size < 6 or size > 48:
            return text
        gray = img if img.ndim == 2 else cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        bg = float(np.median(gray))
        if bg < 180.0:
            return text
        if bg < 245.0 and "·" not in (text or ""):
            return text
        ink_thr = min(230.0, bg - 20.0)
        fg = float(gray.min())
        if bg - fg < 25.0:
            return text
        agray = np.clip((bg - gray.astype(np.float32)) / max(1.0, bg - fg), 0.0, 1.0)
        seq = [ch for ch in text if not ch.isspace()]
        if not seq:
            return text
        y0 = bb[1] - 1.0; y1 = bb[3] + 1.0
        cb0 = quad_bbox(chars[0][2])
        first = _exact_layout_best_pos(agray, fontcal, seq[0], cb0[0] - size * 1.2, cb0[0] + size * 1.2, y0, y1)
        if first is None:
            return text
        got = [(seq[0], first[0], first[0] + first[2] - 1)]
        max_gap = max(size * 2.2, (fontcal.get("space_adv") or size * 0.3) * 5)
        f = _exact_font(fontcal)
        sp = float(f.getlength(" ")) if f is not None else float(fontcal.get("space_adv") or size * 0.3)
        max_gap = max(size * 2.2, sp * 5)
        seq_idx = 1
        while seq_idx < len(seq):
            orig_ch = seq[seq_idx]
            pch, pleft, px1 = got[-1]
            ma = _sym_ink_metric(fontcal, pch); mb = _sym_ink_metric(fontcal, orig_ch)
            lattice_est = None
            if ma is not None and mb is not None:
                est = float(pleft) - float(ma[1]) + float(ma[0]) + float(mb[1])
                lattice_est = est
                lo = max(px1 - 1, int(round(est - max(3, size * 0.55))))
                hi = int(round(est + max(sp * 6, max_gap) + 2))
            else:
                lo = max(0, px1 - 1); hi = int(px1 + max_gap)
            ch_use = orig_ch
            bp = None
            if ma is not None and sp > 0:
                base = float(pleft) - float(ma[1]) + float(ma[0])
                cands = [(orig_ch, 0.94)]
                for ac in _EXACT_ALT_CHARS.get(orig_ch, ()):
                    if ac == orig_ch:
                        continue
                    alt_ms = 0.99 if (orig_ch == "一" or orig_ch.isdigit() or orig_ch in "—") else 0.97
                    cands.append((ac, alt_ms))
                best_any = None
                for nsp in range(9):
                    wins = []
                    for cch, ms in cands:
                        mbc = _sym_ink_metric(fontcal, cch)
                        if mbc is None:
                            continue
                        center = base + nsp * sp + float(mbc[1])
                        r = _exact_layout_center_pos(agray, fontcal, cch, center, max(2.0, size * 0.26), px1, y0, y1, min_score=ms)
                        if r is None or (r[0] < px1 and r[4] < 0.9985):
                            continue
                        wins.append((r, cch))
                    if wins:
                        r, cch = _pick_exact_win(wins)
                        best_win = (None, cch, r)
                        early_thr = 0.974 if best_win[1] in "()[]{}<>" else 0.985
                        if best_win[2][4] >= early_thr:
                            ch_use = best_win[1]; bp = best_win[2]
                            break
                        adj = best_win[2][4] - 0.02 * nsp
                        k2 = (-adj, nsp, best_win[2][0])
                        if best_any is None or k2 < best_any[0]:
                            best_any = (k2, best_win[1], best_win[2])
                if bp is None and best_any is not None:
                    ch_use = best_any[1]; bp = best_any[2]
            else:
                bp = _exact_layout_best_pos(agray, fontcal, orig_ch, lo, hi, y0, y1, min_score=0.94)
            if bp is None or (bp[0] < px1 and bp[4] < 0.9985):
                # OCR occasionally hallucinates an extra glyph before punctuation
                # (e.g. simsun "测试。" -> "测试式。"). If the next character
                # matches at the exact zero-space advance from the previous glyph,
                # drop the unverifiable extra character and continue.
                skip_ok = False
                if bp is None and seq_idx + 1 < len(seq) and ma is not None and sp > 0:
                    nch = seq[seq_idx + 1]
                    mn = _sym_ink_metric(fontcal, nch)
                    if mn is not None:
                        base = float(pleft) - float(ma[1]) + float(ma[0])
                        center = base + float(mn[1])
                        r = _exact_layout_center_pos(agray, fontcal, nch, center, max(2.0, size * 0.26), px1, y0, y1, min_score=0.985)
                        if r is None or (r[0] < px1 and r[4] < 0.9985):
                            # Current OCR glyph may stand for missing glyph ink
                            # (e.g. path "\\{Temp}" recognized as "M Temp").
                            # Match the next OCR character further right and let
                            # the residual-ink pass rebuild what is actually drawn.
                            thr = 0.974 if nch in "()[]{}<>" else 0.985
                            best_next = None
                            for nsp in range(9):
                                c2 = base + nsp * sp + float(mn[1])
                                r2 = _exact_layout_center_pos(agray, fontcal, nch, c2, max(2.0, size * 0.26), px1, y0, y1, min_score=0.94)
                                if r2 is None or (r2[0] < px1 and r2[4] < 0.9985):
                                    continue
                                if r2[4] < thr:
                                    continue
                                rank = r2[4] - 0.01 * nsp
                                if best_next is None or rank > best_next[0]:
                                    best_next = (rank, r2)
                            if best_next is not None:
                                r = best_next[1]
                        if r is not None and r[4] >= (0.974 if nch in "()[]{}<>" else 0.985) and not (r[0] < px1 and r[4] < 0.9985):
                            orig_ch = nch; ch_use = nch; bp = r
                            seq_idx += 1
                            skip_ok = True
                if not skip_ok:
                    return text
            rx0 = px1 + 1; rx1 = bp[0] - 1
            if rx1 >= rx0:
                for _guard in range(4):
                    if rx1 < rx0:
                        break
                    band = gray[int(max(0, y0)):int(y1), rx0:rx1 + 1]
                    if not band.size:
                        break
                    cols = np.where((band < ink_thr).any(axis=0))[0]
                    if len(cols) == 0:
                        break
                    xa0 = rx0 + int(cols.min())
                    res_cands = []
                    for cand in _EXACT_LAYOUT_ALPHA:
                        T = _exact_layout_tpl(fontcal, cand)
                        if T is None:
                            continue
                        th, tw = T.shape
                        if th < 1 or tw < 2:
                            continue
                        if tw > (rx1 - xa0 + 1) + 2:
                            continue
                        r = _exact_layout_best_pos(agray, fontcal, cand, max(0, xa0 - max(3, int(round(size * 0.3)))), min(rx1 + 1, xa0), y0, y1, min_score=0.955)
                        if r is None:
                            continue
                        # A candidate may overlap the previous glyph by one pixel
                        # (e.g. `{` next to an overhanging paren), but it must
                        # actually cover ink beyond rx0; otherwise a 1px trailing
                        # speck of the previous glyph gets a false dot insertion.
                        if r[0] < rx0 and r[0] + tw - 1 <= rx0:
                            continue
                        # Reject tiny templates (`.`/`-`/`'`) that match a few
                        # dark pixels inside a taller missing glyph's stroke.
                        trows = np.where((T < 230).any(axis=1))[0]
                        tpl_h = int(trows[-1] - trows[0] + 1) if trows.size else int(T.shape[0])
                        sub_a = gray[int(max(0, y0)):int(y1), r[0]:r[0] + tw]
                        arows = np.where((sub_a < ink_thr).any(axis=1))[0] if sub_a.size else np.array([], dtype=int)
                        if arows.size:
                            act_h = int(arows[-1] - arows[0] + 1)
                            if act_h > tpl_h + max(2, int(round(size * 0.2))):
                                continue
                        if cand == "—" and r[4] < 0.99:
                            continue
                        res_cands.append((r, cand))
                    if not res_cands:
                        break
                    r, cand = _pick_exact_win(res_cands)
                    gx = r[0]; tw = r[2]
                    if gx + tw - 1 > rx1:
                        break
                    got.append((cand, gx, gx + tw - 1))
                    rx0 = gx + tw
            got.append((ch_use, bp[0], bp[0] + bp[2] - 1))
            seq_idx += 1
        f = _exact_font(fontcal)
        sp = float(f.getlength(" ")) if f is not None else float(fontcal.get("space_adv") or size * 0.3)
        if sp and sp > 0 and len(got) >= 3:
            def _gap_cost(pc, cc, gap):
                g0 = _sym_expected_gap(fontcal, pc, cc, 0)
                if g0 is None:
                    return 99.0
                return min(abs(gap - (g0 + n * sp)) for n in range(3))
            for k in range(1, len(got) - 1):
                ch0, xa0, xb0 = got[k]
                grp = _PUNCT_GROUPS.get(ch0)
                if not grp:
                    continue
                gapL = xa0 - got[k - 1][2] - 1
                gapR = got[k + 1][1] - xb0 - 1
                pc = got[k - 1][0]; nc = got[k + 1][0]
                # Keep the visually matched glyph unless another candidate is
                # strictly cheaper: allowing up to 2 spaces makes ASCII and
                # full-width punctuation tie (e.g. "）" vs ")" before "、").
                bestc = (_gap_cost(pc, ch0, gapL) + _gap_cost(ch0, nc, gapR), ch0)
                for cand in grp:
                    if cand == ch0:
                        continue
                    c = _gap_cost(pc, cand, gapL) + _gap_cost(cand, nc, gapR)
                    if c < bestc[0] - 1e-6:
                        bestc = (c, cand)
                if bestc is not None and bestc[1] != ch0:
                    got[k] = (bestc[1], xa0, xb0)
        out = []
        for k, (ch, x0, x1) in enumerate(got):
            if k > 0:
                pch, px0, px1 = got[k - 1]
                gap = x0 - px1 - 1
                g0 = _sym_expected_gap(fontcal, pch, ch, 0)
                if g0 is None or sp <= 0:
                    n = 0
                else:
                    n = int(np.floor((gap - g0) / sp + 0.49))
                    n = max(0, min(8, n))
                out.append(" " * n)
            out.append(ch)
        return "".join(out)
    except Exception:
        return text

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
    """Pick a readable token in a visual row and match its rendered font.

    OCR tokens can contain a misread glyph (for example a missing backslash in
    a path).  Try several candidate tokens, preferring plain words, instead of
    trusting only the longest one and giving up when it fails to match.
    """
    cands = []
    seen = set()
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
                    plain = 1 if all((c.isascii() and c.isalnum()) for c in tk) else 0
                    score = letters * 10 + len(tk) + plain * 60
                    cands.append((score, tk, quad_bbox(chb[2]), _EXACT_FONT_LAT))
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
                score = len(tok) * 12 + 50
                cands.append((score, tok, bb, _EXACT_FONT_CJK))
                if best_tok is None or score > best_tok[0]:
                    best_tok = (score, tok, bb, _EXACT_FONT_CJK)
            if best_tok is None:
                num_ms = [m for m in re.finditer(r"\d[\d,]{1,}\d", nonspace) if "," in m.group(0)]
                if not num_ms:
                    num_ms = list(re.finditer(r"\d{2,}", nonspace))
                for m in num_ms:
                    tok = m.group(0)
                    b0 = quad_bbox(chars[m.start()][2])
                    b1 = quad_bbox(chars[m.end() - 1][2])
                    bb = (min(b0[0], b1[0]), min(b0[1], b1[1]), max(b0[2], b1[2]), max(b0[3], b1[3]))
                    score = len(tok) * 10 + 20
                    cands.append((score, tok, bb, _EXACT_FONT_LAT))
                    if best_tok is None or score > best_tok[0]:
                        best_tok = (score, tok, bb, _EXACT_FONT_LAT)
    if best_tok is None:
        return None
    band = (
        min(it["bb"][0] for it in row_items),
        min(it["bb"][1] for it in row_items),
        max(it["bb"][2] for it in row_items),
        max(it["bb"][3] for it in row_items),
    )
    cands.sort(key=lambda x: -x[0])
    first = None
    for sc, tok, tok_bb, specs in cands[:6]:
        key = (tok, tuple(round(v, 1) for v in tok_bb), id(specs))
        if key in seen:
            continue
        seen.add(key)
        cal = _match_font_visual(img, band, tok, tok_bb, specs)
        if cal:
            if first is None:
                first = cal
            if float(cal.get("score") or 0.0) >= 0.992:
                return cal
    if first is not None:
        return first
    _, tok, tok_bb, specs = best_tok
    return _match_font_visual(img, band, tok, tok_bb, specs)

def _gap_middle_dot(img, prev, it, row_bb):
    """Detect a small isolated middle-dot glyph in the whitespace between two items."""
    if img is None or not prev or not it:
        return None
    try:
        ptext = str(prev.get("text") or "").strip()
        ntext = str(it.get("text") or "").strip()
        if not ptext or not ntext:
            return None
        if ptext[-1] in "·•.,;:!?()[]{}<>-—/\\" or ntext[0] in "·•.,;:!?()[]{}<>-—/\\":
            return None
        px1 = float(prev["bbox"][2]); nx0 = float(it["bbox"][0])
        gap = nx0 - px1
        em = max(float(prev.get("em") or 0.0), float(it.get("em") or 0.0),
                 float(prev.get("mh") or 0.0), float(it.get("mh") or 0.0), 6.0)
        if gap <= 0.5 or gap > em * 1.6:
            return None
        h, w = img.shape[:2]
        xa = max(0, int(np.floor(px1))); xb = min(w, int(np.ceil(nx0)) + 1)
        ya = max(0, int(np.floor(row_bb[1]))); yb = min(h, int(np.ceil(row_bb[3])) + 1)
        if xb - xa < 2 or yb - ya < 4:
            return None
        crop = img[ya:yb, xa:xb]
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY) if crop.ndim == 3 else crop
        bg = float(np.median(gray)); fg = float(gray.min())
        if bg - fg < 35.0:
            return None
        mask = (gray < bg - max(25.0, (bg - fg) * 0.38)).astype(np.uint8)
        n, labels, stats, cents = cv2.connectedComponentsWithStats(mask, 8)
        blobs = []
        for k in range(1, n):
            bx, by, bw, bh, area = [int(v) for v in stats[k]]
            if area < 3 or bw < 2 or bh < 2:
                continue
            blobs.append((bx, by, bw, bh, area))
        if len(blobs) != 1:
            return None
        bx, by, bw, bh, area = blobs[0]
        if bw > em * 0.34 or bh > em * 0.34 or bw < em * 0.05 or bh < em * 0.05:
            return None
        if bw > bh * 2.6 or bh > bw * 2.6:
            return None
        cy = ya + by + bh * 0.5
        row_cy = (row_bb[1] + row_bb[3]) * 0.5
        if abs(cy - row_cy) > max(4.0, (row_bb[3] - row_bb[1]) * 0.30):
            return None
        # Measure whitespace from the actual neighbouring glyph ink, not the
        # padded OCR boxes, so large sidebearings do not hide real spaces.
        row_crop = img[ya:yb, :]
        row_gray = cv2.cvtColor(row_crop, cv2.COLOR_BGR2GRAY) if row_crop.ndim == 3 else row_crop
        bg2 = float(np.median(row_gray)); fg2 = float(np.percentile(row_gray, 2))
        if bg2 - fg2 < 30.0:
            return None
        thr2 = bg2 - max(18.0, (bg2 - fg2) * 0.30)
        cols_ink = (row_gray < thr2).any(axis=0)
        dx0 = xa + bx; dx1 = dx0 + bw - 1
        prev_ink = None; next_ink = None
        lim_l = max(0, int(dx0 - em * 1.6))
        for x in range(dx0 - 1, lim_l - 1, -1):
            if cols_ink[x]:
                prev_ink = x; break
        lim_r = min(w - 1, int(dx1 + em * 1.6))
        for x in range(dx1 + 1, lim_r + 1):
            if cols_ink[x]:
                next_ink = x; break
        if prev_ink is None or next_ink is None:
            return None
        left_blank = dx0 - prev_ink - 1
        right_blank = next_ink - dx1 - 1
        if left_blank < 0 or right_blank < 0:
            return None
        lsp = 1 if left_blank >= max(2.0, em * 0.18) else 0
        rsp = 1 if right_blank >= max(2.0, em * 0.18) else 0
        return " " * lsp + "·" + " " * rsp
    except Exception:
        return None

def _local_blank_gap(img, bb, x_left, x_right):
    """Widest ink-free column run using a local background threshold."""
    try:
        h, w = img.shape[:2]
        xa = max(0, int(np.floor(x_left))); xb = min(w, int(np.ceil(x_right)) + 1)
        ya = max(0, int(bb[1]) - 1); yb = min(h, int(bb[3]) + 2)
        if xb - xa < 4 or yb - ya < 2:
            return None
        crop = img[ya:yb, xa:xb]
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY) if crop.ndim == 3 else crop
        bg = float(np.median(gray)); fg = float(np.percentile(gray, 2))
        if bg - fg < 25.0:
            return None
        thr = bg - max(18.0, (bg - fg) * 0.28)
        ink = (gray < thr).any(axis=0)
        best = 0; run = 0; seen = False
        for v in ink.tolist():
            if v:
                if seen and run > best:
                    best = run
                seen = True; run = 0
            elif seen:
                run += 1
        return float(best) if best > 0 else None
    except Exception:
        return None

def _visual_price_unit_spacing(t, chars, img, bb, fontcal):
    """Restore visual spaces around '/' in price tokens with a smaller unit suffix."""
    try:
        if not t or not chars or img is None or bb is None or not fontcal:
            return t
        if " " in t or "\u00a0" in t:
            return t
        seq = "".join(c for c in t if not c.isspace())
        if not re.match(r"^[¥￥$€£]?[0-9][0-9.,]*/[\u3400-\u9fff]$", seq):
            return t
        if len(chars) != len(seq):
            return t
        si = seq.index("/")
        b_prev = quad_bbox(chars[si - 1][2])
        b_slash = quad_bbox(chars[si][2])
        b_next = quad_bbox(chars[si + 1][2])
        size = float(fontcal.get("size") or 0.0)
        if size <= 0:
            return t
        left_gap = _local_blank_gap(img, bb, b_prev[0], b_slash[2])
        right_gap = _local_blank_gap(img, bb, b_slash[0], b_next[2])
        left_space = left_gap is not None and left_gap >= max(2.5, size * 0.14)
        right_space = right_gap is not None and right_gap >= max(2.5, size * 0.10)
        if not left_space and not right_space:
            return t
        return seq[:si] + (" " if left_space else "") + "/" + (" " if right_space else "") + seq[si + 1:]
    except Exception:
        return t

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
    "（": "(", "）": ")", "【": "[", "】": "]", "　": " ", "−": "-",
})

def normalize_punct(text):
    """Normalize ASCII punctuation that is full-width in CJK context."""
    if not text:
        return text
    text = text.replace("∼", "~").replace("−", "-")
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
    vis_scale = 1.0
    if off_x or off_y:
        if max(det_img.shape[0], det_img.shape[1]) < 1100:
            vis_scale = 1.5
            det_img = cv2.resize(det_img, None, fx=vis_scale, fy=vis_scale, interpolation=cv2.INTER_CUBIC)
    out = engine(det_img)
    txts = list(out.txts or ())
    boxes = list(out.boxes if out.boxes is not None else ())
    scores = list(out.scores or ())
    word_results = list(out.word_results or ()) if getattr(out, "word_results", None) else []
    if off_x or off_y:
        inv = 1.0 / vis_scale
        boxes = [np.asarray(b, dtype=np.float64) * inv + np.array([off_x, off_y]) for b in boxes]
        shifted = []
        for chars_i in word_results:
            arr = []
            for ch in chars_i:
                try:
                    quad = [[float(p[0]) * inv + off_x, float(p[1]) * inv + off_y] for p in ch[2]]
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
                pnorm = ptxt.translate(_PUNCT_OVERLAP_MAP)
                inorm = itxt.translate(_PUNCT_OVERLAP_MAP)
                for kk in range(1, min(len(ptxt), len(itxt), 8) + 1):
                    if inorm[:kk] == pnorm[-kk:]:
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
        if item_fontcal and chars:
            t = _visual_repair_punct(t, chars, img, bb, item_fontcal)
        t = space_mixed(t)
        if item_fontcal and chars:
            t = _visual_repair_symbol_runs(t, chars, img, bb, item_fontcal)
            t = _visual_repair_confusables(t, chars, img, bb, item_fontcal)
            t = _visual_exact_layout(t, chars, img, bb, item_fontcal)
            t = _visual_price_unit_spacing(t, chars, img, bb, item_fontcal)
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
                dot_txt = _gap_middle_dot(img, prev, it, row_all_bb)
                if dot_txt is not None:
                    parts.append(dot_txt)
                    parts.append(it["text"])
                    prev = it
                    continue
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
                    if k > 4 and pl and cf and _is_cjk(pl) and _is_cjk(cf):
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



