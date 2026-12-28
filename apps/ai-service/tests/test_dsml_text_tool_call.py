# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""DSML 文本工具调用方言的解析回归锁。

2026-12-16 由 via-agent 真打 fc-golden-047 暴露:DeepSeek V3.2 经号池把工具调用
写进正文,形态是 `<｜DSML｜ invoke name="…">`(全角竖线 U+FF5C),旧解析不认领,
调用没执行、正文还把原始标记展示给用户。本测试钉住新方言解析与清理。
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.core.llm_gateway import _parse_text_tool_calls  # noqa: E402

ALLOWED = {"list_files", "read_file", "search_codebase", "run_command"}
M = "\uff5cDSML\uff5c"


def _open(tag: str) -> str:
    return f"<{M} {tag}>"


def _close(tag: str) -> str:
    return f"</{M} {tag}>"


def _parse(content: str, allowed: set[str] = ALLOWED):
    clean, calls = _parse_text_tool_calls(content, allowed)
    names = [c["function"]["name"] for c in calls]
    args = [json.loads(c["function"]["arguments"]) for c in calls]
    return clean, names, args


def test_dsml_wrapped_multiple_calls_are_parsed_and_cleaned() -> None:
    content = (
        "你说得对，我直接开始执行。\n\n"
        + _open("calls")
        + "\n"
        + _open('invoke name="list_files"')
        + "\n"
        + _open('parameter name="path" string="true"')
        + "C:/IHUI-AI/apps"
        + _close("parameter")
        + "\n"
        + _close("invoke")
        + "\n"
        + _open('invoke name="read_file"')
        + "\n"
        + _open('parameter name="path" string="true"')
        + "README.md"
        + _close("parameter")
        + "\n"
        + _close("invoke")
        + "\n"
        + _close("calls")
    )
    clean, names, args = _parse(content)
    assert names == ["list_files", "read_file"]
    assert args == [{"path": "C:/IHUI-AI/apps"}, {"path": "README.md"}]
    assert "你说得对" in clean
    assert M not in clean and "DSML" not in clean


def test_dsml_unwrapped_invoke_and_typed_args() -> None:
    content = (
        _open('invoke name="search_codebase"')
        + _open('parameter name="query" string="true"')
        + "function call"
        + _close("parameter")
        + _open('parameter name="limit" string="false"')
        + "20"
        + _close("parameter")
        + _open('parameter name="case_sensitive" string="false"')
        + "false"
        + _close("parameter")
        + _close("invoke")
    )
    clean, names, args = _parse(content)
    assert names == ["search_codebase"]
    assert args == [{"query": "function call", "limit": 20, "case_sensitive": False}]
    assert clean == ""


def test_dsml_unclosed_wrapper_leaves_no_marker() -> None:
    """正文被截断/模型漏写闭合包裹时,已认领的调用仍解析且不残留开标签。"""
    content = (
        "先看目录。\n"
        + _open("calls")
        + "\n"
        + _open('invoke name="list_files"')
        + "\n"
        + _open('parameter name="path" string="true"')
        + "apps"
        + _close("parameter")
        + "\n"
        + _close("invoke")
    )
    clean, names, args = _parse(content)
    assert names == ["list_files"]
    assert args == [{"path": "apps"}]
    assert "先看目录" in clean
    assert M not in clean and clean.strip() == "先看目录。"


def test_dsml_variant_markers_are_recognized() -> None:
    """双杠 / ASCII 管道变体同样认领(上游网关转码会变形)。"""
    ascii_bar = "< | DSML | "
    content = (
        ascii_bar
        + 'invoke name="read_file">'
        + ascii_bar
        + 'parameter name="path" string="true">a.py</ | DSML | parameter></ | DSML | invoke>'
    )
    _, names, args = _parse(content)
    assert names == ["read_file"]
    assert args == [{"path": "a.py"}]


def test_dsml_unknown_tool_is_ignored_and_keeps_text() -> None:
    content = (
        _open('invoke name="not_a_real_tool"')
        + _open('parameter name="x"')
        + "1"
        + _close("parameter")
        + _close("invoke")
    )
    clean, names, _ = _parse(content)
    assert names == []
    assert "not_a_real_tool" in clean


def test_dsml_plain_text_still_returns_no_calls() -> None:
    clean, names, _ = _parse("这是普通回答，不含任何工具调用。")
    assert names == []
    assert clean == "这是普通回答，不含任何工具调用。"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
