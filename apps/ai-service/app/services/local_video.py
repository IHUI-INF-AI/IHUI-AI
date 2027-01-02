# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
"""本地零成本图文成片视频渲染(2027-01-02 立)。

为什么需要:免费视频上游 Agnes 2.5-flash 实测持续 503 video_queue_full,
付费档余额不足(403 insufficient_user_quota)。这里用本机已有的 OpenCV +
Pillow + 中文字体离线合成 MP4:文字提示词渲染成动态字幕卡,传首帧图 URL
时做 Ken Burns 缓慢推镜,全程零网络、零 API key、零费用,产物为浏览器可播
的 H.264/MP4(Windows 走 Media Foundation,其它平台回落 mp4v)。
"""

from __future__ import annotations

import base64
import os
import sys
import tempfile
import time
import uuid
from typing import Any

_FONT_CANDIDATES = (
    "C:/Windows/Fonts/msyhbd.ttc",
    "C:/Windows/Fonts/msyh.ttc",
    "C:/Windows/Fonts/simhei.ttf",
    "C:/Windows/Fonts/simsun.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
)


def _pick_font_path() -> str:
    for path in _FONT_CANDIDATES:
        if os.path.isfile(path):
            return path
    return ""


def _open_writer(path: str, fps: float, width: int, height: int) -> Any:
    import cv2

    if sys.platform.startswith("win"):
        fourcc = cv2.VideoWriter_fourcc(*"avc1")
        writer = cv2.VideoWriter(path, cv2.CAP_MSMF, fourcc, fps, (width, height))
        if writer.isOpened():
            return writer
        writer.release()
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    return cv2.VideoWriter(path, fourcc, fps, (width, height))


def available() -> tuple[bool, str]:
    """探测本机视频渲染依赖、字体与 MP4 编码器是否真的可用。"""
    try:
        import cv2  # noqa: F401
        import numpy  # noqa: F401
        from PIL import Image  # noqa: F401
    except Exception as e:  # noqa: BLE001
        return False, f"缺少视频渲染依赖: {type(e).__name__}"
    if not _pick_font_path():
        return False, "缺少可渲染中文的字体"
    tmp_path = os.path.join(
        tempfile.gettempdir(), f"_ihui_local_video_probe_{os.getpid()}.mp4"
    )
    try:
        import numpy as np

        writer = _open_writer(tmp_path, 8.0, 160, 90)
        if not writer.isOpened():
            return False, "OpenCV 视频编码器无法打开 MP4 输出"
        writer.write(np.zeros((90, 160, 3), dtype=np.uint8))
        writer.release()
        size = os.path.getsize(tmp_path) if os.path.exists(tmp_path) else 0
        if size <= 0:
            return False, "OpenCV 编码器写出空文件"
        return True, ""
    except Exception as e:  # noqa: BLE001
        return False, f"视频编码器检测异常: {type(e).__name__}: {e}"
    finally:
        try:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        except OSError:
            pass


def _wrap_text(text: str, font: Any, max_width: float, max_lines: int = 4) -> list[str]:
    clean = " ".join((text or "").split())
    if not clean:
        return ["本地图文成片"]
    lines: list[str] = []
    current = ""
    for ch in clean:
        candidate = current + ch
        if font.getlength(candidate) <= max_width:
            current = candidate
            continue
        if current.strip():
            lines.append(current.strip())
        current = ch
        if len(lines) >= max_lines:
            break
    if current.strip() and len(lines) < max_lines:
        lines.append(current.strip())
    if not lines:
        lines = [clean[:32]]
    if len(lines) == max_lines and len(clean) > sum(len(x) for x in lines):
        lines[-1] = lines[-1][:-1] + "…"
    return lines


def _make_background(width: int, height: int) -> Any:
    import numpy as np

    xs = np.linspace(0.0, 1.0, width, dtype=np.float32)[None, :]
    ys = np.linspace(0.0, 1.0, height, dtype=np.float32)[:, None]
    bg = np.zeros((height, width, 3), dtype=np.float32)
    bg[..., 0] = 42.0 + 36.0 * (1.0 - ys) + 12.0 * xs
    bg[..., 1] = 26.0 + 30.0 * (1.0 - ys) + 28.0 * xs
    bg[..., 2] = 16.0 + 18.0 * (1.0 - ys) + 36.0 * xs
    return np.clip(bg, 0, 255).astype(np.uint8)


def _decode_image(image_url: str, width: int, height: int) -> Any | None:
    try:
        import cv2
        import httpx
        import numpy as np

        if image_url.startswith("data:") and ";base64," in image_url:
            raw = base64.b64decode(image_url.split(";base64,", 1)[1])
        else:
            with httpx.Client(timeout=10.0, follow_redirects=True) as client:
                resp = client.get(image_url)
            if resp.status_code != 200 or not resp.content:
                return None
            raw = resp.content
        arr = np.frombuffer(raw, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            return None
        return img
    except Exception:  # noqa: BLE001
        return None


def _image_frame(img: Any, progress: float, width: int, height: int) -> Any:
    import cv2

    src_h, src_w = img.shape[:2]
    zoom = 1.0 + 0.10 * progress
    crop_w = max(1, int(src_w / zoom))
    crop_h = max(1, int(src_h / zoom))
    max_x = max(0, src_w - crop_w)
    max_y = max(0, src_h - crop_h)
    x0 = int(max_x * (0.5 + 0.08 * (progress - 0.5)))
    y0 = int(max_y * (0.5 - 0.06 * (progress - 0.5)))
    x0 = max(0, min(max_x, x0))
    y0 = max(0, min(max_y, y0))
    crop = img[y0 : y0 + crop_h, x0 : x0 + crop_w]
    return cv2.resize(crop, (width, height), interpolation=cv2.INTER_LINEAR)


def render_local_video(
    prompt: str,
    *,
    duration: int = 5,
    width: int = 1280,
    height: int = 720,
    fps: int = 24,
    image_url: str | None = None,
) -> dict[str, Any]:
    """离线渲染一段 MP4 视频,返回字节与元数据;失败抛 RuntimeError/OSError。"""
    import cv2
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont

    dur = max(1, min(int(duration), 15))
    w = max(320, min(int(width), 1920))
    h = max(240, min(int(height), 1080))
    rate = max(8, min(int(fps), 30))
    total_frames = dur * rate
    font_path = _pick_font_path()
    if not font_path:
        raise RuntimeError("缺少可渲染中文的字体")
    font = ImageFont.truetype(font_path, max(28, int(h * 0.062)))
    lines = _wrap_text(prompt, font, w * 0.82, max_lines=4)

    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    line_h = int(font.size * 1.38)
    block_h = line_h * len(lines)
    start_y = int(h * 0.5 - block_h / 2)
    for idx, line in enumerate(lines):
        y = start_y + idx * line_h + line_h // 2
        draw.text(
            (w // 2, y),
            line,
            font=font,
            anchor="mm",
            fill=(255, 255, 255, 255),
            stroke_width=max(2, font.size // 18),
            stroke_fill=(0, 0, 0, 170),
        )
    overlay_np = np.asarray(overlay, dtype=np.float32)

    bg = _make_background(w, h)
    source_img = _decode_image(image_url, w, h) if image_url else None

    tmp_dir = tempfile.mkdtemp(prefix="ihui-local-video-")
    out_path = os.path.join(tmp_dir, "out.mp4")
    writer = _open_writer(out_path, float(rate), w, h)
    if not writer.isOpened():
        raise RuntimeError("OpenCV 视频编码器无法打开 MP4 输出")
    try:
        for i in range(total_frames):
            progress = i / max(1, total_frames - 1)
            if source_img is not None:
                frame = _image_frame(source_img, progress, w, h)
                frame = cv2.addWeighted(frame, 0.72, bg, 0.28, 0)
            else:
                frame = bg.copy()
                for k in range(3):
                    phase = progress * 2 * np.pi + k * 2.1
                    cx = int(w * (0.18 + 0.64 * ((k + 1) / 4)) + np.sin(phase) * w * 0.05)
                    cy = int(h * (0.30 + 0.18 * k) + np.cos(phase) * h * 0.06)
                    radius = int(min(w, h) * (0.16 + 0.03 * k))
                    layer = np.zeros_like(frame)
                    color = (int(70 + 40 * k), int(95 + 30 * k), int(54 + 50 * k))
                    cv2.circle(layer, (cx, cy), radius, color, -1)
                    frame = cv2.addWeighted(frame, 1.0, layer, 0.16, 0)
            fade = min(1.0, progress / 0.12, (1.0 - progress) / 0.12)
            alpha = max(0.0, min(1.0, fade))
            if alpha > 0:
                a = overlay_np[..., 3:4] * alpha / 255.0
                frame = (
                    frame.astype(np.float32) * (1.0 - a) + overlay_np[..., :3] * a
                ).astype(np.uint8)
            writer.write(frame)
    finally:
        writer.release()
    try:
        if not os.path.exists(out_path) or os.path.getsize(out_path) <= 0:
            raise RuntimeError("本地视频渲染输出为空文件")
        with open(out_path, "rb") as fh:
            video_bytes = fh.read()
    finally:
        try:
            if os.path.exists(out_path):
                os.remove(out_path)
            os.rmdir(tmp_dir)
        except OSError:
            pass
    stamp = time.strftime("%Y%m%d%H%M%S")
    return {
        "video_bytes": video_bytes,
        "filename": f"ihui-local-video-{stamp}-{uuid.uuid4().hex[:6]}.mp4",
        "duration": dur,
        "width": w,
        "height": h,
        "fps": rate,
    }
