"""新建 Word/PPT 主题默认字体统一为 HarmonyOS Sans SC 的回归测试。"""

from __future__ import annotations

import os
import shutil
import uuid
from pathlib import Path
from zipfile import ZipFile

import pytest
from app.services import office_skills as office
from lxml import etree

SERVICE_ROOT = Path(
    os.environ.get("IHUI_TEST_SERVICE_ROOT") or Path(__file__).resolve().parents[1]
)
NS = {"a": "http://schemas.openxmlformats.org/drawingml/2006/main"}
FONT_NAME = "HarmonyOS Sans SC"


@pytest.fixture
def office_dir() -> Path:
    base = SERVICE_ROOT / ".tmp" / f"office-theme-test-{uuid.uuid4().hex}"
    base.mkdir(parents=True, exist_ok=True)
    try:
        yield base
    finally:
        shutil.rmtree(base, ignore_errors=True)


def _assert_theme_harmony(path: Path, prefix: str) -> None:
    with ZipFile(path) as zf:
        names = [
            n for n in zf.namelist() if n.startswith(prefix) and n.endswith(".xml")
        ]
        assert names, f"未找到主题文件: {prefix}"
        for name in names:
            root = etree.fromstring(zf.read(name))
            blocks = root.xpath(".//a:majorFont | .//a:minorFont", namespaces=NS)
            assert len(blocks) == 2
            for block in blocks:
                for slot in ("latin", "ea", "cs"):
                    node = block.find(f"a:{slot}", NS)
                    assert node is not None and node.get("typeface") == FONT_NAME, (
                        f"{name} 缺少 a:{slot}={FONT_NAME}"
                    )
                for script in ("Hans", "Hant"):
                    script_node = block.xpath(
                        f"./a:font[@script='{script}']", namespaces=NS
                    )[0]
                    assert script_node.get("typeface") == FONT_NAME
                block_text = etree.tostring(block, encoding="unicode")
                for legacy in ("Calibri", "Cambria", "等线", "宋体"):
                    assert legacy not in block_text


@pytest.mark.asyncio
async def test_word_create_theme_defaults_use_harmony(office_dir: Path):
    path = office_dir / "word-theme.docx"
    result = await office._word_create(
        {
            "path": str(path),
            "title": "主题字体测试",
            "blocks": [{"type": "paragraph", "text": "中文正文"}],
        }
    )
    assert result["ok"] is True, result
    _assert_theme_harmony(path, "word/theme/")


@pytest.mark.asyncio
async def test_ppt_create_theme_defaults_use_harmony(office_dir: Path):
    path = office_dir / "ppt-theme.pptx"
    result = await office._ppt_create(
        {
            "path": str(path),
            "title": "主题字体测试",
            "slides": [{"title": "第一页", "bullets": ["中文要点"]}],
        }
    )
    assert result["ok"] is True, result
    _assert_theme_harmony(path, "ppt/theme/")
