# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""失败回执要给下一步(2026-12-05)。

两处缺口都来自真实 trace:
- read_file 打到不存在的路径,旧实现把 open() 的原始异常原样回吐,模型分不清
  「我拼错了」还是「文件真没有」,只能换个猜法再烧一轮;
- file_edit 多处匹配只回「有 N 处」,模型看不见文件,只能盲开 replace_all 或重读。

判据:失败回执里必须带可执行线索(候选路径 / 行号),否则等于把问题退回给模型。
"""

from __future__ import annotations

import asyncio

import pytest

from app.services.mcp_server import (
    _match_line_numbers,
    _tool_file_edit,
    _tool_read_file,
)


@pytest.fixture()
def workspace(tmp_path, monkeypatch):
    (tmp_path / "slugify.py").write_text("def slug(x):\n    return x\n", encoding="utf-8")
    (tmp_path / "a.py").write_text("v = 1\nv = 1\n", encoding="utf-8")
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(tmp_path))
    return tmp_path


def test_read_missing_gives_near_names(workspace) -> None:
    """差一个字母的路径,要把真名还给它。"""
    res = asyncio.run(_tool_read_file({"path": str(workspace / "slugfy.py")}))
    assert res["ok"] is False
    names = [c["path"].replace("\\", "/") for c in res.get("candidates") or []]
    assert any(name.endswith("slugify.py") for name in names), names


def test_ambiguous_edit_gives_lines(workspace) -> None:
    """多处匹配必须报出每一处在哪一行。"""
    res = asyncio.run(
        _tool_file_edit(
            {
                "file_path": str(workspace / "a.py"),
                "old_string": "v = 1",
                "new_string": "v = 2",
            }
        )
    )
    assert res["ok"] is False
    assert res["errorCode"] == "AMBIGUOUS_MATCH"
    assert res["matches"] == [1, 2]


def test_match_line_numbers_caps_and_offsets() -> None:
    assert _match_line_numbers("x\nx\nx\nx\nx\nx\n", "x", limit=3) == [1, 2, 3]
    assert _match_line_numbers("a\nb\nneedle\n", "needle") == [3]
    assert _match_line_numbers("nothing", "zzz") == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
