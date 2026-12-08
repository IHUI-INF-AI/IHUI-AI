# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""感知总线工具桥的判据面（2026-12-05）。

覆盖三件事：
1. 工具回包 → 感知项的映射纪律（显式字段优先、失败回包不造项）；
2. 多源装配的排序与预算裁剪；
3. 注入闸：少于两项不注入、注入只追加一条 user 消息。
"""

from types import SimpleNamespace

from app.services.perception_context import (
    assemble_perception_context,
    collect_tool_perceptions,
    from_tool_payload,
    inject_perception_context,
    perception_item_from_dict,
    render_tool_perception_block,
)


def _vision(text: str, **extra: object) -> dict:
    return {"tool": "vision_analyze", "ok": True, "analysis": text, "model": "m", **extra}


def _ocr(text: str, **extra: object) -> dict:
    return {"text": text, "confidence": 0.9, **extra}


def test_item_roundtrip_from_dict() -> None:
    raw = {
        "kind": "image",
        "source": "screen",
        "content": "窗台上有一只猫",
        "confidence": 0.82,
        "captured_at": "2026-12-05T10:00:00Z",
        "asset_id": "asset-1",
        "meta": {"model": "m"},
    }
    item = perception_item_from_dict(raw)
    assert item is not None
    assert item.kind == "image"
    assert item.confidence == 0.82
    assert item.asset_id == "asset-1"
    assert item.to_dict() == raw


def test_item_from_dict_rejects_bad_shapes() -> None:
    assert perception_item_from_dict(None) is None
    assert perception_item_from_dict({}) is None
    assert perception_item_from_dict({"kind": "image"}) is None
    assert perception_item_from_dict({"kind": "image", "content": "   "}) is None
    assert perception_item_from_dict({"content": "x"}) is None


def test_explicit_perception_wins_even_on_error_payload() -> None:
    item = from_tool_payload(
        {
            "ok": False,
            "error": "x",
            "perception": {"kind": "ocr", "source": "s", "content": "回放"},
        },
        "vision_analyze",
    )
    assert item is not None
    assert item.content == "回放"


def test_vision_payload_inferred_with_asset() -> None:
    item = from_tool_payload(
        _vision("图里是一张发票", file_path="/tmp/a.png"), "vision_analyze"
    )
    assert item is not None
    assert item.kind == "image"
    assert item.asset_id == "/tmp/a.png"
    assert item.content == "图里是一张发票"


def test_failed_payload_is_not_perception() -> None:
    assert from_tool_payload({"ok": False, "error": "boom"}, "vision_analyze") is None
    assert from_tool_payload({"error": "boom"}, "ocr") is None


def test_non_perception_tool_returns_none() -> None:
    assert from_tool_payload({"ok": True, "analysis": "x"}, "write_file") is None
    assert from_tool_payload("plain", "vision_analyze") is None
    assert from_tool_payload(None, "vision_analyze") is None


def test_render_block_has_label_and_content() -> None:
    text = render_tool_perception_block(_vision("一只猫"), "vision_analyze")
    assert text is not None
    assert "[截图 vision_analyze" in text
    assert "一只猫" in text


def test_render_block_none_for_empty_text() -> None:
    assert render_tool_perception_block({"ok": True, "analysis": "  "}, "vision_analyze") is None


def test_collect_skips_error_results_and_supports_dicts() -> None:
    results = [
        SimpleNamespace(name="vision_analyze", result=_vision("a"), error=None),
        SimpleNamespace(name="vision_analyze", result=_vision("b"), error="boom"),
        {"name": "ocr", "result": _ocr("票据 123")},
        SimpleNamespace(name="run_command", result={"ok": True, "stdout": "x"}, error=None),
    ]
    items = collect_tool_perceptions(results)
    assert [i.kind for i in items] == ["image", "ocr"]
    assert items[1].content == "票据 123"


def test_collect_sorts_by_capture_time() -> None:
    later = {"name": "ocr", "result": {"text": "后发生的", "captured_at": "2026-12-05T02:00:00Z"}}
    earlier = {
        "name": "vision_analyze",
        "result": _vision("先发生的", captured_at="2026-12-05T01:00:00Z"),
    }
    block = assemble_perception_context(collect_tool_perceptions([later, earlier]))
    assert block["text"].index("先发生的") < block["text"].index("后发生的")


def test_assemble_budget_drops_long_low_confidence() -> None:
    items = collect_tool_perceptions(
        [
            {"name": "vision_analyze", "result": _vision("低" * 200, confidence=0.2)},
            {"name": "ocr", "result": {"text": "高置信短文本", "confidence": 0.99}},
        ]
    )
    block = assemble_perception_context(items, max_chars=60)
    assert block["kept"] == 1
    assert block["dropped"]
    assert "高置信短文本" in block["text"]


def test_inject_requires_at_least_two_items() -> None:
    messages: list[dict] = []
    single = [SimpleNamespace(name="vision_analyze", result=_vision("only"), error=None)]
    assert inject_perception_context(single, messages) is False
    assert messages == []

    pair = [
        SimpleNamespace(name="vision_analyze", result=_vision("截图内容"), error=None),
        SimpleNamespace(name="ocr", result=_ocr("票据内容"), error=None),
    ]
    assert inject_perception_context(pair, messages) is True
    assert len(messages) == 1
    assert messages[0]["role"] == "user"
    assert "截图内容" in messages[0]["content"]
    assert "票据内容" in messages[0]["content"]


def test_inject_all_failed_results_is_noop() -> None:
    messages: list[dict] = []
    failed = [
        SimpleNamespace(name="vision_analyze", result=None, error="boom"),
        SimpleNamespace(name="ocr", result={"error": "x"}, error=None),
    ]
    assert inject_perception_context(failed, messages) is False
    assert messages == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
