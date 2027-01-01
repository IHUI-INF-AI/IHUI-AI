"""PPTX 新建与编辑路径的 HarmonyOS Sans SC 字体槽回归测试。"""

from __future__ import annotations

import os
import shutil
import uuid
from pathlib import Path

import pytest
from lxml import etree

from app.services import office_skills as office

SERVICE_ROOT = Path(os.environ.get("IHUI_TEST_SERVICE_ROOT") or Path(__file__).resolve().parents[1])
NS = {"a": "http://schemas.openxmlformats.org/drawingml/2006/main"}
FONT_NAME = "HarmonyOS Sans SC"


@pytest.fixture
def office_dir() -> Path:
    base = SERVICE_ROOT / ".tmp" / f"ppt-font-test-{uuid.uuid4().hex}"
    base.mkdir(parents=True, exist_ok=True)
    try:
        yield base
    finally:
        shutil.rmtree(base, ignore_errors=True)


def _assert_all_runs_harmony(pptx_path: Path) -> None:
    from zipfile import ZipFile

    checked = 0
    with ZipFile(pptx_path) as zf:
        parts = [
            name
            for name in zf.namelist()
            if name.startswith(("ppt/slides/slide", "ppt/notesSlides/")) and name.endswith(".xml")
        ]
        assert parts
        for name in parts:
            root = etree.fromstring(zf.read(name))
            for run in root.xpath(".//a:r", namespaces=NS):
                text = "".join(run.xpath("./a:t/text()", namespaces=NS))
                if not text.strip():
                    continue
                checked += 1
                r_pr = run.find("a:rPr", NS)
                assert r_pr is not None, f"{name} run 缺少 rPr: {text}"
                for tag in ("latin", "ea", "cs"):
                    node = r_pr.find(f"a:{tag}", NS)
                    assert node is not None, f"{name} run 缺少 a:{tag}: {text}"
                    assert node.get("typeface") == FONT_NAME, (
                        f"{name} run a:{tag} 字体错误: {node.get('typeface')}"
                    )
    assert checked > 0


@pytest.mark.asyncio
async def test_ppt_create_sets_harmony_on_text_table_and_notes(office_dir: Path):
    path = office_dir / "create.pptx"
    result = await office._ppt_create(
        {
            "path": str(path),
            "title": "字体统一测试",
            "subtitle": "HarmonyOS Sans SC",
            "slides": [
                {
                    "title": "含表格与备注",
                    "bullets": ["中文要点", "English bullet"],
                    "table": {
                        "headers": ["指标", "目标"],
                        "rows": [["报名人数", 60], ["English", "row"]],
                    },
                    "notes": "演讲者备注中文",
                }
            ],
        }
    )
    assert result["ok"] is True, result
    _assert_all_runs_harmony(path)


@pytest.mark.asyncio
async def test_ppt_edit_new_content_sets_harmony_font_slots(office_dir: Path):
    path = office_dir / "edit.pptx"
    created = await office._ppt_create(
        {"path": str(path), "title": "原始封面", "slides": [{"title": "内容页"}]}
    )
    assert created["ok"] is True, created
    edited = await office._ppt_edit(
        {
            "path": str(path),
            "operations": [
                {"op": "add_textbox", "slide": 0, "text": "编辑新增文本框"},
                {"op": "set_notes", "slide": 0, "text": "编辑后备注"},
                {
                    "op": "add_table",
                    "slide": 1,
                    "headers": ["列一", "列二"],
                    "rows": [["值一", "值二"]],
                },
                {
                    "op": "add_slide",
                    "title": "新增页",
                    "bullets": ["新增页要点"],
                    "notes": "新增页备注",
                },
            ],
        }
    )
    assert edited["ok"] is True, edited
    _assert_all_runs_harmony(path)
