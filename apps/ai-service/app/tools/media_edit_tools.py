# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""图片基础编辑 Agent 工具（本地零成本）。

供应商的生成式图片编辑已下线；本工具用本机 Pillow 做确定性的基础编辑：
旋转、翻转、裁剪、缩放、灰度、亮度/对比度、模糊与加边。输入支持 data URI
或公网 http(s) 图片地址（拒绝内网/回环地址），输出 data URI。不调用外部计费
服务，不写服务端状态。
"""
from __future__ import annotations

import base64
import io
import ipaddress
import re
import socket
from typing import Any
from urllib.parse import urlparse

from PIL import Image, ImageEnhance, ImageFilter, ImageOps

_TOOL = "edit_image_basic"
_MAX_BYTES = 25 * 1024 * 1024
_MAX_PIXELS = 40_000_000
Image.MAX_IMAGE_PIXELS = _MAX_PIXELS

_OP_NAMES = {"rotate", "flip", "grayscale", "brightness", "contrast", "blur", "resize", "crop", "pad"}


def _fail(code: str, message: str) -> dict[str, Any]:
    return {"tool": _TOOL, "ok": False, "errorCode": code, "message": message}


def _is_public_host(host: str) -> bool:
    try:
        infos = socket.getaddrinfo(host, None)
    except OSError:
        return False
    if not infos:
        return False
    for info in infos:
        try:
            ip = ipaddress.ip_address(str(info[4][0]).split("%")[0])
        except ValueError:
            return False
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved:
            return False
    return True


async def _load_image_bytes(image_url: str) -> tuple[bytes | None, str | None]:
    raw = image_url.strip()
    if not raw:
        return None, "imageUrl 不能为空"
    if raw.startswith("data:"):
        head, sep, b64 = raw.partition(",")
        if not sep or ";base64" not in head:
            return None, "data URI 必须是 base64 编码的图片"
        try:
            data = base64.b64decode(b64, validate=True)
        except Exception:  # noqa: BLE001
            return None, "data URI 的 base64 无法解码"
        if len(data) > _MAX_BYTES:
            return None, "图片超过 25MiB 上限"
        return data, None
    parsed = urlparse(raw)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return None, "imageUrl 仅支持 data URI 或公网 http(s) 地址"
    if not _is_public_host(parsed.hostname):
        return None, "图片地址解析到内网/回环地址，已拒绝"
    import httpx

    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=False) as client:
            resp = await client.get(raw)
    except Exception as e:  # noqa: BLE001
        return None, f"下载图片失败: {type(e).__name__}"
    if resp.status_code >= 400:
        return None, f"下载图片失败: HTTP {resp.status_code}"
    data = resp.content
    if len(data) > _MAX_BYTES:
        return None, "图片超过 25MiB 上限"
    if not data:
        return None, "图片内容为空"
    return data, None


def _num(value: Any, name: str, lo: float, hi: float) -> tuple[float | None, str | None]:
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        return None, f"{name} 必须为数字"
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None, f"{name} 必须为数字"
    if num != num or num < lo or num > hi:
        return None, f"{name} 必须在 {lo}-{hi} 之间"
    return num, None


def _parse_instruction(text: str) -> list[dict[str, Any]]:
    ops: list[dict[str, Any]] = []
    low = text.lower()
    for match in re.finditer(r"(?:旋转|rotate)\s*(-?\d+(?:\.\d+)?)", low):
        ops.append({"op": "rotate", "degrees": float(match.group(1))})
    if "水平翻转" in text or "左右翻转" in text or "flip horizontal" in low:
        ops.append({"op": "flip", "direction": "horizontal"})
    if "垂直翻转" in text or "上下翻转" in text or "flip vertical" in low:
        ops.append({"op": "flip", "direction": "vertical"})
    if "灰度" in text or "黑白" in text or "grayscale" in low:
        ops.append({"op": "grayscale"})
    for match in re.finditer(r"(?:亮度|brightness)\s*[:：]?\s*(\d+(?:\.\d+)?)", low):
        ops.append({"op": "brightness", "factor": float(match.group(1))})
    for match in re.finditer(r"(?:对比度|contrast)\s*[:：]?\s*(\d+(?:\.\d+)?)", low):
        ops.append({"op": "contrast", "factor": float(match.group(1))})
    for match in re.finditer(r"(?:模糊|blur)\s*[:：]?\s*(\d+(?:\.\d+)?)", low):
        ops.append({"op": "blur", "radius": float(match.group(1))})
    for match in re.finditer(r"(?:缩放|resize)\s*[:：]?\s*(\d+)\s*[x×*]\s*(\d+)", low):
        ops.append({"op": "resize", "width": int(match.group(1)), "height": int(match.group(2))})
    for match in re.finditer(r"(?:加边|扩边|pad)\s*[:：]?\s*(\d+)", low):
        ops.append({"op": "pad", "size": int(match.group(1))})
    return ops


def _apply_ops(img: Image.Image, ops: list[dict[str, Any]]) -> tuple[Image.Image | None, list[str], str | None]:
    applied: list[str] = []
    for idx, op in enumerate(ops):
        if not isinstance(op, dict):
            return None, applied, f"operations[{idx}] 必须为对象"
        name = str(op.get("op") or "").strip().lower()
        if name not in _OP_NAMES:
            return None, applied, f"不支持的编辑操作: {name}（可用: {', '.join(sorted(_OP_NAMES))}）"
        if name == "rotate":
            deg, err = _num(op.get("degrees"), "degrees", -360, 360)
            if err or deg is None:
                return None, applied, err or "degrees 非法"
            img = img.rotate(-deg, expand=True)
            applied.append(f"rotate:{deg:g}")
        elif name == "flip":
            direction = str(op.get("direction") or "horizontal").lower()
            if direction in ("horizontal", "h", "左右"):
                img = ImageOps.mirror(img)
                applied.append("flip:horizontal")
            elif direction in ("vertical", "v", "上下"):
                img = ImageOps.flip(img)
                applied.append("flip:vertical")
            else:
                return None, applied, "flip.direction 仅支持 horizontal 或 vertical"
        elif name == "grayscale":
            img = ImageOps.grayscale(img)
            applied.append("grayscale")
        elif name == "brightness":
            factor, err = _num(op.get("factor"), "factor", 0.05, 5)
            if err or factor is None:
                return None, applied, err or "factor 非法"
            img = ImageEnhance.Brightness(img).enhance(factor)
            applied.append(f"brightness:{factor:g}")
        elif name == "contrast":
            factor, err = _num(op.get("factor"), "factor", 0.05, 5)
            if err or factor is None:
                return None, applied, err or "factor 非法"
            img = ImageEnhance.Contrast(img).enhance(factor)
            applied.append(f"contrast:{factor:g}")
        elif name == "blur":
            radius, err = _num(op.get("radius"), "radius", 0, 20)
            if err or radius is None:
                return None, applied, err or "radius 非法"
            img = img.filter(ImageFilter.GaussianBlur(radius))
            applied.append(f"blur:{radius:g}")
        elif name == "resize":
            width = op.get("width")
            height = op.get("height")
            w, err = _num(width, "width", 0, 4096) if width is not None else (None, None)
            if err:
                return None, applied, err
            h, err = _num(height, "height", 0, 4096) if height is not None else (None, None)
            if err:
                return None, applied, err
            if not w and not h:
                return None, applied, "resize 至少要给 width 或 height"
            ow, oh = img.size
            new_w = int(w) if w else max(1, round(ow * (h / oh)))  # type: ignore[operator]
            new_h = int(h) if h else max(1, round(oh * (w / ow)))  # type: ignore[operator]
            if new_w < 1 or new_h < 1:
                return None, applied, "resize 结果尺寸必须大于 0"
            img = img.resize((new_w, new_h))
            applied.append(f"resize:{new_w}x{new_h}")
        elif name == "crop":
            box = op.get("box")
            if not isinstance(box, list) or len(box) != 4:
                return None, applied, "crop.box 必须为 [left, top, right, bottom] 比例（0-1）"
            vals: list[float] = []
            for pos in box:
                v, err = _num(pos, "box", 0, 1)
                if err or v is None:
                    return None, applied, err or "box 非法"
                vals.append(v)
            l, t, r, b = vals
            ow, oh = img.size
            left, top, right, bottom = int(l * ow), int(t * oh), int(r * ow), int(b * oh)
            if right <= left or bottom <= top:
                return None, applied, "crop.box 右/下必须大于左/上"
            img = img.crop((left, top, right, bottom))
            applied.append(f"crop:{left},{top},{right},{bottom}")
        elif name == "pad":
            size_val, err = _num(op.get("size"), "size", 0, 2048)
            if err or size_val is None:
                return None, applied, err or "size 非法"
            size = int(round(size_val))
            color = str(op.get("color") or "white")
            ow, oh = img.size
            canvas = Image.new("RGB", (ow + size * 2, oh + size * 2), color)
            if img.mode == "RGBA":
                canvas.paste(img, (size, size), img)
            else:
                canvas.paste(img.convert("RGB"), (size, size))
            img = canvas
            applied.append(f"pad:{size}")
    return img, applied, None


async def edit_image_basic(arguments: dict[str, Any]) -> dict[str, Any]:
    """本地基础图片编辑：imageUrl + operations/instruction，返回 data URI 结果图。"""
    if not isinstance(arguments, dict):
        return _fail("INVALID_ARGS", "arguments 必须为 dict")
    image_url = arguments.get("imageUrl", arguments.get("image"))
    if not isinstance(image_url, str) or not image_url.strip():
        return _fail("MISSING_IMAGE", "imageUrl 必填（data URI 或公网 http(s) 图片地址）")
    operations = arguments.get("operations")
    instruction = arguments.get("instruction")
    if operations is not None and not isinstance(operations, list):
        return _fail("INVALID_OPERATIONS", "operations 必须为数组")
    ops: list[dict[str, Any]] = list(operations) if isinstance(operations, list) else []
    if not ops and isinstance(instruction, str) and instruction.strip():
        ops = _parse_instruction(instruction)
        if not ops:
            return _fail(
                "UNSUPPORTED_INSTRUCTION",
                "没有识别到可执行的编辑操作；本地支持旋转、水平/垂直翻转、灰度、亮度/对比度、模糊、缩放、加边，"
                "或改用 operations 数组指定。生成式改图供应商已下线。",
            )
    if not ops:
        return _fail("MISSING_OPERATIONS", "请提供 operations 数组或包含编辑动作的 instruction")

    data, err = await _load_image_bytes(image_url)
    if err or data is None:
        return _fail("IMAGE_LOAD_FAILED", err or "图片读取失败")
    try:
        with Image.open(io.BytesIO(data)) as opened:
            opened.load()
            img = opened.copy()
    except Exception:  # noqa: BLE001
        return _fail("INVALID_IMAGE", "无法解析图片内容（仅支持常见位图格式）")
    if img.width * img.height > _MAX_PIXELS:
        return _fail("IMAGE_TOO_LARGE", "图片像素总量超过 4000 万上限")

    result, applied, op_err = _apply_ops(img, ops)
    if op_err or result is None:
        return _fail("EDIT_FAILED", op_err or "图片编辑失败")
    fmt = str(arguments.get("outputFormat") or "png").strip().lower()
    if fmt in ("jpg", "jpeg"):
        out_img = result.convert("RGB") if result.mode not in ("RGB", "L") else result
        mime, pil_fmt = "image/jpeg", "JPEG"
    elif fmt == "png":
        out_img = result if result.mode in ("RGB", "RGBA", "L") else result.convert("RGB")
        mime, pil_fmt = "image/png", "PNG"
    else:
        return _fail("INVALID_FORMAT", "outputFormat 仅支持 png 或 jpeg")
    buf = io.BytesIO()
    out_img.save(buf, format=pil_fmt)
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return {
        "tool": _TOOL,
        "ok": True,
        "url": f"data:{mime};base64,{encoded}",
        "width": out_img.width,
        "height": out_img.height,
        "applied": applied,
    }