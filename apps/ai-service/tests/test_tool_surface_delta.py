# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具面变更公告(ai-service 侧,WP2 配套)单测。

覆盖:纯函数 diff、提醒正文与消息体(developer 角色 + 宿主标记)、会话级追踪器
(首轮不报 / 同变一次 / 变回取消 / 多次合并 / 取走后再变)。零外部依赖、不连库。
"""

from __future__ import annotations

import pytest

from app.services.tool_surface_delta import (
    TOOL_SURFACE_DELTA_CLOSE_TAG,
    TOOL_SURFACE_DELTA_OPEN_TAG,
    ToolSurfaceDeltaTracker,
    build_tool_surface_delta_reminder,
    diff_tool_surface,
    render_tool_surface_delta_body,
)


class TestDiffToolSurface:
    def test_unchanged_returns_none(self) -> None:
        assert diff_tool_surface(["read_file", "grep"], ["read_file", "grep"]) is None

    def test_reorder_only_is_not_a_change(self) -> None:
        assert diff_tool_surface(["read_file", "grep"], ["grep", "read_file"]) is None

    def test_added_and_removed_keep_order(self) -> None:
        assert diff_tool_surface(["a", "b", "c"], ["a", "d", "c", "e"]) == {
            "added": ["d", "e"],
            "removed": ["b"],
        }

    def test_duplicates_deduped(self) -> None:
        assert diff_tool_surface(["a", "a"], ["a", "b", "b"]) == {
            "added": ["b"],
            "removed": [],
        }
        assert diff_tool_surface(["a", "a", "b"], ["a"]) == {
            "added": [],
            "removed": ["b"],
        }

    def test_empty_transitions(self) -> None:
        assert diff_tool_surface([], ["a"]) == {"added": ["a"], "removed": []}
        assert diff_tool_surface(["a"], []) == {"added": [], "removed": ["a"]}


class TestRenderAndMessage:
    def test_empty_delta_renders_empty(self) -> None:
        assert render_tool_surface_delta_body([], []) == ""
        assert build_tool_surface_delta_reminder([], []) is None

    def test_body_names_every_tool(self) -> None:
        body = render_tool_surface_delta_body(["tool_search_new", "lsp_diag"], ["legacy_tool"])
        assert "新增(2 个)：tool_search_new、lsp_diag" in body
        assert "移除(1 个)：legacy_tool" in body
        assert "已移除的工具不可再调用" in body

    def test_added_only_body_has_no_removed_line(self) -> None:
        body = render_tool_surface_delta_body(["x"], [])
        assert "新增(1 个)：x" in body
        assert "移除(" not in body

    def test_message_shape_matches_host_fragment_convention(self) -> None:
        msg = build_tool_surface_delta_reminder(["x"], ["y"])
        assert msg is not None
        assert msg["type"] == "message"
        assert msg["role"] == "developer"
        content = msg["content"]
        assert isinstance(content, list) and len(content) == 1
        block = content[0]
        assert block["type"] == "input_text"
        text = block["text"]
        assert text.startswith(f"{TOOL_SURFACE_DELTA_OPEN_TAG}\n")
        assert text.endswith(f"\n{TOOL_SURFACE_DELTA_CLOSE_TAG}")
        assert "新增(1 个)：x" in text
        assert "移除(1 个)：y" in text


class TestTracker:
    def test_first_observe_only_records_snapshot(self) -> None:
        tracker = ToolSurfaceDeltaTracker()
        tracker.observe(["a", "b"])
        assert tracker.take_reminder() is None

    def test_no_change_no_reminder(self) -> None:
        tracker = ToolSurfaceDeltaTracker()
        tracker.observe(["a", "b"])
        tracker.observe(["a", "b"])
        assert tracker.take_reminder() is None

    def test_change_reported_once(self) -> None:
        tracker = ToolSurfaceDeltaTracker()
        tracker.observe(["a", "b"])
        tracker.observe(["a", "b", "c"])
        first = tracker.take_reminder()
        assert first is not None
        assert "新增(1 个)：c" in first["content"][0]["text"]
        assert tracker.take_reminder() is None
        tracker.observe(["a", "b", "c"])
        assert tracker.take_reminder() is None

    def test_revert_before_take_cancels_pending(self) -> None:
        tracker = ToolSurfaceDeltaTracker()
        tracker.observe(["a"])
        tracker.observe(["a", "b"])
        tracker.observe(["a"])
        assert tracker.take_reminder() is None

    def test_multiple_changes_before_take_merge_against_last_announced(self) -> None:
        tracker = ToolSurfaceDeltaTracker()
        tracker.observe(["a"])
        tracker.observe(["a", "b"])
        tracker.observe(["a", "c"])  # b 还没送出去就被移除:模型从没见过 b
        reminder = tracker.take_reminder()
        assert reminder is not None
        text = reminder["content"][0]["text"]
        assert "新增(1 个)：c" in text
        assert "移除(" not in text
        assert "：b" not in text

    def test_change_after_take_is_relative_to_new_snapshot(self) -> None:
        tracker = ToolSurfaceDeltaTracker()
        tracker.observe(["a"])
        tracker.observe(["a", "b"])
        assert "新增(1 个)：b" in tracker.take_reminder()["content"][0]["text"]
        tracker.observe(["a"])
        reminder = tracker.take_reminder()
        assert reminder is not None
        text = reminder["content"][0]["text"]
        assert "移除(1 个)：b" in text
        assert "新增(" not in text


if __name__ == "__main__":
    raise SystemExit(pytest.main([__file__, "-q"]))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
