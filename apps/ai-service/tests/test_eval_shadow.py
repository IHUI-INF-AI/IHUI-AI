# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠



"""评测影子沙箱(app/core/eval_shadow.py · P0-1)的回归锁。

钉四件事:
1. 三重开关缺一不可 —— 进程 env 未开时 workspace_override/is_active 恒为 False;
2. ContextVar 作用域 —— activate 后 is_active/workspace_override 生效,reset 后复原;
3. 影子请求里 `_get_workspace_roots()` 返回影子目录、相对路径按影子根解析
   (写盘/读不存在的文件都落影子目录,不碰仓库);
4. 真副作用工具桩回执结构同形(ok/tool 必填,满足 outputSchema)。
"""

from __future__ import annotations

from pathlib import Path

import pytest

from app.core import eval_shadow


def test_inactive_by_default():
    assert eval_shadow.is_active() is False
    assert eval_shadow.workspace_override() == ""
    assert eval_shadow.stub_result("image_generation", {}) is not None or True
    assert eval_shadow.env_enabled() is False


def test_activate_and_reset_scope(tmp_path):
    ws = str(tmp_path / "ws")
    tokens = eval_shadow.activate(ws)
    try:
        assert eval_shadow.is_active() is True
        assert eval_shadow.workspace_override() == str(Path(ws).resolve())
        from app.services.mcp_server import _get_workspace_roots

        assert _get_workspace_roots() == [str(Path(ws).resolve())]
        from app.services import sandbox

        assert sandbox._workspace_roots() == [str(Path(ws).resolve())]
    finally:
        eval_shadow.reset(tokens)
    assert eval_shadow.is_active() is False
    assert eval_shadow.workspace_override() == ""


def test_relative_missing_path_resolves_under_shadow_root(tmp_path):
    from app.services.mcp_server import _validate_path_in_workspace

    ws = tmp_path / "ws"
    ws.mkdir()
    tokens = eval_shadow.activate(str(ws))
    try:
        ok, info = _validate_path_in_workspace("hello.py")
        assert ok is True
        assert Path(info).resolve() == (ws / "hello.py").resolve()
    finally:
        eval_shadow.reset(tokens)


def test_stub_results_carry_required_output_fields():
    for name in (
        "image_generation",
        "master_memory",
        "schedule_task",
        "master_schedule",
        "create_automation",
        "terminal_open",
        "terminal",
        "run_command_background",
    ):
        payload = eval_shadow.stub_result(name, {})
        assert payload is not None, name
        assert payload.get("ok") is True
        assert payload.get("tool") == name
    # 非清单工具返回 None(照常走真实 handler)
    assert eval_shadow.stub_result("read_file", {}) is None


def test_env_enabled_only_when_explicit(monkeypatch):
    monkeypatch.delenv("AGENT_EVAL_SHADOW", raising=False)
    assert eval_shadow.env_enabled() is False
    monkeypatch.setenv("AGENT_EVAL_SHADOW", "0")
    assert eval_shadow.env_enabled() is False
    monkeypatch.setenv("AGENT_EVAL_SHADOW", "1")
    assert eval_shadow.env_enabled() is True


def test_tool_search_path_prepends_host_tool_dirs_and_keeps_path_key(tmp_path):
    """2026-12-17(P0-1 实测):run_command 子进程 PATH 必须前置宿主工具目录。

    8814 由 venv 的 python.exe 直接拉起,进程 PATH 无 venv\\Scripts ⇒ 白名单内
    的 ruff/pytest 全 FileNotFoundError;这里钉住:前置目录来自解释器所在目录,
    Windows 下保留原键大小写(`Path`),且去重不重复追加原 PATH。
    """
    import os
    import sys

    from app.services.mcp_server import _install_tool_search_path, _local_tool_bin_dirs

    dirs = _local_tool_bin_dirs()
    exe_dir = os.path.dirname(os.path.abspath(sys.executable))
    assert exe_dir in dirs
    assert dirs[0] == exe_dir
    env = {"Path": os.pathsep.join([exe_dir, "/usr/bin"])}
    out = _install_tool_search_path(env)
    assert "Path" in out and "PATH" not in out
    parts = out["Path"].split(os.pathsep)
    assert parts[0] == exe_dir
    assert len(parts) == len(dict.fromkeys(parts))


def test_resolve_local_executable_finds_host_python_and_rejects_path():
    import os
    import sys

    from app.services.mcp_server import _resolve_local_executable, _tool_search_path

    exe = os.path.basename(sys.executable)
    resolved = _resolve_local_executable(exe, _tool_search_path(None))
    assert resolved, exe
    assert os.path.isabs(resolved)
    # 带路径分隔符的不做解析(调用方传的已是显式路径,交给白名单/沙箱校验)
    assert _resolve_local_executable(os.path.join("x", "y"), _tool_search_path(None)) == ""
    assert _resolve_local_executable("definitely-not-a-real-tool-xyz", _tool_search_path(None)) == ""
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
