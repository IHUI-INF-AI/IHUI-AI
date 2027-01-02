# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""vision_helper.analyze_image 测试(2026-07-24 立)。

覆盖:
- 本地文件路径(PNG)→ source=local_file
- data URI → source=data_uri
- URL → source=url(download_image mock)
- 文件不存在 → FILE_NOT_FOUND
- 文件 > 10MB → FILE_TOO_LARGE
- 不支持格式(.txt)→ UNSUPPORTED_FORMAT
- 下载失败 → DOWNLOAD_FAILED
- LLM 失败 → LLM_FAILED
- stub 模式 → stub=True
- 辅助函数 is_local_path / is_data_uri / is_url / encode_base64 / read_local_image mime 推断
"""
from __future__ import annotations

import base64
from io import BytesIO
from pathlib import Path
import struct
from unittest.mock import AsyncMock, patch

from app.services.vision_helper import (
    _EXT_TO_MIME,
    _prepare_image_for_vision,
    analyze_image,
    encode_base64,
    is_data_uri,
    is_local_path,
    is_url,
    read_local_image,
)


def _make_png(path: Path, size_bytes: int = 200) -> None:
    png_sig = b"\x89PNG\r\n\x1a\n"
    path.write_bytes(png_sig + b"\x00" * max(0, size_bytes - len(png_sig)))


async def test_analyze_image_local_file(tmp_path):
    """本地 PNG → source=local_file,llm_gateway 收到 data URI 且 base64 可解码回原文件。"""
    img = tmp_path / "test.png"
    _make_png(img, 200)
    with patch("app.services.vision_helper.llm_gateway") as gw_mock:
        gw_mock.complete = AsyncMock(return_value={"content": "a cat", "model": "gpt-4o", "stub": False})
        out = await analyze_image(str(img), prompt="describe")
    assert out["ok"] is True
    assert out["source"] == "local_file"
    assert out["analysis"] == "a cat"
    messages = gw_mock.complete.call_args.args[0]
    img_url = messages[0]["content"][1]["image_url"]["url"]
    assert img_url.startswith("data:image/png;base64,")
    assert base64.b64decode(img_url.split(",", 1)[1]) == img.read_bytes()


async def test_analyze_image_data_uri():
    """data URI → source=data_uri,直接透传给 LLM。"""
    data_uri = "data:image/png;base64,iVBORw0KGgo="
    with patch("app.services.vision_helper.llm_gateway") as gw_mock:
        gw_mock.complete = AsyncMock(return_value={"content": "x", "model": "m"})
        out = await analyze_image(data_uri, prompt="t")
    assert out["ok"] is True
    assert out["source"] == "data_uri"
    img_url = gw_mock.complete.call_args.args[0][0]["content"][1]["image_url"]["url"]
    assert img_url == data_uri


async def test_analyze_image_url():
    """URL → source=url,通过 download_image 下载并转 data URI。"""
    fake_bytes = b"\x89PNG\r\n\x1a\nfake"
    with patch("app.services.vision_helper.download_image", new=AsyncMock(return_value=(fake_bytes, "image/png"))), \
         patch("app.services.vision_helper.llm_gateway") as gw_mock:
        gw_mock.complete = AsyncMock(return_value={"content": "remote pic", "model": "m"})
        out = await analyze_image("https://example.com/a.png", prompt="t")
    assert out["ok"] is True
    assert out["source"] == "url"
    img_url = gw_mock.complete.call_args.args[0][0]["content"][1]["image_url"]["url"]
    assert img_url.startswith("data:image/png;base64,")
    assert base64.b64decode(img_url.split(",", 1)[1]) == fake_bytes


async def test_analyze_image_file_not_found(tmp_path):
    """本地文件不存在 → FILE_NOT_FOUND。"""
    missing = tmp_path / "nope.png"
    out = await analyze_image(str(missing), prompt="t")
    assert out["ok"] is False
    assert out["errorCode"] == "FILE_NOT_FOUND"


async def test_analyze_image_too_large(tmp_path):
    """文件 > 10MB → FILE_TOO_LARGE。"""
    img = tmp_path / "big.png"
    img.write_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00" * (11 * 1024 * 1024))
    out = await analyze_image(str(img), prompt="t")
    assert out["ok"] is False
    assert out["errorCode"] == "FILE_TOO_LARGE"


async def test_analyze_image_unsupported_format(tmp_path):
    """不支持格式(.txt)→ UNSUPPORTED_FORMAT。"""
    img = tmp_path / "note.txt"
    img.write_bytes(b"hello")
    out = await analyze_image(str(img), prompt="t")
    assert out["ok"] is False
    assert out["errorCode"] == "UNSUPPORTED_FORMAT"


async def test_analyze_image_download_failed():
    """download_image 抛异常 → DOWNLOAD_FAILED。"""
    with patch("app.services.vision_helper.download_image", new=AsyncMock(side_effect=httpx_error())):
        out = await analyze_image("https://example.com/broken.png", prompt="t")
    assert out["ok"] is False
    assert out["errorCode"] == "DOWNLOAD_FAILED"


async def test_analyze_image_llm_failed(tmp_path):
    """LLM 返回 error → LLM_FAILED。"""
    img = tmp_path / "a.png"
    _make_png(img, 100)
    with patch("app.services.vision_helper.llm_gateway") as gw_mock:
        gw_mock.complete = AsyncMock(return_value={
            "content": "", "model": "m", "error": True,
            "error_message": "rate limited", "errorCode": "LLM_ERROR",
        })
        out = await analyze_image(str(img), prompt="t")
    assert out["ok"] is False
    assert out["errorCode"] == "LLM_FAILED"
    assert "rate limited" in out["message"]


async def test_analyze_image_stub_mode(tmp_path):
    """LLM 返回 stub=True → result.stub 透传,ok=True。"""
    img = tmp_path / "a.png"
    _make_png(img, 100)
    with patch("app.services.vision_helper.llm_gateway") as gw_mock:
        gw_mock.complete = AsyncMock(return_value={
            "content": "[stub] simulated", "model": "m", "stub": True,
        })
        out = await analyze_image(str(img), prompt="t")
    assert out["ok"] is True
    assert out["stub"] is True
    assert out["analysis"] == "[stub] simulated"


def test_helpers_source_detection():
    """辅助函数正确识别 3 种来源。"""
    assert is_data_uri("data:image/png;base64,xxx")
    assert not is_data_uri("https://e.com/a.png")
    assert is_url("https://e.com/a.png")
    assert is_url("http://e.com/a.png")
    assert not is_url("data:image/png;base64,xxx")
    assert is_local_path("/tmp/a.png")
    assert is_local_path("C:\\Users\\a.png")
    assert is_local_path("D:/pics/a.png")
    assert not is_local_path("https://e.com/a.png")
    assert not is_local_path("data:image/png;base64,xxx")
    assert not is_local_path("")


def test_encode_base64_and_read_local_mime(tmp_path):
    """encode_base64 返回 data URI;read_local_image 按后缀推断 MIME。"""
    png = tmp_path / "p.png"
    _make_png(png, 50)
    data, mime = read_local_image(str(png))
    assert mime == "image/png"
    uri = encode_base64(data, mime)
    assert uri.startswith("data:image/png;base64,")
    # jpg/jpeg mime 推断
    jpg = tmp_path / "photo.jpg"
    jpg.write_bytes(b"\xff\xd8\xff\xe0")
    assert read_local_image(str(jpg))[1] == "image/jpeg"
    jpeg = tmp_path / "p.jpeg"
    jpeg.write_bytes(b"\xff\xd8\xff\xe0")
    assert read_local_image(str(jpeg))[1] == "image/jpeg"


def test_extended_image_formats_are_converted_for_vision(tmp_path):
    """扩展图片档经真实解码统一转 PNG，确保登记的支持档不是空头承诺。"""
    from PIL import Image

    im = Image.new("RGB", (8, 8), (200, 30, 30))
    samples: list[tuple[str, str, bytes]] = []

    for ext, fmt in (("tif", "TIFF"), ("ico", "ICO"), ("jp2", "JPEG2000")):
        buf = BytesIO()
        im.save(buf, format=fmt)
        samples.append((ext, _EXT_TO_MIME[f".{ext}"], buf.getvalue()))

    buf = BytesIO()
    im.save(buf, format="JPEG2000", no_jp2=True)
    samples.append(("j2k", _EXT_TO_MIME[".j2k"], buf.getvalue()))

    # 最小合法 PSD（8x8 RGB raw）：Pillow 单帧无 seek 序列，验证不再被 seek(0) 误伤。
    header = b"8BPS" + struct.pack(">H", 1) + b"\0" * 6 + struct.pack(">HIIHH", 3, 8, 8, 8, 3)
    raw = bytes([200, 30, 30]) * 64
    psd = header + struct.pack(">I", 0) * 3 + struct.pack(">H", 0) + raw
    samples.append(("psd", _EXT_TO_MIME[".psd"], psd))

    for ext, mime, data in samples:
        path = tmp_path / f"sample.{ext}"
        path.write_bytes(data)
        out, out_mime = read_local_image(str(path))
        assert out_mime == "image/png", ext
        assert Image.open(BytesIO(out)).format == "PNG", ext

    assert all(ext not in _EXT_TO_MIME for ext in (".psb", ".exr", ".jpm"))


def test_optional_heif_jxl_avif_decoders_convert_for_vision(tmp_path):
    """HEIC/HEIF/AVIF/JXL 走已安装解码器转 PNG；解码器缺失环境显式跳过。"""
    import pytest
    from PIL import Image

    pytest.importorskip("pillow_heif")
    pytest.importorskip("pillow_jxl")

    im = Image.new("RGB", (8, 8), (30, 120, 200))
    cases = [("heic", "HEIF"), ("heif", "HEIF"), ("avif", "AVIF"), ("jxl", "JXL")]
    for ext, fmt in cases:
        buf = BytesIO()
        try:
            im.save(buf, format=fmt)
        except Exception as exc:  # pragma: no cover - 编码器缺特性时跳过
            pytest.skip(f"{fmt} 编码不可用: {exc}")
        path = tmp_path / f"sample.{ext}"
        path.write_bytes(buf.getvalue())
        out, out_mime = read_local_image(str(path))
        assert out_mime == "image/png", ext
        assert Image.open(BytesIO(out)).format == "PNG", ext


def httpx_error():
    """构造一个用于 download_image side_effect 的异常。"""
    import httpx
    return httpx.ConnectError("connection refused")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
