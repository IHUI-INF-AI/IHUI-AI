# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

r"""工具入参扫描的“文件内容类”豁免(2026-12-04)。

病例:agnes 改 calc.py 的补丁完全正确,却被 `;\s*\S` 判成 command_injection
直接 block(`dangerous tool args blocked`),workdir 与 fixture 逐字节相同。
根因是 shell 命令黑名单被无差别套到 file_edit/write_file 的**文件内容**上。

本测试钉住豁免边界:文件写入类只关命令注入并放宽长度;命令类与未知工具
保持全扫;路径穿越对文件写入类仍然生效(豁免不是把整个扫描关掉)。
"""

from __future__ import annotations

from app.services.tool_input_scanner import (
    CONTENT_TOOL_MAX_ARG_LEN,
    scan_tool_args,
)


def _kinds(result) -> set[str]:  # noqa: ANN001
    return {f.kind for f in result.findings}


def test_file_edit_content_with_semicolon_not_blocked():
    """Python 代码里的分号不是命令注入(实测病例)。"""
    args = {
        "file_path": "calc.py",
        "old_string": "def divide(a, b):\n    return a / b",
        "new_string": (
            'def divide(a, b):\n    """两数相除;除数为 0 时安全返回 0.0。"""\n'
            "    if b == 0:\n        return 0.0\n    return a / b"
        ),
    }
    result = scan_tool_args(args, tool_name="file_edit")
    assert not result.dangerous, _kinds(result)


def test_write_file_content_with_shell_like_text_not_blocked():
    """写进文件的是内容,不是被执行命令:内容里的 rm -rf 不按注入拦。"""
    result = scan_tool_args(
        {"path": "notes.md", "content": "示例: rm -rf /tmp/x; echo done && exit 0"},
        tool_name="write_file",
    )
    assert not result.dangerous, _kinds(result)


def test_command_tools_still_block_injection():
    for name in ("run_command", "bash", "shell", "exec"):
        result = scan_tool_args({"command": "rm -rf ./dist"}, tool_name=name)
        assert result.dangerous, name
        assert "command_injection" in _kinds(result), name


def test_unknown_tool_still_blocks_injection():
    """未知工具不为豁免开口子(fail-closed)。"""
    result = scan_tool_args({"command": "rm -rf ./dist"}, tool_name="echo_tool")
    assert result.dangerous
    assert "command_injection" in _kinds(result)


def test_file_edit_path_traversal_still_blocked():
    """豁免只关命令注入;路径穿越对文件写入类仍然生效。"""
    result = scan_tool_args(
        {"file_path": "../../etc/passwd", "old_string": "a", "new_string": "b"},
        tool_name="file_edit",
    )
    assert result.dangerous
    assert "path_traversal" in _kinds(result)


def test_content_tools_get_content_level_length_cap():
    big = "x" * 2500
    content = scan_tool_args({"path": "big.py", "content": big}, tool_name="write_file")
    assert not content.dangerous, "文件内容不应受 2000 字符命令上限约束"
    assert CONTENT_TOOL_MAX_ARG_LEN > 2500

    command = scan_tool_args({"command": big}, tool_name="run_command")
    assert command.dangerous
    assert "arg_too_long" in _kinds(command)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
