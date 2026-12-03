# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""生成 20/21 两道媒体题的真实输入素材（本机合成，可重复生成）。

20 题：60 秒 720p 产品演示视频 + 3 秒片头图 + 封面图 + 示例 SRT。
21 题：50 张不同尺寸/底色的商品图（原图保留）。
"""

from __future__ import annotations

import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

WORK_ROOT = Path(r"C:\IHUI-AI\.tmp\company-bench")
MEDIA_DIR = WORK_ROOT / "媒体素材"
PRODUCT_DIR = MEDIA_DIR / "商品图_50张"
OUTPUT_DIR = MEDIA_DIR / "output"


def _ffmpeg() -> str:
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def _font(size: int) -> ImageFont.ImageFont:
    for path in (r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf"):
        if Path(path).is_file():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def _gradient(width: int, height: int, top: tuple[int, int, int], bottom: tuple[int, int, int]) -> Image.Image:
    image = Image.new("RGB", (width, height), top)
    draw = ImageDraw.Draw(image)
    for y in range(height):
        ratio = y / max(1, height - 1)
        color = tuple(int(top[i] * (1 - ratio) + bottom[i] * ratio) for i in range(3))
        draw.line([(0, y), (width, y)], fill=color)
    return image


def prepare_video() -> dict[str, Path]:
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    video = MEDIA_DIR / "产品视频_60秒.mp4"
    if not video.is_file():
        subprocess.run(
            [
                _ffmpeg(), "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "color=c=0x2b6cb0:s=1280x720:r=30:d=60",
                "-f", "lavfi", "-i", "sine=frequency=440:duration=60",
                "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "128k", "-shortest", str(video),
            ],
            check=True,
            timeout=300,
        )
    intro = MEDIA_DIR / "片头_品牌.png"
    if not intro.is_file():
        image = _gradient(1920, 1080, (17, 24, 39), (37, 99, 235))
        draw = ImageDraw.Draw(image)
        draw.text((960, 470), "智汇 AI", font=_font(140), fill=(255, 255, 255), anchor="mm")
        draw.text((960, 620), "让每个孩子被看见", font=_font(56), fill=(191, 219, 254), anchor="mm")
        image.save(intro)
    cover = MEDIA_DIR / "封面_统一.png"
    if not cover.is_file():
        image = _gradient(1920, 1080, (15, 23, 42), (14, 116, 144))
        draw = ImageDraw.Draw(image)
        draw.text((960, 460), "产品演示", font=_font(150), fill=(255, 255, 255), anchor="mm")
        draw.text((960, 620), "60 秒看懂核心能力", font=_font(64), fill=(207, 250, 254), anchor="mm")
        image.save(cover)
    srt = MEDIA_DIR / "产品字幕.srt"
    if not srt.is_file():
        cues = [
            (0, 4, "这是产品演示的第一段"),
            (4, 9, "三秒片头之后进入正片"),
            (9, 16, "核心能力是让重复工作自动完成"),
            (16, 25, "所有结果都保留真实文件和回执"),
            (25, 36, "支持飞书、Office、浏览器和桌面"),
            (36, 47, "财务、人事、教务任务也能落地"),
            (47, 56, "最后检查产物是否可复核"),
            (56, 60, "欢迎继续关注"),
        ]
        lines = []
        for index, (start, end, text) in enumerate(cues, 1):
            lines += [
                str(index),
                f"00:00:{start:02d},000 --> 00:00:{end:02d},000",
                text,
                "",
            ]
        srt.write_text("\n".join(lines), encoding="utf-8")
    return {"video": video, "intro": intro, "cover": cover, "srt": srt}


def prepare_images() -> Path:
    PRODUCT_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    sizes = [(800, 600), (600, 900), (1024, 768), (900, 900), (720, 480)]
    colors = [(239, 68, 68), (34, 197, 94), (59, 130, 246), (168, 85, 247), (245, 158, 11)]
    for index in range(1, 51):
        target = PRODUCT_DIR / f"商品图_{index:02d}.png"
        if target.is_file():
            continue
        width, height = sizes[(index - 1) % len(sizes)]
        color = colors[(index - 1) % len(colors)]
        image = Image.new("RGB", (width, height), color)
        draw = ImageDraw.Draw(image)
        draw.rounded_rectangle(
            (width * 0.12, height * 0.18, width * 0.88, height * 0.74),
            radius=int(min(width, height) * 0.08),
            fill=(255, 255, 255),
        )
        draw.text(
            (width / 2, height * 0.38),
            f"商品 {index:02d}",
            font=_font(max(28, width // 12)),
            fill=(17, 24, 39),
            anchor="mm",
        )
        draw.text(
            (width / 2, height * 0.62),
            "IHUI 真实批次",
            font=_font(max(18, width // 30)),
            fill=(71, 85, 105),
            anchor="mm",
        )
        image.save(target)
    return PRODUCT_DIR


if __name__ == "__main__":
    paths = prepare_video()
    images = prepare_images()
    print(paths)
    print(images)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
