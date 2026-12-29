# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具参数契约的三处宽容化(2026-12-04)。

评测实态暴露的三处"模型面不友好"都在工具自身,不是模型能力:
1. read_file 传 offset=0(首行口径之争)被判参数错误,整轮读文件机会作废;
2. list_files 传 path=""/空白被报"路径为空",模型据此放弃探索;
3. 相对路径在所有根下都不存在时,报"不在工作区白名单内"——把"文件不存在"
   说成"不可访问",模型于是停止寻找同名文件。

本测试钉住:三处都给出可继续行动的语义,同时**不放松安全边界**(越界仍拒)。
"""

from __future__ import annotations

import asyncio

import pytest

from app.services.mcp_server import (
    _tool_list_files,
    _tool_read_file,
    _validate_path_in_workspace,
)


@pytest.fixture()
def workspace(tmp_path, monkeypatch):
    (tmp_path / "calc.py").write_text(
        '"""demo"""\n\nfrom helpers import scale\n', encoding="utf-8"
    )
    (tmp_path / "helpers.py").write_text(
        "def scale_by(values, factor):\n    return [v * factor for v in values]\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(tmp_path))
    return tmp_path


def test_read_file_offset_zero_reads_first_line(workspace):
    res = asyncio.run(
        _tool_read_file({"path": "calc.py", "offset": 0, "limit": 10})
    )
    assert res["ok"] is True
    assert "scale" in res["content"]


def test_read_file_limit_over_max_is_clamped(workspace):
    res = asyncio.run(
        _tool_read_file({"path": "calc.py", "offset": 1, "limit": 10_000_000})
    )
    assert res["ok"] is True


def test_read_file_negative_offset_still_rejected(workspace):
    res = asyncio.run(
        _tool_read_file({"path": "calc.py", "offset": -5, "limit": 10})
    )
    assert res["ok"] is False
    assert res["errorCode"] == "INVALID_ARGUMENT"


def test_list_files_empty_path_falls_back_to_root(workspace):
    res = asyncio.run(_tool_list_files({"path": ""}))
    assert res["ok"] is True
    names = {entry["name"] for entry in res["entries"]}
    assert {"calc.py", "helpers.py"} <= names


def test_list_files_blank_path_falls_back_to_root(workspace):
    res = asyncio.run(_tool_list_files({"path": "   "}))
    assert res["ok"] is True


def test_relative_missing_path_says_not_found(workspace):
    ok, info = _validate_path_in_workspace("src/utils.py")
    assert not ok
    assert "文件不存在" in info
    assert "list_files" in info


def test_absolute_path_outside_roots_still_rejected(workspace):
    outside = workspace.parent / "outside.txt"
    ok, info = _validate_path_in_workspace(str(outside))
    assert not ok
    assert "不在工作区白名单内" in info


def test_relative_escape_still_rejected(workspace):
    ok, _info = _validate_path_in_workspace("../../etc/passwd")
    assert not ok
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
