from __future__ import annotations

import base64
import io

from PIL import Image

from app.tools.media_edit_tools import edit_image_basic


def _png_data_uri(width: int = 4, height: int = 2) -> str:
    img = Image.new("RGB", (width, height), (200, 30, 30))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def _decode_size(data_uri: str) -> tuple[int, int]:
    assert data_uri.startswith("data:image/")
    b64 = data_uri.split(",", 1)[1]
    with Image.open(io.BytesIO(base64.b64decode(b64))) as img:
        return img.size


class TestEditImageBasic:
    async def test_rotate_and_resize_via_operations(self):
        res = await edit_image_basic(
            {
                "imageUrl": _png_data_uri(4, 2),
                "operations": [{"op": "rotate", "degrees": 90}, {"op": "resize", "width": 6}],
            }
        )
        assert res["ok"] is True
        assert res["applied"] == ["rotate:90", "resize:6x12"]
        assert res["width"] == 6 and res["height"] == 12
        assert _decode_size(res["url"]) == (6, 12)

    async def test_instruction_and_grayscale(self):
        res = await edit_image_basic(
            {"imageUrl": _png_data_uri(), "instruction": "旋转90度 灰度", "outputFormat": "jpeg"}
        )
        assert res["ok"] is True
        assert res["url"].startswith("data:image/jpeg;base64,")
        assert _decode_size(res["url"]) == (2, 4)
        assert res["applied"] == ["rotate:90", "grayscale"]

    async def test_crop_and_pad(self):
        res = await edit_image_basic(
            {
                "imageUrl": _png_data_uri(4, 4),
                "operations": [{"op": "crop", "box": [0, 0, 0.5, 0.5]}, {"op": "pad", "size": 1}],
            }
        )
        assert res["ok"] is True
        assert _decode_size(res["url"]) == (4, 4)

    async def test_errors_are_structured(self):
        res = await edit_image_basic({"imageUrl": _png_data_uri(), "instruction": "把背景换成海滩"})
        assert res["ok"] is False and res["errorCode"] == "UNSUPPORTED_INSTRUCTION"
        res = await edit_image_basic({"imageUrl": "http://127.0.0.1/a.png", "instruction": "灰度"})
        assert res["ok"] is False and res["errorCode"] == "IMAGE_LOAD_FAILED"
        res = await edit_image_basic({"imageUrl": _png_data_uri(), "operations": [{"op": "spin"}]})
        assert res["ok"] is False and res["errorCode"] == "EDIT_FAILED"
        res = await edit_image_basic({"operations": [{"op": "grayscale"}]})
        assert res["ok"] is False and res["errorCode"] == "MISSING_IMAGE"