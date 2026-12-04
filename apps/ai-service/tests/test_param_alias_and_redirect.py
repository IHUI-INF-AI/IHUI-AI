# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""入参名宽容 + 无害重定向不拦(2026-12-05)。

两个真病灶,都来自 qoder 通道的实跑 trace:
① file_edit 的 schema 必填是 file_path,而 Trae/Qoder 习惯发 path —— 旧实现
  只读 file_path,于是正确的编辑补丁被判「路径为空」直接丢掉(3 次调用 3 次
  错误,那一题 3 轮就 error 收场);read_file/write_file 的反向别名同理。
② 黑名单里的 `>\\s*` 把 `2>/dev/null` 当成命令注入,只读的 find 被 scan_blocked,
  模型那一轮白费、转去猜路径。

这里钉住两面:别名要收,写真实文件的重定向仍要拦。
"""

from __future__ import annotations

import asyncio
import re

import pytest

from app.services.mcp_server import _tool_file_edit, _tool_read_file
from app.services.sandbox import _DANGEROUS_PATTERNS


def _blocked(command: str) -> bool:
    return any(re.search(pattern, command) for pattern in _DANGEROUS_PATTERNS)


@pytest.fixture()
def workspace(tmp_path, monkeypatch):
    (tmp_path / "calc.py").write_text("a = 1\n", encoding="utf-8")
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(tmp_path))
    return tmp_path


def test_file_edit_accepts_path_alias(workspace) -> None:
    """发 path 不发 file_path,编辑必须照做。"""
    res = asyncio.run(
        _tool_file_edit({"path": "calc.py", "old_string": "a = 1", "new_string": "a = 2"})
    )
    assert res["ok"] is True
    assert (workspace / "calc.py").read_text(encoding="utf-8") == "a = 2\n"


def test_read_file_accepts_file_path_alias(workspace) -> None:
    """发 file_path 不发 path,读文件必须照做。"""
    res = asyncio.run(_tool_read_file({"file_path": "calc.py"}))
    assert res["ok"] is True
    assert "a = 1" in res["content"]


def test_dev_null_redirect_not_blocked() -> None:
    """丢弃 stderr 是只读探查的常态,不该判成注入。"""
    assert not _blocked("find . -name text_utils.py -not -path '*/n/*' 2>/dev/null")


def test_fd_merge_redirect_not_blocked() -> None:
    assert not _blocked("grep -r slug . 2>&1")


def test_write_to_real_file_still_blocked() -> None:
    """放行的是丢输出,不是放行写盘。"""
    assert _blocked("echo pwn > /etc/passwd")
    assert _blocked("printf x >> ~/.bashrc")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
