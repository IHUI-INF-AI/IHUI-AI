# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""核心常驻集与基础意图保底回归（2026-12-06，FC-A03/A04）。

背景：文档声称核心集已从 13 补到 15（含 `list_files` / `search_codebase`），
现读 `DEFAULT_CORE_TOOLS` 仍是 13；同时独立 20 条真实口吻里
“读 README”“改代码里的变量”两条，`read_file` / `file_edit` 都掉出 top5。

本文件钉住三件事：

1. 核心集必须包含“看目录 / 搜代码 / 读文件 / 改文件 / 跑命令”五件套；
2. 核心集不得超过 20 枚，防止常驻面一路膨胀成“没做渐进披露”；
3. 明确意图的检索必须把基础工具排到第一，且表格场景不得误伤 `read_file`。
"""

from __future__ import annotations

from dataclasses import dataclass

from app.services.tool_search import (
    DEFAULT_CORE_TOOLS,
    ToolSearchIndex,
)


@dataclass
class FakeTool:
    name: str
    description: str
    input_schema: dict


def _tool(name: str, description: str) -> FakeTool:
    return FakeTool(
        name=name,
        description=description,
        input_schema={
            "type": "object",
            "properties": {"query": {"type": "string"}},
        },
    )


def _index() -> ToolSearchIndex:
    tools = [
        _tool("read_file", "读取文件内容，支持路径与行号范围"),
        _tool("list_files", "列出目录下的文件与文件夹"),
        _tool("search_codebase", "在代码库里搜索关键词、符号、定义与引用"),
        _tool("file_edit", "修改文件内容，替换代码里的变量或函数"),
        _tool("write_file", "新建或写入文件"),
        _tool("run_command", "执行命令、脚本与测试"),
        _tool("terminal", "打开终端并执行命令"),
        _tool("render_repo_tree", "渲染仓库目录树"),
        _tool("investigate_codebase", "调查代码库结构"),
        _tool("analyze_code", "分析代码质量"),
        _tool("workbook_read_range", "读取表格单元格区域，例如 A1 到 B3"),
        _tool("sheet_formula_eval", "计算表格公式"),
        _tool("fetch_readable", "抓取网页正文内容"),
        _tool("audio_transcription", "把会议录音转成文字"),
    ]
    return ToolSearchIndex(tools=tools)


def test_core_tools_include_exploration_five() -> None:
    required = {"read_file", "list_files", "search_codebase", "file_edit", "run_command"}
    assert required <= set(DEFAULT_CORE_TOOLS)


def test_core_tools_stay_compact() -> None:
    """P2-10(2026-12-17):核心常驻从 17 收到 8–10 枚(现读 10),防常驻面再膨胀。"""
    assert 8 <= len(DEFAULT_CORE_TOOLS) <= 10


def test_readme_query_hits_read_file_first() -> None:
    hits = _index().search("读一下仓库根目录的 README 文件", 5)
    assert hits[0].name == "read_file"


def test_edit_code_query_hits_file_edit_first() -> None:
    hits = _index().search("把这段代码里的变量名改掉", 5)
    assert hits[0].name == "file_edit"


def test_list_dir_query_hits_list_files_first() -> None:
    hits = _index().search("列一下当前目录有哪些文件", 5)
    assert hits[0].name == "list_files"


def test_search_code_query_hits_search_codebase_first() -> None:
    hits = _index().search("在代码库里搜 tool_search 这个关键词", 5)
    assert hits[0].name == "search_codebase"


def test_sheet_query_does_not_boost_read_file() -> None:
    hits = _index().search("把表格 A1 到 B3 的内容读出来", 5)
    assert hits[0].name != "read_file"
    assert "workbook_read_range" in [hit.name for hit in hits]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
