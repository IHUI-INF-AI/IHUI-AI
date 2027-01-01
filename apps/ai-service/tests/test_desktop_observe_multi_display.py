"""desktop_observe 多屏同时观察与多图随轮送达(2026-12-25 第二十四批)。

不触网、不真截屏:用假的 agent-control 回执验证 displayIndices/allDisplays 的参数校验、
支持超过 4 块屏(最多 16 块)、部分失败如实标注、多图凭据按序进入同一轮视觉消息。
"""

from __future__ import annotations

import asyncio
import base64

import pytest

from app.services import mcp_server
from app.services import tool_image_delivery as delivery
from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

_PNG_BYTES = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)


def test_desktop_observe_schema_exposes_multi_display_options() -> None:
    tools = {tool.name: tool for tool in mcp_server._TOOLS}
    tool = tools["desktop_observe"]
    props = tool.input_schema["properties"]
    assert mcp_server._DESKTOP_OBSERVE_MAX_DISPLAYS == 16
    assert props["displayIndices"]["type"] == "array"
    assert props["displayIndices"]["minItems"] == 1
    assert props["displayIndices"]["maxItems"] == 16
    assert props["allDisplays"]["type"] == "boolean"
    assert "最多 16 块屏幕" in tool.description
    assert "前台窗口" in props["displayIndex"]["description"]


def test_desktop_observe_display_indices_returns_multiple_screens_and_images(monkeypatch) -> None:
    calls: list[tuple[str, str, dict]] = []

    def make_shot(index: int) -> dict:
        return {
            "ok": True,
            "action": "screenshot_screen",
            "category": "computer",
            "result": {
                "data": {
                    "width": 800 + index * 100,
                    "height": 600,
                    "displayIndex": index,
                    "displaySelection": "explicit",
                    "display": {"index": index, "x": index * 1000, "y": 0, "width": 1000, "height": 600},
                    "displays": [],
                    "origin": {"x": index * 1000, "y": 0},
                    "coordinateSpace": "virtual-desktop-physical-pixels",
                }
            },
            "image": {"content_id": f"img_{index}", "media_type": "image/png", "bytes": 100},
        }

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        if action == "screenshot_screen":
            return make_shot(int(arguments["displayIndex"]))
        return {"ok": True, "result": {"data": {"title": "记事本"}}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    result = asyncio.run(
        mcp_server._tool_desktop_observe({"displayIndices": [1, 0], "maxWidth": 800})
    )
    assert calls[0] == ("computer", "screenshot_screen", {"maxWidth": 800, "displayIndex": 1})
    assert calls[1] == ("computer", "screenshot_screen", {"maxWidth": 800, "displayIndex": 0})
    assert calls[2] == ("computer", "active_window", {})
    assert result["ok"] is True and result["multiDisplay"] is True and result["partial"] is False
    assert result["displayIndices"] == [1, 0]
    assert [s["displayIndex"] for s in result["screens"]] == [1, 0]
    assert [s["width"] for s in result["screens"]] == [900, 800]
    assert [img["content_id"] for img in result["images"]] == ["img_1", "img_0"]
    assert result["image"]["content_id"] == "img_1"
    assert result["activeWindow"]["title"] == "记事本"
    assert "screens 与 images" in result["multiDisplayNote"]
    assert delivery.collect_image_ids([result]) == ["img_1", "img_0"]


def test_desktop_observe_all_displays_supports_five_screens_without_truncation(monkeypatch) -> None:
    displays = [
        {"index": i, "x": i * 1920, "y": 0, "width": 1920, "height": 1080, "primary": i == 0}
        for i in range(5)
    ]
    shot_calls: list[int] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        if action == "screenshot_screen":
            index = int(arguments["displayIndex"])
            shot_calls.append(index)
            return {
                "ok": True,
                "result": {
                    "data": {
                        "width": 1920,
                        "height": 1080,
                        "displayIndex": index,
                        "display": displays[index],
                        "displays": displays,
                        "origin": {"x": index * 1920, "y": 0},
                    }
                },
                "image": {"content_id": f"img_{index}"},
            }
        return {"ok": True, "result": {"data": {"title": "桌面"}}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    result = asyncio.run(
        mcp_server._tool_desktop_observe({"allDisplays": True, "includeWindow": False})
    )
    assert shot_calls == [0, 1, 2, 3, 4]
    assert result["ok"] is True and result["allDisplays"] is True
    assert "displaysTruncated" not in result and result["partial"] is False
    assert len(result["screens"]) == 5
    assert [s["displayIndex"] for s in result["screens"]] == [0, 1, 2, 3, 4]
    assert [img["content_id"] for img in result["images"]] == [
        "img_0",
        "img_1",
        "img_2",
        "img_3",
        "img_4",
    ]


def test_desktop_observe_all_displays_caps_at_sixteen(monkeypatch) -> None:
    displays = [
        {"index": i, "x": i * 1920, "y": 0, "width": 1920, "height": 1080, "primary": i == 0}
        for i in range(17)
    ]
    shot_calls: list[int] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        if action == "screenshot_screen":
            index = int(arguments["displayIndex"])
            shot_calls.append(index)
            return {
                "ok": True,
                "result": {
                    "data": {
                        "width": 1920,
                        "height": 1080,
                        "displayIndex": index,
                        "display": displays[index],
                        "displays": displays,
                        "origin": {"x": index * 1920, "y": 0},
                    }
                },
                "image": {"content_id": f"img_{index}"},
            }
        return {"ok": True, "result": {"data": {"title": "桌面"}}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    result = asyncio.run(
        mcp_server._tool_desktop_observe({"allDisplays": True, "includeWindow": False})
    )
    assert shot_calls == list(range(16))
    assert result["ok"] is True and result["allDisplays"] is True
    assert result["displaysTruncated"] is True and result["partial"] is False
    assert len(result["screens"]) == 16
    assert [s["displayIndex"] for s in result["screens"]] == list(range(16))
    assert len(result["images"]) == 16


def test_desktop_observe_multi_partial_failure_and_invalid_params(monkeypatch) -> None:
    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        if action == "screenshot_screen":
            index = int(arguments["displayIndex"])
            if index == 2:
                return {
                    "ok": False,
                    "error": "displayIndex=2 不存在；可用 0..1",
                    "errorCode": "BAD_PARAMS",
                }
            return {
                "ok": True,
                "result": {
                    "data": {
                        "width": 800,
                        "height": 600,
                        "displayIndex": index,
                        "display": {"index": index},
                        "displays": [{"index": 0}, {"index": 1}],
                        "origin": {"x": 0, "y": 0},
                    }
                },
                "image": {"content_id": f"img_{index}"},
            }
        return {"ok": True, "result": {"data": {"title": "记事本"}}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)

    partial = asyncio.run(mcp_server._tool_desktop_observe({"displayIndices": [0, 2]}))
    assert partial["ok"] is True and partial["partial"] is True
    assert partial["multiDisplay"] is True
    assert [s["ok"] for s in partial["screens"]] == [True, False]
    assert partial["screens"][1]["errorCode"] == "BAD_PARAMS"
    assert "不存在" in partial["screens"][1]["error"]
    assert [img["content_id"] for img in partial["images"]] == ["img_0"]

    failed = asyncio.run(
        mcp_server._tool_desktop_observe({"displayIndices": [2], "includeWindow": False})
    )
    assert failed["ok"] is False and failed["errorCode"] == "BAD_PARAMS"
    assert failed["screens"][0]["ok"] is False
    assert failed["displayIndices"] == [2]

    before = len(calls)
    invalid_args = [
        {"displayIndices": []},
        {"displayIndices": [0, 0]},
        {"displayIndices": list(range(17))},
        {"displayIndices": [True]},
        {"displayIndices": [0], "displayIndex": 1},
        {"displayIndices": [0], "allDisplays": True},
        {"allDisplays": True, "displayIndex": 0},
        {"allDisplays": "yes"},
    ]
    for bad in invalid_args:
        res = asyncio.run(mcp_server._tool_desktop_observe(bad))
        assert res["ok"] is False and res["errorCode"] == "PARAM_INVALID"
    assert len(calls) == before

    async def fake_no_layout(category: str, action: str, arguments: dict) -> dict:
        if action == "screenshot_screen":
            return {
                "ok": True,
                "result": {"data": {"width": 800, "height": 600, "displayIndex": 0}},
                "image": {"content_id": "img_0"},
            }
        return {"ok": True, "result": {"data": {"title": "桌面"}}}

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_no_layout)
    fallback = asyncio.run(
        mcp_server._tool_desktop_observe({"allDisplays": True, "includeWindow": False})
    )
    assert fallback["ok"] is True and fallback["multiDisplay"] is False
    assert "没有返回显示器列表" in fallback["multiDisplayUnavailable"]
    assert "screens" not in fallback


def test_collect_image_ids_supports_multi_image_results_and_keeps_order() -> None:
    delivery.reset_image_stash()
    try:
        prepared, error = delivery.prepare_image_bytes(_PNG_BYTES)
        assert prepared is not None and error is None
        id1 = delivery.stash_image(
            {**prepared, "name": "screen0.png", "path": "computer:screenshot_screen:display0"}
        )
        id2 = delivery.stash_image(
            {**prepared, "name": "screen1.png", "path": "computer:screenshot_screen:display1"}
        )
        meta1 = {"content_id": id1, "media_type": "image/png", "bytes": prepared["bytes"]}
        meta2 = {"content_id": id2, "media_type": "image/png", "bytes": prepared["bytes"]}
        result = {"ok": True, "image": meta1, "images": [meta1, meta2]}

        assert delivery.collect_image_ids([result]) == [id1, id2]
        assert delivery.peek_image_preview(result).startswith("data:image/jpeg;base64,")
        images = delivery.take_images(delivery.collect_image_ids([result]))
        assert len(images) == 2
        assert delivery.peek_image_preview(result) == ""
    finally:
        delivery.reset_image_stash()


@pytest.mark.asyncio
async def test_agent_loop_delivers_multi_display_images_in_one_followup_message() -> None:
    delivery.reset_image_stash()
    try:
        prepared, error = delivery.prepare_image_bytes(_PNG_BYTES)
        assert prepared is not None and error is None
        ids = [
            delivery.stash_image(
                {**prepared, "name": f"screen{i}.png", "path": f"computer:screenshot_screen:display{i}"}
            )
            for i in range(2)
        ]
        metas = [
            {
                "content_id": content_id,
                "media_type": "image/png",
                "bytes": prepared["bytes"],
                "width": prepared["width"],
                "height": prepared["height"],
            }
            for content_id in ids
        ]

        async def executor(arguments: dict) -> dict:
            assert arguments.get("allDisplays") is True
            return {"ok": True, "multiDisplay": True, "image": metas[0], "images": metas}

        captured: list[list[dict]] = []

        async def mock_llm(messages, tools, tool_choice=None):
            captured.append([dict(m) for m in messages])
            if len(captured) == 1:
                return {
                    "content": "我看一下两块屏",
                    "tool_calls": [
                        {
                            "id": "c1",
                            "name": "desktop_observe",
                            "args": {"allDisplays": True},
                        }
                    ],
                }
            return {"content": "两块屏都看到了", "tool_calls": None}

        tool = ToolDefinition(
            name="desktop_observe",
            description="看屏幕",
            parameters={"type": "object", "properties": {}},
            executor=executor,
        )
        loop = AgentLoopV2(
            mock_llm, [tool], max_iterations=3, enable_checkpoint=False, user_role=1
        )
        result = await loop.run(
            [
                {"role": "system", "content": "你是助手"},
                {"role": "user", "content": "看看两块屏"},
            ]
        )
        assert result.success is True
        assert len(captured) == 2
        second = captured[1]
        image_messages = [
            m for m in second if m.get("role") == "user" and isinstance(m.get("content"), list)
        ]
        assert len(image_messages) == 1
        parts = image_messages[0]["content"]
        url_parts = [p for p in parts if p.get("type") == "image_url"]
        text_parts = [p["text"] for p in parts if p.get("type") == "text"]
        assert len(url_parts) == 2
        assert all(p["image_url"]["url"].startswith("data:image/png;base64,") for p in url_parts)
        assert len(text_parts) == 2 and all("<type>image</type>" in t for t in text_parts)
        tool_messages = [m for m in second if m.get("role") == "tool"]
        assert tool_messages and all("base64" not in str(m.get("content")) for m in tool_messages)
    finally:
        delivery.reset_image_stash()