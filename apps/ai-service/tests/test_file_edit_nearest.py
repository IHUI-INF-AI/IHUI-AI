# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""file_edit 0 命中时的最近邻提示(2026-12-04)。

病灶:old_string 逐字匹配不到时只回一句"未找到要替换的字符串"。模型拿不到
"我记错了什么",只能把同样的 old_string 再发一次 ⇒ 相同工具签名连发 ⇒ doom loop。
本地 7b 实测就死在这里;锁具体写工具的实验已证伪(弱模型给不出精确 old_string),
出路是失败时把实际原文还给模型。
"""

from __future__ import annotations

import asyncio

import pytest

from app.services.mcp_server import _tool_file_edit


@pytest.fixture()
def workspace(tmp_path, monkeypatch):
    (tmp_path / "calc.py").write_text(
        "def add(a, b):\n    return a + b\n\n"
        "def multiply(a, b):\n    return a * b\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(tmp_path))
    return tmp_path


def _edit(workspace, **kwargs):
    return asyncio.run(_tool_file_edit({"file_path": "calc.py", **kwargs}))


def test_not_found_returns_nearest_line(workspace):
    # 只差一个字符:模型记成 a * b,实际是 a * b(多空格) 之类的近似
    res = _edit(
        workspace,
        old_string="def multiply(a, b):\n    return a  *  b",
        new_string="def multiply(a, b):\n    return a * b",
    )
    assert res["ok"] is False
    assert res["errorCode"] == "NOT_FOUND"
    assert res["nearest"], "0 命中必须给出最近邻候选,不能只回一句没找到"
    assert any(c["line"] == 4 for c in res["nearest"])
    assert "multiply" in res["nearest"][0]["text"]
    assert "最接近的实际内容" in res["error"]


def test_not_found_on_empty_file_still_actionable(workspace):
    (workspace / "empty.py").write_text("", encoding="utf-8")
    res = asyncio.run(
        _tool_file_edit(
            {
                "file_path": "empty.py",
                "old_string": "def nope():",
                "new_string": "def yes():",
            }
        )
    )
    assert res["errorCode"] == "NOT_FOUND"
    assert res["nearest"] == []
    assert "read_file" in res["error"]


def test_exact_match_still_works(workspace):
    res = _edit(
        workspace,
        old_string="    return a + b",
        new_string="    return (a + b) % 10**9",
    )
    assert res["ok"] is True
    text = (workspace / "calc.py").read_text(encoding="utf-8")
    assert "% 10**9" in text


def test_multiline_miss_shows_block(workspace):
    res = _edit(
        workspace,
        old_string="def multiply(a, b):\n    return a * c",
        new_string="def multiply(a, b):\n    return a * b",
    )
    assert res["errorCode"] == "NOT_FOUND"
    assert res["nearest"]
    # 多行块:候选文本要带出下一行,模型才看得到整块该长什么样
    assert "\n" in res["nearest"][0]["text"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
