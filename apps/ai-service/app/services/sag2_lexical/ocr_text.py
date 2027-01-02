# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type, unused-ignore"

"""图片 / 扫描件 OCR（多引擎可插拔，缺件如实降级）。

对照程序能把扫描件、截图纳入检索；本仓此前对 ``.png/.jpg`` 一律
``unsupported``，对没有文本层的 PDF 只能报 ``no-text-layer``（诚实地"读不到"，
但用户拿不到任何替代路径）。

现在给出**完整链路**，且每一环都能自证：

1. 引擎按可用性择优：``rapidocr``（纯 pip + onnxruntime，模型随包，中英文）
   → ``tesseract``（系统二进制 + 语言包）。两者都没有就**具名报缺件**，
   不返回空串伪装成功；
2. 图片直接 OCR；扫描件 PDF 先由 ``pdf_raster`` 用 pdfium 栅格化再逐页 OCR；
3. 引擎之间、单页之间的失败都被隔离：一页认不出不该让整份文件消失；
4. RapidOCR 的每行框用来做**阅读顺序重排**（``ocr_layout``）：多栏画面
   RapidOCR 按视觉块输出，会把左栏、中间列表、右栏交替吐出——行是全的、
   顺序是乱的，直接拼进索引会让语义错位。单栏与表单行序不动，避免拆坏。
5. 读图总入口 ``read_image_text(mode=fast|accurate|auto)``：本地 OCR 之外
   还有一条**看图转写**（``vision_text``，走已有免费视觉模型）。界面截图上
   本地 OCR 卡在 7.4%，视觉模型约 3.5%、多栏从 36.9% 降到 2% 以内；
   模型不可用会**回落 OCR 并把回落写进 reason**，不静默降级。

诚实边界
--------
* 识别结果字符数低于 ``MIN_OCR_CHARS`` → ``empty``（避免把噪声当正文）；
* 单个 PDF 只 OCR 前 ``MAX_OCR_PAGES`` 页（本地 CPU 活，页数越多越慢）；
* 引擎给的是**置信度**，低于 ``MIN_SCORE`` 的行直接丢弃——OCR 的错字会
  直接污染索引，宁可少收也不要假字。
"""

from __future__ import annotations

import io
import logging
import os
from typing import Any

from . import vision_text
from .ocr_layout import detect_layout, looks_like_form, reading_order
from .pdf_raster import MAX_DPI, rasterize_pdf

logger = logging.getLogger(__name__)

#: 可 OCR 的图片后缀（不进 ``DEFAULT_INCLUDE``：OCR 是本地 CPU 活，默认不悄悄变慢）。
IMAGE_SUFFIXES: frozenset[str] = frozenset(
    {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff", ".tif", ".gif"}
)

#: OCR 结果少于这么多字符就认为"没读到东西"（纯图、纯噪声）。
MIN_OCR_CHARS = 12

#: 单张图上限：超大图会让引擎吃满内存且耗时不可控。
MAX_IMAGE_BYTES = 32 * 1024 * 1024

#: 单个 PDF 最多 OCR 多少页。
MAX_OCR_PAGES = 20

#: 栅格化 DPI（200 对正文够用；再高只是烧 CPU）。
PDF_DPI = 200

#: 行级置信度下限：低于它的识别行丢弃（错字比缺字更伤检索）。
MIN_SCORE = 0.5

DEFAULT_LANGS = "chi_sim+eng"

#: 行位移比例超过它就在 reason 里留 ``order-moved`` 痕迹（**只作观测，不触发升级**）。
#: 实测分离度：三栏那张 0.917，其余真实图最高 0.148，故取 0.4。
ORDER_RISK_MOVED = 0.4


# ---------------------------------------------------------------------------
# 引擎探测
# ---------------------------------------------------------------------------


def _rapidocr() -> tuple[Any | None, str]:
    try:
        from rapidocr_onnxruntime import RapidOCR  # noqa: PLC0415 - 可选依赖

        return RapidOCR, ""
    except ImportError as exc:
        # 包在、依赖缺（典型是 opencv/cv2）时，原因必须指向**真正缺的那个包**：
        # 只说 missing-dep:rapidocr 会让用户把装好的包再装一遍，白忙一场。
        missing = str(getattr(exc, "name", "") or "")
        if missing:
            return None, f"missing-dep:{missing}"
        return None, "missing-dep:rapidocr-onnxruntime"
    except Exception:  # noqa: BLE001
        return None, "missing-dep:rapidocr-onnxruntime"


def _pytesseract() -> tuple[Any | None, str]:
    try:
        import pytesseract  # noqa: PLC0415 - 可选依赖

        return pytesseract, ""
    except ImportError as exc:
        missing = str(getattr(exc, "name", "") or "")
        if missing:
            return None, f"missing-dep:{missing}"
        return None, "missing-dep:pytesseract"
    except Exception:  # noqa: BLE001
        return None, "missing-dep:pytesseract"


_rapid_engine: Any | None = None


def _get_rapid() -> tuple[Any | None, str]:
    """RapidOCR 单例（懒加载：构造一次要读模型，不能每张图都来一遍）。"""
    global _rapid_engine
    cls, reason = _rapidocr()
    if cls is None:
        return None, reason
    if _rapid_engine is None:
        try:
            _rapid_engine = cls()
        except Exception as exc:  # noqa: BLE001 - 模型缺失/onnx 版本冲突都落这里
            return None, f"engine-init-failed:rapidocr({type(exc).__name__})"
    return _rapid_engine, ""


def available_engines() -> tuple[str, ...]:
    """当前真能用的引擎（按优先级）。只探测导入，不加载模型。"""
    names: list[str] = []
    if _rapidocr()[0] is not None:
        names.append("rapidocr")
    if _pytesseract()[0] is not None:
        names.append("tesseract")
    return tuple(names)


# ---------------------------------------------------------------------------
# 单张图 OCR
# ---------------------------------------------------------------------------


def _box_of(raw: Any) -> tuple[float, float, float, float] | None:
    """RapidOCR 的框是四点多边形，取外接矩形；结构不熟就返回 None，不猜。"""
    try:
        points = list(raw)
        if not points:
            return None
        xs = [float(point[0]) for point in points]
        ys = [float(point[1]) for point in points]
    except (TypeError, ValueError, IndexError):
        return None
    if not xs or not ys:
        return None
    return (min(xs), min(ys), max(xs), max(ys))


def _rapid_ocr_entries(
    data: bytes,
) -> tuple[list[tuple[tuple[float, float, float, float] | None, str]], int, int, str]:
    """RapidOCR 解码 + 识别 + 置信度过滤,返回 (entries, width, height, reason)。

    本函数是 RapidOCR 原始结果解析的唯一实现:全文 OCR 与按钮坐标反查共用它,
    避免两处过滤阈值/字段顺序漂移。``reason`` 非空表示没有可用结果。
    """
    engine, reason = _get_rapid()
    if engine is None:
        return [], 0, 0, reason
    try:
        import numpy as np  # noqa: PLC0415 - 仅在 OCR 路径需要
        from PIL import Image  # noqa: PLC0415

        image = Image.open(io.BytesIO(data)).convert("RGB")
        width, height = (int(size) for size in image.size)
        array = np.asarray(image)
    except Exception as exc:  # noqa: BLE001
        return [], 0, 0, f"decode-failed:{type(exc).__name__}"
    try:
        result, _elapse = engine(array)
    except Exception as exc:  # noqa: BLE001
        return [], width, height, f"ocr-failed:rapidocr({type(exc).__name__})"
    if not result:
        return [], width, height, "empty"
    entries: list[tuple[tuple[float, float, float, float] | None, str]] = []
    for row in result:
        # RapidOCR 返回 [box, text, score]；结构不熟就跳过该行，不猜。
        if not isinstance(row, (list, tuple)) or len(row) < 3:
            continue
        text = str(row[1]).strip()
        try:
            score = float(row[2])
        except (TypeError, ValueError):
            score = 1.0
        if score < MIN_SCORE or not text:
            continue
        entries.append((_box_of(row[0]), text))
    return entries, width, height, ""


def ocr_line_boxes(
    data: bytes,
) -> tuple[list[tuple[float, float, float, float, str]], int, int, str]:
    """图片 → RapidOCR 行的外接矩形与文字(像素坐标,原点左上)。

    仅用于桌面自绘控件的坐标反查:短标签(如“登录”两字)也要保留,因此不套
    全文 OCR 的 ``MIN_OCR_CHARS`` 下限;没有框或不可用的行直接跳过,不猜坐标。
    """
    entries, width, height, reason = _rapid_ocr_entries(data)
    if reason:
        return [], width, height, reason
    boxes: list[tuple[float, float, float, float, str]] = []
    for box, text in entries:
        if box is None:
            continue
        boxes.append((box[0], box[1], box[2], box[3], text))
    if not boxes:
        return [], width, height, "empty"
    return boxes, width, height, ""


def _rapid_ocr_bytes_meta(
    data: bytes, *, min_chars: int = MIN_OCR_CHARS
) -> tuple[str | None, str, str, dict[str, Any]]:
    """RapidOCR 识别 + 版式/位移判定，返回 ``(文字, 引擎, 原因, 元信息)``。

    元信息两项，都是**决定要不要升级到看图转写**的依据：

    * ``layout``：``single`` / ``multicol`` / ``table`` / ``unknown``，来自
      ``ocr_layout.detect_layout``（与重排同一套几何判据，不另立一套）；
    * ``moved``：原始顺序里位置被重排动过的行占比。这是比"是不是多栏"更准的
      风险指示：多栏但原始顺序本来就对（位移 0）时，本地 OCR 结果可用，
      不必为它付一次模型调用。

    实测分离度（``docs`` 真值子集）：多栏错序那张 0.917，其余最高 0.148。
    """
    blank = {"layout": "unknown", "moved": 0.0}
    entries, width_int, height_int, reason = _rapid_ocr_entries(data)
    if reason:
        return None, "none", reason, blank
    width = float(width_int)
    height = float(height_int)
    boxes = [box for box, _text in entries]
    # 有一行取不到框就不敢重排：缺一行可能让"栏间空白沟"判错，整张退回原序。
    # 多栏画面按坐标重排：RapidOCR 按视觉块输出会把左右栏交替吐出，
    # 行都在、顺序乱（实测整段字符错误率 56%），直接进索引会让语义错位。
    meta = dict(blank)
    if entries and all(box is not None for box in boxes):
        typed = [(box, text) for box, text in entries]  # type: ignore[misc]  # 上一行已断言非 None
        layout = detect_layout(typed, width=width, height=height)
        # 票面/表单按"画面里有没有表格线"判：翻拍噪声会把格子并成一行，
        # 行内单元数会骗人（photo 档只数到 1 行），线不会。
        try:
            import numpy as np  # noqa: PLC0415
            from PIL import Image  # noqa: PLC0415

            array = np.asarray(Image.open(io.BytesIO(data)).convert("RGB"))
            gray = array.mean(axis=2) if getattr(array, "ndim", 0) == 3 else array
            form_like = looks_like_form(gray)
        except Exception:  # noqa: BLE001
            form_like = False
        ordered = reading_order(typed, width=width, height=height, form_like=form_like)
        meta = {
            "layout": layout,
            "moved": _moved_ratio([id(x) for x in typed], [id(x) for x in ordered]),
            "form": form_like,
        }
        lines = [text for _box, text in ordered]
    else:
        lines = [text for _box, text in entries]
    merged = "\n".join(lines)
    if len(merged.strip()) < min_chars:
        return None, "none", "empty", meta
    return merged, "rapidocr", "", meta


def _moved_ratio(before: list[int], after: list[int]) -> float:
    """原始顺序里被挪了位置的行占比（按对象身份比，不比文字，免得同文行算不清）。"""
    if not before:
        return 0.0
    place = {token: index for index, token in enumerate(after)}
    moved = sum(1 for index, token in enumerate(before) if place.get(token) != index)
    return round(moved / len(before), 4)


def _rapid_ocr_bytes(data: bytes) -> tuple[str | None, str, str]:
    """兼容旧调用点：只要前三个返回值。"""
    text, engine, reason, _meta = _rapid_ocr_bytes_meta(data)
    return text, engine, reason


def _tesseract_ocr_file(
    path: str, langs: str, *, min_chars: int = MIN_OCR_CHARS
) -> tuple[str | None, str, str]:
    pytesseract, reason = _pytesseract()
    if pytesseract is None:
        return None, "none", reason
    try:
        text = str(pytesseract.image_to_string(path, lang=langs))
    except Exception as exc:  # noqa: BLE001 - 缺二进制/缺语言包都落到这里
        name = type(exc).__name__
        message = str(exc).lower()
        if "tesseract is not installed" in message or "no such file" in message:
            return None, "none", "missing-binary:tesseract"
        if "failed loading language" in message or "couldn't load any languages" in message:
            # 有 tesseract 但没中文包：回落英文，并把回落事实写进 reason。
            try:
                text = str(pytesseract.image_to_string(path, lang="eng"))
            except Exception:  # noqa: BLE001
                return None, "none", "missing-langpack:chi_sim"
            if len(text.strip()) < min_chars:
                return None, "none", "empty"
            return text, "tesseract-eng-only", "fallback-lang:eng"
        return None, "none", f"ocr-failed:{name}"
    if len(text.strip()) < min_chars:
        return None, "none", "empty"
    return text, "tesseract", ""


def _ocr_bytes(data: bytes) -> tuple[str | None, str, str]:
    """字节 → 文本：按引擎优先级逐个试，全失败时回报**最后一个**具名原因。"""
    engines = available_engines()
    if not engines:
        _, rapid_reason = _rapidocr()
        _, tess_reason = _pytesseract()
        return None, "none", f"{rapid_reason}|{tess_reason}"
    reasons: list[str] = []
    if "rapidocr" in engines:
        text, parser, reason = _rapid_ocr_bytes(data)
        if text is not None:
            return text, parser, reason
        reasons.append(f"rapidocr:{reason}")
    if "tesseract" in engines:
        # tesseract 只接受文件路径；临时目录承接内存里的 PNG，退出即回收。
        import tempfile  # noqa: PLC0415 - 仅在兜底路径用

        with tempfile.TemporaryDirectory() as tmpdir:
            page_path = os.path.join(tmpdir, "page.png")
            with open(page_path, "wb") as handle:
                handle.write(data)
            text, parser, reason = _tesseract_ocr_file(page_path, DEFAULT_LANGS)
        if text is not None:
            return text, parser, reason
        reasons.append(f"tesseract:{reason}")
    return None, "none", ";".join(reasons)


def _ocr_bytes_detailed(data: bytes) -> tuple[str | None, str, str, dict[str, Any]]:
    """同 ``_ocr_bytes``，多回元信息；tesseract 路径没有框，版式记 ``unknown``。"""
    blank = {"layout": "unknown", "moved": 0.0}
    engines = available_engines()
    if not engines:
        _, rapid_reason = _rapidocr()
        _, tess_reason = _pytesseract()
        return None, "none", f"{rapid_reason}|{tess_reason}", blank
    reasons: list[str] = []
    if "rapidocr" in engines:
        text, parser, reason, meta = _rapid_ocr_bytes_meta(data)
        if text is not None:
            return text, parser, reason, meta
        reasons.append(f"rapidocr:{reason}")
    if "tesseract" in engines:
        import tempfile  # noqa: PLC0415 - 仅在兜底路径用

        with tempfile.TemporaryDirectory() as tmpdir:
            page_path = os.path.join(tmpdir, "page.png")
            with open(page_path, "wb") as handle:
                handle.write(data)
            text, parser, reason = _tesseract_ocr_file(page_path, DEFAULT_LANGS)
        if text is not None:
            return text, parser, reason, blank
        reasons.append(f"tesseract:{reason}")
    return None, "none", ";".join(reasons), blank


def ocr_chat_image_bytes(data: bytes) -> tuple[str | None, str, str, dict[str, Any]]:
    """聊天图片 OCR：不套用全文索引的 12 字下限，短标签（如「登录」「发票」）也如实返回。

    仍复用同一套 RapidOCR 解码 + 版式重排 + 置信度过滤；只有 RapidOCR 不可用/失败时才回落
    Tesseract（与 ``_ocr_bytes_detailed`` 同优先级，避免聊天识图和全文 OCR 结论漂移）。
    """
    blank: dict[str, Any] = {"layout": "unknown", "moved": 0.0}
    engines = available_engines()
    if not engines:
        _, rapid_reason = _rapidocr()
        _, tess_reason = _pytesseract()
        return None, "none", f"{rapid_reason}|{tess_reason}", blank
    reasons: list[str] = []
    if "rapidocr" in engines:
        text, parser, reason, meta = _rapid_ocr_bytes_meta(data, min_chars=1)
        if text is not None:
            return text, parser, reason, meta
        reasons.append(f"rapidocr:{reason}")
    if "tesseract" in engines:
        import tempfile  # noqa: PLC0415 - 仅在兜底路径用

        with tempfile.TemporaryDirectory() as tmpdir:
            page_path = os.path.join(tmpdir, "page.png")
            with open(page_path, "wb") as handle:
                handle.write(data)
            text, parser, reason = _tesseract_ocr_file(page_path, DEFAULT_LANGS, min_chars=1)
        if text is not None:
            return text, parser, reason, blank
        reasons.append(f"tesseract:{reason}")
    return None, "none", ";".join(reasons), blank


def ocr_image_detailed(path: str, *, langs: str = DEFAULT_LANGS) -> tuple[str | None, str, str, dict[str, Any]]:
    """图片 OCR → ``(文字, 引擎, 原因, 元信息)``。读图分流的依据。"""
    blank = {"layout": "unknown", "moved": 0.0}
    suffix = os.path.splitext(path)[1].lower()
    if suffix not in IMAGE_SUFFIXES:
        return None, "none", f"unsupported:{suffix or '<noext>'}", blank
    try:
        size = os.path.getsize(path)
    except OSError as exc:
        return None, "none", f"io-error:{type(exc).__name__}", blank
    if size > MAX_IMAGE_BYTES:
        return None, "none", "too-large-for-ocr", blank
    try:
        with open(path, "rb") as handle:
            data = handle.read()
    except OSError as exc:
        return None, "none", f"io-error:{type(exc).__name__}", blank
    return _ocr_bytes_detailed(data)


def ocr_image(path: str, *, langs: str = DEFAULT_LANGS) -> tuple[str | None, str, str]:
    """图片 OCR → ``(text, 引擎名, 原因)``；不可用时带具名原因。"""
    suffix = os.path.splitext(path)[1].lower()
    if suffix not in IMAGE_SUFFIXES:
        return None, "none", f"unsupported:{suffix or '<noext>'}"
    try:
        size = os.path.getsize(path)
    except OSError as exc:
        return None, "none", f"io-error:{type(exc).__name__}"
    if size > MAX_IMAGE_BYTES:
        return None, "none", "too-large-for-ocr"
    try:
        with open(path, "rb") as handle:
            data = handle.read()
    except OSError as exc:
        return None, "none", f"io-error:{type(exc).__name__}"
    return _ocr_bytes(data)


def ocr_pdf(
    path: str,
    *,
    max_pages: int = MAX_OCR_PAGES,
    dpi: int = PDF_DPI,
) -> tuple[str | None, str, str]:
    """扫描件 PDF：pdfium 栅格化 → 逐页 OCR → 拼接。

    返回 ``(text, "pdf+<引擎>", 原因)``。栅格化失败与 OCR 失败分开报：
    前者说明 pdfium 打不开，后者说明引擎缺件——用户要采取的动作完全不同。
    """
    if not available_engines():
        return None, "none", "no-ocr-engine"
    images, reason = rasterize_pdf(path, limit=max_pages, dpi=min(dpi, MAX_DPI))
    if not images:
        return None, "none", reason or "rasterize-failed"
    pages: list[str] = []
    engines: set[str] = set()
    failures: list[str] = []
    for data in images:
        text, parser, why = _ocr_bytes(data)
        if text is None:
            failures.append(why)
            continue
        pages.append(text)
        engines.add(parser)
    if not pages:
        detail = failures[0] if failures else "empty"
        return None, "none", f"ocr-empty:{detail}"
    body = "\n\n".join(pages)
    if len(body.strip()) < MIN_OCR_CHARS:
        return None, "none", "empty"
    used = "+".join(sorted(engines)) or "unknown"
    suffix = ""
    if failures:
        # 部分页失败必须说出来：否则「读到了 3 页」会被误当成「这份就是 3 页」。
        suffix = f"partial:{len(pages)}/{len(images)}pages"
    return body, f"pdf+{used}", suffix


def ocr_available() -> dict[str, Any]:
    """探测状态（给 ``/status`` 用）：不加载模型，只查依赖与二进制。"""
    engines = available_engines()
    rapid_cls, rapid_reason = _rapidocr()
    pytesseract, tess_reason = _pytesseract()
    binary = ""
    languages: list[str] = []
    if pytesseract is not None:
        try:
            binary = str(pytesseract.pytesseract.tesseract_cmd or "")
            languages = sorted(str(x) for x in pytesseract.get_languages(config=""))
        except Exception:  # noqa: BLE001 - 没装二进制就是这里抛
            tess_reason = "missing-binary:tesseract"
    return {
        "engine": engines[0] if engines else "none",
        "engines": list(engines),
        "installed": bool(engines),
        "binary": binary,
        "languages": languages,
        "reason": "" if engines else f"{rapid_reason}|{tess_reason}",
        "default_langs": DEFAULT_LANGS,
        "image_suffixes": sorted(IMAGE_SUFFIXES),
        "max_bytes": MAX_IMAGE_BYTES,
        "max_pages": MAX_OCR_PAGES,
        "min_score": MIN_SCORE,
        "pdf_rasterizer": "pdfium",
        "rapidocr_importable": rapid_cls is not None,
        "vision_models": list(vision_text.available_models()),
    }


# ---------------------------------------------------------------------------
# 读图总入口：本地 OCR 与看图转写择优
# ---------------------------------------------------------------------------


def read_image_text(
    path: str,
    *,
    mode: str = "auto",
    langs: str = DEFAULT_LANGS,
    chain: tuple[tuple[str, str, int], ...] | None = None,
) -> tuple[str | None, str, str]:
    """读图 → ``(文字, 引擎名, 原因)``，三档显式可选。

    * ``fast``     只走本地 OCR（离线、约 0.6 秒）＋几何重排，确定性最好；
    * ``accurate`` 只走看图转写（约 1–6 秒）；模型不可用时**回落 OCR**，
                   并把回落事实写进 reason；
    * ``auto``（默认）先 OCR：**读得到就用 OCR**，只有读不到（空/引擎缺件/
                   解码失败）才升到看图转写。

    为什么 auto 不为"多栏"升级：视觉模型给出的**顺序本身是随机量**。同一张
    三栏图连跑四遍，核心错字率在 0.97%/2.91%/0.97%/35.92% 之间摆动——读反
    那一遍与 OCR 原始顺序几乎一样差。OCR 加几何重排则是确定性的：同一张图
    按"先左栏后右栏"的约定只有 1.94%。顺序问题交给几何，模型只当后备读手。

    三档都不抛异常、不返回空串伪装成功：读不到就给具名原因。
    """
    if mode not in {"fast", "accurate", "auto"}:
        return None, "none", f"bad-mode:{mode}"

    if mode == "fast":
        return ocr_image(path, langs=langs)

    if mode == "accurate":
        text, engine, reason = vision_text.transcribe_image(path, chain=chain)
        if text is not None:
            return text, engine, reason
        fallback, ocr_engine, ocr_reason = ocr_image(path, langs=langs)
        if fallback is not None:
            # 回落必须留痕：否则"准确档"会悄悄退化成快档而没人知道。
            return fallback, ocr_engine, f"vision-failed:{reason}"
        return None, "none", f"vision-failed:{reason}|ocr:{ocr_reason}"

    # auto：OCR 先上。只要读到字就直接交，不为"看起来像多栏"付一次模型调用
    # （视觉模型的顺序不稳定，实测同一张图 4 遍里 1 遍读反；OCR 的几何重排是
    # 确定性的）。顺序被动过多少只记进 reason 供事后定位，不作为升级条件。
    text, engine, reason, meta = ocr_image_detailed(path, langs=langs)
    moved = float(meta.get("moved") or 0.0)
    if text is not None:
        return text, engine, f"order-moved:{moved:.2f}" if moved >= ORDER_RISK_MOVED else reason
    fallback, vision_engine, vision_reason = vision_text.transcribe_image(path, chain=chain)
    if fallback is not None:
        return fallback, vision_engine, f"ocr-failed:{reason}"
    return None, "none", f"ocr:{reason}|vision:{vision_reason}"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
