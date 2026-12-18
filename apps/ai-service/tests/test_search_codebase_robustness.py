# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""检索腿鲁棒性守卫(2026-12-06)。

背景:`.ihui-agent/tmp/NUL` 一个垃圾文件把整条关键词腿带走,`search_codebase`
稳定报 `ValueError: path is on mount '\\\\.\\NUL'`;修完后一次检索又要 75 秒。
这里用最小用例把三层防线钉住:保留设备名识别、relpath 兜底、git grep 快路径。
"""

import subprocess
from pathlib import Path

from app.services import local_computer as lc
from app.services import mcp_server as ms


def test_reserved_device_names_are_recognized():
    for name in ("NUL", "nul", "NUL.txt", "CON", "PRN", "AUX", "COM1", "lpt9"):
        assert ms._is_reserved_device_name(name) is True, name
    for name in ("readme.md", "nulls.py", "console.ts", "com10.log", "aux_data.json"):
        assert ms._is_reserved_device_name(name) is False, name


def test_safe_relpath_returns_none_instead_of_raising(tmp_path):
    # 设备名卷：os.path.relpath 在这里必抛 ValueError，兜底必须返回 None
    assert ms._safe_relpath("\\\\.\\NUL", str(tmp_path)) is None
    assert ms._safe_relpath(str(tmp_path / "ok.py"), str(tmp_path)) == "ok.py"


def _git(*args: str, cwd: Path) -> None:
    subprocess.run(
        ["git", *args],
        cwd=str(cwd),
        check=True,
        capture_output=True,
        stdin=subprocess.DEVNULL,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )


def test_git_grep_fast_path_hits_and_misses(tmp_path):
    repo = tmp_path / "repo"
    (repo / "pkg").mkdir(parents=True)
    (repo / "pkg" / "mod.py").write_text("def needle_here():\n    pass\n", encoding="utf-8")
    (repo / "notes.md").write_text("needle_here 写在文档里，扩展名不在代码集内\n", encoding="utf-8")
    _git("init", cwd=repo)
    _git("config", "user.email", "t@example.com", cwd=repo)
    _git("config", "user.name", "t", cwd=repo)
    _git("add", ".", cwd=repo)
    _git("commit", "-m", "init", cwd=repo)

    hits, count = ms._search_codebase_git_grep(repo, "needle_here", 5, {".py"})
    diag = subprocess.run(
        ["git", "-C", str(repo), "grep", "-n", "-I", "-i", "--no-color",
         "-F", "-e", "needle_here", "--", "*.py"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    assert count == 1, (
        f"rc={diag.returncode} out={diag.stdout[:200]!r} err={diag.stderr[:300]!r} "
        f"tree={sorted(p.name for p in repo.rglob('*'))[:12]}"
    )
    assert hits[0]["path"] == "pkg/mod.py"
    assert hits[0]["line"] == 1
    assert "needle_here" in hits[0]["code"]

    empty, empty_count = ms._search_codebase_git_grep(repo, "definitely_absent", 5, {".py"})
    assert (empty, empty_count) == ([], 0)


def test_git_grep_fast_path_bails_out_on_multiline_query(tmp_path):
    # 多行 query 走 -F -e 语义不可靠，必须返回 None 让调用方回落 os.walk
    assert ms._search_codebase_git_grep(tmp_path, "a\nb", 5, {".py"}) is None


def test_active_window_is_action_available_without_pyautogui(monkeypatch):
    monkeypatch.setattr(lc, "is_available", lambda: False)
    assert lc.is_action_available("active_window") is True
    assert lc.is_action_available("mouse_click") is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
