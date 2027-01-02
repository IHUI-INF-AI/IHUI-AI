# -*- coding: utf-8 -*-
"""AI-service 图像渲染/HarmonyOS 字库单一入口回归测试。"""

from __future__ import annotations

from pathlib import Path

import pytest

from app.core.harmony_fonts import (
    FONT_FAMILY,
    harmony_font_path,
    load_harmony_pil_font,
)

REPO_APP_DIR = Path(__file__).resolve().parents[1] / "app"
IMAGE_RENDER_SOURCES = (
    REPO_APP_DIR / "services" / "media_skills.py",
    REPO_APP_DIR / "services" / "news_ingestor.py",
    REPO_APP_DIR / "services" / "doubao_captcha.py",
    REPO_APP_DIR / "services" / "publish" / "baijiahao_web.py",
    REPO_APP_DIR / "services" / "voice_desktop_actions.py",
    REPO_APP_DIR / "services" / "local_video.py",
)


@pytest.mark.parametrize("weight", ["light", "regular", "medium", "bold"])
def test_harmony_font_path_resolves_inside_project(weight: str) -> None:
    path = harmony_font_path(weight)
    assert path.is_file(), path
    assert FONT_FAMILY.replace(" ", "_") in path.name


@pytest.mark.parametrize("weight", ["light", "regular", "medium", "bold"])
def test_pillow_loads_project_harmony_font(weight: str) -> None:
    font = load_harmony_pil_font(24, weight)
    family, _style = font.getname()
    assert "HarmonyOS" in family


def test_image_rendering_has_no_system_or_default_font_fallback() -> None:
    forbidden = (
        "msyh",
        "simhei",
        "simfang",
        "PingFang",
        "DejaVu",
        "NotoSansCJK",
        "arialbd",
        "load_default",
    )
    for source_path in IMAGE_RENDER_SOURCES:
        source = source_path.read_text(encoding="utf-8")
        hits = [token for token in forbidden if token in source]
        assert not hits, f"{source_path.name} 仍含字体回退: {hits}"
        assert "load_harmony_pil_font" in source
