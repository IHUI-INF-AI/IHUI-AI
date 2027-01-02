# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""AI-service 图像/字幕渲染的 HarmonyOS Sans SC 字库唯一入口。

所有 Pillow 渲染与 ffmpeg 字幕烧录都从仓库内置项目字库取字：
- 禁止回退系统微软雅黑/黑体/DejaVu/Arial；
- 禁止回退 Pillow 内置位图字体（load_default）；
- 项目字库缺失或损坏时显式抛 RuntimeError，让调用方按失败处理，
  不再产出与项目字体不一致的图片/字幕。
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import TYPE_CHECKING, Literal

if TYPE_CHECKING:
    from PIL import ImageFont

FONT_FAMILY = "HarmonyOS Sans SC"
HarmonyWeight = Literal["light", "regular", "medium", "bold"]

_FONT_FILES: dict[HarmonyWeight, str] = {
    "light": "HarmonyOS_Sans_SC_Light.ttf",
    "regular": "HarmonyOS_Sans_SC.ttf",
    "medium": "HarmonyOS_Sans_SC_Medium.ttf",
    "bold": "HarmonyOS_Sans_SC_Bold.ttf",
}


def _project_font_dirs() -> tuple[Path, ...]:
    """仓库内可能存放项目 TTF 的目录（按优先级）；不包含任何系统字体目录。"""
    apps_dir = Path(__file__).resolve().parents[3]
    return (
        apps_dir / "web" / "public" / "fonts",
        apps_dir / "api" / "src" / "assets" / "fonts",
    )


@lru_cache(maxsize=8)
def harmony_font_path(weight: HarmonyWeight = "regular") -> Path:
    """返回项目字库 TTF 路径；缺失即抛错，绝不静默换系统字体。"""
    filename = _FONT_FILES[weight]
    searched = [base / filename for base in _project_font_dirs()]
    for path in searched:
        if path.is_file():
            return path
    raise RuntimeError(
        f"项目内置 {FONT_FAMILY} 字库缺失（{weight}）: "
        + ", ".join(str(p) for p in searched)
    )


def load_harmony_pil_font(size: int, weight: HarmonyWeight = "regular") -> "ImageFont.FreeTypeFont":
    """按指定字重加载项目字库；缺失/损坏时抛错，不返回 Pillow 默认位图字体。"""
    if size < 1:
        raise ValueError(f"字体字号必须为正整数: {size}")
    from PIL import ImageFont

    path = harmony_font_path(weight)
    try:
        return ImageFont.truetype(str(path), size=size, index=0)
    except OSError as exc:
        raise RuntimeError(f"项目内置 {FONT_FAMILY} 字库加载失败: {path}: {exc}") from exc
