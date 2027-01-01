# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from __future__ import annotations

from pathlib import Path

from PIL import Image

from app.services.media_skills import batch_images


def test_batch_images_real_files_and_originals_preserved(tmp_path: Path) -> None:
    input_dir = tmp_path / "in"
    output_dir = tmp_path / "out"
    input_dir.mkdir()
    sizes = [(800, 600), (600, 900), (1024, 768)]
    for index, (width, height) in enumerate(sizes, 1):
        Image.new("RGB", (width, height), (30 * index, 60, 90)).save(input_dir / f"{index}.png")

    result = batch_images(
        input_dir,
        output_dir,
        width=400,
        height=400,
        watermark_text="智汇AI",
        watermark_opacity=0.2,
        max_images=10,
    )

    assert result["ok"] is True
    assert result["processed"] == 3
    assert result["failed"] == 0
    assert len(list(output_dir.glob("*.png"))) == 3
    for path in output_dir.glob("*.png"):
        with Image.open(path) as image:
            assert image.size == (400, 400)
    # 原图必须原样保留，不得被覆盖/删除
    assert sorted(p.name for p in input_dir.glob("*.png")) == ["1.png", "2.png", "3.png"]


def test_add_subtitles_stages_harmony_fonts_for_libass(tmp_path: Path, monkeypatch) -> None:
    from app.services import media_skills

    video = tmp_path / "in.mp4"
    subtitle = tmp_path / "sub.srt"
    output = tmp_path / "out.mp4"
    video.write_bytes(b"fake-video")
    subtitle.write_text("1\n00:00:00,000 --> 00:00:01,000\n你好\n", encoding="utf-8")

    seen: dict[str, object] = {}

    def fake_run_ffmpeg(args, cwd):
        seen["args"] = args
        seen["font_regular"] = (Path(cwd) / "fonts" / "HarmonyOS_Sans_SC.ttf").is_file()
        seen["font_bold"] = (Path(cwd) / "fonts" / "HarmonyOS_Sans_SC_Bold.ttf").is_file()
        return {"returncode": 1, "stderr_tail": "stop-after-filter-check"}

    monkeypatch.setattr(media_skills, "_ffmpeg_bin", lambda: "ffmpeg")
    monkeypatch.setattr(media_skills, "_run_ffmpeg", fake_run_ffmpeg)

    result = media_skills.add_subtitles(video, subtitle, output)

    assert result["ok"] is False
    args = seen["args"]
    assert isinstance(args, list)
    vf = args[args.index("-vf") + 1]
    assert "fontsdir=fonts" in vf
    assert "FontName=HarmonyOS Sans SC" in vf
    assert seen["font_regular"] is True
    assert seen["font_bold"] is True


def test_media_tools_registered_with_handlers() -> None:
    from app.services import mcp_server as mcp

    for name in ("image_batch", "video_edit", "subtitle_add"):
        assert any(tool.name == name for tool in mcp._TOOLS)
        assert name in mcp._TOOL_HANDLERS
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
