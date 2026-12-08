# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""ToolGraph 规则版：构图、前置门、下一步建议、循环检测。"""

from __future__ import annotations

from types import SimpleNamespace

from app.services.tool_dependency_graph import (
    build_tool_graph,
    detect_loop,
)


def _tool(name: str, required: list[str] | None = None, properties: list[str] | None = None):
    return SimpleNamespace(
        name=name,
        input_schema={
            "type": "object",
            "required": required or [],
            "properties": {key: {"type": "string"} for key in (properties or [])},
        },
    )


def test_write_tool_requires_prior_read_of_shared_business_key():
    tools = [
        _tool("get_document", required=["document_id"], properties=["document_id"]),
        _tool("update_document", required=["document_id", "content"]),
    ]
    graph = build_tool_graph(tools)
    assert graph.preconditions_of("update_document") == ("get_document",)


def test_suggest_next_filters_by_available_keys():
    tools = [
        _tool("get_document", required=["document_id"], properties=["document_id"]),
        _tool("update_document", required=["document_id", "content"]),
        _tool("delete_document", required=["document_id"]),
    ]
    graph = build_tool_graph(tools)
    assert set(graph.suggest_next("get_document")) == {"update_document", "delete_document"}
    assert graph.suggest_next("get_document", available_keys={"document_id"}) == (
        "update_document",
        "delete_document",
    )
    assert graph.suggest_next("get_document", available_keys={"other_id"}) == ()


def test_common_keys_never_create_edges():
    tools = [
        _tool("read_file", required=["path"], properties=["path"]),
        _tool("write_file", required=["path", "content"]),
    ]
    graph = build_tool_graph(tools)
    assert graph.preconditions_of("write_file") == ()
    assert graph.edges == ()


def test_empty_tool_list_builds_empty_graph():
    graph = build_tool_graph([])
    assert graph.nodes == {}
    assert graph.edges == ()
    assert graph.preconditions_of("anything") == ()


def test_detect_loop_threshold_and_signature():
    history = [("read_file", '{"path":"a"}'), ("read_file", '{"path":"a"}')]
    assert detect_loop(history).detected is False
    history.append(("read_file", '{"path":"a"}'))
    report = detect_loop(history)
    assert report.detected is True
    assert report.tool == "read_file"
    assert report.count == 3
    assert detect_loop([*history, ("read_file", '{"path":"b"}')]).detected is False
    assert detect_loop([], threshold=3).detected is False
    assert detect_loop(history, threshold=1).detected is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
