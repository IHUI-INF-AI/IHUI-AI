# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""文本工具调用:Trae/Qoder 的 XML 方言解析。

病灶:号池网关(8813)的 qoder/* 通道不回 OpenAI 的 tool_calls,而是把调用写成
一串尖括号标签(function=NAME / parameter=K / VALUE),bench 里因此被记成
"零工具调用"。解析层要能把这种方言读成真调用,并顺手做三件事:
工具名别名(Bash/Glob/Read...)、参数名方言(file_path -> path)、
Glob 的 pattern 补成 search_codebase 认得 query。

尖括号在下面用 LT 拼接,不在源码里写连续的闭合形态。
"""

from __future__ import annotations

import pytest

from app.core.llm_gateway import _parse_text_tool_payload_text

LT = "<"
_CLOSE_PARAM = f"{LT}/parameter>"
_CLOSE_FN = f"{LT}/function>"


def _xml(fn: str, **params: object) -> str:
    parts = [f"{LT}function={fn}>"]
    for key, value in params.items():
        parts.append(f"{LT}parameter={key}>{value}{_CLOSE_PARAM}")
    parts.append(_CLOSE_FN)
    return "".join(parts)


def test_plain_xml_call() -> None:
    """最朴素的形态必须直读:工具名在 allowed 里就产出调用。"""
    calls = _parse_text_tool_payload_text(_xml("list_files", path="D:/x"), {"list_files"})
    assert calls == [("list_files", {"path": "D:/x"})]


def test_claude_alias_and_glob_query() -> None:
    """Glob 是 Claude Code 的名字;pattern 要补成 search_codebase 的 query。"""
    calls = _parse_text_tool_payload_text(
        _xml("Glob", pattern="**/test_all.py"), {"search_codebase"}
    )
    assert calls == [
        (
            "search_codebase",
            {"pattern": "**/test_all.py", "query": "test_all.py"},
        )
    ]


def test_claude_alias_read_file_path_normalized() -> None:
    """Read 用 file_path,我们的 read_file 收 path,别名层必须归一。"""
    calls = _parse_text_tool_payload_text(
        _xml("Read", file_path="apps/a.py"), {"read_file"}
    )
    assert calls == [("read_file", {"path": "apps/a.py"})]


def test_claude_alias_edit_keeps_file_path() -> None:
    """Edit 映射到 file_edit;后者本就收 file_path,不应被挪走。"""
    calls = _parse_text_tool_payload_text(
        _xml("Edit", file_path="a.py", old_string="x", new_string="y"),
        {"file_edit"},
    )
    assert calls == [
        (
            "file_edit",
            {"file_path": "a.py", "old_string": "x", "new_string": "y"},
        )
    ]


def test_unknown_tool_dropped() -> None:
    """白名单外一律不认 —— 别名不得成为越权通道。"""
    assert _parse_text_tool_payload_text(_xml("RmRf", path="/"), {"read_file"}) == []


def test_scalar_types_coerced() -> None:
    """布尔与整数要还原类型,否则下游 schema 校验会挡。"""
    calls = _parse_text_tool_payload_text(
        _xml("read_file", path="a.py", offset="5", flag="true"), {"read_file"}
    )
    assert calls == [("read_file", {"path": "a.py", "offset": 5, "flag": True})]


@pytest.mark.parametrize("tool", ["Bash", "Shell"])
def test_shell_aliases(tool: str) -> None:
    """Bash/Shell 都是 run_command,别让 qoder 的 shell 调用掉在地上。"""
    calls = _parse_text_tool_payload_text(_xml(tool, command="ls"), {"run_command"})
    assert calls == [("run_command", {"command": "ls"})]


def test_packed_arguments_unfolded() -> None:
    """上游把真参数包进 arguments 一层,必须展开 —— 否则 read_file 拿空 path。"""
    payload = _xml(
        "read_file", arguments='{"path": "a.py", "offset": 1}', name="read_file"
    )
    calls = _parse_text_tool_payload_text(payload, {"read_file"})
    assert calls == [("read_file", {"path": "a.py", "offset": 1})]


def test_single_arguments_key_unfolded() -> None:
    payload = _xml("list_files", arguments='{"path": "."}')
    assert _parse_text_tool_payload_text(payload, {"list_files"}) == [
        ("list_files", {"path": "."})
    ]

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
