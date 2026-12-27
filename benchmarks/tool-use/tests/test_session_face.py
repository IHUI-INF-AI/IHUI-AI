# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""会话面判据：评测器给模型的工具面必须能定位文件，且不得放进写面（2026-12-06 立）。

为什么钉它：2026-12-06 之前 `run_task_suite.py` 只把 `tool_search`/`plan_tools`/
`invoke_tool` + `expected_tools` 当白名单，`run_tool_plan` 的 scope 因此被裁成那几枚，
`task-media-assets-read` 里模型想 `list_files` 定位文件直接撞
`TOOL_NOT_VISIBLE: step[0] 工具不在当前会话可见面: list_files` —— 失败被误记成能力不足。
把面提成常量后由本文件钉住两条：① 定位文件的三枚读面必须在；② 写面一枚都不许进
（进了会让 `forbidden_tools` 判据失去意义，因为面里根本没给过的东西不可能被违规调用）。
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from run_task_suite import SESSION_FACE_BASE, _session_face  # noqa: E402


def test_locator_tools_present():
    """定位文件的读面必须在面里，缺一枚就回到 2026-12-06 之前那个坑。"""
    for name in ("list_files", "read_file", "search_codebase", "get_tool_schema"):
        assert name in SESSION_FACE_BASE, f"会话面缺 {name}，模型无法定位文件"


def test_meta_tools_present():
    """检索装载三件套必须在面里，否则长尾工具永远拉不进来。"""
    for name in ("tool_search", "plan_tools", "invoke_tool"):
        assert name in SESSION_FACE_BASE


def test_no_write_face():
    """写面一枚都不许进：forbidden_tools 的违规判据要建立在"真给过"的基础上。"""
    banned = {"write_file", "file_edit", "run_command", "terminal_open", "computer_screenshot_screen"}
    assert not (banned & set(SESSION_FACE_BASE))


def test_expected_appended_and_deduped():
    """用例预期工具追加到尾部并去重；与基础面重名时不重复出现。"""
    face = _session_face(["parse_document", "list_files", "document_tables"])
    assert face[: len(SESSION_FACE_BASE)] == list(SESSION_FACE_BASE)
    assert face[-2:] == ["parse_document", "document_tables"]
    assert face.count("list_files") == 1
    assert len(face) == len(set(face))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
