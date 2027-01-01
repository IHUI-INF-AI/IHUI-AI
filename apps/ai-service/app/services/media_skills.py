# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type, no-any-return, return-value"

"""真实媒体批处理能力:批量图片、视频剪辑、字幕压制。

只用本机真实图像/视频库执行,不调用生成模型,不把“生成了一个文件”当成成功:
每个函数都返回逐文件尺寸、字节数和 ffmpeg 命令回执,便于上游验收器复核。
"""

from __future__ import annotations

import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont, ImageOps

_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".bmp"}
_VIDEO_EXTENSIONS = {".mp4", ".mov", ".mkv", ".avi", ".webm"}
_APP_FONTS_DIR = Path(__file__).resolve().parents[3] / "web" / "public" / "fonts"
_SUBTITLE_FONT_FILES = (
    "HarmonyOS_Sans_SC.ttf",
    "HarmonyOS_Sans_SC_Medium.ttf",
    "HarmonyOS_Sans_SC_Bold.ttf",
)
_FONT_CANDIDATES = (
    str(_APP_FONTS_DIR / "HarmonyOS_Sans_SC.ttf"),
    str(_APP_FONTS_DIR / "HarmonyOS_Sans_SC_Bold.ttf"),
    r"C:\Windows\Fonts\msyh.ttc",
    r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\simhei.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/System/Library/Fonts/PingFang.ttc",
)


def _ffmpeg_bin() -> str:
    """优先本仓库安装的 imageio-ffmpeg 静态二进制,再退回 PATH。"""
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:  # noqa: BLE001 - 可选依赖缺失时按 PATH 查找
        found = shutil.which("ffmpeg")
        if found:
            return found
        raise RuntimeError("本机没有可用的 ffmpeg(可安装 imageio-ffmpeg 后重试)")


def _stage_subtitle_fonts(tmp: Path) -> Path:
    """把项目 HarmonyOS Sans SC 字体复制到字幕临时目录，供 ffmpeg/libass 的 fontsdir 直接加载。

    生产 Linux 被控/媒体机通常没有系统安装 Harmony 字体；只写 force_style=FontName 时
    libass 找不到字体就会回退成系统默认字体，烧录结果与项目字体不一致。
    """
    fonts_dir = tmp / "fonts"
    fonts_dir.mkdir(parents=True, exist_ok=True)
    for name in _SUBTITLE_FONT_FILES:
        src = _APP_FONTS_DIR / name
        if src.is_file():
            shutil.copy2(src, fonts_dir / name)
    return fonts_dir


def _font(size: int) -> ImageFont.ImageFont:
    for candidate in _FONT_CANDIDATES:
        path = Path(candidate)
        if path.is_file():
            try:
                return ImageFont.truetype(str(path), size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def _watermark(
    canvas: Image.Image,
    text: str,
    *,
    opacity: float,
    position: str,
    margin: int,
) -> None:
    if not text:
        return
    width, height = canvas.size
    font = _font(max(22, width // 30))
    bbox = ImageDraw.Draw(Image.new("RGBA", (1, 1))).textbbox((0, 0), text, font=font)
    text_w, text_h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    pad = max(12, width // 100)
    x, y = width - text_w - margin, height - text_h - margin
    if position == "bottom-left":
        x = margin
    elif position == "top-right":
        y = margin
    elif position == "top-left":
        x, y = margin, margin
    elif position == "center":
        x, y = (width - text_w) // 2, (height - text_h) // 2
    layer = Image.new("RGBA", (max(1, text_w + pad * 2), max(1, text_h + pad * 2)), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.rounded_rectangle(
        (0, 0, layer.width - 1, layer.height - 1),
        radius=max(8, pad // 2),
        fill=(0, 0, 0, int(255 * min(0.55, opacity * 1.6))),
    )
    draw.text((pad, pad - bbox[1]), text, font=font, fill=(255, 255, 255, int(255 * opacity)))
    canvas.alpha_composite(layer, (max(0, x - pad), max(0, y - pad)))


def batch_images(
    input_dir: Path,
    output_dir: Path,
    *,
    width: int = 1200,
    height: int = 1200,
    watermark_text: str = "",
    watermark_opacity: float = 0.18,
    watermark_position: str = "bottom-right",
    output_format: str = "PNG",
    max_images: int = 200,
) -> dict[str, Any]:
    """批量等比缩放/补白到统一画布并加半透明水印,原图不动。"""
    if width < 1 or height < 1 or width > 8192 or height > 8192:
        return {"tool": "image_batch", "ok": False, "error": "目标尺寸必须在 1~8192 之间"}
    if not input_dir.is_dir():
        return {"tool": "image_batch", "ok": False, "error": f"输入目录不存在: {input_dir}"}
    input_resolved = input_dir.resolve(strict=False)
    output_resolved = output_dir.resolve(strict=False)
    try:
        output_resolved.relative_to(input_resolved)
        return {"tool": "image_batch", "ok": False, "error": "输出目录不能位于输入目录内,避免递归覆盖"}
    except ValueError:
        pass
    output_dir.mkdir(parents=True, exist_ok=True)
    sources = sorted(
        p for p in input_dir.iterdir() if p.is_file() and p.suffix.lower() in _IMAGE_EXTENSIONS
    )
    if not sources:
        return {"tool": "image_batch", "ok": False, "error": "输入目录没有可处理的图片"}
    if len(sources) > max_images:
        sources = sources[:max_images]
    fmt = output_format.upper().lstrip(".")
    if fmt not in {"PNG", "JPEG", "WEBP"}:
        return {"tool": "image_batch", "ok": False, "error": "output_format 只支持 PNG/JPEG/WEBP"}
    outputs: list[dict[str, Any]] = []
    skipped: list[str] = []
    for source in sources:
        target = output_dir / f"{source.stem}.{fmt.lower()}"
        try:
            with Image.open(source) as raw:
                image = raw.convert("RGBA")
                fitted = ImageOps.contain(image, (width, height), Image.Resampling.LANCZOS)
                canvas = Image.new("RGBA", (width, height), (255, 255, 255, 255))
                canvas.alpha_composite(fitted, ((width - fitted.width) // 2, (height - fitted.height) // 2))
                _watermark(
                    canvas,
                    watermark_text,
                    opacity=max(0.0, min(1.0, watermark_opacity)),
                    position=watermark_position,
                    margin=max(16, width // 40),
                )
                if fmt in {"JPEG", "WEBP"}:
                    canvas.convert("RGB").save(target, fmt, quality=92, optimize=True)
                else:
                    canvas.save(target, fmt, optimize=True)
            with Image.open(target) as check:
                size = list(check.size)
            outputs.append(
                {
                    "source": str(source),
                    "target": str(target),
                    "width": size[0],
                    "height": size[1],
                    "bytes": target.stat().st_size,
                }
            )
        except Exception as exc:  # noqa: BLE001 - 单图失败不拖垮整批,但逐条记录
            skipped.append(f"{source.name}: {exc}")
    return {
        "tool": "image_batch",
        "ok": len(outputs) == len(sources) and bool(outputs),
        "input_dir": str(input_dir),
        "output_dir": str(output_dir),
        "requested": len(sources),
        "processed": len(outputs),
        "failed": len(skipped),
        "target_size": [width, height],
        "watermark": watermark_text,
        "originals_preserved": True,
        "outputs": outputs,
        "errors": skipped,
    }


def _run_ffmpeg(args: list[str], cwd: Path | None = None) -> dict[str, Any]:
    proc = subprocess.run(
        args,
        cwd=str(cwd) if cwd else None,
        capture_output=True,
        timeout=900,
    )
    tail = proc.stderr.decode("utf-8", errors="replace")[-4000:]
    return {"returncode": proc.returncode, "stderr_tail": tail}


def _probe_video(path: Path) -> dict[str, Any]:
    """不依赖 ffprobe:用 ffmpeg -i 的 stderr 解析时长、分辨率、音轨。"""
    ffmpeg = _ffmpeg_bin()
    proc = subprocess.run(
        [ffmpeg, "-hide_banner", "-i", str(path)],
        capture_output=True,
        timeout=60,
    )
    text = proc.stderr.decode("utf-8", errors="replace")
    duration = 0.0
    width = height = None
    has_audio = "Audio:" in text
    match = re.search(r"Duration:\s*(\d{2}):(\d{2}):(\d{2})\.(\d{2})", text)
    if match:
        h, m, s, cs = (int(x) for x in match.groups())
        duration = h * 3600 + m * 60 + s + cs / 100
    size = re.search(r"Video:.*?(\d{2,5})x(\d{2,5})", text)
    if size:
        width, height = int(size.group(1)), int(size.group(2))
    streams = [
        {
            "codec_type": "video",
            "width": width,
            "height": height,
        }
    ]
    if has_audio:
        streams.append({"codec_type": "audio"})
    return {
        "format": {"duration": duration},
        "streams": streams,
        "has_audio": has_audio,
    }


def _duration(path: Path) -> float:
    info = _probe_video(path)
    try:
        return float((info.get("format") or {}).get("duration") or 0)
    except (TypeError, ValueError):
        return 0.0


def _attach_cover(video: Path, cover: Path, output: Path) -> dict[str, Any]:
    ffmpeg = _ffmpeg_bin()
    return _run_ffmpeg(
        [
            ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(video), "-i", str(cover),
            "-map", "0", "-map", "1", "-c", "copy",
            "-disposition:v:1", "attached_pic",
            str(output),
        ]
    )


def edit_video(
    input_video: Path,
    output_video: Path,
    *,
    intro_image: Path | None = None,
    intro_seconds: float = 3.0,
    cover_image: Path | None = None,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    keep_audio: bool = True,
) -> dict[str, Any]:
    """给现有视频加 3 秒图片片头、统一 1080p、保留原音轨,可选附加封面。"""
    if not input_video.is_file():
        return {"tool": "video_edit", "ok": False, "error": f"输入视频不存在: {input_video}"}
    if input_video.suffix.lower() not in _VIDEO_EXTENSIONS:
        return {"tool": "video_edit", "ok": False, "error": "输入必须是常见视频格式"}
    if output_video.suffix.lower() != ".mp4":
        return {"tool": "video_edit", "ok": False, "error": "输出必须是 .mp4"}
    if intro_seconds < 0 or intro_seconds > 15:
        return {"tool": "video_edit", "ok": False, "error": "片头时长必须在 0~15 秒"}
    if intro_image is not None and not intro_image.is_file():
        return {"tool": "video_edit", "ok": False, "error": f"片头图片不存在: {intro_image}"}
    output_video.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = _ffmpeg_bin()
    video_filter = (
        f"scale={width}:{height}:force_original_aspect_ratio=decrease,"
        f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps},format=yuv420p"
    )
    args: list[str] = [ffmpeg, "-y", "-hide_banner", "-loglevel", "error"]
    if intro_image is not None and intro_seconds > 0:
        args += ["-loop", "1", "-t", f"{intro_seconds}", "-i", str(intro_image)]
    args += ["-i", str(input_video)]
    if intro_image is not None and intro_seconds > 0:
        args += ["-f", "lavfi", "-t", f"{intro_seconds}", "-i", "anullsrc=r=48000:cl=stereo"]
        filter_complex = (
            f"[0:v]{video_filter}[v0];[1:v]{video_filter}[v1];"
            "[v0][v1]concat=n=2:v=1:a=0[v]"
        )
        if keep_audio:
            filter_complex += ";[1:a]aresample=48000[a1];[2:a][a1]concat=n=2:v=0:a=1[a]"
        args += ["-filter_complex", filter_complex, "-map", "[v]"]
        if keep_audio:
            args += ["-map", "[a]"]
    else:
        args += ["-vf", video_filter, "-map", "0:v:0"]
        if keep_audio:
            args += ["-map", "0:a?"]
    args += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20"]
    if keep_audio:
        args += ["-c:a", "aac", "-b:a", "128k"]
    args += ["-movflags", "+faststart", str(output_video)]
    result = _run_ffmpeg(args)
    if result["returncode"] != 0:
        return {
            "tool": "video_edit",
            "ok": False,
            "error": "ffmpeg 加片头失败",
            "command": args,
            "ffmpeg": result["stderr_tail"],
        }
    cover_note = ""
    if cover_image is not None and cover_image.is_file():
        with tempfile.TemporaryDirectory(prefix="ihui-cover-") as tmp:
            covered = Path(tmp) / "covered.mp4"
            cover_res = _attach_cover(output_video, cover_image, covered)
            if cover_res["returncode"] == 0:
                shutil.copy2(covered, output_video)
                cover_note = "封面已作为 attached_pic 附加"
            else:
                cover_note = f"封面附加失败(成片仍有效): {cover_res['stderr_tail'][-300:]}"
    info = _probe_video(output_video)
    streams = (info.get("streams") or [])
    return {
        "tool": "video_edit",
        "ok": output_video.is_file() and output_video.stat().st_size > 0,
        "output": str(output_video),
        "bytes": output_video.stat().st_size if output_video.is_file() else 0,
        "duration_s": _duration(output_video),
        "width": next((s.get("width") for s in streams if s.get("codec_type") == "video"), width),
        "height": next((s.get("height") for s in streams if s.get("codec_type") == "video"), height),
        "has_audio": any(s.get("codec_type") == "audio" for s in streams),
        "intro_seconds": intro_seconds if intro_image is not None else 0,
        "cover_note": cover_note,
        "ffmpeg": result["stderr_tail"][-1000:],
    }


def add_subtitles(
    input_video: Path,
    subtitle_path: Path,
    output_video: Path,
    *,
    font_size: int = 44,
    font_name: str = "HarmonyOS Sans SC",
    margin_v: int = 48,
    primary_color: str = "&H00FFFFFF",
    outline_color: str = "&H00000000",
) -> dict[str, Any]:
    """把 SRT 字幕烧录进视频,保留原音轨。字幕文件只在临时目录用 ASCII 名,规避滤镜路径转义。"""
    if not input_video.is_file():
        return {"tool": "subtitle_add", "ok": False, "error": f"输入视频不存在: {input_video}"}
    if not subtitle_path.is_file():
        return {"tool": "subtitle_add", "ok": False, "error": f"字幕文件不存在: {subtitle_path}"}
    if subtitle_path.suffix.lower() not in {".srt", ".ass", ".vtt"}:
        return {"tool": "subtitle_add", "ok": False, "error": "字幕只支持 .srt/.ass/.vtt"}
    if output_video.suffix.lower() != ".mp4":
        return {"tool": "subtitle_add", "ok": False, "error": "输出必须是 .mp4"}
    output_video.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = _ffmpeg_bin()
    style = (
        f"FontName={font_name},FontSize={font_size},"
        f"PrimaryColour={primary_color},OutlineColour={outline_color},"
        "BorderStyle=1,Outline=2,Shadow=1,Alignment=2,"
        f"MarginV={margin_v}"
    )
    with tempfile.TemporaryDirectory(prefix="ihui-sub-") as tmp:
        tmp_dir = Path(tmp)
        local_sub = tmp_dir / f"sub{subtitle_path.suffix.lower()}"
        shutil.copy2(subtitle_path, local_sub)
        _stage_subtitle_fonts(tmp_dir)
        filt = f"subtitles=sub{subtitle_path.suffix.lower()}:fontsdir=fonts:force_style='{style}'"
        args = [
            ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(input_video), "-vf", filt,
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
            "-c:a", "copy", "-movflags", "+faststart", str(output_video),
        ]
        result = _run_ffmpeg(args, cwd=Path(tmp))
    if result["returncode"] != 0:
        return {
            "tool": "subtitle_add",
            "ok": False,
            "error": "ffmpeg 字幕压制失败",
            "filter": filt,
            "ffmpeg": result["stderr_tail"],
        }
    info = _probe_video(output_video)
    streams = info.get("streams") or []
    return {
        "tool": "subtitle_add",
        "ok": output_video.is_file() and output_video.stat().st_size > 0,
        "output": str(output_video),
        "bytes": output_video.stat().st_size if output_video.is_file() else 0,
        "duration_s": _duration(output_video),
        "width": next((s.get("width") for s in streams if s.get("codec_type") == "video"), None),
        "height": next((s.get("height") for s in streams if s.get("codec_type") == "video"), None),
        "has_audio": any(s.get("codec_type") == "audio" for s in streams),
        "subtitle": str(subtitle_path),
        "ffmpeg": result["stderr_tail"][-1000:],
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
