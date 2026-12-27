# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""感知总线纯函数测试（不录音、不截图、不调模型）。"""

from __future__ import annotations

from app.services.perception_context import (
    PerceptionItem,
    assemble_perception_context,
    from_ocr_result,
    from_stt_result,
    from_vision_result,
)


def _item(kind: str, content: str, **kwargs: object) -> PerceptionItem:
    return PerceptionItem(kind=kind, source=str(kwargs.pop("source", "test")), content=content, **kwargs)


def test_empty_input_returns_empty_block() -> None:
    block = assemble_perception_context([])
    assert block["text"] == ""
    assert block["kept"] == 0
    assert block["parts"] == []
    assert block["citations"] == []


def test_items_sorted_by_captured_at_and_none_last() -> None:
    items = [
        _item("transcript", "后发生的", captured_at="2026-12-05T10:00:02"),
        _item("transcript", "没有时间"),
        _item("transcript", "先发生的", captured_at="2026-12-05T10:00:01"),
    ]
    block = assemble_perception_context(items)
    assert block["text"].index("先发生的") < block["text"].index("后发生的")
    assert block["text"].index("后发生的") < block["text"].index("没有时间")


def test_confidence_rendered_and_low_confidence_marked() -> None:
    block = assemble_perception_context(
        [
            _item("ocr", "清楚", confidence=0.93),
            _item("ocr", "模糊", confidence=0.42),
        ]
    )
    assert "置信 0.93" in block["text"]
    assert "置信 0.42 低置信" in block["text"]


def test_budget_drops_low_confidence_first() -> None:
    items = [
        _item("ocr", "A" * 20, confidence=0.95),
        _item("ocr", "B" * 20, confidence=0.30),
        _item("ocr", "C" * 20, confidence=0.90),
    ]
    block = assemble_perception_context(items, max_chars=80)
    assert block["kept"] == 2
    assert "BBB" not in block["text"]
    assert any(row["reason"].startswith("预算不足") for row in block["dropped"])


def test_budget_drops_long_text_when_confidence_equal() -> None:
    items = [
        _item("ocr", "short", confidence=0.9),
        _item("ocr", "L" * 80, confidence=0.9),
    ]
    block = assemble_perception_context(items, max_chars=45)
    assert block["kept"] == 1
    assert "short" in block["text"]


def test_max_images_limits_parts() -> None:
    items = [
        _item("image", "图一", asset_id="img_1", meta={"data_uri": "data:image/png;base64,AA"}),
        _item("image", "图二", asset_id="img_2", meta={"data_uri": "data:image/png;base64,BB"}),
    ]
    block = assemble_perception_context(items, max_images=1)
    assert len(block["parts"]) == 1
    assert any(row["reason"] == "图片数超预算" for row in block["dropped"])


def test_parts_use_data_uri_or_asset_reference() -> None:
    block = assemble_perception_context(
        [
            _item("image", "有图", asset_id="img_1", meta={"data_uri": "data:image/png;base64,AA"}),
            _item("screen", "只有资产", asset_id="img_2"),
        ]
    )
    assert any(part["type"] == "image_url" for part in block["parts"])
    assert {"type": "asset", "asset_id": "img_2"} in block["parts"]


def test_citations_only_include_asset_items() -> None:
    block = assemble_perception_context(
        [
            _item("transcript", "有资产", asset_id="aud_1", captured_at="2026-12-05T10:00:00"),
            _item("ocr", "没资产"),
        ]
    )
    assert block["citations"] == [
        {"asset_id": "aud_1", "kind": "transcript", "source": "test", "captured_at": "2026-12-05T10:00:00"}
    ]


def test_from_stt_result_maps_fields_and_rejects_empty() -> None:
    assert from_stt_result({"text": ""}) is None
    item = from_stt_result(
        {"text": "下午三点开会", "confidence": 0.91, "language": "zh", "duration_ms": 1200},
        asset_id="aud_1",
        captured_at="2026-12-05T10:00:00",
    )
    assert item is not None
    assert item.kind == "transcript"
    assert item.confidence == 0.91
    assert item.meta["language"] == "zh"
    assert item.meta["duration_ms"] == 1200


def test_from_vision_result_rejects_failed_and_maps_meta() -> None:
    assert from_vision_result({"ok": False, "message": "bad"}) is None
    item = from_vision_result(
        {"ok": True, "analysis": "一张日程表", "model": "m", "stub": False, "source": "url"},
        asset_id="img_1",
    )
    assert item is not None
    assert item.kind == "image"
    assert item.meta["model"] == "m"
    assert item.meta["image_source"] == "url"


def test_from_ocr_result_joins_lines() -> None:
    item = from_ocr_result({"lines": [{"text": "第一行"}, {"text": "第二行"}]})
    assert item is not None
    assert item.content == "第一行\n第二行"


def test_to_dict_round_trips_contract() -> None:
    item = _item("ocr", "文本", confidence=0.8, asset_id="ocr_1")
    payload = item.to_dict()
    assert payload["kind"] == "ocr"
    assert payload["confidence"] == 0.8
    assert payload["asset_id"] == "ocr_1"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
