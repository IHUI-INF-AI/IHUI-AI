# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""search_codebase 文件名腿:模型"找一个叫 X 的文件"这型调用的行为钉。

病灶来源(2026-12-04 评测 trace):`search-deep-import` 题里模型先发
`search_codebase(query="test_all.py", pattern="**/test_all.py")`,旧实现只搜
内容/符号 ⇒ 恒空 ⇒ 模型据此判"仓库里没有这个文件",整题 4 次采样全挂。
"""

from __future__ import annotations

import re

from app.services.mcp_server import _search_codebase_keyword_sync

_SYMBOL_PATTERNS = {
    "def": re.compile(r"^\s*(?:async\s+def|def)\s+(\w+)", re.MULTILINE),
}


def _write(root, rel: str, text: str) -> None:
    path = root / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def _search(root, query: str, pattern: str = "", max_results: int = 50):
    return _search_codebase_keyword_sync(
        str(root),
        query,
        pattern,
        max_results,
        "",
        {".py"},
        {"__pycache__", ".git"},
        _SYMBOL_PATTERNS,
    )


def _seed(root) -> None:
    _write(root, "common.py", "VALUE = 1\n")
    _write(root, "app_05.py", "import MISSING\n")
    _write(root, "tests/test_all.py", "def test_ok():\n    assert True\n")


def test_filename_query_hits_file(tmp_path) -> None:
    _seed(tmp_path)
    matches, count = _search(tmp_path, "test_all.py")
    paths = [m["path"] for m in matches]
    assert count >= 1
    assert "tests/test_all.py" in paths
    hit = next(m for m in matches if m["path"] == "tests/test_all.py")
    assert hit["symbol_type"] == "file"


def test_filename_query_with_glob_pattern_prefix(tmp_path) -> None:
    """模型写 `**/x.py`(glob 工具语法)时也要能命中。"""
    _seed(tmp_path)
    matches, count = _search(tmp_path, "test_all.py", "**/test_all.py")
    assert count == 1
    assert matches[0]["path"] == "tests/test_all.py"


def test_stem_query_hits_file(tmp_path) -> None:
    _seed(tmp_path)
    matches, count = _search(tmp_path, "app_05")
    assert count >= 1
    assert any(m["path"] == "app_05.py" for m in matches)


def test_content_query_not_turned_into_file_match(tmp_path) -> None:
    """内容型 query 不许被当成文件名:命中应仍是 reference 而非 file。"""
    _seed(tmp_path)
    matches, _count = _search(tmp_path, "MISSING")
    assert matches
    assert all(m["symbol_type"] != "file" for m in matches)


def test_empty_query_returns_nothing(tmp_path) -> None:
    _seed(tmp_path)
    matches, count = _search(tmp_path, "")
    assert matches == []
    assert count == 0


def test_direct_name_hit_bypasses_gitignored_file(monkeypatch, tmp_path) -> None:
    """git 快速腿按 .gitignore 漏掉用户文件时,精确文件名直查仍要命中。"""
    from app.services import mcp_server

    _write(tmp_path, "contract.pdf", "not really pdf")
    monkeypatch.setattr(mcp_server, "_git_list_candidate_files", lambda _root: [])
    monkeypatch.setattr(mcp_server, "_git_grep_hit_files", lambda _root, _q: set())
    matches, count = _search(tmp_path, "contract.pdf")
    assert count == 1
    assert matches[0]["path"] == "contract.pdf"
    assert matches[0]["symbol_type"] == "file"


def test_direct_name_hit_rejects_path_traversal(tmp_path) -> None:
    outside = tmp_path.parent / "outside-secret.pdf"
    outside.write_text("secret", encoding="utf-8")
    root = tmp_path / "root"
    root.mkdir()
    matches, count = _search(root, "../outside-secret.pdf")
    assert matches == []
    assert count == 0


def test_query_with_space_skips_filename_leg(tmp_path) -> None:
    """带空格的是自然语言短语,不是文件名。"""
    _seed(tmp_path)
    matches, count = _search(tmp_path, "test all")
    assert count == 0
    assert matches == []


def test_natural_language_query_with_filename_token_hits_ignored_file(
    monkeypatch, tmp_path
) -> None:
    """044 实测:query="contract.pdf 表格" 带空格,但文件名 token 必须仍命中被忽略文件。"""
    from app.services import mcp_server

    _write(tmp_path, "contract.pdf", "not really pdf")
    monkeypatch.setattr(mcp_server, "_git_list_candidate_files", lambda _root: [])
    monkeypatch.setattr(mcp_server, "_git_grep_hit_files", lambda _root, _q: set())
    matches, count = _search(tmp_path, "contract.pdf 里的表格")
    assert count == 1
    assert matches[0]["path"] == "contract.pdf"
    assert matches[0]["symbol_type"] == "file"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
